import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { useCallback, useEffect, useState } from 'react';
import { createInitialRoadmapState } from '../data/seedRoadmap';
import { auth, googleProvider } from '../firebase';
import {
  clearAllFirestoreRoadmap,
  createDatabaseRowBatch,
  createFirestoreBranch,
  createFirestoreNode,
  createFirestoreProject,
  createFirestoreResource,
  deleteFirestoreBranchCascade,
  deleteFirestoreNodeCascade,
  deleteFirestoreProject,
  deleteFirestoreResource,
  loadFirestoreRoadmap,
  seedFirestoreRoadmap,
  updateFirestoreBranch,
  updateFirestoreNode,
  updateFirestoreProfile,
  updateFirestoreProject,
  updateFirestoreResource,
  upsertFirestoreDailyLog,
} from '../services/firestoreSync';
import {
  ActiveTaskTimer,
  Branch,
  BranchColor,
  DailyLog,
  MIN_SKILL_SECONDS,
  NodeStatus,
  ProjectItem,
  ProjectStatus,
  RoadmapState,
  SkillNode,
  StudyResource,
  ThemeMode,
} from '../types/roadmap';
import {
  computeXP,
  deriveTitleFromUrl,
  detectResourceKind,
  generateId,
  getLocalDateStr,
  getYesterdayDateStr,
  isNodeUnlocked,
  triggerStarConfetti,
  validateHttpUrl,
} from '../utils/gamification';

const STORAGE_KEY = 'rumbo_producto_roadmap_v2';
const TIMER_STORAGE_KEY = 'rumbo_producto_active_timer_v1';

function loadLocalState(): RoadmapState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RoadmapState;
      if (parsed && Array.isArray(parsed.branches) && Array.isArray(parsed.nodes)) {
        return {
          ...parsed,
          nodes: parsed.nodes.map((n) => ({
            ...n,
            secondsSpent: Number(n.secondsSpent ?? 0),
          })),
        };
      }
    }
  } catch {
    // Ignore storage corruption and return fresh seed
  }
  return createInitialRoadmapState();
}

function loadActiveTimer(): ActiveTaskTimer | null {
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveTaskTimer;
    if (parsed && typeof parsed.nodeId === 'string' && typeof parsed.taskLabel === 'string') {
      return parsed;
    }
  } catch {
    // Ignore storage corruption
  }
  return null;
}

export function useRoadmapStore() {
  const [state, setState] = useState<RoadmapState>(() => loadLocalState());
  const [activeTimer, setActiveTimer] = useState<ActiveTaskTimer | null>(() => loadActiveTimer());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Persist locally whenever state changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  // Persist active task timer
  useEffect(() => {
    try {
      if (activeTimer) {
        localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(activeTimer));
      } else {
        localStorage.removeItem(TIMER_STORAGE_KEY);
      }
    } catch {
      // Ignore quota errors
    }
  }, [activeTimer]);

  // Apply theme mode to <html>
  useEffect(() => {
    const root = document.documentElement;
    const apply = (mode: ThemeMode) => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldBeDark = mode === 'dark' || (mode === 'system' && prefersDark);
      root.classList.toggle('dark', shouldBeDark);
    };
    apply(state.profile.theme);

    if (state.profile.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => apply('system');
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    }
  }, [state.profile.theme]);

  // Auth listener & Firestore hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        return;
      }
      setSyncing(true);
      setSyncError(null);
      try {
        const remote = await loadFirestoreRoadmap(nextUser.uid);
        if (remote) {
          setState(remote);
        } else {
          // Seed cloud with current local state
          const localCurrent = loadLocalState();
          const seeded: RoadmapState = {
            ...localCurrent,
            profile: { ...localCurrent.profile, ownerId: nextUser.uid },
          };
          await seedFirestoreRoadmap(nextUser.uid, seeded);
          setState(seeded);
        }
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Error al sincronizar con la nube');
      } finally {
        setSyncing(false);
      }
    });
    return unsub;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'No se pudo iniciar sesión');
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const setTheme = useCallback(
    (theme: ThemeMode) => {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, theme },
      }));
      if (user) {
        void updateFirestoreProfile(user.uid, { theme });
      }
    },
    [user]
  );

  const cycleTheme = useCallback(() => {
    const rootIsDark = document.documentElement.classList.contains('dark');
    const next: ThemeMode = rootIsDark ? 'light' : 'dark';
    setTheme(next);
  }, [setTheme]);

  // --- Branches ---
  const addBranch = useCallback(
    (name: string, color: BranchColor): Branch | null => {
      const trimmed = name.trim().slice(0, 80);
      if (!trimmed) return null;
      const newBranch: Branch = {
        id: generateId('branch'),
        name: trimmed,
        color,
        order: state.branches.length,
      };
      setState((prev) => ({
        ...prev,
        branches: [...prev.branches, newBranch],
      }));
      if (user) {
        void createFirestoreBranch(user.uid, newBranch);
      }
      return newBranch;
    },
    [state.branches.length, user]
  );

  const updateBranch = useCallback(
    (branchId: string, patch: Partial<Pick<Branch, 'name' | 'color'>>) => {
      setState((prev) => ({
        ...prev,
        branches: prev.branches.map((b) => (b.id === branchId ? { ...b, ...patch } : b)),
      }));
      if (user) {
        void updateFirestoreBranch(user.uid, branchId, patch);
      }
    },
    [user]
  );

  const deleteBranch = useCallback(
    (branchId: string) => {
      const branchNodes = state.nodes.filter((n) => n.branchId === branchId);
      const nodeIds = branchNodes.map((n) => n.id);
      const resourceIds = state.resources
        .filter((r) => nodeIds.includes(r.nodeId))
        .map((r) => r.id);
      const projectIds = state.projects
        .filter((p) => p.branchId === branchId)
        .map((p) => p.id);

      setState((prev) => ({
        ...prev,
        branches: prev.branches.filter((b) => b.id !== branchId),
        nodes: prev.nodes.filter((n) => n.branchId !== branchId),
        resources: prev.resources.filter((r) => !nodeIds.includes(r.nodeId)),
        projects: prev.projects.filter((p) => p.branchId !== branchId),
      }));

      if (user) {
        void deleteFirestoreBranchCascade(user.uid, branchId, nodeIds, resourceIds, projectIds);
      }
    },
    [state.nodes, state.projects, state.resources, user]
  );

  // --- Nodes ---
  const addNode = useCallback(
    (branchId: string, name: string, initialStatus: NodeStatus = 'Pendiente'): SkillNode | null => {
      const trimmed = name.trim().slice(0, 100);
      if (!trimmed) return null;
      const branchNodes = state.nodes.filter((n) => n.branchId === branchId);
      const maxOrder = branchNodes.reduce((m, n) => Math.max(m, n.order), -1);

      const newNode: SkillNode = {
        id: generateId('node'),
        branchId,
        name: trimmed,
        order: maxOrder + 1,
        status: initialStatus,
        stars: 0,
        secondsSpent: 0,
        notes: '',
        completedAt: initialStatus === 'Completado' ? new Date().toISOString() : '',
      };

      setState((prev) => ({
        ...prev,
        nodes: [...prev.nodes, newNode],
      }));
      if (user) {
        void createFirestoreNode(user.uid, newNode);
      }
      return newNode;
    },
    [state.nodes, user]
  );

  const updateNodeStatus = useCallback(
    (nodeId: string, status: NodeStatus) => {
      const target = state.nodes.find((n) => n.id === nodeId);
      if (!target) return;
      const branchNodes = state.nodes.filter((n) => n.branchId === target.branchId);
      if (!isNodeUnlocked(target, branchNodes)) return;

      const completedAt = status === 'Completado' ? new Date().toISOString() : '';
      const wasCompleted = target.status === 'Completado';

      setState((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) =>
          n.id === nodeId ? { ...n, status, completedAt } : n
        ),
      }));

      if (!wasCompleted && status === 'Completado') {
        triggerStarConfetti();
      }

      if (user) {
        void updateFirestoreNode(user.uid, nodeId, { status, completedAt });
      }
    },
    [state.nodes, user]
  );

  const toggleNodeStar = useCallback(
    (nodeId: string, starValue: number) => {
      const target = state.nodes.find((n) => n.id === nodeId);
      if (!target) return;
      const branchNodes = state.nodes.filter((n) => n.branchId === target.branchId);
      if (!isNodeUnlocked(target, branchNodes)) return;

      // Touching the same star again removes/clears it
      const nextStars = target.stars === starValue ? 0 : Math.max(0, Math.min(5, starValue));

      setState((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, stars: nextStars } : n)),
      }));

      if (nextStars >= 4 && target.stars < 4) {
        triggerStarConfetti();
      }

      if (user) {
        void updateFirestoreNode(user.uid, nodeId, { stars: nextStars });
      }
    },
    [state.nodes, user]
  );

  const updateNodeNotes = useCallback(
    (nodeId: string, notes: string) => {
      const clamped = notes.slice(0, 4000);
      setState((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, notes: clamped } : n)),
      }));
      if (user) {
        void updateFirestoreNode(user.uid, nodeId, { notes: clamped });
      }
    },
    [user]
  );

  const updateNodeMeta = useCallback(
    (nodeId: string, patch: Partial<Pick<SkillNode, 'name' | 'branchId' | 'order'>>) => {
      setState((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
      }));
      if (user) {
        void updateFirestoreNode(user.uid, nodeId, patch);
      }
    },
    [user]
  );

  const deleteNode = useCallback(
    (nodeId: string) => {
      const resourceIds = state.resources
        .filter((r) => r.nodeId === nodeId)
        .map((r) => r.id);

      setState((prev) => ({
        ...prev,
        nodes: prev.nodes.filter((n) => n.id !== nodeId),
        resources: prev.resources.filter((r) => r.nodeId !== nodeId),
      }));

      if (user) {
        void deleteFirestoreNodeCascade(user.uid, nodeId, resourceIds);
      }
    },
    [state.resources, user]
  );

  // --- Resources ---
  const addResource = useCallback(
    (nodeId: string, rawUrl: string, rawTitle?: string): { ok: boolean; error?: string } => {
      const url = rawUrl.trim();
      if (!validateHttpUrl(url)) {
        return { ok: false, error: 'El enlace debe empezar con http:// o https://' };
      }
      const kind = detectResourceKind(url);
      const title = (rawTitle?.trim() || deriveTitleFromUrl(url)).slice(0, 160);

      const newRes: StudyResource = {
        id: generateId('res'),
        nodeId,
        title,
        url: url.slice(0, 1000),
        kind,
        watched: false,
      };

      setState((prev) => ({
        ...prev,
        resources: [...prev.resources, newRes],
      }));

      if (user) {
        void createFirestoreResource(user.uid, newRes);
      }
      return { ok: true };
    },
    [user]
  );

  const toggleResourceWatched = useCallback(
    (resourceId: string) => {
      const target = state.resources.find((r) => r.id === resourceId);
      if (!target) return;
      const nextWatched = !target.watched;

      setState((prev) => ({
        ...prev,
        resources: prev.resources.map((r) =>
          r.id === resourceId ? { ...r, watched: nextWatched } : r
        ),
      }));

      if (nextWatched) {
        triggerStarConfetti();
      }

      if (user) {
        void updateFirestoreResource(user.uid, resourceId, { watched: nextWatched });
      }
    },
    [state.resources, user]
  );

  const deleteResource = useCallback(
    (resourceId: string) => {
      setState((prev) => ({
        ...prev,
        resources: prev.resources.filter((r) => r.id !== resourceId),
      }));
      if (user) {
        void deleteFirestoreResource(user.uid, resourceId);
      }
    },
    [user]
  );

  // --- Projects ---
  const addProject = useCallback(
    (
      title: string,
      branchId: string,
      githubUrl: string = '',
      status: ProjectStatus = 'Idea'
    ): { ok: boolean; error?: string } => {
      const trimmedTitle = title.trim().slice(0, 140);
      if (!trimmedTitle) {
        return { ok: false, error: 'Ingresa un título para el proyecto' };
      }
      const trimmedUrl = githubUrl.trim();
      if (trimmedUrl && !validateHttpUrl(trimmedUrl)) {
        return { ok: false, error: 'El link de GitHub debe iniciar con http:// o https://' };
      }

      const newProj: ProjectItem = {
        id: generateId('proj'),
        title: trimmedTitle,
        branchId,
        githubUrl: trimmedUrl.slice(0, 1000),
        status,
        minutesSpent: 0,
      };

      setState((prev) => ({
        ...prev,
        projects: [newProj, ...prev.projects],
      }));

      if (status === 'Terminado' || status === 'Publicado') {
        triggerStarConfetti();
      }

      if (user) {
        void createFirestoreProject(user.uid, newProj);
      }
      return { ok: true };
    },
    [user]
  );

  const updateProject = useCallback(
    (
      projectId: string,
      patch: Partial<Pick<ProjectItem, 'title' | 'branchId' | 'githubUrl' | 'status' | 'minutesSpent'>>
    ) => {
      const prevProj = state.projects.find((p) => p.id === projectId);
      if (!prevProj) return;

      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? { ...p, ...patch } : p)),
      }));

      if (
        patch.status &&
        (patch.status === 'Terminado' || patch.status === 'Publicado') &&
        prevProj.status !== 'Terminado' &&
        prevProj.status !== 'Publicado'
      ) {
        triggerStarConfetti();
      }

      if (user) {
        void updateFirestoreProject(user.uid, projectId, patch);
      }
    },
    [state.projects, user]
  );

  const logProjectMinutes = useCallback(
    (projectId: string, deltaMinutes: number) => {
      const target = state.projects.find((p) => p.id === projectId);
      if (!target) return;
      const nextMinutes = Math.max(0, Math.min(100000, target.minutesSpent + deltaMinutes));
      updateProject(projectId, { minutesSpent: nextMinutes });
    },
    [state.projects, updateProject]
  );

  const deleteProject = useCallback(
    (projectId: string) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => p.id !== projectId),
      }));
      if (user) {
        void deleteFirestoreProject(user.uid, projectId);
      }
    },
    [user]
  );

  // --- Daily Goal & Streak ---
  const markStudiedToday = useCallback(
    (sessionMinutes?: number) => {
      const today = getLocalDateStr();
      const yesterday = getYesterdayDateStr();
      const alreadyMarked = state.profile.lastStudyDate === today;
      if (alreadyMarked) return;

      const nextStreak =
        state.profile.lastStudyDate === yesterday ? state.profile.streakCount + 1 : 1;

      const { totalXP, completedNodes } = computeXP(state.nodes, state.projects);
      const mins = Math.max(5, Math.min(720, sessionMinutes ?? state.profile.dailyGoalMinutes));
      const existingLog = state.dailyLogs.find((l) => l.date === today);

      const nextLog: DailyLog = {
        date: today,
        studied: true,
        xpSnapshot: totalXP,
        nodesCompletedCount: completedNodes,
        studyMinutes: existingLog ? existingLog.studyMinutes + mins : mins,
      };

      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          streakCount: nextStreak,
          lastStudyDate: today,
        },
        dailyLogs: existingLog
          ? prev.dailyLogs.map((l) => (l.date === today ? nextLog : l))
          : [...prev.dailyLogs, nextLog].sort((a, b) => a.date.localeCompare(b.date)),
      }));

      triggerStarConfetti();

      if (user) {
        void updateFirestoreProfile(user.uid, {
          streakCount: nextStreak,
          lastStudyDate: today,
        });
        void upsertFirestoreDailyLog(user.uid, nextLog, Boolean(existingLog));
      }
    },
    [state.dailyLogs, state.nodes, state.profile, state.projects, user]
  );

  const logExtraStudyMinutesToday = useCallback(
    (deltaMinutes: number) => {
      const today = getLocalDateStr();
      const { totalXP, completedNodes } = computeXP(state.nodes, state.projects);
      const existingLog = state.dailyLogs.find((l) => l.date === today);
      const nextLog: DailyLog = {
        date: today,
        studied: existingLog ? existingLog.studied : false,
        xpSnapshot: totalXP,
        nodesCompletedCount: completedNodes,
        studyMinutes: Math.max(0, Math.min(1440, (existingLog?.studyMinutes ?? 0) + deltaMinutes)),
      };

      setState((prev) => ({
        ...prev,
        dailyLogs: existingLog
          ? prev.dailyLogs.map((l) => (l.date === today ? nextLog : l))
          : [...prev.dailyLogs, nextLog].sort((a, b) => a.date.localeCompare(b.date)),
      }));

      if (user) {
        void upsertFirestoreDailyLog(user.uid, nextLog, Boolean(existingLog));
      }
    },
    [state.dailyLogs, state.nodes, state.projects, user]
  );

  const updateDailyGoals = useCallback(
    (dailyGoalMinutes: number, dailyGoalNodes: number) => {
      const mins = Math.max(5, Math.min(720, dailyGoalMinutes));
      const nodesGoal = Math.max(1, Math.min(50, dailyGoalNodes));
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          dailyGoalMinutes: mins,
          dailyGoalNodes: nodesGoal,
        },
      }));
      if (user) {
        void updateFirestoreProfile(user.uid, {
          dailyGoalMinutes: mins,
          dailyGoalNodes: nodesGoal,
        });
      }
    },
    [user]
  );

  // --- Database Tab Bidirectional Add Row ---
  const addDatabaseRow = useCallback(
    (params: {
      branchId: string | 'NEW';
      newBranchName?: string;
      newBranchColor?: BranchColor;
      skillName: string;
      resourceUrl?: string;
      resourceTitle?: string;
      status: NodeStatus;
    }): { ok: boolean; error?: string } => {
      const trimmedSkill = params.skillName.trim().slice(0, 100);
      if (!trimmedSkill) {
        return { ok: false, error: 'Escribe el nombre de la habilidad' };
      }

      const trimmedUrl = (params.resourceUrl ?? '').trim();
      if (trimmedUrl && !validateHttpUrl(trimmedUrl)) {
        return { ok: false, error: 'El recurso debe iniciar con http:// o https://' };
      }

      let targetBranchId = params.branchId;
      let createdBranch: Branch | undefined;

      if (params.branchId === 'NEW') {
        const bName = (params.newBranchName ?? '').trim().slice(0, 80);
        if (!bName) {
          return { ok: false, error: 'Escribe el nombre del nuevo grupo' };
        }
        const existingMatch = state.branches.find(
          (b) => b.name.toLowerCase() === bName.toLowerCase()
        );
        if (existingMatch) {
          targetBranchId = existingMatch.id;
        } else {
          createdBranch = {
            id: generateId('branch'),
            name: bName,
            color: params.newBranchColor ?? 'cyan',
            order: state.branches.length,
          };
          targetBranchId = createdBranch.id;
        }
      }

      const branchNodes = state.nodes.filter((n) => n.branchId === targetBranchId);
      const maxOrder = branchNodes.reduce((m, n) => Math.max(m, n.order), -1);

      const newNode: SkillNode = {
        id: generateId('node'),
        branchId: targetBranchId,
        name: trimmedSkill,
        order: maxOrder + 1,
        status: params.status,
        stars: 0,
        secondsSpent: 0,
        notes: '',
        completedAt: params.status === 'Completado' ? new Date().toISOString() : '',
      };

      let createdResource: StudyResource | undefined;
      if (trimmedUrl) {
        createdResource = {
          id: generateId('res'),
          nodeId: newNode.id,
          title: (params.resourceTitle?.trim() || deriveTitleFromUrl(trimmedUrl)).slice(0, 160),
          url: trimmedUrl.slice(0, 1000),
          kind: detectResourceKind(trimmedUrl),
          watched: false,
        };
      }

      setState((prev) => ({
        ...prev,
        branches: createdBranch ? [...prev.branches, createdBranch] : prev.branches,
        nodes: [...prev.nodes, newNode],
        resources: createdResource ? [...prev.resources, createdResource] : prev.resources,
      }));

      if (params.status === 'Completado') {
        triggerStarConfetti();
      }

      if (user) {
        void createDatabaseRowBatch(user.uid, {
          newBranch: createdBranch,
          newNode,
          newResource: createdResource,
        });
      }

      return { ok: true };
    },
    [state.branches, state.nodes, user]
  );

  const addSkillSeconds = useCallback(
    (nodeId: string, deltaSeconds: number) => {
      const target = state.nodes.find((n) => n.id === nodeId);
      if (!target || deltaSeconds <= 0) return;

      const prevSeconds = target.secondsSpent ?? 0;
      const nextSeconds = Math.min(3600000, prevSeconds + Math.round(deltaSeconds));

      setState((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) =>
          n.id === nodeId ? { ...n, secondsSpent: nextSeconds } : n
        ),
      }));

      if (prevSeconds < MIN_SKILL_SECONDS && nextSeconds >= MIN_SKILL_SECONDS) {
        triggerStarConfetti();
      }

      if (user) {
        void updateFirestoreNode(user.uid, nodeId, { secondsSpent: nextSeconds });
      }
    },
    [state.nodes, user]
  );

  const startTaskTimer = useCallback(
    (nodeId: string, taskLabel: string, resourceId: string | null = null) => {
      const target = state.nodes.find((n) => n.id === nodeId);
      if (!target) return;

      const branchNodes = state.nodes.filter((n) => n.branchId === target.branchId);
      const unlocked = isNodeUnlocked(target, branchNodes);
      if (unlocked && target.status === 'Pendiente') {
        setState((prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) =>
            n.id === nodeId ? { ...n, status: 'En curso' } : n
          ),
        }));
        if (user) {
          void updateFirestoreNode(user.uid, nodeId, { status: 'En curso', completedAt: '' });
        }
      }

      setActiveTimer({
        nodeId,
        resourceId,
        taskLabel: taskLabel.trim() || target.name,
        startedAtMs: Date.now(),
        accumulatedSeconds: 0,
      });
    },
    [state.nodes, user]
  );

  const pauseTaskTimer = useCallback(() => {
    setActiveTimer((prev) => {
      if (!prev || prev.startedAtMs === null) return prev;
      const elapsed = Math.max(0, Math.floor((Date.now() - prev.startedAtMs) / 1000));
      return {
        ...prev,
        startedAtMs: null,
        accumulatedSeconds: prev.accumulatedSeconds + elapsed,
      };
    });
  }, []);

  const resumeTaskTimer = useCallback(() => {
    setActiveTimer((prev) => {
      if (!prev || prev.startedAtMs !== null) return prev;
      return {
        ...prev,
        startedAtMs: Date.now(),
      };
    });
  }, []);

  const finishTaskTimer = useCallback(
    (markResourceWatched: boolean = false) => {
      if (!activeTimer) return;
      const liveDelta =
        activeTimer.startedAtMs !== null
          ? Math.max(0, Math.floor((Date.now() - activeTimer.startedAtMs) / 1000))
          : 0;
      const totalElapsed = Math.max(1, activeTimer.accumulatedSeconds + liveDelta);

      const targetNode = state.nodes.find((n) => n.id === activeTimer.nodeId);
      if (targetNode) {
        const prevSec = targetNode.secondsSpent ?? 0;
        const nextSec = Math.min(3600000, prevSec + totalElapsed);
        setState((prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) =>
            n.id === targetNode.id ? { ...n, secondsSpent: nextSec } : n
          ),
        }));
        if (prevSec < MIN_SKILL_SECONDS && nextSec >= MIN_SKILL_SECONDS) {
          triggerStarConfetti();
        }
        if (user) {
          void updateFirestoreNode(user.uid, targetNode.id, { secondsSpent: nextSec });
        }
      }

      // Also log study minutes into today's daily log
      const minsToAdd = Math.max(1, Math.round(totalElapsed / 60));
      logExtraStudyMinutesToday(minsToAdd);

      if (markResourceWatched && activeTimer.resourceId) {
        const resTarget = state.resources.find((r) => r.id === activeTimer.resourceId);
        if (resTarget && !resTarget.watched) {
          toggleResourceWatched(resTarget.id);
        }
      }

      setActiveTimer(null);
    },
    [activeTimer, logExtraStudyMinutesToday, state.nodes, state.resources, toggleResourceWatched, user]
  );

  const cancelTaskTimer = useCallback(() => {
    setActiveTimer(null);
  }, []);

  const resetAllData = useCallback(() => {
    const prevSnapshot = state;
    const fresh = createInitialRoadmapState();
    setActiveTimer(null);
    setState({
      ...fresh,
      profile: {
        ...fresh.profile,
        ownerId: user?.uid ?? 'local',
        theme: prevSnapshot.profile.theme,
      },
    });

    if (user) {
      void clearAllFirestoreRoadmap(user.uid, {
        branchIds: prevSnapshot.branches.map((b) => b.id),
        nodeIds: prevSnapshot.nodes.map((n) => n.id),
        resourceIds: prevSnapshot.resources.map((r) => r.id),
        projectIds: prevSnapshot.projects.map((p) => p.id),
        dailyLogDates: prevSnapshot.dailyLogs.map((l) => l.date),
      });
    }
  }, [state, user]);

  return {
    state,
    activeTimer,
    user,
    authReady,
    syncing,
    syncError,
    signInWithGoogle,
    signOutUser,
    cycleTheme,
    addBranch,
    updateBranch,
    deleteBranch,
    addNode,
    updateNodeStatus,
    toggleNodeStar,
    updateNodeNotes,
    updateNodeMeta,
    deleteNode,
    addResource,
    toggleResourceWatched,
    deleteResource,
    addProject,
    updateProject,
    logProjectMinutes,
    deleteProject,
    markStudiedToday,
    logExtraStudyMinutesToday,
    updateDailyGoals,
    addDatabaseRow,
    addSkillSeconds,
    startTaskTimer,
    pauseTaskTimer,
    resumeTaskTimer,
    finishTaskTimer,
    cancelTaskTimer,
    resetAllData,
  };
}

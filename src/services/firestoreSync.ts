import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  Branch,
  DailyLog,
  ProjectItem,
  RoadmapState,
  SkillNode,
  StudyResource,
  UserProfile,
} from '../types/roadmap';

function clampStr(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export async function loadFirestoreRoadmap(uid: string): Promise<RoadmapState | null> {
  const userRef = doc(db, 'users', uid);
  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  if (!userSnap.exists()) {
    return null;
  }

  const uData = userSnap.data();
  const profile: UserProfile = {
    ownerId: uid,
    streakCount: Number(uData.streakCount ?? 0),
    lastStudyDate: String(uData.lastStudyDate ?? ''),
    dailyGoalMinutes: Number(uData.dailyGoalMinutes ?? 45),
    dailyGoalNodes: Number(uData.dailyGoalNodes ?? 1),
    theme: (uData.theme as UserProfile['theme']) ?? 'system',
  };

  const fetchSub = async <T>(
    subName: string,
    mapper: (id: string, data: Record<string, unknown>) => T
  ): Promise<T[]> => {
    const path = `users/${uid}/${subName}`;
    try {
      const q = query(collection(db, path), where('ownerId', '==', uid), limit(250));
      const snap = await getDocs(q);
      return snap.docs.map((d) => mapper(d.id, d.data() as Record<string, unknown>));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  const [branches, nodes, resources, projects, dailyLogs] = await Promise.all([
    fetchSub<Branch>('branches', (id, d) => ({
      id,
      name: String(d.name ?? ''),
      color: (d.color as Branch['color']) ?? 'cyan',
      order: Number(d.order ?? 0),
    })),
    fetchSub<SkillNode>('nodes', (id, d) => ({
      id,
      branchId: String(d.branchId ?? ''),
      name: String(d.name ?? ''),
      order: Number(d.order ?? 0),
      status: (d.status as SkillNode['status']) ?? 'Pendiente',
      stars: Number(d.stars ?? 0),
      secondsSpent: Number(d.secondsSpent ?? 0),
      notes: String(d.notes ?? ''),
      completedAt: String(d.completedAt ?? ''),
    })),
    fetchSub<StudyResource>('resources', (id, d) => ({
      id,
      nodeId: String(d.nodeId ?? ''),
      title: String(d.title ?? ''),
      url: String(d.url ?? ''),
      kind: (d.kind as StudyResource['kind']) ?? 'web',
      watched: Boolean(d.watched),
    })),
    fetchSub<ProjectItem>('projects', (id, d) => ({
      id,
      title: String(d.title ?? ''),
      branchId: String(d.branchId ?? ''),
      githubUrl: String(d.githubUrl ?? ''),
      status: (d.status as ProjectItem['status']) ?? 'Idea',
      minutesSpent: Number(d.minutesSpent ?? 0),
    })),
    fetchSub<DailyLog>('dailyLogs', (id, d) => ({
      date: String(d.date ?? id),
      studied: Boolean(d.studied),
      xpSnapshot: Number(d.xpSnapshot ?? 0),
      nodesCompletedCount: Number(d.nodesCompletedCount ?? 0),
      studyMinutes: Number(d.studyMinutes ?? 0),
    })),
  ]);

  branches.sort((a, b) => a.order - b.order);
  nodes.sort((a, b) => a.order - b.order);
  dailyLogs.sort((a, b) => a.date.localeCompare(b.date));

  return { profile, branches, nodes, resources, projects, dailyLogs };
}

export async function seedFirestoreRoadmap(uid: string, state: RoadmapState): Promise<void> {
  const batch = writeBatch(db);

  batch.set(doc(db, 'users', uid), {
    ownerId: uid,
    streakCount: Math.max(0, Math.min(10000, state.profile.streakCount)),
    lastStudyDate: state.profile.lastStudyDate.slice(0, 10),
    dailyGoalMinutes: Math.max(5, Math.min(720, state.profile.dailyGoalMinutes)),
    dailyGoalNodes: Math.max(1, Math.min(50, state.profile.dailyGoalNodes)),
    theme: state.profile.theme,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  for (const branch of state.branches) {
    batch.set(doc(db, 'users', uid, 'branches', branch.id), {
      ownerId: uid,
      name: clampStr(branch.name, 80) || 'Grupo',
      color: branch.color,
      order: branch.order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const node of state.nodes) {
    batch.set(doc(db, 'users', uid, 'nodes', node.id), {
      ownerId: uid,
      branchId: node.branchId,
      name: clampStr(node.name, 100) || 'Habilidad',
      order: node.order,
      status: node.status,
      stars: Math.max(0, Math.min(5, node.stars)),
      secondsSpent: Math.max(0, Math.min(3600000, node.secondsSpent ?? 0)),
      notes: node.notes.slice(0, 4000),
      completedAt: node.completedAt.slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const res of state.resources) {
    batch.set(doc(db, 'users', uid, 'resources', res.id), {
      ownerId: uid,
      nodeId: res.nodeId,
      title: clampStr(res.title, 160) || 'Recurso',
      url: res.url.trim().slice(0, 1000),
      kind: res.kind,
      watched: res.watched,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const proj of state.projects) {
    batch.set(doc(db, 'users', uid, 'projects', proj.id), {
      ownerId: uid,
      title: clampStr(proj.title, 140) || 'Proyecto',
      branchId: proj.branchId,
      githubUrl: proj.githubUrl.trim().slice(0, 1000),
      status: proj.status,
      minutesSpent: Math.max(0, Math.min(100000, proj.minutesSpent)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const log of state.dailyLogs) {
    batch.set(doc(db, 'users', uid, 'dailyLogs', log.date), {
      ownerId: uid,
      date: log.date,
      studied: log.studied,
      xpSnapshot: Math.max(0, log.xpSnapshot),
      nodesCompletedCount: Math.max(0, log.nodesCompletedCount),
      studyMinutes: Math.max(0, Math.min(1440, log.studyMinutes)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateFirestoreProfile(
  uid: string,
  patch: Partial<Pick<UserProfile, 'streakCount' | 'lastStudyDate' | 'dailyGoalMinutes' | 'dailyGoalNodes' | 'theme'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createFirestoreBranch(uid: string, branch: Branch): Promise<void> {
  const path = `users/${uid}/branches/${branch.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'branches', branch.id), {
      ownerId: uid,
      name: clampStr(branch.name, 80),
      color: branch.color,
      order: branch.order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFirestoreBranch(
  uid: string,
  branchId: string,
  patch: Partial<Pick<Branch, 'name' | 'color' | 'order'>>
): Promise<void> {
  const path = `users/${uid}/branches/${branchId}`;
  const cleanPatch = { ...patch };
  if (typeof cleanPatch.name === 'string') {
    cleanPatch.name = clampStr(cleanPatch.name, 80);
  }
  try {
    await updateDoc(doc(db, 'users', uid, 'branches', branchId), {
      ...cleanPatch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFirestoreBranchCascade(
  uid: string,
  branchId: string,
  nodeIds: string[],
  resourceIds: string[],
  projectIds: string[]
): Promise<void> {
  const batch = writeBatch(db);
  for (const rid of resourceIds) {
    batch.delete(doc(db, 'users', uid, 'resources', rid));
  }
  for (const nid of nodeIds) {
    batch.delete(doc(db, 'users', uid, 'nodes', nid));
  }
  for (const pid of projectIds) {
    batch.delete(doc(db, 'users', uid, 'projects', pid));
  }
  batch.delete(doc(db, 'users', uid, 'branches', branchId));

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/branches/${branchId}`);
  }
}

export async function createFirestoreNode(uid: string, node: SkillNode): Promise<void> {
  const path = `users/${uid}/nodes/${node.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'nodes', node.id), {
      ownerId: uid,
      branchId: node.branchId,
      name: clampStr(node.name, 100),
      order: node.order,
      status: node.status,
      stars: Math.max(0, Math.min(5, node.stars)),
      secondsSpent: Math.max(0, Math.min(3600000, node.secondsSpent ?? 0)),
      notes: node.notes.slice(0, 4000),
      completedAt: node.completedAt.slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFirestoreNode(
  uid: string,
  nodeId: string,
  patch: Partial<
    Pick<
      SkillNode,
      'status' | 'completedAt' | 'stars' | 'secondsSpent' | 'notes' | 'name' | 'branchId' | 'order'
    >
  >
): Promise<void> {
  const path = `users/${uid}/nodes/${nodeId}`;
  const cleanPatch = { ...patch };
  if (typeof cleanPatch.name === 'string') {
    cleanPatch.name = clampStr(cleanPatch.name, 100);
  }
  if (typeof cleanPatch.notes === 'string') {
    cleanPatch.notes = cleanPatch.notes.slice(0, 4000);
  }
  try {
    await updateDoc(doc(db, 'users', uid, 'nodes', nodeId), {
      ...cleanPatch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFirestoreNodeCascade(
  uid: string,
  nodeId: string,
  resourceIds: string[]
): Promise<void> {
  const batch = writeBatch(db);
  for (const rid of resourceIds) {
    batch.delete(doc(db, 'users', uid, 'resources', rid));
  }
  batch.delete(doc(db, 'users', uid, 'nodes', nodeId));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/nodes/${nodeId}`);
  }
}

export async function createFirestoreResource(uid: string, res: StudyResource): Promise<void> {
  const path = `users/${uid}/resources/${res.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'resources', res.id), {
      ownerId: uid,
      nodeId: res.nodeId,
      title: clampStr(res.title, 160),
      url: res.url.trim().slice(0, 1000),
      kind: res.kind,
      watched: res.watched,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFirestoreResource(
  uid: string,
  resourceId: string,
  patch: Partial<Pick<StudyResource, 'watched' | 'title' | 'url' | 'kind'>>
): Promise<void> {
  const path = `users/${uid}/resources/${resourceId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'resources', resourceId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFirestoreResource(uid: string, resourceId: string): Promise<void> {
  const path = `users/${uid}/resources/${resourceId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'resources', resourceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createFirestoreProject(uid: string, proj: ProjectItem): Promise<void> {
  const path = `users/${uid}/projects/${proj.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'projects', proj.id), {
      ownerId: uid,
      title: clampStr(proj.title, 140),
      branchId: proj.branchId,
      githubUrl: proj.githubUrl.trim().slice(0, 1000),
      status: proj.status,
      minutesSpent: Math.max(0, Math.min(100000, proj.minutesSpent)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFirestoreProject(
  uid: string,
  projectId: string,
  patch: Partial<Pick<ProjectItem, 'status' | 'minutesSpent' | 'title' | 'branchId' | 'githubUrl'>>
): Promise<void> {
  const path = `users/${uid}/projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'projects', projectId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFirestoreProject(uid: string, projectId: string): Promise<void> {
  const path = `users/${uid}/projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertFirestoreDailyLog(
  uid: string,
  log: DailyLog,
  existsAlready: boolean
): Promise<void> {
  const path = `users/${uid}/dailyLogs/${log.date}`;
  try {
    if (existsAlready) {
      await updateDoc(doc(db, 'users', uid, 'dailyLogs', log.date), {
        studied: log.studied,
        xpSnapshot: Math.max(0, log.xpSnapshot),
        nodesCompletedCount: Math.max(0, log.nodesCompletedCount),
        studyMinutes: Math.max(0, Math.min(1440, log.studyMinutes)),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid, 'dailyLogs', log.date), {
        ownerId: uid,
        date: log.date,
        studied: log.studied,
        xpSnapshot: Math.max(0, log.xpSnapshot),
        nodesCompletedCount: Math.max(0, log.nodesCompletedCount),
        studyMinutes: Math.max(0, Math.min(1440, log.studyMinutes)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsAlready ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function createDatabaseRowBatch(
  uid: string,
  params: {
    newBranch?: Branch;
    newNode: SkillNode;
    newResource?: StudyResource;
  }
): Promise<void> {
  const batch = writeBatch(db);
  if (params.newBranch) {
    batch.set(doc(db, 'users', uid, 'branches', params.newBranch.id), {
      ownerId: uid,
      name: clampStr(params.newBranch.name, 80),
      color: params.newBranch.color,
      order: params.newBranch.order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  batch.set(doc(db, 'users', uid, 'nodes', params.newNode.id), {
    ownerId: uid,
    branchId: params.newNode.branchId,
    name: clampStr(params.newNode.name, 100),
    order: params.newNode.order,
    status: params.newNode.status,
    stars: params.newNode.stars,
    secondsSpent: Math.max(0, Math.min(3600000, params.newNode.secondsSpent ?? 0)),
    notes: params.newNode.notes,
    completedAt: params.newNode.completedAt,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  if (params.newResource) {
    batch.set(doc(db, 'users', uid, 'resources', params.newResource.id), {
      ownerId: uid,
      nodeId: params.newResource.nodeId,
      title: clampStr(params.newResource.title, 160),
      url: params.newResource.url.trim().slice(0, 1000),
      kind: params.newResource.kind,
      watched: params.newResource.watched,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/nodes/${params.newNode.id}`);
  }
}

export async function clearAllFirestoreRoadmap(
  uid: string,
  ids: {
    branchIds: string[];
    nodeIds: string[];
    resourceIds: string[];
    projectIds: string[];
    dailyLogDates: string[];
  }
): Promise<void> {
  const batch = writeBatch(db);
  for (const rid of ids.resourceIds) {
    batch.delete(doc(db, 'users', uid, 'resources', rid));
  }
  for (const nid of ids.nodeIds) {
    batch.delete(doc(db, 'users', uid, 'nodes', nid));
  }
  for (const pid of ids.projectIds) {
    batch.delete(doc(db, 'users', uid, 'projects', pid));
  }
  for (const bid of ids.branchIds) {
    batch.delete(doc(db, 'users', uid, 'branches', bid));
  }
  for (const d of ids.dailyLogDates) {
    batch.delete(doc(db, 'users', uid, 'dailyLogs', d));
  }
  batch.update(doc(db, 'users', uid), {
    streakCount: 0,
    lastStudyDate: '',
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

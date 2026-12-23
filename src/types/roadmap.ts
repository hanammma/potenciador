export type BranchColor = 'cyan' | 'amber' | 'emerald' | 'rose' | 'violet' | 'orange';

export type NodeStatus = 'Pendiente' | 'En curso' | 'Completado';

export type ProjectStatus = 'Idea' | 'En curso' | 'Terminado' | 'Publicado';

export type ThemeMode = 'dark' | 'light' | 'system';

export type ResourceKind = 'youtube' | 'web';

export type AppTab = 'mapa' | 'proyectos' | 'database' | 'analitica';

export interface UserProfile {
  ownerId: string;
  streakCount: number;
  lastStudyDate: string; // YYYY-MM-DD or ''
  dailyGoalMinutes: number;
  dailyGoalNodes: number;
  theme: ThemeMode;
}

export interface Branch {
  id: string;
  name: string;
  color: BranchColor;
  order: number;
}

export interface SkillNode {
  id: string;
  branchId: string;
  name: string;
  order: number;
  status: NodeStatus;
  stars: number; // 0..5
  secondsSpent: number; // accumulated study seconds toward 6h minimum
  notes: string;
  completedAt: string; // ISO string or ''
}

export interface ActiveTaskTimer {
  nodeId: string;
  resourceId: string | null; // optional specific video/resource
  taskLabel: string;
  startedAtMs: number | null; // null while paused
  accumulatedSeconds: number;
}

export const MIN_SKILL_HOURS = 6;
export const MIN_SKILL_SECONDS = MIN_SKILL_HOURS * 3600; // 21,600s

export interface StudyResource {
  id: string;
  nodeId: string;
  title: string;
  url: string;
  kind: ResourceKind;
  watched: boolean;
}

export interface ProjectItem {
  id: string;
  title: string;
  branchId: string;
  githubUrl: string;
  status: ProjectStatus;
  minutesSpent: number;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  studied: boolean;
  xpSnapshot: number;
  nodesCompletedCount: number;
  studyMinutes: number;
}

export interface RoadmapState {
  profile: UserProfile;
  branches: Branch[];
  nodes: SkillNode[];
  resources: StudyResource[];
  projects: ProjectItem[];
  dailyLogs: DailyLog[];
}

export const BRANCH_PALETTE: Record<
  BranchColor,
  {
    label: string;
    hex: string;
    hexDark: string;
    hexLight: string;
    softBg: string;
    textClass: string;
    ringClass: string;
  }
> = {
  cyan: {
    label: 'Cian',
    hex: '#22D3EE',
    hexDark: '#22D3EE',
    hexLight: '#0891B2',
    softBg: 'rgba(34, 211, 238, 0.14)',
    textClass: 'text-cyan-700 dark:text-cyan-300',
    ringClass: 'ring-cyan-500/40',
  },
  amber: {
    label: 'Ámbar',
    hex: '#FBBF24',
    hexDark: '#FBBF24',
    hexLight: '#D97706',
    softBg: 'rgba(251, 191, 36, 0.14)',
    textClass: 'text-amber-700 dark:text-amber-300',
    ringClass: 'ring-amber-500/40',
  },
  emerald: {
    label: 'Verde',
    hex: '#34D399',
    hexDark: '#34D399',
    hexLight: '#059669',
    softBg: 'rgba(52, 211, 153, 0.14)',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    ringClass: 'ring-emerald-500/40',
  },
  rose: {
    label: 'Rosa',
    hex: '#FB7185',
    hexDark: '#FB7185',
    hexLight: '#E11D48',
    softBg: 'rgba(251, 113, 133, 0.14)',
    textClass: 'text-rose-700 dark:text-rose-300',
    ringClass: 'ring-rose-500/40',
  },
  violet: {
    label: 'Violeta',
    hex: '#A78BFA',
    hexDark: '#A78BFA',
    hexLight: '#7C3AED',
    softBg: 'rgba(167, 139, 250, 0.14)',
    textClass: 'text-violet-700 dark:text-violet-300',
    ringClass: 'ring-violet-500/40',
  },
  orange: {
    label: 'Naranja',
    hex: '#FB923C',
    hexDark: '#FB923C',
    hexLight: '#EA580C',
    softBg: 'rgba(251, 146, 60, 0.14)',
    textClass: 'text-orange-700 dark:text-orange-300',
    ringClass: 'ring-orange-500/40',
  },
};

export const LEVEL_NAMES = [
  'Explorador',
  'Curioso',
  'Analista',
  'Constructor',
  'Product Builder',
  'Estratega',
] as const;

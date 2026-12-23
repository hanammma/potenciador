import confetti from 'canvas-confetti';
import {
  LEVEL_NAMES,
  ProjectItem,
  ResourceKind,
  SkillNode,
} from '../types/roadmap';

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getLocalDateStr(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateStr(d);
}

export function validateHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/^https?:\/\/.+$/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function detectResourceKind(url: string): ResourceKind {
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    if (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtu.be' ||
      host === 'm.youtube.com'
    ) {
      return 'youtube';
    }
    return 'web';
  } catch {
    return /youtu\.?be/i.test(url) ? 'youtube' : 'web';
  }
}

export function deriveTitleFromUrl(url: string): string {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, '');
    const pathPart = parsed.pathname.split('/').filter(Boolean).slice(-1)[0];
    if (host.includes('youtube') || host === 'youtu.be') {
      return 'Video de YouTube';
    }
    return pathPart ? `${host} — ${decodeURIComponent(pathPart).slice(0, 40)}` : host;
  } catch {
    return 'Recurso de estudio';
  }
}

export function isNodeUnlocked(node: SkillNode, branchNodes: SkillNode[]): boolean {
  const sorted = [...branchNodes].sort((a, b) => a.order - b.order);
  const idx = sorted.findIndex((n) => n.id === node.id);
  if (idx <= 0) return true;
  return sorted[idx - 1].status === 'Completado';
}

export function computeXP(nodes: SkillNode[], projects: ProjectItem[]): {
  totalXP: number;
  nodeXP: number;
  starXP: number;
  projectXP: number;
  completedNodes: number;
  totalStars: number;
  completedProjects: number;
} {
  const completedNodes = nodes.filter((n) => n.status === 'Completado').length;
  const totalStars = nodes.reduce((sum, n) => sum + Math.max(0, Math.min(5, n.stars)), 0);
  const completedProjects = projects.filter(
    (p) => p.status === 'Terminado' || p.status === 'Publicado'
  ).length;

  const nodeXP = completedNodes * 20;
  const starXP = totalStars * 5;
  const projectXP = completedProjects * 30;
  const totalXP = nodeXP + starXP + projectXP;

  return {
    totalXP,
    nodeXP,
    starXP,
    projectXP,
    completedNodes,
    totalStars,
    completedProjects,
  };
}

export function computeLevelInfo(xp: number): {
  levelNumber: number;
  levelName: string;
  xpInLevel: number;
  xpForNextLevel: number;
  progressPercent: number;
} {
  const levelIndex = Math.floor(xp / 100);
  const levelNumber = levelIndex + 1;
  const levelName = LEVEL_NAMES[Math.min(levelIndex, LEVEL_NAMES.length - 1)];
  const xpInLevel = xp % 100;
  return {
    levelNumber,
    levelName,
    xpInLevel,
    xpForNextLevel: 100,
    progressPercent: xpInLevel,
  };
}

export function getMotivationalMessage(params: {
  totalXP: number;
  completedNodes: number;
  totalNodes: number;
  streakCount: number;
  studiedToday: boolean;
  completedProjects: number;
}): string {
  const { totalXP, completedNodes, totalNodes, streakCount, studiedToday, completedProjects } = params;
  const ratio = totalNodes > 0 ? completedNodes / totalNodes : 0;

  if (completedProjects >= 3) {
    return 'Tu portafolio ya tiene peso real para entrevistas de producto.';
  }
  if (ratio >= 0.75) {
    return 'Estás en la recta final hacia tus prácticas en producto.';
  }
  if (studiedToday && streakCount >= 5) {
    return `${streakCount} días seguidos construyendo criterio técnico y de producto.`;
  }
  if (studiedToday) {
    return 'Sesión registrada hoy. La constancia compone resultados visibles.';
  }
  if (totalXP >= 300) {
    return 'Buen ritmo: convierte lo aprendido en un caso concreto de proyecto.';
  }
  if (completedNodes >= 1) {
    return 'Cada habilidad dominada desbloquea el siguiente tramo del camino.';
  }
  return 'Un paso claro hoy acerca tu primera práctica en producto.';
}

export function triggerStarConfetti(): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  confetti({
    particleCount: 42,
    spread: 68,
    origin: { y: 0.72 },
    shapes: ['star'],
    colors: ['#FBBF24', '#FDE68A', '#22D3EE', '#34D399', '#A78BFA'],
    scalar: 1.05,
    disableForReducedMotion: true,
  });
}

export function formatMinutesToHours(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h} h` : `${h} h ${rem} m`;
}

export function formatSecondsHMS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export function formatSecondsCompact(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  if (s < 60) return `${s}s`;
  const totalMins = Math.floor(s / 60);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs === 0) return `${mins}m`;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

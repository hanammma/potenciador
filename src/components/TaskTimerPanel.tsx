import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Globe,
  Pause,
  Play,
  Square,
  Timer,
  X,
  Youtube,
} from 'lucide-react';
import {
  ActiveTaskTimer,
  BRANCH_PALETTE,
  Branch,
  MIN_SKILL_SECONDS,
  SkillNode,
  StudyResource,
} from '../types/roadmap';
import { formatSecondsCompact, formatSecondsHMS } from '../utils/gamification';

interface ActiveTimerBannerProps {
  activeTimer: ActiveTaskTimer;
  branches: Branch[];
  nodes: SkillNode[];
  resources: StudyResource[];
  onPause: () => void;
  onResume: () => void;
  onFinish: (markResourceWatched: boolean) => void;
  onCancel: () => void;
}

export function ActiveTimerBanner({
  activeTimer,
  branches,
  nodes,
  resources,
  onPause,
  onResume,
  onFinish,
  onCancel,
}: ActiveTimerBannerProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmFinishResource, setConfirmFinishResource] = useState(false);

  useEffect(() => {
    if (activeTimer.startedAtMs === null) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [activeTimer.startedAtMs]);

  useEffect(() => {
    setConfirmFinishResource(false);
  }, [activeTimer.nodeId, activeTimer.resourceId]);

  const liveDelta =
    activeTimer.startedAtMs !== null
      ? Math.max(0, Math.floor((nowMs - activeTimer.startedAtMs) / 1000))
      : 0;
  const elapsedSeconds = activeTimer.accumulatedSeconds + liveDelta;
  const isPaused = activeTimer.startedAtMs === null;

  const node = nodes.find((n) => n.id === activeTimer.nodeId);
  const branch = node ? branches.find((b) => b.id === node.branchId) : undefined;
  const palette = branch ? BRANCH_PALETTE[branch.color] : BRANCH_PALETTE.amber;
  const resource = activeTimer.resourceId
    ? resources.find((r) => r.id === activeTimer.resourceId)
    : undefined;

  const totalNodeSeconds = (node?.secondsSpent ?? 0) + elapsedSeconds;
  const pct = Math.min(100, Math.round((totalNodeSeconds / MIN_SKILL_SECONDS) * 100));

  const handleFinishClick = () => {
    if (resource && !resource.watched) {
      setConfirmFinishResource(true);
    } else {
      onFinish(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Cronómetro de tarea en curso"
      className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/90 backdrop-blur-md"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${palette.hex}22`, border: `1.5px solid ${palette.hex}` }}
          >
            <Timer className="w-4 h-4" style={{ color: palette.hex }} aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="truncate font-medium">{node?.name ?? 'Habilidad'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num shrink-0">
                {formatSecondsCompact(totalNodeSeconds)} / 6h ({pct}%)
              </span>
            </div>
            <p className="text-sm font-semibold truncate">
              {activeTimer.taskLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5 shrink-0">
          <div className="px-3 py-1.5 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] font-mono-num text-base sm:text-lg font-bold tracking-tight">
            {formatSecondsHMS(elapsedSeconds)}
          </div>

          {confirmFinishResource && resource ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onFinish(true)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Finalizar y marcar visto</span>
              </button>
              <button
                type="button"
                onClick={() => onFinish(false)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                Solo guardar tiempo
              </button>
              <button
                type="button"
                onClick={() => setConfirmFinishResource(false)}
                className="min-h-[40px] px-2.5 text-xs text-[var(--text-muted)] cursor-pointer"
              >
                Volver
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {isPaused ? (
                <button
                  type="button"
                  onClick={onResume}
                  className="min-h-[42px] px-3.5 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>Reanudar</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onPause}
                  className="min-h-[42px] px-3.5 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pausar</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleFinishClick}
                className="min-h-[42px] px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>Finalizar</span>
              </button>

              <button
                type="button"
                onClick={onCancel}
                aria-label="Descartar sesión del cronómetro"
                title="Descartar sin guardar"
                className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface TaskTimerSetupModalProps {
  isOpen: boolean;
  branches: Branch[];
  nodes: SkillNode[];
  resources: StudyResource[];
  initialNodeId?: string | null;
  onClose: () => void;
  onStart: (nodeId: string, taskLabel: string, resourceId: string | null) => void;
}

export function TaskTimerSetupModal({
  isOpen,
  branches,
  nodes,
  resources,
  initialNodeId,
  onClose,
  onStart,
}: TaskTimerSetupModalProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string>('');
  const [selectedResourceId, setSelectedResourceId] = useState<string | null>(null);
  const [customTask, setCustomTask] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const defaultNodeId =
      initialNodeId && nodes.some((n) => n.id === initialNodeId)
        ? initialNodeId
        : nodes[0]?.id ?? '';
    setSelectedNodeId(defaultNodeId);
    setSelectedResourceId(null);
    setCustomTask('');
  }, [isOpen, initialNodeId, nodes]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const branchMap = new Map(branches.map((b) => [b.id, b]));
  const effectiveNodeId = nodes.some((n) => n.id === selectedNodeId)
    ? selectedNodeId
    : nodes[0]?.id ?? '';
  const selectedNode = nodes.find((n) => n.id === effectiveNodeId);
  const nodeResources = resources.filter(
    (r) => r.nodeId === effectiveNodeId && !r.watched
  );

  const progressPct = selectedNode
    ? Math.min(100, Math.round(((selectedNode.secondsSpent ?? 0) / MIN_SKILL_SECONDS) * 100))
    : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNode) return;
    const chosenResource = selectedResourceId
      ? nodeResources.find((r) => r.id === selectedResourceId)
      : null;
    const label = chosenResource
      ? chosenResource.title
      : customTask.trim() || `Estudio de ${selectedNode.name}`;
    onStart(selectedNode.id, label, chosenResource ? chosenResource.id : null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="timer-modal-title"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
      />

      <div className="relative z-10 w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
        <div className="px-5 sm:px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Timer className="w-5 h-5 text-amber-500 dark:text-amber-400" aria-hidden="true" />
            <h2 id="timer-modal-title" className="font-display text-lg font-bold">
              ¿Qué tarea harás ahora?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar cronómetro"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {nodes.length === 0 ? (
          <div className="p-6 text-center space-y-3">
            <p className="text-sm text-[var(--text-muted)]">
              Primero crea al menos un grupo y una habilidad en el <strong>Mapa</strong> o en{' '}
              <strong>Base de Datos</strong> para cronometrar tus sesiones de estudio.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-amber-500 text-slate-950 text-sm font-semibold cursor-pointer"
            >
              Entendido
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto safe-bottom">
            {/* Step 1: Select Skill */}
            <div className="space-y-2">
              <label
                htmlFor="timer-skill-select"
                className="block text-xs font-medium text-[var(--text-muted)]"
              >
                1. Elige la habilidad (mínimo 6 horas por habilidad)
              </label>
              <select
                id="timer-skill-select"
                value={effectiveNodeId}
                onChange={(e) => {
                  setSelectedNodeId(e.target.value);
                  setSelectedResourceId(null);
                }}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                {nodes.map((n) => {
                  const branch = branchMap.get(n.branchId);
                  return (
                    <option key={n.id} value={n.id}>
                      {branch ? `${branch.name} — ` : ''}
                      {n.name} ({formatSecondsCompact(n.secondsSpent ?? 0)} / 6h)
                    </option>
                  );
                })}
              </select>

              {selectedNode && (
                <div className="space-y-1 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-muted)] flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      Progreso mínimo de 6 horas
                    </span>
                    <span className="font-mono-num font-semibold">
                      {formatSecondsCompact(selectedNode.secondsSpent ?? 0)} / 6h ({progressPct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        progressPct >= 100 ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Choose Pending Video/Resource OR Custom Task */}
            <div className="space-y-2.5">
              <span className="block text-xs font-medium text-[var(--text-muted)]">
                2. Selecciona un recurso pendiente o describe tu tarea
              </span>

              {nodeResources.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {nodeResources.map((res) => {
                    const selected = selectedResourceId === res.id;
                    return (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() =>
                          setSelectedResourceId(selected ? null : res.id)
                        }
                        className={`w-full min-h-[44px] px-3 py-2 rounded-xl border text-left text-sm flex items-center gap-2.5 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-amber-500/15 border-amber-400 text-[var(--text-primary)]'
                            : 'bg-[var(--bg-sky)] border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        {res.kind === 'youtube' ? (
                          <Youtube className="w-4 h-4 text-rose-500 shrink-0" aria-hidden="true" />
                        ) : (
                          <Globe className="w-4 h-4 text-cyan-500 shrink-0" aria-hidden="true" />
                        )}
                        <span className="flex-1 truncate font-medium">{res.title}</span>
                        {selected && (
                          <Check className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedResourceId === null && (
                <input
                  type="text"
                  maxLength={120}
                  value={customTask}
                  onChange={(e) => setCustomTask(e.target.value)}
                  placeholder="Ej. Ver clase 2 o practicar ejercicios (opcional)"
                  aria-label="Descripción de la tarea"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[46px] px-6 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Empezar</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

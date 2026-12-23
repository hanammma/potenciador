import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FolderGit2,
  Globe,
  Lock,
  Plus,
  Star,
  Timer,
  Trash2,
  X,
  Youtube,
} from 'lucide-react';
import {
  BRANCH_PALETTE,
  Branch,
  MIN_SKILL_SECONDS,
  NodeStatus,
  ProjectItem,
  SkillNode,
  StudyResource,
} from '../types/roadmap';
import { formatSecondsCompact, isNodeUnlocked } from '../utils/gamification';

interface NodeDetailSheetProps {
  node: SkillNode | null;
  branch: Branch | null;
  branchNodes: SkillNode[];
  resources: StudyResource[];
  branchProjects: ProjectItem[];
  onClose: () => void;
  onUpdateStatus: (nodeId: string, status: NodeStatus) => void;
  onToggleStar: (nodeId: string, starValue: number) => void;
  onUpdateNotes: (nodeId: string, notes: string) => void;
  onRenameNode: (nodeId: string, name: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onAddResource: (nodeId: string, url: string, title?: string) => { ok: boolean; error?: string };
  onToggleResourceWatched: (resourceId: string) => void;
  onDeleteResource: (resourceId: string) => void;
  onStartTimer: (nodeId: string, taskLabel: string, resourceId?: string | null) => void;
  onAddSkillSeconds: (nodeId: string, deltaSeconds: number) => void;
}

const STATUS_OPTIONS: NodeStatus[] = ['Pendiente', 'En curso', 'Completado'];

export function NodeDetailSheet({
  node,
  branch,
  branchNodes,
  resources,
  branchProjects,
  onClose,
  onUpdateStatus,
  onToggleStar,
  onUpdateNotes,
  onRenameNode,
  onDeleteNode,
  onAddResource,
  onToggleResourceWatched,
  onDeleteResource,
  onStartTimer,
  onAddSkillSeconds,
}: NodeDetailSheetProps) {
  const [notesDraft, setNotesDraft] = useState('');
  const [nameDraft, setNameDraft] = useState('');
  const [editingName, setEditingName] = useState(false);

  const [resourceUrl, setResourceUrl] = useState('');
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceError, setResourceError] = useState<string | null>(null);
  const [showWatched, setShowWatched] = useState(false);

  useEffect(() => {
    if (node) {
      setNotesDraft(node.notes);
      setNameDraft(node.name);
      setEditingName(false);
      setResourceUrl('');
      setResourceTitle('');
      setResourceError(null);
    }
  }, [node?.id]);

  useEffect(() => {
    if (!node) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [node, onClose]);

  if (!node || !branch) return null;

  const palette = BRANCH_PALETTE[branch.color];
  const unlocked = isNodeUnlocked(node, branchNodes);
  const sortedBranchNodes = [...branchNodes].sort((a, b) => a.order - b.order);
  const idx = sortedBranchNodes.findIndex((n) => n.id === node.id);
  const previousNode = idx > 0 ? sortedBranchNodes[idx - 1] : null;

  const nodeResources = resources.filter((r) => r.nodeId === node.id);
  const pendingResources = nodeResources.filter((r) => !r.watched);
  const watchedResources = nodeResources.filter((r) => r.watched);

  const handleSaveNotes = () => {
    if (notesDraft !== node.notes) {
      onUpdateNotes(node.id, notesDraft);
    }
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (trimmed) {
      onRenameNode(node.id, trimmed);
    }
    setEditingName(false);
  };

  const handleResourceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setResourceError(null);
    const res = onAddResource(node.id, resourceUrl, resourceTitle);
    if (!res.ok) {
      setResourceError(res.error ?? 'URL no válida');
      return;
    }
    setResourceUrl('');
    setResourceTitle('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="node-sheet-title"
    >
      {/* Backdrop */}
      <div
        onClick={() => {
          handleSaveNotes();
          onClose();
        }}
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
      />

      {/* Bottom Sheet Panel */}
      <div className="relative z-10 w-full max-w-2xl max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-2xl overflow-hidden">
        {/* Drag Handle */}
        <div className="pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-400/40" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="px-5 sm:px-6 pt-2 pb-4 border-b border-[var(--border-hairline)] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-1">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: palette.hex }}
              />
              <span>{branch.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">Nivel {idx + 1}</span>
            </div>

            {editingName ? (
              <form onSubmit={handleRenameSubmit} className="flex items-center gap-2 mt-1">
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="flex-1 min-h-[40px] px-3 py-1 rounded-lg bg-[var(--bg-sky)] border border-[var(--border-hairline)] font-display text-lg font-bold"
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-3 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  Guardar
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setEditingName(true)}
                title="Toca para renombrar esta habilidad"
                className="text-left group cursor-pointer"
              >
                <h2
                  id="node-sheet-title"
                  className="font-display text-xl sm:text-2xl font-bold leading-snug group-hover:underline"
                >
                  {node.name}
                </h2>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              handleSaveNotes();
              onClose();
            }}
            aria-label="Cerrar panel de habilidad"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6 safe-bottom">
          {/* Locked Notice */}
          {!unlocked && previousNode && (
            <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-start gap-3 text-sm">
              <Lock className="w-4 h-4 text-[var(--text-muted)] mt-0.5 shrink-0" aria-hidden="true" />
              <p className="text-[var(--text-muted)]">
                Bloqueado. Completa primero{' '}
                <strong className="text-[var(--text-primary)] font-semibold">
                  {previousNode.name}
                </strong>{' '}
                en esta rama para desbloquear su estado y estrellas.
              </p>
            </div>
          )}

          {/* Status & Mastery Stars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <span className="block text-xs font-medium text-[var(--text-muted)]">
                Estado del nodo
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)]">
                {STATUS_OPTIONS.map((statusOption) => {
                  const active = node.status === statusOption;
                  return (
                    <button
                      key={statusOption}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onUpdateStatus(node.id, statusOption)}
                      className={`min-h-[44px] px-2 rounded-lg text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        !unlocked
                          ? 'opacity-45 cursor-not-allowed text-[var(--text-muted)]'
                          : active
                            ? 'bg-amber-500 text-slate-950 shadow-sm cursor-pointer'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer'
                      }`}
                    >
                      {statusOption}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--text-muted)]">
                  Dominio (toca la misma para quitar)
                </span>
                <span className="font-mono-num text-[var(--text-primary)] font-semibold">
                  {node.stars}/5
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 p-1 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)]">
                {[1, 2, 3, 4, 5].map((starNum) => {
                  const filled = starNum <= node.stars;
                  return (
                    <button
                      key={starNum}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onToggleStar(node.id, starNum)}
                      aria-label={`${starNum} ${starNum === 1 ? 'estrella' : 'estrellas'}${
                        node.stars === starNum ? ' (tocar para quitar)' : ''
                      }`}
                      className={`min-h-[44px] flex-1 rounded-lg flex items-center justify-center transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        !unlocked
                          ? 'opacity-40 cursor-not-allowed'
                          : 'hover:scale-110 active:scale-95 cursor-pointer'
                      }`}
                    >
                      <Star
                        className={`w-5 h-5 ${
                          filled
                            ? 'text-amber-500 dark:text-amber-400 fill-amber-500 dark:fill-amber-400'
                            : 'text-slate-400/50 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 6-Hour Minimum Study Tracker & Stopwatch Trigger */}
          {(() => {
            const secs = node.secondsSpent ?? 0;
            const pct = Math.min(100, Math.round((secs / MIN_SKILL_SECONDS) * 100));
            return (
              <div className="p-4 rounded-2xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Tiempo dedicado (mínimo 6 horas por habilidad)</span>
                    </div>
                    <p className="font-mono-num text-sm font-bold">
                      {formatSecondsCompact(secs)} / 6h ({pct}%)
                      {pct >= 100 ? ' — Mínimo cumplido' : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onStartTimer(node.id, `Estudio de ${node.name}`, null);
                      onClose();
                    }}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Timer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Cronometrar</span>
                  </button>
                </div>

                <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      pct >= 100 ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[var(--text-muted)]">Registrar manual:</span>
                  <button
                    type="button"
                    onClick={() => onAddSkillSeconds(node.id, 1800)}
                    className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-hairline)] font-mono-num hover:bg-[var(--bg-elevated)] cursor-pointer"
                  >
                    +30m
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddSkillSeconds(node.id, 3600)}
                    className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-hairline)] font-mono-num hover:bg-[var(--bg-elevated)] cursor-pointer"
                  >
                    +1h
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Notes */}
          <div className="space-y-2">
            <label
              htmlFor="node-notes-input"
              className="block text-xs font-medium text-[var(--text-muted)]"
            >
              Notas de lo aprendido
            </label>
            <textarea
              id="node-notes-input"
              rows={3}
              maxLength={4000}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              onBlur={handleSaveNotes}
              placeholder="Anota conceptos clave, comandos, dudas o métricas..."
              className="w-full p-3.5 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-amber-400 resize-y"
            />
          </div>

          {/* Resources ("Por revisar") */}
          <div className="space-y-3 pt-1 border-t border-[var(--border-hairline)]">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                Por revisar ({pendingResources.length})
              </h3>
            </div>

            {/* Add Resource Form */}
            <form onSubmit={handleResourceSubmit} className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  required
                  value={resourceUrl}
                  onChange={(e) => setResourceUrl(e.target.value)}
                  placeholder="Pega un link (https://youtube.com/... o web)"
                  aria-label="URL del recurso de estudio"
                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <input
                  type="text"
                  maxLength={160}
                  value={resourceTitle}
                  onChange={(e) => setResourceTitle(e.target.value)}
                  placeholder="Título opcional"
                  aria-label="Título opcional del recurso"
                  className="sm:w-44 min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Agregar</span>
                </button>
              </div>
              {resourceError && (
                <p className="text-xs text-rose-500 font-medium">{resourceError}</p>
              )}
            </form>

            {/* Pending Resources List */}
            {pendingResources.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)] py-1">
                No tienes enlaces pendientes en este tema.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sky)]">
                {pendingResources.map((res) => (
                  <li key={res.id} className="flex items-center gap-2 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => onToggleResourceWatched(res.id)}
                      aria-label={`Marcar "${res.title}" como visto`}
                      className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center border border-[var(--border-hairline)] hover:border-emerald-500 hover:bg-emerald-500/10 transition-colors shrink-0 cursor-pointer"
                    >
                      <Check className="w-4 h-4 text-[var(--text-muted)]" />
                    </button>

                    <a
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-w-0 flex items-center gap-2.5 py-2 text-sm hover:underline"
                    >
                      {res.kind === 'youtube' ? (
                        <Youtube className="w-4 h-4 text-rose-500 shrink-0" aria-hidden="true" />
                      ) : (
                        <Globe className="w-4 h-4 text-cyan-500 shrink-0" aria-hidden="true" />
                      )}
                      <span className="truncate font-medium">{res.title}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        onStartTimer(node.id, res.title, res.id);
                        onClose();
                      }}
                      title="Empezar cronómetro para este recurso"
                      aria-label={`Cronometrar "${res.title}"`}
                      className="min-h-[40px] px-2.5 rounded-lg flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 transition-colors shrink-0 cursor-pointer"
                    >
                      <Timer className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Cronometrar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteResource(res.id)}
                      aria-label={`Quitar "${res.title}"`}
                      className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 transition-colors shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {/* Collapsible Watched Resources ("Ya vistos") */}
            {watchedResources.length > 0 && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowWatched((v) => !v)}
                  className="min-h-[40px] flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showWatched ? (
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>Ya vistos ({watchedResources.length})</span>
                </button>

                {showWatched && (
                  <ul className="mt-2 divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-sky)]/60">
                    {watchedResources.map((res) => (
                      <li key={res.id} className="flex items-center gap-2 px-3 py-2 opacity-75">
                        <button
                          type="button"
                          onClick={() => onToggleResourceWatched(res.id)}
                          aria-label={`Desmarcar "${res.title}" como visto`}
                          className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 shrink-0 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>

                        <a
                          href={res.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 min-w-0 flex items-center gap-2.5 py-2 text-sm line-through text-[var(--text-muted)] hover:underline"
                        >
                          {res.kind === 'youtube' ? (
                            <Youtube className="w-4 h-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
                          )}
                          <span className="truncate">{res.title}</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => onDeleteResource(res.id)}
                          aria-label={`Quitar "${res.title}"`}
                          className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 shrink-0 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Projects in this Branch */}
          <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
            <h3 className="font-display text-base font-bold">
              Proyectos de {branch.name}
            </h3>
            {branchProjects.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">
                Aún no hay proyectos asociados a esta rama.
              </p>
            ) : (
              <ul className="space-y-2">
                {branchProjects.map((proj) => (
                  <li
                    key={proj.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FolderGit2 className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                      <span className="font-medium truncate">{proj.title}</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-xs text-[var(--text-muted)] shrink-0">
                      <span>{proj.status}</span>
                      {proj.githubUrl && (
                        <a
                          href={proj.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Abrir repositorio de ${proj.title}`}
                          className="text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                        >
                          <span>GitHub</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Delete Node Action */}
          <div className="pt-2 border-t border-[var(--border-hairline)] flex justify-end">
            <button
              type="button"
              onClick={() => {
                onDeleteNode(node.id);
                onClose();
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Eliminar habilidad</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

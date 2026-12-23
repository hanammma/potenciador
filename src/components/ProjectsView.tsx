import { useState } from 'react';
import {
  Clock,
  ExternalLink,
  FolderGit2,
  Plus,
  X,
} from 'lucide-react';
import {
  BRANCH_PALETTE,
  Branch,
  ProjectItem,
  ProjectStatus,
} from '../types/roadmap';
import { formatMinutesToHours, validateHttpUrl } from '../utils/gamification';

interface ProjectsViewProps {
  projects: ProjectItem[];
  branches: Branch[];
  onAddProject: (
    title: string,
    branchId: string,
    githubUrl: string,
    status: ProjectStatus
  ) => { ok: boolean; error?: string };
  onUpdateProject: (
    projectId: string,
    patch: Partial<Pick<ProjectItem, 'title' | 'branchId' | 'githubUrl' | 'status' | 'minutesSpent'>>
  ) => void;
  onLogMinutes: (projectId: string, deltaMinutes: number) => void;
  onDeleteProject: (projectId: string) => void;
}

const PROJECT_STATUSES: ProjectStatus[] = ['Idea', 'En curso', 'Terminado', 'Publicado'];

export function ProjectsView({
  projects,
  branches,
  onAddProject,
  onUpdateProject,
  onLogMinutes,
  onDeleteProject,
}: ProjectsViewProps) {
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'Todos'>('Todos');
  const [branchFilter, setBranchFilter] = useState<string>('Todas');

  const [title, setTitle] = useState('');
  const [branchId, setBranchId] = useState(branches[0]?.id ?? '');
  const [githubUrl, setGithubUrl] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('Idea');
  const [formError, setFormError] = useState<string | null>(null);

  const [editingGithubId, setEditingGithubId] = useState<string | null>(null);
  const [githubDraft, setGithubDraft] = useState('');
  const [githubEditError, setGithubEditError] = useState<string | null>(null);

  const branchMap = new Map(branches.map((b) => [b.id, b]));

  const filtered = projects.filter((p) => {
    if (statusFilter !== 'Todos' && p.status !== statusFilter) return false;
    if (branchFilter !== 'Todas' && p.branchId !== branchFilter) return false;
    return true;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const chosenBranch = branchId || branches[0]?.id;
    if (!chosenBranch) {
      setFormError('Primero crea una rama en el Mapa.');
      return;
    }
    const res = onAddProject(title, chosenBranch, githubUrl, status);
    if (!res.ok) {
      setFormError(res.error ?? 'Error al agregar proyecto');
      return;
    }
    setTitle('');
    setGithubUrl('');
    setStatus('Idea');
  };

  const handleSaveGithub = (e: React.FormEvent, projId: string) => {
    e.preventDefault();
    setGithubEditError(null);
    const trimmed = githubDraft.trim();
    if (trimmed && !validateHttpUrl(trimmed)) {
      setGithubEditError('Debe iniciar con http:// o https://');
      return;
    }
    onUpdateProject(projId, { githubUrl: trimmed });
    setEditingGithubId(null);
  };

  const finishedCount = projects.filter(
    (p) => p.status === 'Terminado' || p.status === 'Publicado'
  ).length;
  const totalMinutes = projects.reduce((acc, p) => acc + p.minutesSpent, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-28 md:pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Proyectos de Portafolio
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Cada proyecto terminado o publicado suma +30 XP y fortalece tu postulación a prácticas o Upwork.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-[var(--text-muted)] font-mono-num shrink-0">
          <span>{finishedCount}/{projects.length} completados</span>
          <span aria-hidden="true">·</span>
          <span>{formatMinutesToHours(totalMinutes)} invertidas</span>
        </div>
      </div>

      {/* Add Project Form */}
      <form
        onSubmit={handleSubmit}
        className="surface-card rounded-2xl p-4 sm:p-5 space-y-3"
      >
        <h2 className="font-display text-base font-semibold">Nuevo proyecto</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <input
            type="text"
            required
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título del proyecto (ej. Análisis de cohortes en SQL)"
            aria-label="Título del proyecto"
            className="lg:col-span-4 min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
          />

          <select
            value={branchId || branches[0]?.id || ''}
            onChange={(e) => setBranchId(e.target.value)}
            aria-label="Rama asociada"
            className="lg:col-span-3 min-h-[44px] px-3 py-2 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            {branches.length === 0 ? (
              <option value="">Crea primero una rama en el Mapa</option>
            ) : (
              branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))
            )}
          </select>

          <input
            type="url"
            value={githubUrl}
            onChange={(e) => setGithubUrl(e.target.value)}
            placeholder="Link GitHub opcional (https://...)"
            aria-label="Link de GitHub opcional"
            className="lg:col-span-3 min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
          />

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ProjectStatus)}
            aria-label="Estado inicial"
            className="lg:col-span-2 min-h-[44px] px-3 py-2 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {formError ? (
            <p className="text-xs text-rose-500 font-medium">{formError}</p>
          ) : (
            <span />
          )}
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Agregar proyecto</span>
          </button>
        </div>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-x-auto max-w-full">
          {(['Todos', ...PROJECT_STATUSES] as const).map((s) => {
            const active = statusFilter === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>

        <select
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          aria-label="Filtrar por rama"
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm"
        >
          <option value="Todas">Todas las ramas</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      {/* Projects List */}
      {filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-8 text-center text-sm text-[var(--text-muted)]">
          No hay proyectos que coincidan con este filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((proj) => {
            const branch = branchMap.get(proj.branchId);
            const palette = branch ? BRANCH_PALETTE[branch.color] : BRANCH_PALETTE.cyan;
            const isDone = proj.status === 'Terminado' || proj.status === 'Publicado';

            return (
              <article
                key={proj.id}
                className="surface-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-1">
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: palette.hex }}
                        />
                        <span className="truncate">{branch?.name ?? 'Sin rama'}</span>
                        {isDone && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num text-emerald-600 dark:text-emerald-400 font-semibold">
                              +30 XP
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-lg font-bold leading-snug">
                        {proj.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteProject(proj.id)}
                      aria-label={`Eliminar proyecto ${proj.title}`}
                      className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* GitHub Link Row */}
                  {editingGithubId === proj.id ? (
                    <form
                      onSubmit={(e) => handleSaveGithub(e, proj.id)}
                      className="space-y-1.5"
                    >
                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={githubDraft}
                          onChange={(e) => setGithubDraft(e.target.value)}
                          placeholder="https://github.com/usuario/repo"
                          className="flex-1 min-h-[40px] px-3 py-1 rounded-lg bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-xs"
                        />
                        <button
                          type="submit"
                          className="min-h-[40px] px-3 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold cursor-pointer"
                        >
                          Guardar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingGithubId(null)}
                          className="min-h-[40px] px-2 text-xs text-[var(--text-muted)] cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                      {githubEditError && (
                        <p className="text-xs text-rose-500">{githubEditError}</p>
                      )}
                    </form>
                  ) : (
                    <div className="flex items-center gap-3 text-xs">
                      {proj.githubUrl ? (
                        <a
                          href={proj.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 hover:underline font-medium"
                        >
                          <FolderGit2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Repositorio GitHub</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-[var(--text-muted)]">Sin link de GitHub</span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGithubId(proj.id);
                          setGithubDraft(proj.githubUrl);
                          setGithubEditError(null);
                        }}
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] underline cursor-pointer"
                      >
                        {proj.githubUrl ? 'Editar link' : 'Añadir link'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Bottom Bar: Status Selector & Time Tracking */}
                <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    <span className="font-mono-num text-xs font-medium">
                      {formatMinutesToHours(proj.minutesSpent)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onLogMinutes(proj.id, 30)}
                        className="min-h-[34px] px-2 rounded-lg border border-[var(--border-hairline)] text-[11px] font-mono-num hover:bg-[var(--bg-elevated)] cursor-pointer"
                      >
                        +30m
                      </button>
                      <button
                        type="button"
                        onClick={() => onLogMinutes(proj.id, 60)}
                        className="min-h-[34px] px-2 rounded-lg border border-[var(--border-hairline)] text-[11px] font-mono-num hover:bg-[var(--bg-elevated)] cursor-pointer"
                      >
                        +1h
                      </button>
                    </div>
                  </div>

                  <select
                    value={proj.status}
                    onChange={(e) =>
                      onUpdateProject(proj.id, { status: e.target.value as ProjectStatus })
                    }
                    aria-label={`Estado de ${proj.title}`}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-xs font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400"
                  >
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

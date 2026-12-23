import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  Lock,
  Plus,
  Search,
  Timer,
  Trash2,
  Upload,
  X,
  Youtube,
} from 'lucide-react';
import {
  BRANCH_PALETTE,
  Branch,
  BranchColor,
  MIN_SKILL_SECONDS,
  NodeStatus,
  SkillNode,
  StudyResource,
} from '../types/roadmap';
import { CsvImportSummary } from '../utils/csvSync';
import { formatSecondsCompact, isNodeUnlocked } from '../utils/gamification';

interface DatabaseViewProps {
  branches: Branch[];
  nodes: SkillNode[];
  resources: StudyResource[];
  onAddRow: (params: {
    branchId: string | 'NEW';
    newBranchName?: string;
    newBranchColor?: BranchColor;
    skillName: string;
    resourceUrl?: string;
    resourceTitle?: string;
    status: NodeStatus;
  }) => { ok: boolean; error?: string };
  onUpdateNodeStatus: (nodeId: string, status: NodeStatus) => void;
  onAddResource: (nodeId: string, url: string, title?: string) => { ok: boolean; error?: string };
  onDeleteNode: (nodeId: string) => void;
  onOpenNodeInSheet: (nodeId: string) => void;
  onOpenTimerForNode: (nodeId: string) => void;
  onExportCsv: () => { rowCount: number };
  onImportCsv: (csvText: string) => CsvImportSummary;
}

const COLOR_OPTIONS: BranchColor[] = ['cyan', 'amber', 'emerald', 'rose', 'violet', 'orange'];
const STATUS_OPTIONS: NodeStatus[] = ['Pendiente', 'En curso', 'Completado'];

export function DatabaseView({
  branches,
  nodes,
  resources,
  onAddRow,
  onUpdateNodeStatus,
  onAddResource,
  onDeleteNode,
  onOpenNodeInSheet,
  onOpenTimerForNode,
  onExportCsv,
  onImportCsv,
}: DatabaseViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Add Row state
  const [branchChoice, setBranchChoice] = useState<string>(branches[0]?.id ?? 'NEW');
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchColor, setNewBranchColor] = useState<BranchColor>('cyan');
  const [skillName, setSkillName] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [resourceTitle, setResourceTitle] = useState('');
  const [status, setStatus] = useState<NodeStatus>('Pendiente');
  const [formError, setFormError] = useState<string | null>(null);

  // Quick inline resource attach
  const [addingResNodeId, setAddingResNodeId] = useState<string | null>(null);
  const [inlineResUrl, setInlineResUrl] = useState('');
  const [inlineResError, setInlineResError] = useState<string | null>(null);

  // CSV feedback & file input ref
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [csvNotice, setCsvNotice] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const sortedBranches = [...branches].sort((a, b) => a.order - b.order);
  const branchMap = new Map(branches.map((b) => [b.id, b]));
  const effectiveBranchChoice =
    branches.length === 0
      ? 'NEW'
      : branchChoice === 'NEW' || branches.some((b) => b.id === branchChoice)
        ? branchChoice
        : sortedBranches[0].id;

  const rows = [...nodes]
    .sort((a, b) => {
      const ba = branchMap.get(a.branchId)?.order ?? 999;
      const bb = branchMap.get(b.branchId)?.order ?? 999;
      if (ba !== bb) return ba - bb;
      return a.order - b.order;
    })
    .filter((node) => {
      const branch = branchMap.get(node.branchId);
      if (groupFilter !== 'ALL' && node.branchId !== groupFilter) return false;
      if (statusFilter !== 'ALL' && node.status !== statusFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const nodeRes = resources.filter((r) => r.nodeId === node.id);
        const matchesSkill = node.name.toLowerCase().includes(q);
        const matchesBranch = branch?.name.toLowerCase().includes(q) ?? false;
        const matchesRes = nodeRes.some(
          (r) => r.title.toLowerCase().includes(q) || r.url.toLowerCase().includes(q)
        );
        return matchesSkill || matchesBranch || matchesRes;
      }
      return true;
    });

  const handleAddRowSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const chosen = effectiveBranchChoice;
    const res = onAddRow({
      branchId: chosen,
      newBranchName,
      newBranchColor,
      skillName,
      resourceUrl,
      resourceTitle,
      status,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Error al agregar fila');
      return;
    }
    setSkillName('');
    setResourceUrl('');
    setResourceTitle('');
    setNewBranchName('');
    setStatus('Pendiente');
  };

  const handleInlineResSubmit = (e: React.FormEvent, nodeId: string) => {
    e.preventDefault();
    setInlineResError(null);
    const res = onAddResource(nodeId, inlineResUrl);
    if (!res.ok) {
      setInlineResError(res.error ?? 'Enlace inválido');
      return;
    }
    setInlineResUrl('');
    setAddingResNodeId(null);
  };

  const handleExportClick = () => {
    const { rowCount } = onExportCsv();
    setCsvNotice({
      tone: 'success',
      message:
        rowCount === 0
          ? 'Plantilla CSV descargada con la columna enlace_recurso lista para llenar.'
          : `CSV exportado correctamente (${rowCount} ${rowCount === 1 ? 'registro' : 'registros'}).`,
    });
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const summary = onImportCsv(text);
      if (!summary.ok) {
        setCsvNotice({
          tone: 'error',
          message: summary.error ?? 'No se pudo importar el archivo CSV.',
        });
        return;
      }

      const addedLabel = summary.added === 1 ? 'agregado' : 'agregados';
      const updatedLabel = summary.updated === 1 ? 'actualizado' : 'actualizados';
      const skippedPart =
        summary.skipped > 0
          ? ` (${summary.skipped} ${summary.skipped === 1 ? 'fila omitida' : 'filas omitidas'})`
          : '';

      setCsvNotice({
        tone: 'success',
        message: `Importación lista en localStorage: ${summary.added} ${addedLabel} y ${summary.updated} ${updatedLabel}${skippedPart}.`,
      });
    } catch {
      setCsvNotice({
        tone: 'error',
        message: 'No se pudo leer el archivo seleccionado. Verifica que sea un .csv válido.',
      });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-28 md:pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Base de Datos de Aprendizaje
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Guardado 100% local en tu navegador. Usa <strong className="font-semibold text-[var(--text-primary)]">enlace_recurso</strong> como llave única al importar o exportar CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <span className="font-mono-num text-xs text-[var(--text-muted)] mr-1">
            {rows.length} de {nodes.length} registros
          </span>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleImportFileChange(e)}
            className="hidden"
            aria-label="Seleccionar archivo CSV para importar"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
            <span>Importar CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportClick}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* CSV Import / Export Feedback Banner */}
      {csvNotice && (
        <div
          role={csvNotice.tone === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`rounded-xl px-4 py-3 border text-sm flex items-center justify-between gap-3 ${
            csvNotice.tone === 'success'
              ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-500/12 border-rose-500/35 text-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {csvNotice.tone === 'success' && (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span className="font-medium">{csvNotice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setCsvNotice(null)}
            aria-label="Cerrar aviso"
            className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center opacity-75 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Add Row Form ("Agregar fila") */}
      <form
        onSubmit={handleAddRowSubmit}
        className="surface-card rounded-2xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold">
            Agregar fila (sincroniza con el Mapa)
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-start">
          {/* Grupo Selector */}
          <div className="lg:col-span-3 space-y-2">
            <label
              htmlFor="db-group-select"
              className="block text-xs font-medium text-[var(--text-muted)]"
            >
              Grupo (rama)
            </label>
            <select
              id="db-group-select"
              value={effectiveBranchChoice}
              onChange={(e) => setBranchChoice(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              {sortedBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
              <option value="NEW">+ Crear nuevo grupo…</option>
            </select>
          </div>

          {/* Habilidad */}
          <div className="lg:col-span-3 space-y-2">
            <label
              htmlFor="db-skill-input"
              className="block text-xs font-medium text-[var(--text-muted)]"
            >
              Habilidad (nodo)
            </label>
            <input
              id="db-skill-input"
              type="text"
              required
              maxLength={100}
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="Ej. Excel 3: Dashboards"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>

          {/* Recurso */}
          <div className="lg:col-span-4 space-y-2">
            <label
              htmlFor="db-resource-input"
              className="block text-xs font-medium text-[var(--text-muted)]"
            >
              Recurso (link opcional http/https)
            </label>
            <input
              id="db-resource-input"
              type="url"
              value={resourceUrl}
              onChange={(e) => setResourceUrl(e.target.value)}
              placeholder="https://youtube.com/... o artículo web"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>

          {/* Estado */}
          <div className="lg:col-span-2 space-y-2">
            <label
              htmlFor="db-status-select"
              className="block text-xs font-medium text-[var(--text-muted)]"
            >
              Estado
            </label>
            <select
              id="db-status-select"
              value={status}
              onChange={(e) => setStatus(e.target.value as NodeStatus)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Extra Fields when creating new group */}
        {effectiveBranchChoice === 'NEW' && (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-3 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] items-center">
            <div className="sm:col-span-6">
              <input
                type="text"
                required
                maxLength={80}
                value={newBranchName}
                onChange={(e) => setNewBranchName(e.target.value)}
                placeholder="Nombre del nuevo grupo (ej. MICROSOFT)"
                aria-label="Nombre del nuevo grupo"
                className="w-full min-h-[42px] px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm"
              />
            </div>
            <div className="sm:col-span-6 flex items-center gap-2 flex-wrap">
              <span className="text-xs text-[var(--text-muted)]">Color:</span>
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewBranchColor(c)}
                  aria-label={`Color ${BRANCH_PALETTE[c].label}`}
                  className={`w-7 h-7 rounded-full cursor-pointer ${
                    newBranchColor === c ? 'ring-2 ring-amber-400 ring-offset-1' : 'opacity-75'
                  }`}
                  style={{ backgroundColor: BRANCH_PALETTE[c].hex }}
                />
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          {formError ? (
            <p className="text-xs text-rose-500 font-medium">{formError}</p>
          ) : (
            <span className="text-xs text-[var(--text-muted)]">
              Se añadirá como siguiente nivel de la rama seleccionada.
            </span>
          )}
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Agregar fila</span>
          </button>
        </div>
      </form>

      {/* Search & Filter Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por grupo, habilidad o recurso..."
            aria-label="Buscar en la base de datos"
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>

        <select
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value)}
          aria-label="Filtrar por grupo"
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm"
        >
          <option value="ALL">Todos los grupos</option>
          {sortedBranches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filtrar por estado"
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm"
        >
          <option value="ALL">Todos los estados</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Data Table */}
      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[720px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/55 text-xs font-semibold text-[var(--text-muted)]">
                <th className="py-3 px-4">Grupo</th>
                <th className="py-3 px-4">Habilidad</th>
                <th className="py-3 px-4">Recurso</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center text-[var(--text-muted)]">
                    No hay registros que coincidan con tu búsqueda.
                  </td>
                </tr>
              ) : (
                rows.map((node) => {
                  const branch = branchMap.get(node.branchId);
                  const palette = branch ? BRANCH_PALETTE[branch.color] : BRANCH_PALETTE.cyan;
                  const branchNodes = nodes.filter((n) => n.branchId === node.branchId);
                  const unlocked = isNodeUnlocked(node, branchNodes);
                  const nodeResources = resources.filter((r) => r.nodeId === node.id);

                  return (
                    <tr
                      key={node.id}
                      className="hover:bg-[var(--bg-elevated)]/35 transition-colors"
                    >
                      {/* Grupo */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: palette.hex }}
                          />
                          <span className="font-medium">{branch?.name ?? 'Sin grupo'}</span>
                        </div>
                      </td>

                      {/* Habilidad + Progreso 6h */}
                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <button
                            type="button"
                            onClick={() => onOpenNodeInSheet(node.id)}
                            className="text-left font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded cursor-pointer"
                          >
                            {node.name}
                          </button>
                          <div className="flex items-center gap-2 text-[11px] font-mono-num text-[var(--text-muted)]">
                            <span>
                              {formatSecondsCompact(node.secondsSpent ?? 0)} / 6h
                              {(node.secondsSpent ?? 0) >= MIN_SKILL_SECONDS ? ' ✓' : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => onOpenTimerForNode(node.id)}
                              title="Iniciar cronómetro para esta habilidad"
                              className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                            >
                              <Timer className="w-3 h-3" aria-hidden="true" />
                              <span>Cronometrar</span>
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* Recurso */}
                      <td className="py-3 px-4">
                        <div className="space-y-1.5">
                          {nodeResources.length > 0 ? (
                            <div className="flex flex-col gap-1">
                              {nodeResources.slice(0, 2).map((res) => (
                                <a
                                  key={res.id}
                                  href={res.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`inline-flex items-center gap-1.5 text-xs hover:underline max-w-[260px] ${
                                    res.watched
                                      ? 'line-through text-[var(--text-muted)]'
                                      : 'text-amber-600 dark:text-amber-400'
                                  }`}
                                >
                                  {res.kind === 'youtube' ? (
                                    <Youtube className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  ) : (
                                    <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  )}
                                  <span className="truncate">{res.title}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                                </a>
                              ))}
                              {nodeResources.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => onOpenNodeInSheet(node.id)}
                                  className="text-left text-[11px] text-[var(--text-muted)] hover:underline cursor-pointer"
                                >
                                  +{nodeResources.length - 2} más…
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-[var(--text-muted)]">Sin enlaces</span>
                          )}

                          {addingResNodeId === node.id ? (
                            <form
                              onSubmit={(e) => handleInlineResSubmit(e, node.id)}
                              className="space-y-1 pt-1"
                            >
                              <div className="flex gap-1.5">
                                <input
                                  type="url"
                                  required
                                  value={inlineResUrl}
                                  onChange={(e) => setInlineResUrl(e.target.value)}
                                  placeholder="https://..."
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-xs w-44"
                                />
                                <button
                                  type="submit"
                                  className="min-h-[34px] px-2.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold cursor-pointer"
                                >
                                  Ok
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAddingResNodeId(null)}
                                  className="min-h-[34px] px-2 text-xs text-[var(--text-muted)] cursor-pointer"
                                >
                                  ×
                                </button>
                              </div>
                              {inlineResError && (
                                <p className="text-[11px] text-rose-500">{inlineResError}</p>
                              )}
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setAddingResNodeId(node.id);
                                setInlineResUrl('');
                                setInlineResError(null);
                              }}
                              className="block text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] underline cursor-pointer"
                            >
                              + Añadir recurso
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Estado */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {!unlocked ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Bloqueado</span>
                          </span>
                        ) : (
                          <select
                            value={node.status}
                            onChange={(e) =>
                              onUpdateNodeStatus(node.id, e.target.value as NodeStatus)
                            }
                            aria-label={`Estado de ${node.name}`}
                            className="min-h-[38px] px-2.5 py-1 rounded-lg bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-xs font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400"
                          >
                            {STATUS_OPTIONS.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>

                      {/* Acciones */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenNodeInSheet(node.id)}
                            className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                          >
                            Detalle
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteNode(node.id)}
                            aria-label={`Eliminar habilidad ${node.name}`}
                            className="min-h-[36px] min-w-[36px] rounded-lg inline-flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

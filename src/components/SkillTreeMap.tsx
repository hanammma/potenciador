import { useState } from 'react';
import {
  Check,
  Compass,
  Lock,
  Minus,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  BRANCH_PALETTE,
  Branch,
  BranchColor,
  MIN_SKILL_SECONDS,
  SkillNode,
  StudyResource,
} from '../types/roadmap';
import { formatSecondsCompact, isNodeUnlocked } from '../utils/gamification';

interface SkillTreeMapProps {
  branches: Branch[];
  nodes: SkillNode[];
  resources: StudyResource[];
  onSelectNode: (nodeId: string) => void;
  onAddBranch: (name: string, color: BranchColor) => Branch | null;
  onUpdateBranch: (branchId: string, patch: Partial<Pick<Branch, 'name' | 'color'>>) => void;
  onDeleteBranch: (branchId: string) => void;
  onAddNode: (branchId: string, name: string) => SkillNode | null;
  onResetAll: () => void;
}

const COLOR_OPTIONS: BranchColor[] = ['cyan', 'amber', 'emerald', 'rose', 'violet', 'orange'];

const COL_W = 204;
const COL_GAP = 28;
const PAD_X = 36;
const BRANCH_HEADER_Y = 24;
const BRANCH_HEADER_H = 84;
const NODE_START_Y = 148;
const NODE_ROW_H = 158;

export function SkillTreeMap({
  branches,
  nodes,
  resources,
  onSelectNode,
  onAddBranch,
  onUpdateBranch,
  onDeleteBranch,
  onAddNode,
  onResetAll,
}: SkillTreeMapProps) {
  const [showNewBranch, setShowNewBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchColor, setNewBranchColor] = useState<BranchColor>('cyan');

  const [addingNodeBranchId, setAddingNodeBranchId] = useState<string | null>(null);
  const [newNodeName, setNewNodeName] = useState('');

  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editBranchName, setEditBranchName] = useState('');
  const [editBranchColor, setEditBranchColor] = useState<BranchColor>('cyan');

  const [hoveredBranchId, setHoveredBranchId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [confirmReset, setConfirmReset] = useState(false);

  const sortedBranches = [...branches].sort((a, b) => a.order - b.order);

  const handleCreateBranch = (e: React.FormEvent) => {
    e.preventDefault();
    const created = onAddBranch(newBranchName, newBranchColor);
    if (created) {
      setNewBranchName('');
      setShowNewBranch(false);
    }
  };

  const handleCreateNode = (e: React.FormEvent, branchId: string) => {
    e.preventDefault();
    const created = onAddNode(branchId, newNodeName);
    if (created) {
      setNewNodeName('');
      setAddingNodeBranchId(null);
    }
  };

  const startEditBranch = (branch: Branch) => {
    setEditingBranchId(branch.id);
    setEditBranchName(branch.name);
    setEditBranchColor(branch.color);
  };

  const saveEditBranch = (e: React.FormEvent, branchId: string) => {
    e.preventDefault();
    if (!editBranchName.trim()) return;
    onUpdateBranch(branchId, { name: editBranchName.trim(), color: editBranchColor });
    setEditingBranchId(null);
  };

  // Compute deterministic coordinates for Top-Down Converging Branches
  const branchNodesMap = new Map<string, SkillNode[]>();
  let maxDepth = 0;
  for (const b of sortedBranches) {
    const bNodes = nodes
      .filter((n) => n.branchId === b.id)
      .sort((a, bNode) => a.order - bNode.order);
    branchNodesMap.set(b.id, bNodes);
    if (bNodes.length > maxDepth) maxDepth = bNodes.length;
  }

  const totalColsWidth =
    sortedBranches.length * COL_W + Math.max(0, sortedBranches.length - 1) * COL_GAP;
  const canvasW = Math.max(760, PAD_X * 2 + totalColsWidth);
  const startXOffset = (canvasW - totalColsWidth) / 2;

  // Extra space below the deepest column's "+ Nivel" button before converging
  const convergeStartY = NODE_START_Y + Math.max(1, maxDepth) * NODE_ROW_H + 84;
  const goalCenterX = canvasW / 2;
  const goalCenterY = convergeStartY + 104;
  const canvasH = goalCenterY + 104;

  const totalCompleted = nodes.filter((n) => n.status === 'Completado').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-28 md:pb-12">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Mapa de Habilidades
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Ramas de colores que nacen arriba y convergen abajo en Prácticas en producto.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Interactive Zoom Controls */}
          {sortedBranches.length > 0 && (
            <div className="flex items-center rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-0.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
                aria-label="Alejar mapa"
                className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                title="Restablecer zoom al 100%"
                className="min-h-[38px] px-2 text-xs font-mono-num text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
                aria-label="Acercar mapa"
                className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Reset All (2-step inline confirmation) */}
          {(sortedBranches.length > 0 || nodes.length > 0) &&
            (confirmReset ? (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-rose-500/10 border border-rose-500/30">
                <span className="text-xs font-medium text-rose-600 dark:text-rose-300 px-1">
                  ¿Vaciar todo?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onResetAll();
                    setConfirmReset(false);
                  }}
                  className="min-h-[34px] px-2.5 rounded-lg bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Sí
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[34px] px-2 text-xs text-[var(--text-muted)] cursor-pointer"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-muted)] hover:text-rose-500 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Limpiar todo</span>
              </button>
            ))}

          <button
            type="button"
            onClick={() => setShowNewBranch((v) => !v)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Nuevo grupo / rama</span>
          </button>
        </div>
      </div>

      {/* Create New Branch Panel */}
      {showNewBranch && (
        <form
          onSubmit={handleCreateBranch}
          className="surface-card rounded-2xl p-4 sm:p-5 mb-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold">
              Crear nuevo grupo de habilidades
            </h2>
            <button
              type="button"
              onClick={() => setShowNewBranch(false)}
              aria-label="Cerrar formulario de nuevo grupo"
              className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
            <div className="sm:col-span-6 space-y-1.5">
              <label
                htmlFor="new-branch-name"
                className="block text-xs font-medium text-[var(--text-muted)]"
              >
                Nombre del grupo (ej. MICROSOFT, SQL, UX/UI)
              </label>
              <input
                id="new-branch-name"
                type="text"
                required
                maxLength={80}
                value={newBranchName}
                onChange={(e) => setNewBranchName(e.target.value)}
                placeholder="Ej. MICROSOFT"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            <div className="sm:col-span-4 space-y-1.5">
              <span className="block text-xs font-medium text-[var(--text-muted)]">
                Color de la rama
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {COLOR_OPTIONS.map((c) => {
                  const palette = BRANCH_PALETTE[c];
                  const selected = newBranchColor === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewBranchColor(c)}
                      aria-label={`Color ${palette.label}`}
                      aria-pressed={selected}
                      className={`w-9 h-9 rounded-full flex items-center justify-center transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        selected ? 'scale-110 ring-2 ring-offset-2 ring-amber-400' : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: palette.hex }}
                    >
                      {selected && <Check className="w-4 h-4 text-slate-950" strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                Crear rama
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Interactive Top-Down Converging Skill Tree Canvas */}
      {sortedBranches.length === 0 ? (
        <div className="surface-card rounded-3xl p-8 sm:p-12 text-center space-y-6">
          <div className="mx-auto w-14 h-14 rounded-full bg-amber-500/15 border-2 border-amber-400 flex items-center justify-center shadow-[0_0_24px_rgba(251,191,36,0.25)]">
            <Compass className="w-7 h-7 text-amber-500 dark:text-amber-300" aria-hidden="true" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="font-display text-2xl font-bold">
              Tu mapa está limpio y listo para ti
            </h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Crea tus propios grupos arriba (como <strong>MICROSOFT</strong>,{' '}
              <strong>Datos</strong> o <strong>UX/UI</strong>) y ve agregando niveles que
              descienden hasta unirse en <strong>Prácticas en producto</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowNewBranch(true)}
              className="min-h-[48px] px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Crear mi primera rama</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/45 overflow-auto max-h-[74vh] shadow-inner">
          <div
            className="mx-auto"
            style={{
              width: canvasW * zoom,
              height: canvasH * zoom,
            }}
          >
            <div
              className="relative"
              style={{
                width: canvasW,
                height: canvasH,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }}
            >
              {/* Background SVG Tree Paths & Bottom Convergence Curves */}
              <svg
                width={canvasW}
                height={canvasH}
                className="absolute inset-0 pointer-events-none"
                aria-hidden="true"
              >
                <defs>
                  <radialGradient id="goalGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#FBBF24" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Subtle glow behind bottom goal node */}
                <circle cx={goalCenterX} cy={goalCenterY} r={88} fill="url(#goalGlow)" />

                {sortedBranches.map((branch, colIdx) => {
                  const palette = BRANCH_PALETTE[branch.color];
                  const colCenterX = startXOffset + colIdx * (COL_W + COL_GAP) + COL_W / 2;
                  const bNodes = branchNodesMap.get(branch.id) ?? [];
                  const isHovered = hoveredBranchId === branch.id;
                  const branchAllCompleted =
                    bNodes.length > 0 && bNodes.every((n) => n.status === 'Completado');

                  const headerBottomY = BRANCH_HEADER_Y + BRANCH_HEADER_H;
                  const addBtnTopY = NODE_START_Y + bNodes.length * NODE_ROW_H;
                  const convergeFromY = addBtnTopY + 46;
                  const goalTopY = goalCenterY - 40;
                  const midY1 = convergeFromY + (goalTopY - convergeFromY) * 0.56;
                  const midY2 = convergeFromY + (goalTopY - convergeFromY) * 0.36;

                  return (
                    <g key={branch.id}>
                      {/* Header to first node OR straight down to addBtn */}
                      {bNodes.length > 0 ? (
                        <line
                          x1={colCenterX}
                          y1={headerBottomY}
                          x2={colCenterX}
                          y2={NODE_START_Y + 2}
                          stroke={palette.hex}
                          strokeWidth={isHovered ? 3.5 : 2.5}
                          opacity={isHovered ? 1 : 0.78}
                        />
                      ) : (
                        <line
                          x1={colCenterX}
                          y1={headerBottomY}
                          x2={colCenterX}
                          y2={addBtnTopY}
                          stroke={palette.hex}
                          strokeWidth={2}
                          strokeDasharray="5 5"
                          opacity={0.45}
                        />
                      )}

                      {/* Node-to-Node Vertical Illuminated Connectors */}
                      {bNodes.map((node, i) => {
                        const yStart = NODE_START_Y + i * NODE_ROW_H + 56;
                        const isLast = i === bNodes.length - 1;
                        const yEnd = isLast
                          ? addBtnTopY
                          : NODE_START_Y + (i + 1) * NODE_ROW_H;
                        const lit = node.status === 'Completado';

                        return (
                          <line
                            key={node.id}
                            x1={colCenterX}
                            y1={yStart}
                            x2={colCenterX}
                            y2={yEnd}
                            stroke={palette.hex}
                            strokeWidth={lit ? (isHovered ? 5 : 4) : isHovered ? 3 : 2}
                            strokeDasharray={lit ? undefined : '5 5'}
                            opacity={lit ? 1 : isHovered ? 0.8 : 0.4}
                            style={
                              lit
                                ? { filter: `drop-shadow(0 0 6px ${palette.hex}88)` }
                                : undefined
                            }
                          />
                        );
                      })}

                      {/* Smooth Cubic Bezier Convergence Curve to "Prácticas en producto" */}
                      <path
                        d={`M ${colCenterX} ${convergeFromY} C ${colCenterX} ${midY1}, ${goalCenterX} ${midY2}, ${goalCenterX} ${goalTopY}`}
                        fill="none"
                        stroke={palette.hex}
                        strokeWidth={branchAllCompleted || isHovered ? 4 : 2.5}
                        strokeDasharray={branchAllCompleted ? undefined : '6 6'}
                        opacity={branchAllCompleted || isHovered ? 0.95 : 0.55}
                        style={
                          branchAllCompleted || isHovered
                            ? { filter: `drop-shadow(0 0 8px ${palette.hex}80)` }
                            : undefined
                        }
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Branch Columns Overlay */}
              {sortedBranches.map((branch, colIdx) => {
                const palette = BRANCH_PALETTE[branch.color];
                const colLeft = startXOffset + colIdx * (COL_W + COL_GAP);
                const bNodes = branchNodesMap.get(branch.id) ?? [];
                const completedCount = bNodes.filter((n) => n.status === 'Completado').length;
                const isEditing = editingBranchId === branch.id;
                const addBtnTopY = NODE_START_Y + bNodes.length * NODE_ROW_H;

                return (
                  <div
                    key={branch.id}
                    onMouseEnter={() => setHoveredBranchId(branch.id)}
                    onMouseLeave={() => setHoveredBranchId(null)}
                    style={{
                      position: 'absolute',
                      left: colLeft,
                      top: 0,
                      width: COL_W,
                    }}
                  >
                    {/* Top Origin Star Cap */}
                    <div
                      aria-hidden="true"
                      className="mx-auto w-3 h-3 rounded-full mt-2 mb-1"
                      style={{
                        backgroundColor: palette.hex,
                        boxShadow: `0 0 12px ${palette.hex}`,
                      }}
                    />

                    {/* Branch Header Card */}
                    <div
                      className="surface-card rounded-2xl px-3 py-2.5 flex flex-col justify-between transition-shadow"
                      style={{
                        height: BRANCH_HEADER_H,
                        borderColor:
                          hoveredBranchId === branch.id ? palette.hex : 'var(--border-hairline)',
                      }}
                    >
                      {isEditing ? (
                        <form
                          onSubmit={(e) => saveEditBranch(e, branch.id)}
                          className="space-y-1.5"
                        >
                          <input
                            type="text"
                            required
                            maxLength={80}
                            value={editBranchName}
                            onChange={(e) => setEditBranchName(e.target.value)}
                            aria-label="Editar nombre del grupo"
                            className="w-full px-2 py-1 rounded-lg bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-xs font-semibold"
                          />
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1">
                              {COLOR_OPTIONS.map((c) => (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => setEditBranchColor(c)}
                                  aria-label={`Color ${BRANCH_PALETTE[c].label}`}
                                  className={`w-4 h-4 rounded-full cursor-pointer ${
                                    editBranchColor === c ? 'ring-2 ring-amber-400' : 'opacity-70'
                                  }`}
                                  style={{ backgroundColor: BRANCH_PALETTE[c].hex }}
                                />
                              ))}
                            </div>
                            <button
                              type="submit"
                              className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[11px] font-semibold cursor-pointer"
                            >
                              Ok
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="flex items-start justify-between gap-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                aria-hidden="true"
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: palette.hex }}
                              />
                              <h3 className="font-display text-sm font-bold truncate">
                                {branch.name}
                              </h3>
                            </div>
                            <div className="flex items-center shrink-0">
                              <button
                                type="button"
                                onClick={() => startEditBranch(branch)}
                                aria-label={`Editar grupo ${branch.name}`}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteBranch(branch.id)}
                                aria-label={`Eliminar grupo ${branch.name}`}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] font-mono-num">
                            <span>
                              {completedCount}/{bNodes.length} completadas
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Vertical Stack of Skill Nodes */}
                    {bNodes.map((node, index) => {
                      const unlocked = isNodeUnlocked(node, bNodes);
                      const isCompleted = node.status === 'Completado';
                      const isInProgress = node.status === 'En curso';
                      const pendingResources = resources.filter(
                        (r) => r.nodeId === node.id && !r.watched
                      ).length;

                      return (
                        <div
                          key={node.id}
                          style={{
                            position: 'absolute',
                            top: NODE_START_Y + index * NODE_ROW_H,
                            left: 0,
                            right: 0,
                          }}
                          className="flex flex-col items-center px-2"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectNode(node.id)}
                            aria-label={`${node.name}, rama ${branch.name}, estado: ${
                              unlocked ? node.status : 'Bloqueado'
                            }, ${node.stars} de 5 estrellas${
                              pendingResources > 0
                                ? `, ${pendingResources} recursos por revisar`
                                : ''
                            }`}
                            className={`group relative flex flex-col items-center w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-2xl py-0.5 transition-opacity cursor-pointer ${
                              unlocked ? 'opacity-100' : 'opacity-45'
                            }`}
                          >
                            <div className="relative w-14 h-14 flex items-center justify-center">
                              {unlocked && isInProgress && (
                                <span
                                  aria-hidden="true"
                                  className="absolute inset-0 rounded-full animate-node-pulse"
                                  style={{
                                    border: `2.5px solid ${palette.hex}`,
                                  }}
                                />
                              )}

                              <div
                                className="w-13 h-13 rounded-full flex items-center justify-center transition-transform group-hover:scale-105 group-active:scale-95"
                                style={{
                                  backgroundColor: isCompleted ? palette.hex : 'var(--bg-sky)',
                                  border: !unlocked
                                    ? '2px dashed var(--border-hairline)'
                                    : `2.5px solid ${palette.hex}`,
                                  boxShadow: isCompleted
                                    ? `0 0 18px ${palette.hex}66`
                                    : 'none',
                                }}
                              >
                                {!unlocked ? (
                                  <Lock
                                    className="w-4 h-4 text-[var(--text-muted)]"
                                    aria-hidden="true"
                                  />
                                ) : isCompleted ? (
                                  <Star
                                    className="w-5 h-5 text-slate-950 fill-slate-950"
                                    aria-hidden="true"
                                  />
                                ) : isInProgress ? (
                                  <span
                                    className="w-3.5 h-3.5 rounded-full"
                                    style={{ backgroundColor: palette.hex }}
                                  />
                                ) : (
                                  <span className="font-mono-num text-xs font-semibold text-[var(--text-muted)]">
                                    {index + 1}
                                  </span>
                                )}
                              </div>

                              {pendingResources > 0 && (
                                <span
                                  title={`${pendingResources} recursos por revisar`}
                                  className="absolute -top-1 -right-2 px-1.5 py-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[10px] font-mono-num font-semibold text-[var(--text-primary)] flex items-center gap-0.5 shadow-sm"
                                >
                                  <Play className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                                  {pendingResources}
                                </span>
                              )}
                            </div>

                            <span className="mt-1.5 text-xs font-medium text-center leading-snug line-clamp-2 min-h-[2.3em]">
                              {node.name}
                            </span>

                            <div className="mt-0.5 flex items-center gap-0.5" aria-hidden="true">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className={`w-3 h-3 ${
                                    s <= node.stars
                                      ? 'text-amber-500 dark:text-amber-400 fill-amber-500 dark:fill-amber-400'
                                      : 'text-slate-400/35 dark:text-slate-600/60'
                                  }`}
                                />
                              ))}
                            </div>

                            {/* 6-Hour Minimum Progress */}
                            {(() => {
                              const secs = node.secondsSpent ?? 0;
                              const pct = Math.min(100, Math.round((secs / MIN_SKILL_SECONDS) * 100));
                              return (
                                <div className="mt-1 w-24 space-y-0.5">
                                  <div className="h-1 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                                    <div
                                      className="h-full rounded-full transition-all"
                                      style={{
                                        width: `${pct}%`,
                                        backgroundColor: pct >= 100 ? '#10B981' : palette.hex,
                                      }}
                                    />
                                  </div>
                                  <p className="font-mono-num text-[10px] text-[var(--text-muted)] text-center">
                                    {formatSecondsCompact(secs)} / 6h{pct >= 100 ? ' ✓' : ''}
                                  </p>
                                </div>
                              );
                            })()}
                          </button>
                        </div>
                      );
                    })}

                    {/* Interactive "+ Nivel" Trigger / Inline Form at End of Branch */}
                    <div
                      style={{
                        position: 'absolute',
                        top: addBtnTopY,
                        left: 0,
                        right: 0,
                      }}
                      className="flex justify-center"
                    >
                      {addingNodeBranchId === branch.id ? (
                        <form
                          onSubmit={(e) => handleCreateNode(e, branch.id)}
                          className="w-full p-2 rounded-xl surface-card shadow-lg space-y-1.5 z-20"
                        >
                          <input
                            type="text"
                            required
                            autoFocus
                            maxLength={100}
                            value={newNodeName}
                            onChange={(e) => setNewNodeName(e.target.value)}
                            placeholder="Nombre del nivel..."
                            className="w-full min-h-[36px] px-2.5 py-1 rounded-lg bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
                          />
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setAddingNodeBranchId(null)}
                              className="px-2 py-1 text-[11px] text-[var(--text-muted)] cursor-pointer"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-semibold cursor-pointer"
                            >
                              Añadir
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingNodeBranchId(branch.id);
                            setNewNodeName('');
                          }}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                        >
                          <Plus className="w-3.5 h-3.5" style={{ color: palette.hex }} aria-hidden="true" />
                          <span>Agregar nivel</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Bottom Converging Goal Hub: "Prácticas en producto" */}
              <div
                style={{
                  position: 'absolute',
                  left: goalCenterX,
                  top: goalCenterY - 40,
                  transform: 'translateX(-50%)',
                }}
                className="flex flex-col items-center text-center z-10"
              >
                <div className="w-16 h-16 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center shadow-[0_0_28px_rgba(251,191,36,0.4)]">
                  <Compass
                    className="w-7 h-7 text-amber-500 dark:text-amber-300"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-2.5 surface-card rounded-2xl px-5 py-2.5 shadow-lg">
                  <h2 className="font-display text-base sm:text-lg font-bold text-amber-600 dark:text-amber-300 whitespace-nowrap">
                    Prácticas en producto
                  </h2>
                  <p className="font-mono-num text-[11px] text-[var(--text-muted)]">
                    {totalCompleted}/{nodes.length} habilidades completadas
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

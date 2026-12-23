import {
  Branch,
  BranchColor,
  NodeStatus,
  ProjectItem,
  ProjectStatus,
  RoadmapState,
  SkillNode,
  StudyResource,
} from '../types/roadmap';
import {
  deriveTitleFromUrl,
  detectResourceKind,
  generateId,
  getLocalDateStr,
  triggerStarConfetti,
  validateHttpUrl,
} from './gamification';

export const CSV_HEADERS = [
  'enlace_recurso',
  'tipo_registro',
  'titulo_recurso',
  'grupo_rama',
  'color_rama',
  'habilidad',
  'nivel',
  'estado',
  'estrellas',
  'segundos_estudiados',
  'notas',
  'visto',
  'fecha',
] as const;

const VALID_COLORS: BranchColor[] = ['cyan', 'amber', 'emerald', 'rose', 'violet', 'orange'];
const NODE_KEY_PREFIX = 'local://habilidad/';
const PROJECT_KEY_PREFIX = 'local://proyecto/';

export interface CsvImportSummary {
  ok: boolean;
  added: number;
  updated: number;
  skipped: number;
  error?: string;
}

export interface CsvImportResult {
  nextState: RoadmapState;
  summary: CsvImportSummary;
  celebrate: boolean;
}

function escapeCsvField(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function normalizeHeader(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function normalizePrimaryKey(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const origin = parsed.origin.toLowerCase();
      const path = parsed.pathname.replace(/\/+$/, '');
      return `${origin}${path}${parsed.search}${parsed.hash}`;
    } catch {
      return trimmed.replace(/\/+$/, '');
    }
  }
  return trimmed;
}

function detectDelimiter(text: string): ',' | ';' {
  let commas = 0;
  let semicolons = 0;
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes && (ch === '\n' || ch === '\r')) {
      break;
    }
    if (!inQuotes) {
      if (ch === ',') commas++;
      if (ch === ';') semicolons++;
    }
  }

  return semicolons > commas ? ';' : ',';
}

function parseCsvRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

function parseBranchColor(raw: string, fallbackIndex: number): BranchColor {
  const norm = raw.trim().toLowerCase();
  if (VALID_COLORS.includes(norm as BranchColor)) {
    return norm as BranchColor;
  }
  const aliasMap: Record<string, BranchColor> = {
    cian: 'cyan',
    ambar: 'amber',
    ámbar: 'amber',
    verde: 'emerald',
    rosa: 'rose',
    violeta: 'violet',
    naranja: 'orange',
  };
  return aliasMap[norm] ?? VALID_COLORS[fallbackIndex % VALID_COLORS.length];
}

function parseNodeStatus(raw: string): NodeStatus | null {
  const norm = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (norm === 'completado' || norm === 'completada' || norm === 'done' || norm === 'hecho') {
    return 'Completado';
  }
  if (norm === 'en curso' || norm === 'en progreso' || norm === 'in progress') {
    return 'En curso';
  }
  if (norm === 'pendiente' || norm === 'pending' || norm === 'por hacer') {
    return 'Pendiente';
  }
  return null;
}

function parseProjectStatus(raw: string): ProjectStatus | null {
  const norm = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (norm === 'publicado' || norm === 'published') return 'Publicado';
  if (norm === 'terminado' || norm === 'completado' || norm === 'done') return 'Terminado';
  if (norm === 'en curso' || norm === 'en progreso') return 'En curso';
  if (norm === 'idea') return 'Idea';
  return null;
}

function parseBooleanWatched(raw: string): boolean | null {
  const norm = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!norm) return null;
  if (['si', 'true', '1', 'yes', 'x', 'visto', 'revisado'].includes(norm)) return true;
  if (['no', 'false', '0', 'pendiente'].includes(norm)) return false;
  return null;
}

function parseOptionalInt(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return Math.round(num);
}

/**
 * Generates an RFC 4180 CSV string with `enlace_recurso` as the first (primary key) column.
 * Includes all skills, resources, and projects saved in local state.
 */
export function exportRoadmapToCsv(state: RoadmapState): { csv: string; rowCount: number } {
  const branchMap = new Map(state.branches.map((b) => [b.id, b]));
  const sortedNodes = [...state.nodes].sort((a, b) => {
    const ba = branchMap.get(a.branchId)?.order ?? 999;
    const bb = branchMap.get(b.branchId)?.order ?? 999;
    if (ba !== bb) return ba - bb;
    return a.order - b.order;
  });

  const lines: string[] = [CSV_HEADERS.map(escapeCsvField).join(',')];
  let rowCount = 0;

  for (const node of sortedNodes) {
    const branch = branchMap.get(node.branchId);
    const nodeResources = state.resources.filter((r) => r.nodeId === node.id);

    if (nodeResources.length === 0) {
      lines.push(
        [
          `${NODE_KEY_PREFIX}${node.id}`,
          'habilidad',
          node.name,
          branch?.name ?? 'General',
          branch?.color ?? 'cyan',
          node.name,
          node.order + 1,
          node.status,
          node.stars,
          node.secondsSpent ?? 0,
          node.notes ?? '',
          'no',
          node.completedAt ?? '',
        ]
          .map(escapeCsvField)
          .join(',')
      );
      rowCount++;
      continue;
    }

    for (const res of nodeResources) {
      lines.push(
        [
          res.url,
          'habilidad',
          res.title,
          branch?.name ?? 'General',
          branch?.color ?? 'cyan',
          node.name,
          node.order + 1,
          node.status,
          node.stars,
          node.secondsSpent ?? 0,
          node.notes ?? '',
          res.watched ? 'si' : 'no',
          node.completedAt ?? '',
        ]
          .map(escapeCsvField)
          .join(',')
      );
      rowCount++;
    }
  }

  for (const project of state.projects) {
    const branch = branchMap.get(project.branchId);
    const key = project.githubUrl.trim()
      ? project.githubUrl.trim()
      : `${PROJECT_KEY_PREFIX}${project.id}`;

    lines.push(
      [
        key,
        'proyecto',
        project.title,
        branch?.name ?? 'General',
        branch?.color ?? 'cyan',
        project.title,
        '',
        project.status,
        '',
        Math.max(0, Math.round((project.minutesSpent ?? 0) * 60)),
        '',
        '',
        '',
      ]
        .map(escapeCsvField)
        .join(',')
    );
    rowCount++;
  }

  return { csv: lines.join('\r\n'), rowCount };
}

export function triggerCsvDownload(csv: string, filename?: string): void {
  const safeName = filename ?? `rumbo_producto_${getLocalDateStr()}.csv`;
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Merges a CSV file into the current RoadmapState using `enlace_recurso` as the primary key.
 * - Existing key -> updates that record.
 * - New key -> adds a new record (creating group/skill if needed).
 */
export function importCsvIntoRoadmapState(
  current: RoadmapState,
  csvText: string
): CsvImportResult {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) {
    return {
      nextState: current,
      celebrate: false,
      summary: {
        ok: false,
        added: 0,
        updated: 0,
        skipped: 0,
        error: 'El archivo CSV está vacío.',
      },
    };
  }

  const headerIndex = new Map<string, number>();
  rows[0].forEach((rawHeader, idx) => {
    const key = normalizeHeader(rawHeader);
    if (key && !headerIndex.has(key)) {
      headerIndex.set(key, idx);
    }
  });

  const getCol = (row: string[], ...aliases: string[]): { present: boolean; value: string } => {
    for (const alias of aliases) {
      const idx = headerIndex.get(alias);
      if (idx !== undefined) {
        return { present: true, value: (row[idx] ?? '').trim() };
      }
    }
    return { present: false, value: '' };
  };

  const hasPrimaryKey = headerIndex.has('enlace_recurso');
  if (!hasPrimaryKey) {
    return {
      nextState: current,
      celebrate: false,
      summary: {
        ok: false,
        added: 0,
        updated: 0,
        skipped: 0,
        error: 'No se encontró la columna obligatoria "enlace_recurso" en la primera fila del CSV.',
      },
    };
  }

  const nextBranches: Branch[] = current.branches.map((b) => ({ ...b }));
  const nextNodes: SkillNode[] = current.nodes.map((n) => ({ ...n }));
  const nextResources: StudyResource[] = current.resources.map((r) => ({ ...r }));
  const nextProjects: ProjectItem[] = current.projects.map((p) => ({ ...p }));

  const ensureBranch = (rawName: string, rawColor: string): Branch => {
    const cleanName = (rawName.trim() || 'General').slice(0, 80);
    const existing = nextBranches.find(
      (b) => b.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      if (rawColor.trim() && VALID_COLORS.includes(rawColor.trim().toLowerCase() as BranchColor)) {
        existing.color = rawColor.trim().toLowerCase() as BranchColor;
      }
      return existing;
    }
    const created: Branch = {
      id: generateId('branch'),
      name: cleanName,
      color: parseBranchColor(rawColor, nextBranches.length),
      order: nextBranches.length,
    };
    nextBranches.push(created);
    return created;
  };

  let added = 0;
  let updated = 0;
  let skipped = 0;
  let celebrate = false;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const pkRaw = getCol(row, 'enlace_recurso').value;
    const pkNorm = normalizePrimaryKey(pkRaw);

    if (!pkNorm) {
      skipped++;
      continue;
    }

    const tipoRaw = getCol(row, 'tipo_registro', 'tipo').value.toLowerCase();
    const tituloCol = getCol(row, 'titulo_recurso', 'titulo', 'title');
    const grupoCol = getCol(row, 'grupo_rama', 'grupo', 'rama', 'grupo_rama');
    const colorCol = getCol(row, 'color_rama', 'color');
    const habilidadCol = getCol(row, 'habilidad', 'nodo', 'skill');
    const nivelCol = getCol(row, 'nivel', 'orden', 'nivel_orden');
    const estadoCol = getCol(row, 'estado', 'status');
    const estrellasCol = getCol(row, 'estrellas', 'stars', 'dominio');
    const segundosCol = getCol(row, 'segundos_estudiados', 'segundos', 'tiempo_segundos');
    const notasCol = getCol(row, 'notas', 'notes', 'comentarios');
    const vistoCol = getCol(row, 'visto', 'watched', 'revisado');
    const fechaCol = getCol(row, 'fecha', 'date', 'completed_at');

    const isProjectRow =
      tipoRaw === 'proyecto' || pkRaw.startsWith(PROJECT_KEY_PREFIX);

    if (isProjectRow) {
      const existingProj = nextProjects.find(
        (p) =>
          (p.githubUrl && normalizePrimaryKey(p.githubUrl) === pkNorm) ||
          `${PROJECT_KEY_PREFIX}${p.id}` === pkRaw
      );

      const parsedStatus = parseProjectStatus(estadoCol.value);
      const parsedSeconds = parseOptionalInt(segundosCol.value);
      const validGithub = validateHttpUrl(pkRaw) ? pkRaw.slice(0, 1000) : '';
      const projTitle = (tituloCol.value || habilidadCol.value || 'Proyecto importado').slice(0, 140);

      if (existingProj) {
        if (tituloCol.value || habilidadCol.value) {
          existingProj.title = projTitle;
        }
        if (grupoCol.value) {
          existingProj.branchId = ensureBranch(grupoCol.value, colorCol.value).id;
        }
        if (parsedStatus) {
          if (
            (parsedStatus === 'Terminado' || parsedStatus === 'Publicado') &&
            existingProj.status !== 'Terminado' &&
            existingProj.status !== 'Publicado'
          ) {
            celebrate = true;
          }
          existingProj.status = parsedStatus;
        }
        if (parsedSeconds !== null && parsedSeconds >= 0) {
          existingProj.minutesSpent = Math.min(100000, Math.round(parsedSeconds / 60));
        }
        if (validGithub) {
          existingProj.githubUrl = validGithub;
        }
        updated++;
      } else {
        const branch = ensureBranch(grupoCol.value || 'General', colorCol.value);
        const status = parsedStatus ?? 'Idea';
        if (status === 'Terminado' || status === 'Publicado') {
          celebrate = true;
        }
        const customId = pkRaw.startsWith(PROJECT_KEY_PREFIX)
          ? pkRaw.slice(PROJECT_KEY_PREFIX.length).replace(/[^a-zA-Z0-9_-]/g, '') ||
            generateId('proj')
          : generateId('proj');
        nextProjects.unshift({
          id: customId,
          title: projTitle,
          branchId: branch.id,
          githubUrl: validGithub,
          status,
          minutesSpent:
            parsedSeconds !== null && parsedSeconds >= 0
              ? Math.min(100000, Math.round(parsedSeconds / 60))
              : 0,
        });
        added++;
      }
      continue;
    }

    // Skill / resource row
    const isSyntheticNodeKey = pkRaw.startsWith(NODE_KEY_PREFIX);
    const existingRes = !isSyntheticNodeKey
      ? nextResources.find((r) => normalizePrimaryKey(r.url) === pkNorm)
      : undefined;

    const existingNodeBySyntheticKey = isSyntheticNodeKey
      ? nextNodes.find((n) => n.id === pkRaw.slice(NODE_KEY_PREFIX.length))
      : undefined;

    const parsedStatus = parseNodeStatus(estadoCol.value);
    const parsedNivel = parseOptionalInt(nivelCol.value);
    const parsedStars = parseOptionalInt(estrellasCol.value);
    const parsedSeconds = parseOptionalInt(segundosCol.value);
    const parsedWatched = parseBooleanWatched(vistoCol.value);

    const applyNodeUpdates = (node: SkillNode) => {
      if (grupoCol.value) {
        const targetBranch = ensureBranch(grupoCol.value, colorCol.value);
        node.branchId = targetBranch.id;
      }
      if (habilidadCol.value) {
        node.name = habilidadCol.value.slice(0, 100);
      }
      if (parsedNivel !== null && parsedNivel >= 1) {
        node.order = parsedNivel - 1;
      }
      if (parsedStatus) {
        if (parsedStatus === 'Completado' && node.status !== 'Completado') {
          celebrate = true;
        }
        node.status = parsedStatus;
        if (parsedStatus === 'Completado' && !node.completedAt) {
          node.completedAt = fechaCol.value || new Date().toISOString();
        } else if (parsedStatus !== 'Completado' && !fechaCol.value) {
          node.completedAt = '';
        }
      }
      if (parsedStars !== null) {
        node.stars = Math.max(0, Math.min(5, parsedStars));
      }
      if (parsedSeconds !== null && parsedSeconds >= 0) {
        node.secondsSpent = Math.min(3600000, parsedSeconds);
      }
      if (notasCol.present) {
        node.notes = notasCol.value.slice(0, 4000);
      }
      if (fechaCol.present && fechaCol.value) {
        node.completedAt = fechaCol.value;
      }
    };

    if (existingRes) {
      if (tituloCol.value) {
        existingRes.title = tituloCol.value.slice(0, 160);
      }
      if (validateHttpUrl(pkRaw)) {
        existingRes.url = pkRaw.slice(0, 1000);
        existingRes.kind = detectResourceKind(pkRaw);
      }
      if (parsedWatched !== null) {
        if (parsedWatched && !existingRes.watched) celebrate = true;
        existingRes.watched = parsedWatched;
      }
      const linkedNode = nextNodes.find((n) => n.id === existingRes.nodeId);
      if (linkedNode) {
        applyNodeUpdates(linkedNode);
      }
      updated++;
      continue;
    }

    if (existingNodeBySyntheticKey) {
      applyNodeUpdates(existingNodeBySyntheticKey);
      updated++;
      continue;
    }

    // New record: validate http/https unless it's a synthetic local node key
    if (!isSyntheticNodeKey && !validateHttpUrl(pkRaw)) {
      skipped++;
      continue;
    }

    const branch = ensureBranch(grupoCol.value || 'General', colorCol.value);
    const desiredSkillName = (
      habilidadCol.value ||
      tituloCol.value ||
      (isSyntheticNodeKey ? 'Habilidad' : deriveTitleFromUrl(pkRaw))
    ).slice(0, 100);

    let targetNode = nextNodes.find(
      (n) =>
        n.branchId === branch.id &&
        n.name.toLowerCase() === desiredSkillName.toLowerCase()
    );

    if (!targetNode) {
      const branchNodes = nextNodes.filter((n) => n.branchId === branch.id);
      const maxOrder = branchNodes.reduce((m, n) => Math.max(m, n.order), -1);
      const status = parsedStatus ?? 'Pendiente';
      if (status === 'Completado') celebrate = true;

      const nodeId = isSyntheticNodeKey
        ? pkRaw.slice(NODE_KEY_PREFIX.length).replace(/[^a-zA-Z0-9_-]/g, '') ||
          generateId('node')
        : generateId('node');

      targetNode = {
        id: nodeId,
        branchId: branch.id,
        name: desiredSkillName,
        order: parsedNivel !== null && parsedNivel >= 1 ? parsedNivel - 1 : maxOrder + 1,
        status,
        stars: parsedStars !== null ? Math.max(0, Math.min(5, parsedStars)) : 0,
        secondsSpent:
          parsedSeconds !== null && parsedSeconds >= 0 ? Math.min(3600000, parsedSeconds) : 0,
        notes: notasCol.present ? notasCol.value.slice(0, 4000) : '',
        completedAt:
          fechaCol.value ||
          (status === 'Completado' ? new Date().toISOString() : ''),
      };
      nextNodes.push(targetNode);
    } else {
      applyNodeUpdates(targetNode);
    }

    if (!isSyntheticNodeKey) {
      const watched = parsedWatched ?? false;
      if (watched) celebrate = true;
      nextResources.push({
        id: generateId('res'),
        nodeId: targetNode.id,
        title: (tituloCol.value || deriveTitleFromUrl(pkRaw)).slice(0, 160),
        url: pkRaw.slice(0, 1000),
        kind: detectResourceKind(pkRaw),
        watched,
      });
    }

    added++;
  }

  if (celebrate) {
    triggerStarConfetti();
  }

  return {
    nextState: {
      ...current,
      branches: nextBranches,
      nodes: nextNodes,
      resources: nextResources,
      projects: nextProjects,
    },
    celebrate,
    summary: {
      ok: true,
      added,
      updated,
      skipped,
    },
  };
}

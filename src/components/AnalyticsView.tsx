import { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Flame,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  BRANCH_PALETTE,
  Branch,
  DailyLog,
  ProjectItem,
  SkillNode,
  UserProfile,
} from '../types/roadmap';
import {
  computeXP,
  formatMinutesToHours,
  getLocalDateStr,
} from '../utils/gamification';

interface AnalyticsViewProps {
  profile: UserProfile;
  branches: Branch[];
  nodes: SkillNode[];
  projects: ProjectItem[];
  dailyLogs: DailyLog[];
  studiedToday: boolean;
  onMarkStudiedToday: (minutes?: number) => void;
  onLogExtraMinutesToday: (deltaMinutes: number) => void;
  onUpdateDailyGoals: (minutes: number, nodes: number) => void;
  onLogProjectMinutes: (projectId: string, deltaMinutes: number) => void;
}

export function AnalyticsView({
  profile,
  branches,
  nodes,
  projects,
  dailyLogs,
  studiedToday,
  onMarkStudiedToday,
  onLogExtraMinutesToday,
  onUpdateDailyGoals,
  onLogProjectMinutes,
}: AnalyticsViewProps) {
  const [goalMinutesDraft, setGoalMinutesDraft] = useState(profile.dailyGoalMinutes);
  const [goalNodesDraft, setGoalNodesDraft] = useState(profile.dailyGoalNodes);
  const [goalsSaved, setGoalsSaved] = useState(false);

  const today = getLocalDateStr();
  const todayLog = dailyLogs.find((l) => l.date === today);
  const todayMinutes = todayLog?.studyMinutes ?? 0;

  const xpData = computeXP(nodes, projects);
  const totalProjectMinutes = projects.reduce((sum, p) => sum + p.minutesSpent, 0);

  // Build 14-day streak grid
  const last14Days = useMemo(() => {
    const logMap = new Map(dailyLogs.map((l) => [l.date, l]));
    const arr: { date: string; label: string; studied: boolean; minutes: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = getLocalDateStr(d);
      const dayLabel = d.toLocaleDateString('es-PE', { weekday: 'narrow' }).toUpperCase();
      const log = logMap.get(dateStr);
      arr.push({
        date: dateStr,
        label: `${dayLabel} ${d.getDate()}`,
        studied: Boolean(log?.studied),
        minutes: log?.studyMinutes ?? 0,
      });
    }
    return arr;
  }, [dailyLogs]);

  // Chart 1: XP Gains over recent days (derived from dailyLogs + current live XP)
  const xpSeries = useMemo(() => {
    const sortedLogs = [...dailyLogs]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7);

    if (sortedLogs.length === 0) {
      return [
        { label: 'Hoy', xp: xpData.totalXP },
      ];
    }

    const points = sortedLogs.map((log) => {
      const d = new Date(`${log.date}T12:00:00`);
      const label = d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
      return { label, xp: log.date === today ? xpData.totalXP : log.xpSnapshot };
    });

    if (!sortedLogs.some((l) => l.date === today)) {
      points.push({ label: 'Hoy', xp: xpData.totalXP });
    }
    return points.slice(-7);
  }, [dailyLogs, today, xpData.totalXP]);

  // Chart 2: Completed Nodes per Week (last 5 weeks using real node.completedAt)
  const weeklyCompleted = useMemo(() => {
    const now = new Date();
    const startOfCurrentWeek = new Date(now);
    const day = startOfCurrentWeek.getDay();
    const diffToMonday = day === 0 ? 6 : day - 1;
    startOfCurrentWeek.setDate(startOfCurrentWeek.getDate() - diffToMonday);
    startOfCurrentWeek.setHours(0, 0, 0, 0);

    const weeks: { label: string; count: number; startMs: number; endMs: number }[] = [];
    for (let w = 4; w >= 0; w--) {
      const start = new Date(startOfCurrentWeek);
      start.setDate(start.getDate() - w * 7);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      const label =
        w === 0
          ? 'Esta sem.'
          : start.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
      weeks.push({
        label,
        count: 0,
        startMs: start.getTime(),
        endMs: end.getTime(),
      });
    }

    for (const node of nodes) {
      if (node.status === 'Completado' && node.completedAt) {
        const ts = Date.parse(node.completedAt);
        if (!Number.isNaN(ts)) {
          const bucket = weeks.find((wk) => ts >= wk.startMs && ts < wk.endMs);
          if (bucket) bucket.count += 1;
        }
      }
    }
    return weeks;
  }, [nodes]);

  // Chart 3: Time Spent on Projects
  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const rankedProjects = useMemo(
    () => [...projects].sort((a, b) => b.minutesSpent - a.minutesSpent).slice(0, 6),
    [projects]
  );
  const maxProjectMinutes = Math.max(60, ...rankedProjects.map((p) => p.minutesSpent));

  const maxXP = Math.max(100, ...xpSeries.map((p) => p.xp));
  const maxWeeklyNodes = Math.max(3, ...weeklyCompleted.map((w) => w.count));

  const handleSaveGoals = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateDailyGoals(goalMinutesDraft, goalNodesDraft);
    setGoalsSaved(true);
    setTimeout(() => setGoalsSaved(false), 2000);
  };

  const dailyGoalPct = Math.min(
    100,
    Math.round((todayMinutes / Math.max(1, profile.dailyGoalMinutes)) * 100)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-28 md:pb-12 space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
          Metas Diarias y Analítica
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-0.5">
          Registra tu estudio diario, conserva tu racha y evalúa tu avance semanal.
        </p>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="surface-card rounded-2xl p-4 space-y-1">
          <span className="text-xs text-[var(--text-muted)]">Experiencia total</span>
          <p className="font-display text-2xl font-bold font-mono-num text-amber-600 dark:text-amber-400">
            {xpData.totalXP} XP
          </p>
          <p className="text-[11px] text-[var(--text-muted)] font-mono-num">
            {xpData.nodeXP} nodos · {xpData.starXP} ★ · {xpData.projectXP} proy.
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 space-y-1">
          <span className="text-xs text-[var(--text-muted)]">Habilidades completadas</span>
          <p className="font-display text-2xl font-bold font-mono-num">
            {xpData.completedNodes}/{nodes.length}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] font-mono-num">
            {xpData.totalStars} estrellas acumuladas
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 space-y-1">
          <span className="text-xs text-[var(--text-muted)]">Racha activa</span>
          <p className="font-display text-2xl font-bold font-mono-num text-cyan-600 dark:text-cyan-400">
            {profile.streakCount} {profile.streakCount === 1 ? 'día' : 'días'}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {studiedToday ? 'Meta de hoy registrada' : 'Pendiente registrar hoy'}
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 space-y-1">
          <span className="text-xs text-[var(--text-muted)]">Tiempo en proyectos</span>
          <p className="font-display text-2xl font-bold font-mono-num">
            {formatMinutesToHours(totalProjectMinutes)}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] font-mono-num">
            {xpData.completedProjects} proyectos terminados
          </p>
        </div>
      </div>

      {/* Daily Goal Tracking + 14-Day Streak Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Daily Goal & Studied Today Panel */}
        <section
          aria-label="Objetivo diario"
          className="lg:col-span-6 surface-card rounded-2xl p-5 flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold flex items-center gap-2">
                  <Target className="w-5 h-5 text-amber-500 dark:text-amber-400" aria-hidden="true" />
                  <span>Objetivo de hoy</span>
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Meta diaria: <span className="font-mono-num">{profile.dailyGoalMinutes} min</span> ·{' '}
                  <span className="font-mono-num">{profile.dailyGoalNodes}</span> habilidad
                </p>
              </div>

              <button
                type="button"
                disabled={studiedToday}
                onClick={() => onMarkStudiedToday()}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 shrink-0 transition-all ${
                  studiedToday
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 cursor-default'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                }`}
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>{studiedToday ? 'Estudiado hoy' : 'Hoy estudié'}</span>
              </button>
            </div>

            {/* Today's Study Minutes Progress */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-muted)]">Tiempo registrado hoy</span>
                <span className="font-mono-num font-semibold">
                  {todayMinutes} / {profile.dailyGoalMinutes} min ({dailyGoalPct}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-cyan-500 dark:bg-cyan-400 transition-all duration-300"
                  style={{ width: `${dailyGoalPct}%` }}
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onLogExtraMinutesToday(15)}
                  className="min-h-[36px] px-3 rounded-lg border border-[var(--border-hairline)] text-xs font-mono-num hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  +15 min
                </button>
                <button
                  type="button"
                  onClick={() => onLogExtraMinutesToday(30)}
                  className="min-h-[36px] px-3 rounded-lg border border-[var(--border-hairline)] text-xs font-mono-num hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  +30 min
                </button>
              </div>
            </div>
          </div>

          {/* Configure Daily Targets */}
          <form
            onSubmit={handleSaveGoals}
            className="pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-end gap-3"
          >
            <div className="space-y-1">
              <label
                htmlFor="goal-minutes"
                className="block text-[11px] font-medium text-[var(--text-muted)]"
              >
                Meta minutos/día
              </label>
              <input
                id="goal-minutes"
                type="number"
                min={5}
                max={720}
                value={goalMinutesDraft}
                onChange={(e) => setGoalMinutesDraft(Number(e.target.value))}
                className="w-24 min-h-[40px] px-3 py-1 rounded-lg bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm font-mono-num"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="goal-nodes"
                className="block text-[11px] font-medium text-[var(--text-muted)]"
              >
                Meta nodos/día
              </label>
              <input
                id="goal-nodes"
                type="number"
                min={1}
                max={50}
                value={goalNodesDraft}
                onChange={(e) => setGoalNodesDraft(Number(e.target.value))}
                className="w-24 min-h-[40px] px-3 py-1 rounded-lg bg-[var(--bg-sky)] border border-[var(--border-hairline)] text-sm font-mono-num"
              />
            </div>

            <button
              type="submit"
              className="min-h-[40px] px-4 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-xs font-semibold cursor-pointer"
            >
              {goalsSaved ? 'Meta guardada' : 'Actualizar metas'}
            </button>
          </form>
        </section>

        {/* 14-Day Streak History */}
        <section
          aria-label="Historial de los últimos 14 días"
          className="lg:col-span-6 surface-card rounded-2xl p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Flame className="w-5 h-5 text-orange-500 dark:text-orange-400" aria-hidden="true" />
                <span>Constancia (últimos 14 días)</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Días marcados con estudio activo en tu constelación.
              </p>
            </div>
            <span className="font-mono-num text-xs text-[var(--text-muted)]">
              {last14Days.filter((d) => d.studied).length}/14 días
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {last14Days.map((day) => {
              const isToday = day.date === today;
              return (
                <div
                  key={day.date}
                  title={`${day.date}: ${day.studied ? `${day.minutes} min estudiados` : 'Sin registro'}`}
                  className={`rounded-xl p-2 flex flex-col items-center justify-center gap-1 border text-center transition-colors ${
                    day.studied
                      ? 'bg-amber-500/20 border-amber-400/50 text-[var(--text-primary)]'
                      : 'bg-[var(--bg-sky)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                  } ${isToday ? 'ring-2 ring-cyan-400/60' : ''}`}
                >
                  <span className="text-[10px] font-medium opacity-80">
                    {day.label.split(' ')[0]}
                  </span>
                  <span className="font-mono-num text-xs font-bold">
                    {day.label.split(' ')[1]}
                  </span>
                  <span className="text-[10px] font-mono-num">
                    {day.studied ? '★' : '·'}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Chart 1: XP Gains */}
        <section
          aria-label="Gráfico de ganancia de XP"
          className="surface-card rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-amber-500 dark:text-amber-400" aria-hidden="true" />
                <span>Evolución de XP</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Progreso acumulado de experiencia por sesiones registradas.
              </p>
            </div>
            <span className="font-mono-num text-sm font-bold text-amber-600 dark:text-amber-400">
              {xpData.totalXP} XP
            </span>
          </div>

          <div className="w-full h-48 pt-2">
            <svg
              viewBox="0 0 420 170"
              className="w-full h-full overflow-visible"
              role="img"
              aria-label="Gráfico de barras de evolución de XP"
            >
              {/* Horizontal Gridlines */}
              {[0, 0.5, 1].map((ratio) => {
                const y = 135 - ratio * 110;
                const val = Math.round(maxXP * ratio);
                return (
                  <g key={ratio}>
                    <line
                      x1={36}
                      x2={410}
                      y1={y}
                      y2={y}
                      stroke="var(--border-hairline)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={30}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-[var(--text-muted)] text-[10px] font-mono-num"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
              {xpSeries.map((pt, i) => {
                const slotWidth = 365 / Math.max(1, xpSeries.length);
                const barW = Math.min(34, slotWidth * 0.58);
                const x = 44 + i * slotWidth + (slotWidth - barW) / 2;
                const barH = Math.max(4, (pt.xp / maxXP) * 110);
                const y = 135 - barH;

                return (
                  <g key={`${pt.label}-${i}`}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={6}
                      fill="#FBBF24"
                      opacity={i === xpSeries.length - 1 ? 1 : 0.72}
                    />
                    <text
                      x={x + barW / 2}
                      y={y - 6}
                      textAnchor="middle"
                      className="fill-[var(--text-primary)] text-[10px] font-mono-num"
                    >
                      {pt.xp}
                    </text>
                    <text
                      x={x + barW / 2}
                      y={155}
                      textAnchor="middle"
                      className="fill-[var(--text-muted)] text-[10px]"
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Chart 2: Completed Nodes per Week */}
        <section
          aria-label="Gráfico de nodos completados por semana"
          className="surface-card rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-500 dark:text-emerald-400" aria-hidden="true" />
                <span>Nodos completados por semana</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Habilidades cerradas en las últimas 5 semanas.
              </p>
            </div>
            <span className="font-mono-num text-sm font-bold text-emerald-600 dark:text-emerald-400">
              {xpData.completedNodes} total
            </span>
          </div>

          <div className="w-full h-48 pt-2">
            <svg
              viewBox="0 0 420 170"
              className="w-full h-full overflow-visible"
              role="img"
              aria-label="Gráfico de barras de nodos completados por semana"
            >
              {[0, 0.5, 1].map((ratio) => {
                const y = 135 - ratio * 110;
                const val = Math.round(maxWeeklyNodes * ratio);
                return (
                  <g key={ratio}>
                    <line
                      x1={32}
                      x2={410}
                      y1={y}
                      y2={y}
                      stroke="var(--border-hairline)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={26}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-[var(--text-muted)] text-[10px] font-mono-num"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {weeklyCompleted.map((wk, i) => {
                const slotWidth = 370 / weeklyCompleted.length;
                const barW = Math.min(42, slotWidth * 0.58);
                const x = 40 + i * slotWidth + (slotWidth - barW) / 2;
                const barH = wk.count === 0 ? 3 : Math.max(8, (wk.count / maxWeeklyNodes) * 110);
                const y = 135 - barH;

                return (
                  <g key={wk.label}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={6}
                      fill={wk.count > 0 ? '#34D399' : 'var(--border-hairline)'}
                    />
                    <text
                      x={x + barW / 2}
                      y={y - 6}
                      textAnchor="middle"
                      className="fill-[var(--text-primary)] text-[10px] font-mono-num"
                    >
                      {wk.count}
                    </text>
                    <text
                      x={x + barW / 2}
                      y={155}
                      textAnchor="middle"
                      className="fill-[var(--text-muted)] text-[10px]"
                    >
                      {wk.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>
      </div>

      {/* Chart 3: Time Spent on Projects */}
      <section
        aria-label="Tiempo invertido en proyectos"
        className="surface-card rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Clock className="w-5 h-5 text-cyan-500 dark:text-cyan-400" aria-hidden="true" />
              <span>Tiempo invertido en proyectos</span>
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Distribución de horas dedicadas a tu portafolio práctico.
            </p>
          </div>
          <span className="font-mono-num text-sm font-bold">
            {formatMinutesToHours(totalProjectMinutes)}
          </span>
        </div>

        {rankedProjects.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] py-4">
            Aún no hay proyectos registrados.
          </p>
        ) : (
          <div className="space-y-3.5">
            {rankedProjects.map((proj) => {
              const branch = branchMap.get(proj.branchId);
              const palette = branch ? BRANCH_PALETTE[branch.color] : BRANCH_PALETTE.cyan;
              const widthPct = Math.max(
                proj.minutesSpent > 0 ? 4 : 0,
                Math.round((proj.minutesSpent / maxProjectMinutes) * 100)
              );

              return (
                <div key={proj.id} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: palette.hex }}
                      />
                      <span className="font-medium truncate">{proj.title}</span>
                      <span className="text-xs text-[var(--text-muted)] hidden sm:inline">
                        · {proj.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num text-xs font-semibold">
                        {formatMinutesToHours(proj.minutesSpent)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onLogProjectMinutes(proj.id, 30)}
                        aria-label={`Sumar 30 minutos a ${proj.title}`}
                        className="min-h-[32px] px-2 rounded-lg border border-[var(--border-hairline)] text-[11px] font-mono-num hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                        <span>30m</span>
                      </button>
                    </div>
                  </div>

                  <div className="h-2.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: palette.hex,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

import { User } from 'firebase/auth';
import {
  BarChart3,
  Check,
  Compass,
  FolderGit2,
  LogIn,
  LogOut,
  Moon,
  Sparkles,
  Star,
  Sun,
  Table2,
  Timer,
} from 'lucide-react';
import { AppTab } from '../types/roadmap';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarAndStatsProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  user: User | null;
  syncing: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onToggleTheme: () => void;
  totalXP: number;
  levelNumber: number;
  levelName: string;
  xpInLevel: number;
  progressPercent: number;
  totalStars: number;
  streakCount: number;
  studiedToday: boolean;
  onMarkStudiedToday: () => void;
  hasActiveTimer: boolean;
  onOpenTimer: () => void;
  motivationalMessage: string;
}

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof Compass }[] = [
  { id: 'mapa', label: 'Mapa', icon: Compass },
  { id: 'proyectos', label: 'Proyectos', icon: FolderGit2 },
  { id: 'database', label: 'Base de Datos', icon: Table2 },
  { id: 'analitica', label: 'Analítica', icon: BarChart3 },
];

export function TopBarAndStats({
  activeTab,
  onSelectTab,
  user,
  syncing,
  onSignIn,
  onSignOut,
  onToggleTheme,
  totalXP,
  levelNumber,
  levelName,
  xpInLevel,
  progressPercent,
  totalStars,
  streakCount,
  studiedToday,
  onMarkStudiedToday,
  hasActiveTimer,
  onOpenTimer,
  motivationalMessage,
}: TopBarAndStatsProps) {
  return (
    <>
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 safe-top backdrop-blur-md bg-[var(--bg-sky)]/88 border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('mapa')}
            className="font-display text-lg sm:text-xl font-bold tracking-tight whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-md px-1 -mx-1 cursor-pointer"
          >
            Rumbo Producto
          </button>

          {/* Zone 2: Desktop Single-Line Nav Links */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-6"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-md px-1 cursor-pointer ${
                    isActive
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-1 right-1 -bottom-[9px] h-[2px] bg-amber-400 rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Account / Sync Action */}
          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                title={`Conectado como ${user.email || 'Usuario'}. Toca para salir`}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0 hover:bg-[var(--bg-elevated)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
              >
                <span className="truncate max-w-[120px] sm:max-w-[160px]">
                  {syncing ? 'Sincronizando…' : user.displayName?.split(' ')[0] || 'Cuenta'}
                </span>
                <LogOut className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" aria-hidden="true" />
                <span>Guardar en nube</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Progress, Motivational Message, Daily Study & Theme Strip */}
      <section
        aria-label="Resumen de progreso"
        className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/75"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
          {/* Motivational line + Level XP bar */}
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-[var(--text-muted)] truncate sm:whitespace-normal">
                {motivationalMessage}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <PWAInstallButton />
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label="Cambiar entre modo claro y oscuro"
                  className="min-h-[40px] min-w-[40px] rounded-lg border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
                >
                  <Sun className="w-4 h-4 hidden dark:block" aria-hidden="true" />
                  <Moon className="w-4 h-4 block dark:hidden" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Nivel {levelNumber} · {levelName}
              </span>
              <span aria-hidden="true" className="text-[var(--text-muted)] text-xs">
                ·
              </span>
              <span className="font-mono-num text-xs text-[var(--text-muted)]">
                {totalXP} XP ({xpInLevel}/100)
              </span>
              <div
                className="flex-1 min-w-[120px] max-w-xs h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden"
                role="progressbar"
                aria-valuenow={progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Progreso de nivel: ${xpInLevel} de 100 XP`}
              >
                <div
                  className="h-full rounded-full bg-amber-500 dark:bg-amber-400 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Metrics & Studied Today CTA */}
          <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-5 shrink-0">
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-1.5" title="Estrellas totales">
                <Star
                  className="w-4 h-4 text-amber-500 dark:text-amber-400 fill-amber-500 dark:fill-amber-400"
                  aria-hidden="true"
                />
                <span className="font-mono-num font-semibold">{totalStars}</span>
                <span className="text-xs text-[var(--text-muted)] hidden sm:inline">estrellas</span>
              </div>
              <span aria-hidden="true" className="text-[var(--text-muted)]">
                ·
              </span>
              <div className="flex items-center gap-1.5" title="Racha de días seguidos">
                <Sparkles
                  className="w-4 h-4 text-cyan-600 dark:text-cyan-400"
                  aria-hidden="true"
                />
                <span className="font-mono-num font-semibold">{streakCount}</span>
                <span className="text-xs text-[var(--text-muted)]">
                  {streakCount === 1 ? 'día' : 'días'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!hasActiveTimer && (
                <button
                  type="button"
                  onClick={onOpenTimer}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-hairline)] text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
                >
                  <Timer className="w-4 h-4 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                  <span>Cronómetro</span>
                </button>
              )}

              <button
                type="button"
                disabled={studiedToday}
                onClick={onMarkStudiedToday}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  studiedToday
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 cursor-default'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm active:scale-[0.98] cursor-pointer'
                }`}
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>{studiedToday ? 'Estudiado hoy' : 'Hoy estudié'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Fixed Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 safe-bottom backdrop-blur-md bg-[var(--bg-surface)]/92 border-t border-[var(--border-hairline)]"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400 cursor-pointer ${
                  isActive
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="truncate max-w-[78px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}

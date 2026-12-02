import React from 'react';
import { ArrowRight, Clock, Flame, Lock, Play, Shield, Smartphone } from 'lucide-react';
import { BarChartDatum, InteractiveBarChart, ProgressRing } from '../components/Charts';
import { FocusProState, MonitoredApp, ScreenTab } from '../types';
import { evaluateAppBlockStatus, getActiveRestPeriod } from '../utils/blockingEngine';
import { formatDigitalClock, formatDurationCompact } from '../utils/storage';

interface HomeScreenProps {
  state: FocusProState;
  nowMs: number;
  onNavigate: (tab: ScreenTab) => void;
  onLaunchApp: (app: MonitoredApp) => void;
  onQuickStartFocus: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  state,
  nowMs,
  onNavigate,
  onLaunchApp,
  onQuickStartFocus,
}) => {
  const totalScreenSeconds = state.apps.reduce((sum, a) => sum + a.usageSecondsToday, 0);
  const totalOpens = state.apps.reduce((sum, a) => sum + a.opensToday, 0);
  const goalSeconds = state.settings.dailyGoalMinutes * 60;
  const progress = goalSeconds > 0 ? totalScreenSeconds / goalSeconds : 0;
  const remainingSec = Math.max(0, goalSeconds - totalScreenSeconds);
  const isOverGoal = totalScreenSeconds > goalSeconds;

  const topApps = [...state.apps]
    .sort((a, b) => b.usageSecondsToday - a.usageSecondsToday)
    .slice(0, 4);

  const blockedCount = state.apps.filter((a) => evaluateAppBlockStatus(a, state, nowMs).isBlocked).length;
  const activeRest = getActiveRestPeriod(state, nowMs);

  const activeSessionLeftSec = state.activeSession
    ? state.activeSession.isPaused
      ? state.activeSession.remainingSecWhenPaused || 0
      : Math.max(0, Math.ceil((state.activeSession.phaseEndsAt - nowMs) / 1000))
    : 0;

  const last6History = state.history.slice(-6);
  const weeklyData: BarChartDatum[] = [
    ...last6History.map((h) => {
      const d = new Date(`${h.date}T12:00:00`);
      return {
        label: d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', ''),
        fullLabel: d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' }),
        primaryMinutes: Math.round(h.totalScreenSeconds / 60),
        secondaryMinutes: Math.round(h.focusSeconds / 60),
      };
    }),
    {
      label: "Auj.",
      fullLabel: "Aujourd'hui",
      primaryMinutes: Math.round(totalScreenSeconds / 60),
      secondaryMinutes: Math.round(state.todayFocusSeconds / 60),
      isSelected: true,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Primary Hero Focus & Screen Time Summary */}
      <section className="rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 flex flex-col sm:flex-row items-center gap-6">
            <ProgressRing
              progress={progress}
              size={168}
              strokeWidth={13}
              accent={isOverGoal ? 'crimson' : 'violet'}
            >
              <span className="text-[11px] text-zinc-400">Temps d'écran</span>
              <span className="text-2xl font-bold font-mono-num text-white mt-0.5">
                {formatDurationCompact(totalScreenSeconds)}
              </span>
              <span className={`text-[11px] font-mono-num mt-1 ${isOverGoal ? 'text-rose-400' : 'text-violet-300'}`}>
                {Math.round(progress * 100)} % de {Math.round(state.settings.dailyGoalMinutes / 60 * 10) / 10} h
              </span>
            </ProgressRing>

            <div className="text-center sm:text-left space-y-2">
              <p className="text-xs text-zinc-400">
                Bilan du jour · {new Date(nowMs).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-white leading-tight">
                {isOverGoal
                  ? 'Objectif quotidien dépassé'
                  : `Encore ${formatDurationCompact(remainingSec)} disponibles`}
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed max-w-sm">
                {blockedCount > 0
                  ? `${blockedCount} application${blockedCount > 1 ? 's' : ''} actuellement bloquée${blockedCount > 1 ? 's' : ''} pour protéger votre attention.`
                  : 'Aucune distraction bloquée pour le moment. Lancez une session ou configurez vos limites.'}
              </p>
            </div>
          </div>

          {/* Right Action Panel */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-4 lg:border-l lg:border-white/[0.07] lg:pl-7">
            {state.activeSession ? (
              <div className="rounded-2xl bg-[#09090B] border border-violet-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-violet-300 font-medium">
                    {state.activeSession.phase === 'focus' ? 'Session de concentration en cours' : 'Temps de pause en cours'}
                    {state.activeSession.strictMode ? ' · Mode strict actif' : ''}
                  </p>
                  <p className="text-lg font-bold text-white">
                    {state.activeSession.label}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-2xl font-mono-num font-semibold text-white">
                    {formatDigitalClock(activeSessionLeftSec)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('focus')}
                    className="h-11 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
                  >
                    Ouvrir le minuteur
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#09090B] border border-white/[0.07] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-white">Démarrer une session de concentration</p>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Bloquez les distractions pendant 25 minutes avec pause programmée.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onQuickStartFocus}
                  className="h-11 px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Focus 25 min
                </button>
              </div>
            )}

            {activeRest && (
              <div className="rounded-xl bg-zinc-900/90 border border-white/[0.07] px-4 py-2.5 flex items-center justify-between text-xs">
                <span className="text-zinc-300">
                  Repos programmé actif : <strong className="text-white">{activeRest.name}</strong> ({activeRest.startTime}–{activeRest.endTime})
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('block')}
                  className="text-violet-400 hover:text-violet-300 font-medium whitespace-nowrap ml-3"
                >
                  Gérer
                </button>
              </div>
            )}

            {/* 3 Clean Inline KPIs */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-[#09090B] border border-white/[0.06] p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <Flame className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                  <span className="truncate">Concentré</span>
                </div>
                <p className="text-lg sm:text-xl font-bold font-mono-num text-white mt-1">
                  {formatDurationCompact(state.todayFocusSeconds)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#09090B] border border-white/[0.06] p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <Shield className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span className="truncate">Blocages</span>
                </div>
                <p className="text-lg sm:text-xl font-bold font-mono-num text-white mt-1">
                  {state.todayBlocksTriggered}
                </p>
              </div>
              <div className="rounded-2xl bg-[#09090B] border border-white/[0.06] p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <Smartphone className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span className="truncate">Ouvertures</span>
                </div>
                <p className="text-lg sm:text-xl font-bold font-mono-num text-white mt-1">
                  {totalOpens}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Split: Most Used Apps + Weekly Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-white">Applications les plus utilisées</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Touchez « Tester » pour simuler l'ouverture et vérifier les limites en direct.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('apps')}
                className="min-h-[44px] px-3 text-xs font-medium text-violet-400 hover:text-violet-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                Tout voir
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {topApps.map((app) => {
                const limitSec = app.limitEnabled && app.dailyLimitMinutes ? app.dailyLimitMinutes * 60 : null;
                const pct = limitSec ? Math.min(100, Math.round((app.usageSecondsToday / limitSec) * 100)) : null;
                const blockStatus = evaluateAppBlockStatus(app, state, nowMs);

                return (
                  <div key={app.id} className="py-3.5 flex items-center gap-3.5">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center font-display font-bold text-xs text-white shrink-0"
                      style={{
                        backgroundColor: `${app.accentColor}22`,
                        border: `1px solid ${app.accentColor}55`,
                      }}
                    >
                      {app.iconGlyph}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-white truncate">
                          {app.name}
                          {blockStatus.isBlocked && (
                            <span className="ml-2 text-xs font-normal text-rose-400">· Bloquée</span>
                          )}
                        </p>
                        <span className="text-xs font-mono-num text-zinc-200 whitespace-nowrap shrink-0">
                          {formatDurationCompact(app.usageSecondsToday)}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 mt-1.5">
                        {pct !== null ? (
                          <div className="flex-1 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-400' : 'bg-violet-500'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        ) : (
                          <div className="flex-1 h-1.5 rounded-full bg-zinc-800/50" />
                        )}
                        <span className="text-[11px] font-mono-num text-zinc-500 whitespace-nowrap shrink-0">
                          {app.limitEnabled && app.dailyLimitMinutes ? `Max ${app.dailyLimitMinutes} min` : 'Sans limite'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onLaunchApp(app)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-zinc-200 whitespace-nowrap shrink-0 transition-colors"
                    >
                      {blockStatus.isBlocked ? 'Vérifier' : 'Ouvrir'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-white/[0.06] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>
                Mode strict : {state.strict.globalStrictActive ? 'Verrouillé' : 'Prêt à activer'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('block')}
              className="text-xs font-medium text-zinc-300 hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
            >
              Configurer blocages
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-white">7 derniers jours</h3>
                <p className="text-xs text-zinc-400 mt-0.5">Temps d'écran vs concentration</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('stats')}
                className="min-h-[44px] px-3 text-xs font-medium text-violet-400 hover:text-violet-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                Statistiques
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <InteractiveBarChart
              data={weeklyData}
              goalMinutes={state.settings.dailyGoalMinutes}
              height={200}
            />
          </div>

          <div className="mt-4 pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-zinc-400" />
              Moyenne hebdo :
            </span>
            <span className="font-mono-num text-zinc-200 font-medium">
              {formatDurationCompact(
                Math.round(
                  weeklyData.reduce((s, d) => s + d.primaryMinutes * 60, 0) / weeklyData.length
                )
              )}
              /jour
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};

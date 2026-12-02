import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Home,
  LayoutGrid,
  Lock,
  Settings,
  ShieldBan,
  Timer,
  WifiOff,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AppLaunchSimulator } from './components/AppLaunchSimulator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StrictUnlockModal } from './components/StrictUnlockModal';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { AppsScreen } from './screens/AppsScreen';
import { BlockScreen } from './screens/BlockScreen';
import { FocusScreen } from './screens/FocusScreen';
import { HomeScreen } from './screens/HomeScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { StatsScreen } from './screens/StatsScreen';
import {
  AppCategory,
  BlockRule,
  FocusProState,
  FocusSchedule,
  MonitoredApp,
  RestPeriod,
  ScreenTab,
  ToastNotification,
} from './types';
import { evaluateAppBlockStatus } from './utils/blockingEngine';
import { playGentleAlertSound, sendSystemNotification } from './utils/notifications';
import {
  createDefaultState,
  formatDigitalClock,
  loadFocusProState,
  reconcileStateAfterReload,
  saveFocusProState,
} from './utils/storage';

const NAV_ITEMS: Array<{ id: ScreenTab; label: string; title: string; icon: typeof Home }> = [
  { id: 'home', label: 'Accueil', title: 'Tableau de bord', icon: Home },
  { id: 'apps', label: 'Apps', title: 'Applications & Limites', icon: LayoutGrid },
  { id: 'block', label: 'Blocage', title: 'Blocage & Mode Strict', icon: ShieldBan },
  { id: 'focus', label: 'Focus', title: 'Minuteur de concentration', icon: Timer },
  { id: 'stats', label: 'Stats', title: 'Statistiques & Historique', icon: BarChart3 },
  { id: 'settings', label: 'Réglages', title: 'Paramètres & Permissions', icon: Settings },
];

interface PendingStrictGuard {
  title: string;
  reason: string;
  lockEndsAtMs?: number | null;
  onUnlock: () => void;
}

export default function App() {
  const [state, setState] = useState<FocusProState>(() => createDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<ScreenTab>('home');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [simulatedAppId, setSimulatedAppId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [strictGuard, setStrictGuard] = useState<PendingStrictGuard | null>(null);
  const isOnline = useOnlineStatus();
  const lastAutoTriggeredMinuteRef = useRef<string>('');

  const pushToast = useCallback(
    (title: string, message: string, variant: ToastNotification['variant'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [{ id, title, message, variant, timestamp: Date.now() }, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    []
  );

  // Hydrate persistent state from IndexedDB / localStorage
  useEffect(() => {
    let mounted = true;
    loadFocusProState().then((loaded) => {
      if (!mounted) return;
      setState(loaded);
      setHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist every change locally
  useEffect(() => {
    if (!hydrated) return;
    saveFocusProState(state);
  }, [state, hydrated]);

  // 1-second real-time engine: focus timer transitions, scheduled focus triggers, expired blocks, day rollover
  useEffect(() => {
    const interval = window.setInterval(() => {
      const currentNow = Date.now();
      setNowMs(currentNow);

      setState((prev) => {
        let changed = false;
        let next = prev;

        // Midnight rollover check
        const reconciled = reconcileStateAfterReload(prev);
        if (reconciled.lastActiveDate !== prev.lastActiveDate) {
          return reconciled;
        }

        // Clear expired quick blocks
        const hasExpiredQuickBlock = prev.apps.some(
          (a) => a.quickBlockUntil && a.quickBlockUntil <= currentNow
        );
        if (hasExpiredQuickBlock) {
          changed = true;
          next = {
            ...next,
            apps: next.apps.map((a) =>
              a.quickBlockUntil && a.quickBlockUntil <= currentNow ? { ...a, quickBlockUntil: null } : a
            ),
          };
        }

        // Clear expired global strict lock
        if (prev.strict.strictLockUntil && prev.strict.strictLockUntil <= currentNow) {
          changed = true;
          next = {
            ...next,
            strict: { ...next.strict, globalStrictActive: false, strictLockUntil: null },
          };
          pushToast('Mode strict terminé', 'Le verrouillage temporel est arrivé à expiration.', 'info');
        }

        // Advance active focus session
        if (prev.activeSession && !prev.activeSession.isPaused && prev.activeSession.phaseEndsAt <= currentNow) {
          changed = true;
          const sess = prev.activeSession;

          if (sess.phase === 'focus') {
            const addedFocus = sess.focusDurationSec;
            if (sess.breakDurationSec > 0) {
              if (prev.settings.soundAlertsEnabled) playGentleAlertSound('focus_end');
              sendSystemNotification(
                'FocusPro — Temps de pause',
                `Cycle ${sess.currentCycle}/${sess.totalCycles} terminé. Profitez de ${Math.round(sess.breakDurationSec / 60)} min de pause.`,
                'focus-phase'
              );
              pushToast(
                'Phase de concentration terminée',
                `Pause de ${Math.round(sess.breakDurationSec / 60)} min démarrée.`,
                'success'
              );
              next = {
                ...next,
                todayFocusSeconds: next.todayFocusSeconds + addedFocus,
                activeSession: {
                  ...sess,
                  phase: 'break',
                  startedAt: currentNow,
                  phaseEndsAt: currentNow + sess.breakDurationSec * 1000,
                },
              };
            } else if (sess.currentCycle < sess.totalCycles) {
              next = {
                ...next,
                todayFocusSeconds: next.todayFocusSeconds + addedFocus,
                activeSession: {
                  ...sess,
                  currentCycle: sess.currentCycle + 1,
                  startedAt: currentNow,
                  phaseEndsAt: currentNow + sess.focusDurationSec * 1000,
                },
              };
            } else {
              if (prev.settings.soundAlertsEnabled) playGentleAlertSound('focus_end');
              sendSystemNotification('FocusPro — Session terminée', `${sess.label} accomplie avec succès.`, 'focus-done');
              pushToast('Session terminée', `Bravo, vous avez complété « ${sess.label} ».`, 'success');
              next = {
                ...next,
                todayFocusSeconds: next.todayFocusSeconds + addedFocus,
                activeSession: null,
              };
            }
          } else {
            // Break ended
            if (sess.currentCycle < sess.totalCycles) {
              if (prev.settings.soundAlertsEnabled) playGentleAlertSound('focus_end');
              sendSystemNotification(
                'FocusPro — Reprise du travail',
                `Cycle ${sess.currentCycle + 1}/${sess.totalCycles} démarré.`,
                'focus-resume'
              );
              pushToast('Pause terminée', `Cycle ${sess.currentCycle + 1}/${sess.totalCycles} en cours.`, 'info');
              next = {
                ...next,
                activeSession: {
                  ...sess,
                  phase: 'focus',
                  currentCycle: sess.currentCycle + 1,
                  startedAt: currentNow,
                  phaseEndsAt: currentNow + sess.focusDurationSec * 1000,
                },
              };
            } else {
              if (prev.settings.soundAlertsEnabled) playGentleAlertSound('focus_end');
              pushToast('Session complète terminée', `Tous les cycles de « ${sess.label} » sont terminés.`, 'success');
              next = {
                ...next,
                activeSession: null,
              };
            }
          }
        }

        // Check scheduled automatic focus sessions
        if (!next.activeSession) {
          const d = new Date(currentNow);
          const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
          const minuteStamp = `${next.lastActiveDate}-${hhmm}`;
          if (lastAutoTriggeredMinuteRef.current !== minuteStamp) {
            const match = next.focusSchedules.find(
              (s) => s.enabled && s.daysOfWeek.includes(d.getDay()) && s.startTime === hhmm
            );
            if (match) {
              lastAutoTriggeredMinuteRef.current = minuteStamp;
              changed = true;
              const focusSec = match.durationMinutes * 60;
              sendSystemNotification(
                'FocusPro — Session programmée démarrée',
                `${match.name} (${match.durationMinutes} min)`,
                'focus-sched'
              );
              pushToast('Session programmée lancée', `${match.name} (${match.durationMinutes} min)`, 'info');
              next = {
                ...next,
                activeSession: {
                  id: `sess-${currentNow}`,
                  label: match.name,
                  phase: 'focus',
                  startedAt: currentNow,
                  phaseEndsAt: currentNow + focusSec * 1000,
                  focusDurationSec: focusSec,
                  breakDurationSec: 5 * 60,
                  currentCycle: 1,
                  totalCycles: 1,
                  blockedAppIds: match.appIds,
                  strictMode: match.strictMode,
                  isPaused: false,
                  remainingSecWhenPaused: null,
                },
              };
            }
          }
        }

        return changed ? next : prev;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [pushToast]);

  const isGlobalStrictLocked =
    state.strict.globalStrictActive &&
    (!state.strict.strictLockUntil || state.strict.strictLockUntil > nowMs);

  const runWithStrictCheck = (
    needsStrict: boolean,
    title: string,
    reason: string,
    lockEndsAtMs: number | null | undefined,
    action: () => void
  ) => {
    if (!needsStrict) {
      action();
      return;
    }
    setStrictGuard({ title, reason, lockEndsAtMs, onUnlock: action });
  };

  // App usage tick handler (from Simulator)
  const handleTickAppUsage = useCallback(
    (appId: string, addSeconds: number) => {
      const hour = new Date().getHours();
      setState((prev) => {
        const updatedHourly = [...prev.todayHourlyMinutes];
        updatedHourly[hour] = (updatedHourly[hour] || 0) + Math.round(addSeconds / 60);

        const updatedApps = prev.apps.map((app) => {
          if (app.id !== appId) return app;
          const nextUsage = app.usageSecondsToday + addSeconds;
          let notified80 = app.notified80Today;
          let notified100 = app.notified100Today;

          if (app.limitEnabled && app.dailyLimitMinutes) {
            const limitSec = app.dailyLimitMinutes * 60;
            if (!notified80 && nextUsage >= limitSec * 0.8 && nextUsage < limitSec && prev.settings.notifyAt80Percent) {
              notified80 = true;
              if (prev.settings.soundAlertsEnabled) playGentleAlertSound('limit');
              sendSystemNotification(
                `FocusPro — Limite proche (${app.name})`,
                `80 % de votre limite quotidienne (${app.dailyLimitMinutes} min) atteints.`,
                `limit-80-${app.id}`
              );
              pushToast(
                `${app.name} · 80 % de la limite`,
                `Il ne reste que ${Math.max(1, Math.ceil((limitSec - nextUsage) / 60))} min aujourd'hui.`,
                'warning'
              );
            }
            if (!notified100 && nextUsage >= limitSec && prev.settings.notifyAtLimit) {
              notified100 = true;
              if (prev.settings.soundAlertsEnabled) playGentleAlertSound('block');
              sendSystemNotification(
                `FocusPro — Limite atteinte (${app.name})`,
                prev.settings.autoBlockOnLimit
                  ? `${app.name} est maintenant bloquée jusqu'à minuit.`
                  : `Votre limite de ${app.dailyLimitMinutes} min est dépassée.`,
                `limit-100-${app.id}`
              );
              pushToast(
                `${app.name} · Limite atteinte`,
                prev.settings.autoBlockOnLimit
                  ? 'Application bloquée automatiquement.'
                  : 'Quota quotidien dépassé.',
                'danger'
              );
            }
          }

          return {
            ...app,
            usageSecondsToday: nextUsage,
            notified80Today: notified80,
            notified100Today: notified100,
          };
        });

        return {
          ...prev,
          apps: updatedApps,
          todayHourlyMinutes: updatedHourly,
        };
      });
    },
    [pushToast]
  );

  const handleLaunchApp = (app: MonitoredApp) => {
    setState((prev) => ({
      ...prev,
      apps: prev.apps.map((a) => (a.id === app.id ? { ...a, opensToday: a.opensToday + 1 } : a)),
    }));
    setSimulatedAppId(app.id);
  };

  const handleBlockIntercepted = useCallback(() => {
    setState((prev) => ({
      ...prev,
      todayBlocksTriggered: prev.todayBlocksTriggered + 1,
    }));
  }, []);

  const handleUpdateLimit = (appId: string, enabled: boolean, minutes: number | null) => {
    const app = state.apps.find((a) => a.id === appId);
    if (!app) return;
    const evalStatus = evaluateAppBlockStatus(app, state, nowMs);
    const isRelaxing =
      !enabled ||
      (minutes !== null && app.dailyLimitMinutes !== null && minutes > app.dailyLimitMinutes);

    runWithStrictCheck(
      (evalStatus.strictLocked || isGlobalStrictLocked) && isRelaxing,
      `Modifier la limite de ${app.name}`,
      'Le Mode Strict protège vos limites contre une augmentation impulsive.',
      state.strict.strictLockUntil || state.activeSession?.phaseEndsAt,
      () => {
        setState((prev) => ({
          ...prev,
          apps: prev.apps.map((a) =>
            a.id === appId
              ? {
                  ...a,
                  limitEnabled: enabled,
                  dailyLimitMinutes: minutes,
                  notified80Today: false,
                  notified100Today: false,
                }
              : a
          ),
        }));
      }
    );
  };

  const handleAddApp = (
    name: string,
    packageName: string,
    category: AppCategory,
    limitMinutes: number | null
  ) => {
    const palette = ['#8B5CF6', '#E11D48', '#F43F5E', '#6366F1', '#10B981'];
    const newApp: MonitoredApp = {
      id: `app-${Date.now()}`,
      name,
      packageName,
      category,
      accentColor: palette[state.apps.length % palette.length],
      iconGlyph: name.slice(0, 2).toUpperCase(),
      usageSecondsToday: 0,
      opensToday: 0,
      dailyLimitMinutes: limitMinutes,
      limitEnabled: limitMinutes !== null,
      isBlockedManually: false,
      quickBlockUntil: null,
      notified80Today: false,
      notified100Today: false,
    };
    setState((prev) => ({ ...prev, apps: [newApp, ...prev.apps] }));
    pushToast('Application ajoutée', `${name} est maintenant suivie par FocusPro.`, 'success');
  };

  const handleToggleManualBlock = (appId: string) => {
    const app = state.apps.find((a) => a.id === appId);
    if (!app) return;
    const isUnblocking = app.isBlockedManually;
    runWithStrictCheck(
      isUnblocking && isGlobalStrictLocked,
      `Débloquer ${app.name}`,
      'Le Mode Strict empêche de lever un blocage sans vérification.',
      state.strict.strictLockUntil,
      () => {
        setState((prev) => ({
          ...prev,
          apps: prev.apps.map((a) =>
            a.id === appId ? { ...a, isBlockedManually: !a.isBlockedManually } : a
          ),
        }));
      }
    );
  };

  const handleSetQuickBlock = (appIds: string[], durationMinutes: number) => {
    const until = Date.now() + durationMinutes * 60 * 1000;
    setState((prev) => ({
      ...prev,
      apps: prev.apps.map((a) =>
        appIds.includes(a.id) ? { ...a, quickBlockUntil: until } : a
      ),
    }));
    pushToast(
      'Blocage temporaire activé',
      `${appIds.length} application${appIds.length > 1 ? 's' : ''} bloquée${appIds.length > 1 ? 's' : ''} pour ${durationMinutes} min.`,
      'info'
    );
  };

  const handleClearQuickBlock = (appId: string) => {
    const app = state.apps.find((a) => a.id === appId);
    if (!app) return;
    runWithStrictCheck(
      isGlobalStrictLocked,
      `Lever le blocage de ${app.name}`,
      'Vérification stricte requise.',
      state.strict.strictLockUntil,
      () => {
        setState((prev) => ({
          ...prev,
          apps: prev.apps.map((a) => (a.id === appId ? { ...a, quickBlockUntil: null } : a)),
        }));
      }
    );
  };

  const handleToggleRule = (ruleId: string) => {
    const rule = state.blockRules.find((r) => r.id === ruleId);
    if (!rule) return;
    const isDisabling = rule.enabled;
    runWithStrictCheck(
      isDisabling && (rule.strictProtected || isGlobalStrictLocked),
      `Désactiver « ${rule.name} »`,
      'Cette règle est protégée par le Mode Strict.',
      state.strict.strictLockUntil,
      () => {
        setState((prev) => ({
          ...prev,
          blockRules: prev.blockRules.map((r) =>
            r.id === ruleId ? { ...r, enabled: !r.enabled } : r
          ),
        }));
      }
    );
  };

  const handleAddRule = (rule: Omit<BlockRule, 'id'>) => {
    setState((prev) => ({
      ...prev,
      blockRules: [...prev.blockRules, { ...rule, id: `rule-${Date.now()}` }],
    }));
    pushToast('Règle enregistrée', `${rule.name} (${rule.startTime}–${rule.endTime})`, 'success');
  };

  const handleDeleteRule = (ruleId: string) => {
    const rule = state.blockRules.find((r) => r.id === ruleId);
    if (!rule) return;
    runWithStrictCheck(
      rule.enabled && (rule.strictProtected || isGlobalStrictLocked),
      `Supprimer « ${rule.name} »`,
      'Impossible de supprimer une règle stricte active sans vérification.',
      state.strict.strictLockUntil,
      () => {
        setState((prev) => ({
          ...prev,
          blockRules: prev.blockRules.filter((r) => r.id !== ruleId),
        }));
      }
    );
  };

  const handleStartFocusSession = (config: {
    label: string;
    focusMinutes: number;
    breakMinutes: number;
    cycles: number;
    blockedAppIds: string[];
    strictMode: boolean;
  }) => {
    const now = Date.now();
    const focusSec = config.focusMinutes * 60;
    setState((prev) => ({
      ...prev,
      activeSession: {
        id: `focus-${now}`,
        label: config.label,
        phase: 'focus',
        startedAt: now,
        phaseEndsAt: now + focusSec * 1000,
        focusDurationSec: focusSec,
        breakDurationSec: config.breakMinutes * 60,
        currentCycle: 1,
        totalCycles: config.cycles,
        blockedAppIds: config.blockedAppIds,
        strictMode: config.strictMode,
        isPaused: false,
        remainingSecWhenPaused: null,
      },
    }));
    pushToast(
      'Session démarrée',
      `${config.label} · ${config.focusMinutes} min (${config.blockedAppIds.length} apps bloquées)`,
      'success'
    );
  };

  const handleTogglePauseSession = () => {
    const sess = state.activeSession;
    if (!sess) return;
    if (sess.isPaused) {
      const rem = sess.remainingSecWhenPaused || 60;
      setState((prev) =>
        prev.activeSession
          ? {
              ...prev,
              activeSession: {
                ...prev.activeSession,
                isPaused: false,
                phaseEndsAt: Date.now() + rem * 1000,
                remainingSecWhenPaused: null,
              },
            }
          : prev
      );
      return;
    }

    const pauseFn = () => {
      const rem = Math.max(1, Math.ceil((sess.phaseEndsAt - Date.now()) / 1000));
      setState((prev) =>
        prev.activeSession
          ? {
              ...prev,
              activeSession: {
                ...prev.activeSession,
                isPaused: true,
                remainingSecWhenPaused: rem,
              },
            }
          : prev
      );
    };

    runWithStrictCheck(
      sess.strictMode && sess.phase === 'focus',
      'Mettre la session en pause',
      'Le Mode Strict est activé sur cette session de concentration.',
      sess.phaseEndsAt,
      pauseFn
    );
  };

  const handleStopSession = () => {
    const sess = state.activeSession;
    if (!sess) return;
    runWithStrictCheck(
      sess.strictMode && sess.phase === 'focus',
      'Interrompre la session Focus',
      'Cette session est verrouillée par le Mode Strict.',
      sess.phaseEndsAt,
      () => {
        const elapsed = sess.phase === 'focus'
          ? Math.max(0, sess.focusDurationSec - Math.ceil((sess.phaseEndsAt - Date.now()) / 1000))
          : 0;
        setState((prev) => ({
          ...prev,
          todayFocusSeconds: prev.todayFocusSeconds + elapsed,
          activeSession: null,
        }));
        pushToast('Session arrêtée', 'Votre temps concentré accompli a été enregistré.', 'info');
      }
    );
  };

  const handleSkipPhase = () => {
    const sess = state.activeSession;
    if (!sess) return;
    runWithStrictCheck(
      sess.strictMode && sess.phase === 'focus',
      'Passer la phase de concentration',
      'Le Mode Strict protège la phase de concentration en cours.',
      sess.phaseEndsAt,
      () => {
        const now = Date.now();
        if (sess.phase === 'focus' && sess.breakDurationSec > 0) {
          setState((prev) =>
            prev.activeSession
              ? {
                  ...prev,
                  activeSession: {
                    ...prev.activeSession,
                    phase: 'break',
                    isPaused: false,
                    remainingSecWhenPaused: null,
                    startedAt: now,
                    phaseEndsAt: now + prev.activeSession.breakDurationSec * 1000,
                  },
                }
              : prev
          );
        } else {
          setState((prev) => ({ ...prev, activeSession: null }));
        }
      }
    );
  };

  const simulatedApp = simulatedAppId ? state.apps.find((a) => a.id === simulatedAppId) || null : null;
  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col md:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#0C0D11] border-r border-white/[0.07] p-5 justify-between z-30">
        <div className="space-y-7">
          <div className="flex items-center gap-3 px-2">
            <img
              src="/icon.svg"
              alt="FocusPro"
              className="w-9 h-9 rounded-xl shrink-0"
              referrerPolicy="no-referrer"
            />
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-white block leading-none">
                FocusPro
              </span>
              <span className="text-[11px] text-zinc-500 block mt-1">100 % gratuit · Hors ligne</span>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Navigation principale">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-violet-600/15 text-white border border-violet-500/30'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-violet-400' : 'text-zinc-500'}`} />
                  <span>{item.label}</span>
                  {item.id === 'focus' && state.activeSession && (
                    <span className="ml-auto text-[11px] font-mono-num text-rose-400">
                      {formatDigitalClock(
                        state.activeSession.isPaused
                          ? state.activeSession.remainingSecWhenPaused || 0
                          : Math.max(0, Math.ceil((state.activeSession.phaseEndsAt - nowMs) / 1000))
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-white/[0.07]">
          {isGlobalStrictLocked && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-3 py-2.5 flex items-center gap-2 text-xs text-rose-300">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Mode strict actif</span>
            </div>
          )}
          <PWAInstallButton variant="full" />
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 md:pl-64 pb-24 md:pb-10">
        {/* Mobile Top Bar (non-sticky so mobile fixed height stays well below 15%) */}
        <header className="md:hidden px-4 pt-4 pb-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/icon.svg"
              alt="FocusPro"
              className="w-8 h-8 rounded-lg shrink-0"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0">
              <span className="font-display text-base font-bold text-white block leading-tight truncate">
                FocusPro
              </span>
              <span className="text-[11px] text-zinc-400 block truncate">
                {activeNavMeta.title}
              </span>
            </div>
          </div>
          <PWAInstallButton />
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 md:pt-8">
          {/* Desktop Page Header */}
          <div className="hidden md:flex items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">{activeNavMeta.title}</h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Gestion locale du temps d'écran, blocage sans abonnement et concentration active.
              </p>
            </div>
            {state.activeSession && activeTab !== 'focus' && (
              <button
                type="button"
                onClick={() => setActiveTab('focus')}
                className="h-10 px-4 rounded-xl bg-violet-600/20 border border-violet-500/40 text-xs font-mono-num font-semibold text-violet-200 hover:bg-violet-600/30 transition-colors whitespace-nowrap"
              >
                {state.activeSession.label} ·{' '}
                {formatDigitalClock(
                  state.activeSession.isPaused
                    ? state.activeSession.remainingSecWhenPaused || 0
                    : Math.max(0, Math.ceil((state.activeSession.phaseEndsAt - nowMs) / 1000))
                )}
              </button>
            )}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'home' && (
                <HomeScreen
                  state={state}
                  nowMs={nowMs}
                  onNavigate={setActiveTab}
                  onLaunchApp={handleLaunchApp}
                  onQuickStartFocus={() => {
                    handleStartFocusSession({
                      label: 'Focus rapide',
                      focusMinutes: 25,
                      breakMinutes: 5,
                      cycles: 1,
                      blockedAppIds: ['instagram', 'tiktok', 'youtube', 'x-twitter', 'clash-royale'],
                      strictMode: false,
                    });
                    setActiveTab('focus');
                  }}
                />
              )}

              {activeTab === 'apps' && (
                <AppsScreen
                  state={state}
                  nowMs={nowMs}
                  onUpdateLimit={handleUpdateLimit}
                  onAddApp={handleAddApp}
                  onLaunchApp={handleLaunchApp}
                />
              )}

              {activeTab === 'block' && (
                <BlockScreen
                  state={state}
                  nowMs={nowMs}
                  onToggleManualBlock={handleToggleManualBlock}
                  onSetQuickBlock={handleSetQuickBlock}
                  onClearQuickBlock={handleClearQuickBlock}
                  onToggleRule={handleToggleRule}
                  onAddRule={handleAddRule}
                  onDeleteRule={handleDeleteRule}
                  onToggleRestPeriod={(restId) =>
                    setState((prev) => ({
                      ...prev,
                      restPeriods: prev.restPeriods.map((r) =>
                        r.id === restId ? { ...r, enabled: !r.enabled } : r
                      ),
                    }))
                  }
                  onAddRestPeriod={(rest: Omit<RestPeriod, 'id'>) =>
                    setState((prev) => ({
                      ...prev,
                      restPeriods: [...prev.restPeriods, { ...rest, id: `rest-${Date.now()}` }],
                    }))
                  }
                  onActivateStrictLock={(minutes) => {
                    const until = Date.now() + minutes * 60 * 1000;
                    setState((prev) => ({
                      ...prev,
                      strict: {
                        ...prev.strict,
                        globalStrictActive: true,
                        strictLockUntil: until,
                      },
                    }));
                    pushToast(
                      'Mode strict verrouillé',
                      `Vos règles sont protégées pendant ${minutes} minutes.`,
                      'warning'
                    );
                  }}
                  onRequestDisableStrict={() =>
                    runWithStrictCheck(
                      true,
                      'Désactiver le Mode Strict',
                      'Vérification anti-impulsivité requise pour lever le verrouillage.',
                      state.strict.strictLockUntil,
                      () => {
                        setState((prev) => ({
                          ...prev,
                          strict: {
                            ...prev.strict,
                            globalStrictActive: false,
                            strictLockUntil: null,
                          },
                        }));
                        pushToast('Mode strict levé', 'Vous pouvez modifier vos blocages.', 'info');
                      }
                    )
                  }
                  onLaunchApp={handleLaunchApp}
                />
              )}

              {activeTab === 'focus' && (
                <FocusScreen
                  state={state}
                  nowMs={nowMs}
                  onStartSession={handleStartFocusSession}
                  onTogglePauseSession={handleTogglePauseSession}
                  onStopSession={handleStopSession}
                  onSkipPhase={handleSkipPhase}
                  onAddSchedule={(sched: Omit<FocusSchedule, 'id'>) =>
                    setState((prev) => ({
                      ...prev,
                      focusSchedules: [...prev.focusSchedules, { ...sched, id: `fsched-${Date.now()}` }],
                    }))
                  }
                  onToggleSchedule={(id) =>
                    setState((prev) => ({
                      ...prev,
                      focusSchedules: prev.focusSchedules.map((s) =>
                        s.id === id ? { ...s, enabled: !s.enabled } : s
                      ),
                    }))
                  }
                  onDeleteSchedule={(id) =>
                    setState((prev) => ({
                      ...prev,
                      focusSchedules: prev.focusSchedules.filter((s) => s.id !== id),
                    }))
                  }
                />
              )}

              {activeTab === 'stats' && <StatsScreen state={state} />}

              {activeTab === 'settings' && (
                <SettingsScreen
                  state={state}
                  onUpdateSettings={(partial) =>
                    setState((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, ...partial },
                    }))
                  }
                  onUpdateStrictSettings={(partial) =>
                    runWithStrictCheck(
                      isGlobalStrictLocked,
                      'Modifier le Mode Strict',
                      'Le verrouillage strict est actuellement actif.',
                      state.strict.strictLockUntil,
                      () => {
                        setState((prev) => ({
                          ...prev,
                          strict: { ...prev.strict, ...partial },
                        }));
                      }
                    )
                  }
                  onResetAllData={() =>
                    runWithStrictCheck(
                      isGlobalStrictLocked || !!state.activeSession?.strictMode,
                      'Réinitialiser FocusPro',
                      'Impossible de réinitialiser pendant un verrouillage strict sans validation.',
                      state.strict.strictLockUntil || state.activeSession?.phaseEndsAt,
                      () => {
                        const fresh = createDefaultState();
                        setState(fresh);
                        pushToast('Données réinitialisées', 'Les valeurs par défaut ont été restaurées.', 'info');
                      }
                    )
                  }
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Fixed Bottom Thumb Navigation Bar (Mobile) */}
      <nav
        aria-label="Barre de navigation inférieure"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#09090B]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-6 items-center h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors relative ${
                  active ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {active && (
                  <span
                    className={`absolute top-0 w-7 h-0.5 rounded-full ${
                      item.id === 'block' ? 'bg-rose-500' : 'bg-violet-500'
                    }`}
                  />
                )}
                <Icon
                  className={`w-5 h-5 ${
                    active
                      ? item.id === 'block'
                        ? 'text-rose-400'
                        : 'text-violet-400'
                      : 'text-zinc-500'
                  }`}
                />
                <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed top-3 right-3 z-40 rounded-xl bg-zinc-900 border border-white/[0.12] px-3 py-2 text-xs text-zinc-200 flex items-center gap-2 shadow-lg">
          <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Hors ligne · Données locales actives</span>
        </div>
      )}

      {/* Toast Alerts Stack */}
      <div className="fixed top-4 right-4 z-50 space-y-2 max-w-xs w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-2xl border p-3.5 shadow-2xl backdrop-blur-md flex items-start justify-between gap-3 ${
              t.variant === 'danger'
                ? 'bg-rose-950/95 border-rose-500/40 text-rose-100'
                : t.variant === 'warning'
                  ? 'bg-[#18161F]/95 border-amber-500/40 text-amber-100'
                  : t.variant === 'success'
                    ? 'bg-[#14151F]/95 border-violet-500/40 text-violet-100'
                    : 'bg-[#14151A]/95 border-white/[0.12] text-zinc-100'
            }`}
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold">{t.title}</p>
              <p className="text-[11px] opacity-85 mt-0.5 leading-snug">{t.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="text-zinc-400 hover:text-white shrink-0"
              aria-label="Fermer la notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Live Android App Launch & Blocker Sandbox Modal */}
      <AppLaunchSimulator
        app={simulatedApp}
        state={state}
        onTickSecond={handleTickAppUsage}
        onBlockIntercepted={handleBlockIntercepted}
        onRequestStrictUnlock={(app) => {
          const evalStatus = evaluateAppBlockStatus(app, state, nowMs);
          runWithStrictCheck(
            true,
            `Débloquer ${app.name}`,
            evalStatus.strictLocked
              ? 'Application protégée par le Mode Strict.'
              : 'Confirmez pour lever le blocage manuel/temporaire.',
            evalStatus.unlockAtMs,
            () => {
              setState((prev) => ({
                ...prev,
                apps: prev.apps.map((a) =>
                  a.id === app.id
                    ? { ...a, isBlockedManually: false, quickBlockUntil: null }
                    : a
                ),
              }));
              pushToast(`${app.name} débloquée`, 'Blocage manuel et temporaire levés.', 'info');
            }
          );
        }}
        onClose={() => setSimulatedAppId(null)}
      />

      {/* Strict Mode Challenge / Lock Modal */}
      <StrictUnlockModal
        isOpen={!!strictGuard}
        title={strictGuard?.title || ''}
        reason={strictGuard?.reason || ''}
        strict={state.strict}
        lockEndsAtMs={strictGuard?.lockEndsAtMs}
        onSuccessUnlock={() => {
          strictGuard?.onUnlock();
          setStrictGuard(null);
        }}
        onClose={() => setStrictGuard(null)}
      />
    </div>
  );
}

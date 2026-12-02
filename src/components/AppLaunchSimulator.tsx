import React, { useEffect } from 'react';
import { Clock, FastForward, ShieldBan, Smartphone, X } from 'lucide-react';
import { FocusProState, MonitoredApp } from '../types';
import { evaluateAppBlockStatus } from '../utils/blockingEngine';
import { formatDigitalClock, formatDurationCompact } from '../utils/storage';

interface AppLaunchSimulatorProps {
  app: MonitoredApp | null;
  state: FocusProState;
  onTickSecond: (appId: string, seconds: number) => void;
  onBlockIntercepted: () => void;
  onRequestStrictUnlock: (app: MonitoredApp) => void;
  onClose: () => void;
}

export const AppLaunchSimulator: React.FC<AppLaunchSimulatorProps> = ({
  app,
  state,
  onTickSecond,
  onBlockIntercepted,
  onRequestStrictUnlock,
  onClose,
}) => {
  const evaluation = app ? evaluateAppBlockStatus(app, state) : null;

  useEffect(() => {
    if (!app || !evaluation || evaluation.isBlocked) return;
    const interval = window.setInterval(() => {
      onTickSecond(app.id, 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [app?.id, evaluation?.isBlocked, onTickSecond]);

  useEffect(() => {
    if (app && evaluation?.isBlocked) {
      onBlockIntercepted();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app?.id, evaluation?.isBlocked]);

  if (!app || !evaluation) return null;

  const limitSeconds = app.limitEnabled && app.dailyLimitMinutes ? app.dailyLimitMinutes * 60 : null;
  const remainingSec = limitSeconds !== null ? Math.max(0, limitSeconds - app.usageSecondsToday) : null;
  const pct = limitSeconds ? Math.min(100, Math.round((app.usageSecondsToday / limitSeconds) * 100)) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#111217] border border-white/[0.1] overflow-hidden shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.06] bg-[#09090B]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Smartphone className="w-4 h-4 text-zinc-400 shrink-0" />
            <span className="text-xs text-zinc-400 truncate">
              Simulateur d'ouverture Android · {app.packageName}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/5"
            aria-label="Fermer le simulateur"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {evaluation.isBlocked ? (
          <div className="p-7 text-center space-y-5 bg-gradient-to-b from-rose-950/30 via-[#111217] to-[#09090B]">
            <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400">
              <ShieldBan className="w-8 h-8" />
            </div>

            <div>
              <p className="text-xs font-medium text-rose-400 mb-1">Application bloquée par FocusPro</p>
              <h3 className="text-2xl font-bold text-white">{app.name} est inaccessible</h3>
              <p className="text-sm text-zinc-400 mt-2">
                {evaluation.reasons[0]}
              </p>
            </div>

            {evaluation.reasons.length > 1 && (
              <div className="text-left rounded-xl bg-[#09090B] border border-white/[0.06] p-3.5 space-y-1">
                {evaluation.reasons.map((r, i) => (
                  <p key={i} className="text-xs text-zinc-400">
                    • {r}
                  </p>
                ))}
              </div>
            )}

            {evaluation.unlockAtMs && (
              <div className="text-xs text-zinc-400 font-mono-num">
                Fin prévue : {new Date(evaluation.unlockAtMs).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="w-full h-12 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white transition-colors"
              >
                Fermer et revenir à mes priorités
              </button>
              <button
                type="button"
                onClick={() => onRequestStrictUnlock(app)}
                className="w-full h-11 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-300 transition-colors"
              >
                {evaluation.strictLocked ? 'Déverrouillage strict requis' : 'Lever le blocage temporaire'}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-6">
            <div className="flex items-center gap-4">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-display font-bold text-lg shrink-0"
                style={{ backgroundColor: `${app.accentColor}28`, border: `1px solid ${app.accentColor}66`, color: '#fff' }}
              >
                {app.iconGlyph}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-xl font-bold text-white truncate">{app.name}</h3>
                <p className="text-xs text-zinc-400">{app.category} · Session active en cours</p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#09090B] border border-white/[0.08] p-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-violet-400" />
                  Temps aujourd'hui
                </span>
                <span className="font-mono-num text-white font-semibold">
                  {formatDigitalClock(app.usageSecondsToday)}
                </span>
              </div>

              {limitSeconds !== null && (
                <>
                  <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${pct >= 80 ? 'bg-rose-500' : 'bg-violet-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-zinc-400 font-mono-num">
                    <span>Limite : {app.dailyLimitMinutes} min</span>
                    <span className={remainingSec !== null && remainingSec <= 300 ? 'text-rose-400' : 'text-zinc-300'}>
                      Restant : {formatDurationCompact(remainingSec || 0)}
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs text-zinc-400">
                Le chronomètre mesure l'utilisation en direct. Testez le seuil d'alerte ou le blocage automatique :
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onTickSecond(app.id, 5 * 60)}
                  className="h-11 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <FastForward className="w-3.5 h-3.5 text-violet-400" />
                  Simuler +5 min
                </button>
                <button
                  type="button"
                  onClick={() => onTickSecond(app.id, 15 * 60)}
                  className="h-11 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-zinc-200 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <FastForward className="w-3.5 h-3.5 text-rose-400" />
                  Simuler +15 min
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full h-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm font-medium text-white transition-colors"
            >
              Quitter {app.name}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

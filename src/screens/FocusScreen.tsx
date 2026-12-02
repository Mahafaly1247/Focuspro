import React, { useState } from 'react';
import { Calendar, Lock, Pause, Play, Plus, RotateCcw, SkipForward, Trash2 } from 'lucide-react';
import { ProgressRing } from '../components/Charts';
import { FocusPreset, FocusProState, FocusSchedule } from '../types';
import { formatDigitalClock } from '../utils/storage';

interface FocusScreenProps {
  state: FocusProState;
  nowMs: number;
  onStartSession: (config: {
    label: string;
    focusMinutes: number;
    breakMinutes: number;
    cycles: number;
    blockedAppIds: string[];
    strictMode: boolean;
  }) => void;
  onTogglePauseSession: () => void;
  onStopSession: () => void;
  onSkipPhase: () => void;
  onAddSchedule: (sched: Omit<FocusSchedule, 'id'>) => void;
  onToggleSchedule: (id: string) => void;
  onDeleteSchedule: (id: string) => void;
}

const PRESETS: FocusPreset[] = [
  { id: 'pomodoro', label: 'Pomodoro', focusMinutes: 25, breakMinutes: 5, cycles: 4 },
  { id: 'deepwork', label: 'Deep Work', focusMinutes: 50, breakMinutes: 10, cycles: 2 },
  { id: 'sprint', label: 'Sprint', focusMinutes: 15, breakMinutes: 3, cycles: 3 },
];

export const FocusScreen: React.FC<FocusScreenProps> = ({
  state,
  nowMs,
  onStartSession,
  onTogglePauseSession,
  onStopSession,
  onSkipPhase,
  onAddSchedule,
  onToggleSchedule,
  onDeleteSchedule,
}) => {
  const [selectedPreset, setSelectedPreset] = useState<string>('pomodoro');
  const [customLabel, setCustomLabel] = useState('Session Concentration');
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [cycles, setCycles] = useState(4);
  const [strictMode, setStrictMode] = useState(true);
  const [blockedAppIds, setBlockedAppIds] = useState<string[]>([
    'instagram',
    'tiktok',
    'youtube',
    'x-twitter',
    'clash-royale',
  ]);

  // Scheduled focus sessions form
  const [showSchedForm, setShowSchedForm] = useState(false);
  const [schedName, setSchedName] = useState('');
  const [schedStart, setSchedStart] = useState('14:00');
  const [schedDuration, setSchedDuration] = useState(45);
  const [schedDays, setSchedDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [schedStrict, setSchedStrict] = useState(true);

  const selectPreset = (preset: FocusPreset) => {
    setSelectedPreset(preset.id);
    setCustomLabel(preset.label);
    setFocusMinutes(preset.focusMinutes);
    setBreakMinutes(preset.breakMinutes);
    setCycles(preset.cycles);
  };

  const session = state.activeSession;
  let remainingSec = focusMinutes * 60;
  let totalPhaseSec = focusMinutes * 60;

  if (session) {
    totalPhaseSec = session.phase === 'focus' ? session.focusDurationSec : session.breakDurationSec;
    remainingSec = session.isPaused
      ? session.remainingSecWhenPaused || 0
      : Math.max(0, Math.ceil((session.phaseEndsAt - nowMs) / 1000));
  }

  const progress = totalPhaseSec > 0 ? (totalPhaseSec - remainingSec) / totalPhaseSec : 0;

  const handleCreateSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedName.trim()) return;
    onAddSchedule({
      name: schedName.trim(),
      enabled: true,
      daysOfWeek: schedDays,
      startTime: schedStart,
      durationMinutes: schedDuration,
      appIds: blockedAppIds,
      strictMode: schedStrict,
    });
    setSchedName('');
    setShowSchedForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Timer & Live Controls */}
        <section className="lg:col-span-6 rounded-3xl bg-[#131419] border border-white/[0.08] p-6 sm:p-8 flex flex-col items-center text-center">
          <div className="w-full flex items-center justify-between text-xs text-zinc-400 mb-6">
            <span>
              {session
                ? `${session.phase === 'focus' ? 'Concentration' : 'Pause'} · Cycle ${session.currentCycle}/${session.totalCycles}`
                : `${customLabel} · ${cycles} cycle${cycles > 1 ? 's' : ''}`}
            </span>
            {(session ? session.strictMode : strictMode) && (
              <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
                <Lock className="w-3.5 h-3.5" />
                Mode strict
              </span>
            )}
          </div>

          <ProgressRing
            progress={session ? progress : 0}
            size={236}
            strokeWidth={14}
            accent={session?.phase === 'break' ? 'violet' : session ? 'crimson' : 'violet'}
          >
            <span className="text-xs text-zinc-400 mb-1">
              {session ? (session.phase === 'focus' ? 'Temps restant' : 'Temps de repos') : 'Durée prévue'}
            </span>
            <span className="text-4xl sm:text-5xl font-bold font-mono-num text-white tracking-tight">
              {formatDigitalClock(remainingSec)}
            </span>
            <span className="text-xs text-zinc-400 mt-2">
              {session
                ? `${session.blockedAppIds.length} apps bloquées`
                : `Pause : ${breakMinutes} min`}
            </span>
          </ProgressRing>

          {session ? (
            <div className="mt-7 w-full max-w-sm flex items-center gap-3">
              <button
                type="button"
                onClick={onTogglePauseSession}
                className="flex-1 h-12 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
              >
                {session.isPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
                {session.isPaused ? 'Reprendre' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={onSkipPhase}
                title="Passer à la phase suivante"
                className="min-h-[48px] min-w-[48px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-200 flex items-center justify-center transition-colors"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onStopSession}
                title="Arrêter la session"
                className="min-h-[48px] min-w-[48px] px-3 rounded-xl bg-rose-600/15 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 flex items-center justify-center transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="mt-7 w-full max-w-sm">
              <button
                type="button"
                onClick={() =>
                  onStartSession({
                    label: customLabel,
                    focusMinutes,
                    breakMinutes,
                    cycles,
                    blockedAppIds,
                    strictMode,
                  })
                }
                className="w-full h-12 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                Démarrer la session ({focusMinutes} min)
              </button>
            </div>
          )}
        </section>

        {/* Right: Timer Configuration */}
        <section className="lg:col-span-6 rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white">Paramètres du minuteur</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Choisissez un format ou personnalisez la durée de travail et de repos.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={!!session}
                onClick={() => selectPreset(p)}
                className={`p-3 rounded-2xl border text-left transition-colors disabled:opacity-50 ${
                  selectedPreset === p.id
                    ? 'bg-violet-600/15 border-violet-500/50 text-white'
                    : 'bg-[#09090B] border-white/[0.08] text-zinc-400 hover:text-white'
                }`}
              >
                <p className="text-xs font-semibold truncate">{p.label}</p>
                <p className="text-[11px] font-mono-num text-zinc-400 mt-0.5">
                  {p.focusMinutes}m / {p.breakMinutes}m
                </p>
              </button>
            ))}
          </div>

          <div className="space-y-4 rounded-2xl bg-[#09090B] border border-white/[0.07] p-4">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-zinc-300">Durée de concentration</span>
                <span className="font-mono-num text-violet-400 font-semibold">{focusMinutes} min</span>
              </div>
              <input
                type="range"
                min={5}
                max={120}
                step={5}
                disabled={!!session}
                value={focusMinutes}
                onChange={(e) => {
                  setSelectedPreset('custom');
                  setFocusMinutes(Number(e.target.value));
                }}
                className="w-full accent-violet-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-zinc-300">Pause programmée entre cycles</span>
                <span className="font-mono-num text-zinc-300 font-semibold">{breakMinutes} min</span>
              </div>
              <input
                type="range"
                min={0}
                max={30}
                step={1}
                disabled={!!session}
                value={breakMinutes}
                onChange={(e) => {
                  setSelectedPreset('custom');
                  setBreakMinutes(Number(e.target.value));
                }}
                className="w-full accent-violet-500"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-zinc-300">Nombre de cycles</span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4].map((c) => (
                  <button
                    key={c}
                    type="button"
                    disabled={!!session}
                    onClick={() => setCycles(c)}
                    className={`w-9 h-9 rounded-lg text-xs font-mono-num font-semibold ${
                      cycles === c
                        ? 'bg-violet-600 text-white'
                        : 'bg-[#131419] text-zinc-400 border border-white/[0.08]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-medium text-zinc-300">
              Applications bloquées pendant la session ({blockedAppIds.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {state.apps.map((app) => {
                const active = blockedAppIds.includes(app.id);
                return (
                  <button
                    key={app.id}
                    type="button"
                    disabled={!!session}
                    onClick={() =>
                      setBlockedAppIds((prev) =>
                        prev.includes(app.id) ? prev.filter((x) => x !== app.id) : [...prev, app.id]
                      )
                    }
                    className={`min-h-[36px] px-3 rounded-xl text-xs border transition-colors disabled:opacity-50 ${
                      active
                        ? 'bg-rose-600/20 border-rose-500/40 text-rose-200'
                        : 'bg-[#09090B] border-white/[0.08] text-zinc-400'
                    }`}
                  >
                    {app.name}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 rounded-2xl bg-[#09090B] border border-white/[0.07] p-3.5 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-white">Activer le Mode Strict sur cette session</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">Empêche d'arrêter ou de mettre en pause facilement.</p>
            </div>
            <input
              type="checkbox"
              disabled={!!session}
              checked={strictMode}
              onChange={(e) => setStrictMode(e.target.checked)}
              className="w-4 h-4 accent-rose-500"
            />
          </label>
        </section>
      </div>

      {/* Scheduled Focus Sessions */}
      <section className="rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-white inline-flex items-center gap-2">
              <Calendar className="w-4 h-4 text-violet-400" />
              Sessions de concentration programmées
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Planifiez vos créneaux quotidiens pour automatiser vos routines de travail.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSchedForm((v) => !v)}
            className="min-h-[40px] px-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Programmer
          </button>
        </div>

        {showSchedForm && (
          <form onSubmit={handleCreateSchedule} className="rounded-2xl bg-[#09090B] border border-violet-500/30 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Nom de la session</label>
              <input
                type="text"
                required
                value={schedName}
                onChange={(e) => setSchedName(e.target.value)}
                placeholder="Ex : Deep Work Après-midi"
                className="w-full h-10 rounded-xl bg-[#131419] border border-white/[0.1] px-3 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Heure de début</label>
              <input
                type="time"
                value={schedStart}
                onChange={(e) => setSchedStart(e.target.value)}
                className="w-full h-10 rounded-xl bg-[#131419] border border-white/[0.1] px-3 text-sm font-mono-num text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Durée (min)</label>
              <input
                type="number"
                min={10}
                max={180}
                value={schedDuration}
                onChange={(e) => setSchedDuration(Number(e.target.value))}
                className="w-full h-10 rounded-xl bg-[#131419] border border-white/[0.1] px-3 text-sm font-mono-num text-white"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={schedStrict}
                  onChange={(e) => setSchedStrict(e.target.checked)}
                  className="accent-rose-500"
                />
                Strict
              </label>
              <button type="submit" className="flex-1 h-10 rounded-xl bg-violet-600 text-xs font-semibold text-white">
                Enregistrer
              </button>
            </div>
            <div className="sm:col-span-4 flex items-center gap-1.5">
              {['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((l, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    setSchedDays((prev) =>
                      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
                    )
                  }
                  className={`w-8 h-8 rounded-lg text-xs font-semibold ${
                    schedDays.includes(idx) ? 'bg-violet-600 text-white' : 'bg-[#131419] text-zinc-400'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {state.focusSchedules.map((sched) => (
            <div
              key={sched.id}
              className="rounded-2xl bg-[#09090B] border border-white/[0.07] p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-white truncate">{sched.name}</p>
                  {sched.strictMode && <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                </div>
                <p className="text-xs font-mono-num text-zinc-400 mt-1">
                  {sched.startTime} · {sched.durationMinutes} min ·{' '}
                  {sched.daysOfWeek.map((d) => ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'][d]).join(' ')}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleSchedule(sched.id)}
                  className={`h-9 px-3 rounded-xl text-xs font-medium ${
                    sched.enabled ? 'bg-violet-600 text-white' : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {sched.enabled ? 'Active' : 'Inactive'}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSchedule(sched.id)}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-400"
                  aria-label="Supprimer la session programmée"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

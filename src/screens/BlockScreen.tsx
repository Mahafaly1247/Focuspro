import React, { useState } from 'react';
import { CalendarClock, Coffee, Lock, Plus, Shield, ShieldCheck, Trash2 } from 'lucide-react';
import { BlockRule, FocusProState, MonitoredApp, RestPeriod } from '../types';
import { evaluateAppBlockStatus } from '../utils/blockingEngine';
import { formatDigitalClock } from '../utils/storage';

interface BlockScreenProps {
  state: FocusProState;
  nowMs: number;
  onToggleManualBlock: (appId: string) => void;
  onSetQuickBlock: (appIds: string[], durationMinutes: number) => void;
  onClearQuickBlock: (appId: string) => void;
  onToggleRule: (ruleId: string) => void;
  onAddRule: (rule: Omit<BlockRule, 'id'>) => void;
  onDeleteRule: (ruleId: string) => void;
  onToggleRestPeriod: (restId: string) => void;
  onAddRestPeriod: (rest: Omit<RestPeriod, 'id'>) => void;
  onActivateStrictLock: (minutes: number) => void;
  onRequestDisableStrict: () => void;
  onLaunchApp: (app: MonitoredApp) => void;
}

const DAY_LABELS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

export const BlockScreen: React.FC<BlockScreenProps> = ({
  state,
  nowMs,
  onToggleManualBlock,
  onSetQuickBlock,
  onClearQuickBlock,
  onToggleRule,
  onAddRule,
  onDeleteRule,
  onToggleRestPeriod,
  onAddRestPeriod,
  onActivateStrictLock,
  onRequestDisableStrict,
  onLaunchApp,
}) => {
  const [subTab, setSubTab] = useState<'quick' | 'schedules' | 'strict'>('quick');
  const [selectedIds, setSelectedIds] = useState<string[]>(['instagram', 'tiktok']);
  const [quickMinutes, setQuickMinutes] = useState<number>(60);

  // New schedule rule state
  const [showRuleForm, setShowRuleForm] = useState(false);
  const [ruleName, setRuleName] = useState('');
  const [ruleStart, setRuleStart] = useState('09:00');
  const [ruleEnd, setRuleEnd] = useState('17:00');
  const [ruleDays, setRuleDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [ruleApps, setRuleApps] = useState<string[]>(['instagram', 'tiktok', 'youtube']);
  const [ruleStrict, setRuleStrict] = useState(false);

  // New rest period state
  const [showRestForm, setShowRestForm] = useState(false);
  const [restName, setRestName] = useState('');
  const [restStart, setRestStart] = useState('22:00');
  const [restEnd, setRestEnd] = useState('07:00');
  const [restBlockDistractions, setRestBlockDistractions] = useState(true);

  const [strictDurationMin, setStrictDurationMin] = useState(120);

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim() || ruleApps.length === 0) return;
    onAddRule({
      name: ruleName.trim(),
      enabled: true,
      appIds: ruleApps,
      daysOfWeek: ruleDays,
      startTime: ruleStart,
      endTime: ruleEnd,
      strictProtected: ruleStrict,
    });
    setRuleName('');
    setShowRuleForm(false);
  };

  const handleCreateRest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restName.trim()) return;
    onAddRestPeriod({
      name: restName.trim(),
      enabled: true,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      startTime: restStart,
      endTime: restEnd,
      blockDistractions: restBlockDistractions,
    });
    setRestName('');
    setShowRestForm(false);
  };

  const strictRemainingSec = state.strict.strictLockUntil
    ? Math.max(0, Math.ceil((state.strict.strictLockUntil - nowMs) / 1000))
    : 0;

  return (
    <div className="space-y-5">
      {/* Segmented Sub-Navigation */}
      <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[#131419] border border-white/[0.08] w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setSubTab('quick')}
          className={`flex-1 sm:flex-none min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
            subTab === 'quick' ? 'bg-rose-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Blocage direct
        </button>
        <button
          type="button"
          onClick={() => setSubTab('schedules')}
          className={`flex-1 sm:flex-none min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
            subTab === 'schedules' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Horaires & Repos
        </button>
        <button
          type="button"
          onClick={() => setSubTab('strict')}
          className={`flex-1 sm:flex-none min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
            subTab === 'strict' ? 'bg-rose-600 text-white' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Mode Strict
        </button>
      </div>

      {subTab === 'quick' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Temporary Quick Block Builder */}
          <section className="lg:col-span-5 rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-6 space-y-5 h-fit">
            <div>
              <h3 className="text-lg font-semibold text-white">Blocage temporaire rapide</h3>
              <p className="text-xs text-zinc-400 mt-1">
                Sélectionnez les applications à bloquer immédiatement pendant une durée choisie.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {state.apps.map((app) => {
                const selected = selectedIds.includes(app.id);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => toggleSelectId(app.id)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-rose-600/20 border-rose-500/50 text-rose-200'
                        : 'bg-[#09090B] border-white/[0.08] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {app.name}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <span className="block text-xs text-zinc-400">Durée du blocage</span>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: '15 min', val: 15 },
                  { label: '30 min', val: 30 },
                  { label: '1 h', val: 60 },
                  { label: '3 h', val: 180 },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setQuickMinutes(opt.val)}
                    className={`h-10 rounded-xl text-xs font-mono-num font-medium border transition-colors ${
                      quickMinutes === opt.val
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                        : 'bg-[#09090B] text-zinc-400 border-white/[0.08] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => onSetQuickBlock(selectedIds, quickMinutes)}
              className="w-full h-12 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Shield className="w-4 h-4" />
              Bloquer {selectedIds.length} app{selectedIds.length > 1 ? 's' : ''} ({quickMinutes} min)
            </button>
          </section>

          {/* App-by-app Block Status List */}
          <section className="lg:col-span-7 rounded-3xl bg-[#131419] border border-white/[0.08] divide-y divide-white/[0.06]">
            <div className="p-5 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-white">État de blocage par application</h3>
                <p className="text-xs text-zinc-400 mt-0.5">Activez un blocage manuel ou testez l'interception.</p>
              </div>
            </div>

            {state.apps.map((app) => {
              const evalStatus = evaluateAppBlockStatus(app, state, nowMs);
              const quickRem =
                app.quickBlockUntil && app.quickBlockUntil > nowMs
                  ? Math.ceil((app.quickBlockUntil - nowMs) / 1000)
                  : null;

              return (
                <div key={app.id} className="p-4 sm:px-5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center font-display font-bold text-xs text-white shrink-0"
                      style={{
                        backgroundColor: `${app.accentColor}22`,
                        border: `1px solid ${app.accentColor}55`,
                      }}
                    >
                      {app.iconGlyph}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{app.name}</p>
                      <p className="text-xs text-zinc-400 truncate">
                        {evalStatus.isBlocked
                          ? evalStatus.reasons[0]
                          : 'Autorisée actuellement'}
                        {quickRem !== null && ` · ${formatDigitalClock(quickRem)}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {quickRem !== null && (
                      <button
                        type="button"
                        onClick={() => onClearQuickBlock(app.id)}
                        className="min-h-[40px] px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs text-zinc-300 whitespace-nowrap"
                      >
                        Lever
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleManualBlock(app.id)}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium border whitespace-nowrap transition-colors ${
                        app.isBlockedManually
                          ? 'bg-rose-600 border-rose-500 text-white'
                          : 'bg-[#09090B] border-white/[0.08] text-zinc-300 hover:text-white'
                      }`}
                    >
                      {app.isBlockedManually ? 'Bloquée' : 'Bloquer'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onLaunchApp(app)}
                      className="min-h-[40px] px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-zinc-200 whitespace-nowrap"
                    >
                      Tester
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}

      {subTab === 'schedules' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Scheduled Block Rules */}
          <section className="rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-white inline-flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-violet-400" />
                  Plages de blocage programmées
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">Bloque automatiquement aux heures définies.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowRuleForm((v) => !v)}
                className="min-h-[40px] px-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Nouvelle règle
              </button>
            </div>

            {showRuleForm && (
              <form onSubmit={handleCreateRule} className="rounded-2xl bg-[#09090B] border border-violet-500/30 p-4 space-y-3">
                <input
                  type="text"
                  required
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  placeholder="Nom (ex : Révisions soir)"
                  className="w-full h-10 rounded-xl bg-[#131419] border border-white/[0.1] px-3 text-sm text-white focus:outline-none focus:border-violet-500"
                />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Début</label>
                    <input
                      type="time"
                      value={ruleStart}
                      onChange={(e) => setRuleStart(e.target.value)}
                      className="w-full h-10 rounded-xl bg-[#131419] border border-white/[0.1] px-3 text-sm font-mono-num text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Fin</label>
                    <input
                      type="time"
                      value={ruleEnd}
                      onChange={(e) => setRuleEnd(e.target.value)}
                      className="w-full h-10 rounded-xl bg-[#131419] border border-white/[0.1] px-3 text-sm font-mono-num text-white"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {DAY_LABELS.map((lbl, idx) => {
                    const active = ruleDays.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setRuleDays((prev) =>
                            prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx]
                          )
                        }
                        className={`w-9 h-9 rounded-lg text-xs font-semibold ${
                          active ? 'bg-violet-600 text-white' : 'bg-[#131419] text-zinc-400 border border-white/[0.08]'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {state.apps.map((app) => {
                    const sel = ruleApps.includes(app.id);
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() =>
                          setRuleApps((prev) =>
                            prev.includes(app.id) ? prev.filter((x) => x !== app.id) : [...prev, app.id]
                          )
                        }
                        className={`px-2.5 py-1.5 rounded-lg text-xs ${
                          sel ? 'bg-rose-600/25 text-rose-200 border border-rose-500/40' : 'bg-[#131419] text-zinc-400 border border-white/[0.08]'
                        }`}
                      >
                        {app.name}
                      </button>
                    );
                  })}
                </div>
                <label className="flex items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={ruleStrict}
                    onChange={(e) => setRuleStrict(e.target.checked)}
                    className="accent-rose-500"
                  />
                  Protéger cette règle avec le Mode Strict
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRuleForm(false)}
                    className="h-9 px-3 rounded-lg text-xs text-zinc-400 hover:text-white"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-lg bg-violet-600 text-xs font-semibold text-white"
                  >
                    Créer
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {state.blockRules.map((rule) => (
                <div
                  key={rule.id}
                  className="rounded-2xl bg-[#09090B] border border-white/[0.07] p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-white truncate">{rule.name}</p>
                      {rule.strictProtected && <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                    </div>
                    <p className="text-xs font-mono-num text-zinc-400 mt-1">
                      {rule.startTime} — {rule.endTime} · {rule.appIds.length} apps
                    </p>
                    <p className="text-[11px] text-zinc-500 mt-1">
                      {rule.daysOfWeek.map((d) => ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'][d]).join(' · ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleRule(rule.id)}
                      className={`h-9 px-3 rounded-xl text-xs font-medium transition-colors ${
                        rule.enabled
                          ? 'bg-violet-600 text-white'
                          : 'bg-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {rule.enabled ? 'Active' : 'Inactive'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRule(rule.id)}
                      aria-label={`Supprimer ${rule.name}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-white/5"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Scheduled Breaks & Rest Times */}
          <section className="rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-white inline-flex items-center gap-2">
                  <Coffee className="w-4 h-4 text-rose-400" />
                  Pauses programmées & Repos
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">Définissez vos pauses repas, détente et sommeil.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowRestForm((v) => !v)}
                className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Ajouter
              </button>
            </div>

            {showRestForm && (
              <form onSubmit={handleCreateRest} className="rounded-2xl bg-[#09090B] border border-white/[0.1] p-4 space-y-3">
                <input
                  type="text"
                  required
                  value={restName}
                  onChange={(e) => setRestName(e.target.value)}
                  placeholder="Nom (ex : Pause café / Détente)"
                  className="w-full h-10 rounded-xl bg-[#131419] border border-white/[0.1] px-3 text-sm text-white"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="time"
                    value={restStart}
                    onChange={(e) => setRestStart(e.target.value)}
                    className="w-full h-10 rounded-xl bg-[#131419] border border-white/[0.1] px-3 text-sm font-mono-num text-white"
                  />
                  <input
                    type="time"
                    value={restEnd}
                    onChange={(e) => setRestEnd(e.target.value)}
                    className="w-full h-10 rounded-xl bg-[#131419] border border-white/[0.1] px-3 text-sm font-mono-num text-white"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={restBlockDistractions}
                    onChange={(e) => setRestBlockDistractions(e.target.checked)}
                    className="accent-rose-500"
                  />
                  Couper les distractions (réseaux, vidéos, jeux) pendant ce repos
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRestForm(false)}
                    className="h-9 px-3 text-xs text-zinc-400"
                  >
                    Annuler
                  </button>
                  <button type="submit" className="h-9 px-4 rounded-lg bg-rose-600 text-xs font-semibold text-white">
                    Enregistrer
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {state.restPeriods.map((rest) => (
                <div
                  key={rest.id}
                  className="rounded-2xl bg-[#09090B] border border-white/[0.07] p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">{rest.name}</p>
                    <p className="text-xs font-mono-num text-zinc-400 mt-1">
                      {rest.startTime} — {rest.endTime} ·{' '}
                      {rest.blockDistractions ? 'Distractions coupées' : 'Pause libre'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleRestPeriod(rest.id)}
                    className={`h-9 px-3.5 rounded-xl text-xs font-medium whitespace-nowrap ${
                      rest.enabled ? 'bg-rose-600 text-white' : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {rest.enabled ? 'Actif' : 'Inactif'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {subTab === 'strict' && (
        <section className="rounded-3xl bg-[#131419] border border-rose-500/20 p-5 sm:p-7 max-w-3xl space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">Mode Strict anti-contournement</h3>
              <p className="text-sm text-zinc-400 mt-1 leading-relaxed">
                Empêche de désactiver facilement vos blocages ou d'augmenter vos limites sur un coup de tête. Protégé localement même après redémarrage.
              </p>
            </div>
          </div>

          {state.strict.globalStrictActive && strictRemainingSec > 0 ? (
            <div className="rounded-2xl bg-[#09090B] border border-rose-500/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-rose-400">Mode strict actuellement verrouillé</p>
                <p className="text-2xl font-mono-num font-bold text-white mt-1">
                  {formatDigitalClock(strictRemainingSec)}
                </p>
                <p className="text-xs text-zinc-400 mt-1">
                  Méthode active :{' '}
                  {state.strict.method === 'timer_lock'
                    ? 'Verrouillage temporel irréversible'
                    : state.strict.method === 'pin'
                      ? 'Code PIN strict'
                      : 'Phrase de réflexion + délai'}
                </p>
              </div>
              <button
                type="button"
                onClick={onRequestDisableStrict}
                className="h-11 px-4 rounded-xl bg-white/[0.06] hover:bg-rose-600/20 border border-white/[0.1] text-xs font-semibold text-zinc-200 whitespace-nowrap"
              >
                Demander le déverrouillage
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#09090B] border border-white/[0.08] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-white">Durée du verrouillage strict</span>
                <span className="text-sm font-mono-num font-semibold text-rose-400">
                  {strictDurationMin >= 60
                    ? `${Math.floor(strictDurationMin / 60)} h ${strictDurationMin % 60 ? `${strictDurationMin % 60} min` : ''}`
                    : `${strictDurationMin} min`}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[30, 60, 120, 240].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setStrictDurationMin(m)}
                    className={`h-10 rounded-xl text-xs font-mono-num border ${
                      strictDurationMin === m
                        ? 'bg-rose-600 border-rose-500 text-white'
                        : 'bg-[#131419] border-white/[0.08] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {m >= 60 ? `${m / 60} h` : `${m} m`}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onActivateStrictLock(strictDurationMin)}
                className="w-full h-12 rounded-xl bg-rose-600 hover:bg-rose-500 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Lock className="w-4 h-4" />
                Verrouiller les paramètres en Mode Strict
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
};

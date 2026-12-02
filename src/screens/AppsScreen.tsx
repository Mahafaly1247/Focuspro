import React, { useState } from 'react';
import { Lock, Plus, Search, ShieldBan, SlidersHorizontal } from 'lucide-react';
import { AppCategory, FocusProState, MonitoredApp } from '../types';
import { evaluateAppBlockStatus } from '../utils/blockingEngine';
import { formatDurationCompact } from '../utils/storage';

interface AppsScreenProps {
  state: FocusProState;
  nowMs: number;
  onUpdateLimit: (appId: string, enabled: boolean, minutes: number | null) => void;
  onAddApp: (name: string, packageName: string, category: AppCategory, limitMinutes: number | null) => void;
  onLaunchApp: (app: MonitoredApp) => void;
}

const CATEGORIES: Array<'Toutes' | AppCategory> = [
  'Toutes',
  'Réseaux sociaux',
  'Vidéo & Streaming',
  'Jeux',
  'Messagerie',
  'Actualités',
  'Productivité',
];

export const AppsScreen: React.FC<AppsScreenProps> = ({
  state,
  nowMs,
  onUpdateLimit,
  onAddApp,
  onLaunchApp,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Toutes' | AppCategory>('Toutes');
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newName, setNewName] = useState('');
  const [newPkg, setNewPkg] = useState('');
  const [newCat, setNewCat] = useState<AppCategory>('Réseaux sociaux');
  const [newLimit, setNewLimit] = useState<number>(30);

  const filteredApps = state.apps
    .filter((app) => {
      const matchesSearch =
        app.name.toLowerCase().includes(search.toLowerCase()) ||
        app.packageName.toLowerCase().includes(search.toLowerCase());
      const matchesCat = categoryFilter === 'Toutes' || app.category === categoryFilter;
      return matchesSearch && matchesCat;
    })
    .sort((a, b) => b.usageSecondsToday - a.usageSecondsToday);

  const handleCreateApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const pkg =
      newPkg.trim() ||
      `com.android.${newName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')}`;
    onAddApp(newName.trim(), pkg, newCat, newLimit > 0 ? newLimit : null);
    setNewName('');
    setNewPkg('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Search + Add App Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher une application ou un paquet Android..."
            className="w-full h-11 rounded-xl bg-[#131419] border border-white/[0.08] pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="h-11 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Ajouter une app
        </button>
      </div>

      {/* Add App Drawer */}
      {showAddForm && (
        <form
          onSubmit={handleCreateApp}
          className="rounded-2xl bg-[#131419] border border-violet-500/30 p-5 space-y-4"
        >
          <h3 className="text-base font-semibold text-white">Ajouter une application Android à surveiller</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Nom de l'application</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ex : Twitch"
                className="w-full h-10 rounded-xl bg-[#09090B] border border-white/[0.1] px-3 text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Package Android (optionnel)</label>
              <input
                type="text"
                value={newPkg}
                onChange={(e) => setNewPkg(e.target.value)}
                placeholder="tv.twitch.android.app"
                className="w-full h-10 rounded-xl bg-[#09090B] border border-white/[0.1] px-3 text-sm font-mono-num text-white focus:outline-none focus:border-violet-500"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Catégorie</label>
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as AppCategory)}
                className="w-full h-10 rounded-xl bg-[#09090B] border border-white/[0.1] px-3 text-sm text-white focus:outline-none focus:border-violet-500"
              >
                {CATEGORIES.filter((c) => c !== 'Toutes').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Limite par défaut (min/jour)</label>
              <input
                type="number"
                min={0}
                max={600}
                value={newLimit}
                onChange={(e) => setNewLimit(Number(e.target.value))}
                className="w-full h-10 rounded-xl bg-[#09090B] border border-white/[0.1] px-3 text-sm font-mono-num text-white focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="h-10 px-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-zinc-300"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="h-10 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
            >
              Enregistrer l'application
            </button>
          </div>
        </form>
      )}

      {/* Category Segmented Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => {
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'bg-[#131419] text-zinc-400 hover:text-white border border-white/[0.06]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Applications List */}
      <div className="rounded-3xl bg-[#131419] border border-white/[0.08] divide-y divide-white/[0.06]">
        {filteredApps.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-400">
            Aucune application ne correspond à votre recherche.
          </div>
        ) : (
          filteredApps.map((app) => {
            const evaluation = evaluateAppBlockStatus(app, state, nowMs);
            const limitSec = app.limitEnabled && app.dailyLimitMinutes ? app.dailyLimitMinutes * 60 : null;
            const pct = limitSec ? Math.min(100, Math.round((app.usageSecondsToday / limitSec) * 100)) : null;
            const isEditing = editingAppId === app.id;

            return (
              <div key={app.id} className="p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center font-display font-bold text-sm text-white shrink-0"
                      style={{
                        backgroundColor: `${app.accentColor}22`,
                        border: `1px solid ${app.accentColor}55`,
                      }}
                    >
                      {app.iconGlyph}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm sm:text-base font-semibold text-white truncate">
                          {app.name}
                        </h4>
                        {evaluation.isBlocked && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-400 shrink-0">
                            <ShieldBan className="w-3.5 h-3.5" />
                            Bloquée
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 mt-0.5 truncate">
                        {app.category} · {app.opensToday} ouvertures ·{' '}
                        {app.limitEnabled && app.dailyLimitMinutes
                          ? `Limite ${app.dailyLimitMinutes} min/j`
                          : 'Sans limite'}
                      </p>

                      {pct !== null && (
                        <div className="mt-2 h-1.5 w-full max-w-md rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-400' : 'bg-violet-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                    <div className="text-left sm:text-right mr-1">
                      <p className="text-sm font-bold font-mono-num text-white">
                        {formatDurationCompact(app.usageSecondsToday)}
                      </p>
                      {pct !== null && (
                        <p className={`text-[11px] font-mono-num ${pct >= 100 ? 'text-rose-400' : 'text-zinc-400'}`}>
                          {pct} % utilisé
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setEditingAppId(isEditing ? null : app.id)}
                      className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                        isEditing
                          ? 'bg-violet-600/20 border-violet-500/40 text-violet-300'
                          : 'bg-[#09090B] border-white/[0.08] text-zinc-300 hover:text-white hover:border-white/20'
                      }`}
                    >
                      {evaluation.strictLocked ? <Lock className="w-3.5 h-3.5 text-rose-400" /> : <SlidersHorizontal className="w-3.5 h-3.5" />}
                      Limite
                    </button>

                    <button
                      type="button"
                      onClick={() => onLaunchApp(app)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white whitespace-nowrap transition-colors"
                    >
                      Ouvrir
                    </button>
                  </div>
                </div>

                {/* Inline Limit Editor */}
                {isEditing && (
                  <div className="mt-4 pt-4 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={app.limitEnabled}
                          onChange={(e) =>
                            onUpdateLimit(
                              app.id,
                              e.target.checked,
                              app.dailyLimitMinutes || 30
                            )
                          }
                          className="w-4 h-4 accent-violet-500 rounded"
                        />
                        <span className="text-xs font-medium text-zinc-200">
                          Activer une limite quotidienne
                        </span>
                      </label>
                    </div>

                    {app.limitEnabled && (
                      <div className="flex flex-wrap items-center gap-3 flex-1 sm:justify-end">
                        <input
                          type="range"
                          min={5}
                          max={180}
                          step={5}
                          value={app.dailyLimitMinutes || 30}
                          onChange={(e) =>
                            onUpdateLimit(app.id, true, Number(e.target.value))
                          }
                          className="w-40 accent-violet-500"
                        />
                        <div className="flex items-center gap-1.5">
                          {[15, 30, 45, 60, 90].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => onUpdateLimit(app.id, true, preset)}
                              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-mono-num transition-colors ${
                                app.dailyLimitMinutes === preset
                                  ? 'bg-violet-600 text-white'
                                  : 'bg-[#09090B] text-zinc-400 hover:text-white border border-white/[0.08]'
                              }`}
                            >
                              {preset}m
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { CalendarDays, Download, TrendingDown } from 'lucide-react';
import { BarChartDatum, HourlyActivityChart, InteractiveBarChart } from '../components/Charts';
import { DailyStatRecord, FocusProState } from '../types';
import { formatDurationCompact, getTodayISO } from '../utils/storage';

interface StatsScreenProps {
  state: FocusProState;
}

export const StatsScreen: React.FC<StatsScreenProps> = ({ state }) => {
  const [rangeDays, setRangeDays] = useState<7 | 14>(7);
  const todayISO = getTodayISO();

  const todayRecord: DailyStatRecord = useMemo(() => {
    const byAppSeconds: Record<string, number> = {};
    let totalScreenSeconds = 0;
    let opensCount = 0;
    for (const app of state.apps) {
      byAppSeconds[app.id] = app.usageSecondsToday;
      totalScreenSeconds += app.usageSecondsToday;
      opensCount += app.opensToday;
    }
    return {
      date: todayISO,
      totalScreenSeconds,
      focusSeconds: state.todayFocusSeconds,
      blocksTriggered: state.todayBlocksTriggered,
      opensCount,
      byAppSeconds,
      hourlyMinutes: state.todayHourlyMinutes,
    };
  }, [state, todayISO]);

  const allDays = useMemo(() => {
    const merged = [...state.history.filter((h) => h.date !== todayISO), todayRecord];
    return merged.sort((a, b) => a.date.localeCompare(b.date));
  }, [state.history, todayRecord, todayISO]);

  const [selectedDate, setSelectedDate] = useState<string>(todayISO);
  const visibleDays = allDays.slice(-rangeDays);

  const selectedRecord =
    allDays.find((d) => d.date === selectedDate) || allDays[allDays.length - 1];

  const chartData: BarChartDatum[] = visibleDays.map((day) => {
    const d = new Date(`${day.date}T12:00:00`);
    const isToday = day.date === todayISO;
    return {
      dateKey: day.date,
      label: isToday
        ? 'Auj.'
        : rangeDays === 7
          ? d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')
          : String(d.getDate()),
      fullLabel: isToday
        ? "Aujourd'hui"
        : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' }),
      primaryMinutes: Math.round(day.totalScreenSeconds / 60),
      secondaryMinutes: Math.round(day.focusSeconds / 60),
      isSelected: day.date === selectedRecord.date,
    };
  });

  const avgScreenSec = Math.round(
    visibleDays.reduce((s, d) => s + d.totalScreenSeconds, 0) / Math.max(1, visibleDays.length)
  );
  const totalFocusSec = visibleDays.reduce((s, d) => s + d.focusSeconds, 0);
  const totalBlocks = visibleDays.reduce((s, d) => s + d.blocksTriggered, 0);

  const appBreakdown = useMemo(() => {
    const entries = Object.entries(selectedRecord.byAppSeconds || {});
    return entries
      .map(([appId, seconds]) => {
        const found = state.apps.find((a) => a.id === appId);
        return {
          id: appId,
          name: found?.name || appId,
          color: found?.accentColor || '#8B5CF6',
          glyph: found?.iconGlyph || appId.slice(0, 2).toUpperCase(),
          seconds,
        };
      })
      .filter((x) => x.seconds > 0)
      .sort((a, b) => b.seconds - a.seconds);
  }, [selectedRecord, state.apps]);

  const handleExportCSV = () => {
    const headers = ['Date', 'Temps_Ecran_Min', 'Concentration_Min', 'Blocages', 'Ouvertures'];
    const rows = allDays.map((d) => [
      d.date,
      Math.round(d.totalScreenSeconds / 60),
      Math.round(d.focusSeconds / 60),
      d.blocksTriggered,
      d.opensCount,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `focuspro-historique-${todayISO}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#131419] border border-white/[0.08] w-fit">
          <button
            type="button"
            onClick={() => setRangeDays(7)}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors ${
              rangeDays === 7 ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            7 jours
          </button>
          <button
            type="button"
            onClick={() => setRangeDays(14)}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors ${
              rangeDays === 14 ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            14 jours
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          className="h-10 px-4 rounded-xl bg-[#131419] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-200 inline-flex items-center justify-center gap-2 whitespace-nowrap w-fit"
        >
          <Download className="w-3.5 h-3.5 text-violet-400" />
          Exporter l'historique (CSV)
        </button>
      </div>

      {/* Period Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#131419] border border-white/[0.08] p-4 sm:p-5">
          <p className="text-xs text-zinc-400">Moyenne quotidienne ({rangeDays} j)</p>
          <p className="text-2xl font-bold font-mono-num text-white mt-1">
            {formatDurationCompact(avgScreenSec)}
          </p>
          <p className="text-xs text-zinc-500 mt-1 inline-flex items-center gap-1">
            <TrendingDown className="w-3.5 h-3.5 text-violet-400" />
            Objectif : {formatDurationCompact(state.settings.dailyGoalMinutes * 60)}/j
          </p>
        </div>
        <div className="rounded-2xl bg-[#131419] border border-white/[0.08] p-4 sm:p-5">
          <p className="text-xs text-zinc-400">Temps concentré total</p>
          <p className="text-2xl font-bold font-mono-num text-violet-300 mt-1">
            {formatDurationCompact(totalFocusSec)}
          </p>
          <p className="text-xs text-zinc-500 mt-1">Sur les {rangeDays} derniers jours</p>
        </div>
        <div className="rounded-2xl bg-[#131419] border border-white/[0.08] p-4 sm:p-5">
          <p className="text-xs text-zinc-400">Distractions bloquées</p>
          <p className="text-2xl font-bold font-mono-num text-rose-400 mt-1">{totalBlocks}</p>
          <p className="text-xs text-zinc-500 mt-1">Tentatives interceptées</p>
        </div>
      </div>

      {/* Main Weekly/Biweekly Interactive Chart */}
      <section className="rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-6 space-y-3">
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-white">
            Évolution du temps d'écran et de la concentration
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Touchez une barre du graphique pour consulter l'historique détaillé de cette journée.
          </p>
        </div>

        <InteractiveBarChart
          data={chartData}
          goalMinutes={state.settings.dailyGoalMinutes}
          height={230}
          onSelectBar={(d) => {
            if (d.dateKey) setSelectedDate(d.dateKey);
          }}
        />
      </section>

      {/* Selected Day Historical Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-white inline-flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-rose-400" />
                Détail du{' '}
                {selectedRecord.date === todayISO
                  ? "jour (aujourd'hui)"
                  : new Date(`${selectedRecord.date}T12:00:00`).toLocaleDateString('fr-FR', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    })}
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5 font-mono-num">
                {formatDurationCompact(selectedRecord.totalScreenSeconds)} d'écran · {selectedRecord.opensCount} ouvertures · {selectedRecord.blocksTriggered} blocages
              </p>
            </div>
          </div>

          <HourlyActivityChart hourlyMinutes={selectedRecord.hourlyMinutes || Array(24).fill(0)} />

          <div className="pt-2 border-t border-white/[0.06]">
            <p className="text-xs text-zinc-400 mb-2">Historique rapide</p>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {[...allDays].reverse().slice(0, 10).map((d) => {
                const active = d.date === selectedRecord.date;
                const dateObj = new Date(`${d.date}T12:00:00`);
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => setSelectedDate(d.date)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-mono-num whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-zinc-100 text-zinc-950 font-semibold'
                        : 'bg-[#09090B] text-zinc-400 border border-white/[0.08] hover:text-white'
                    }`}
                  >
                    {d.date === todayISO
                      ? "Auj."
                      : dateObj.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="lg:col-span-6 rounded-3xl bg-[#131419] border border-white/[0.08] p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-semibold text-white">Répartition par application</h3>

          {appBreakdown.length === 0 ? (
            <p className="text-sm text-zinc-400 py-8 text-center">
              Aucune activité enregistrée pour cette date.
            </p>
          ) : (
            <div className="space-y-3.5">
              {appBreakdown.map((item) => {
                const share =
                  selectedRecord.totalScreenSeconds > 0
                    ? Math.round((item.seconds / selectedRecord.totalScreenSeconds) * 100)
                    : 0;
                return (
                  <div key={item.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-200">{item.name}</span>
                      <span className="font-mono-num text-zinc-400">
                        {formatDurationCompact(item.seconds)} · {share} %
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(3, share)}%`,
                          backgroundColor: item.color,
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
    </div>
  );
};

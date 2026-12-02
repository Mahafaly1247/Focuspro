import { FocusProState, MonitoredApp } from '../types';
import { isTimeInWindow } from './storage';

export interface BlockEvaluation {
  isBlocked: boolean;
  reasons: string[];
  strictLocked: boolean;
  unlockAtMs: number | null;
}

export function evaluateAppBlockStatus(
  app: MonitoredApp,
  state: FocusProState,
  nowMs: number = Date.now()
): BlockEvaluation {
  const nowDate = new Date(nowMs);
  const day = nowDate.getDay();
  const reasons: string[] = [];
  let strictLocked = false;
  let unlockAtMs: number | null = null;

  if (app.isBlockedManually) {
    reasons.push('Blocage permanent activé');
  }

  if (app.quickBlockUntil && app.quickBlockUntil > nowMs) {
    reasons.push('Blocage temporaire actif');
    unlockAtMs = app.quickBlockUntil;
  }

  if (
    app.limitEnabled &&
    app.dailyLimitMinutes !== null &&
    state.settings.autoBlockOnLimit &&
    app.usageSecondsToday >= app.dailyLimitMinutes * 60
  ) {
    reasons.push(`Limite quotidienne atteinte (${app.dailyLimitMinutes} min)`);
  }

  if (
    state.activeSession &&
    !state.activeSession.isPaused &&
    state.activeSession.phase === 'focus' &&
    state.activeSession.blockedAppIds.includes(app.id)
  ) {
    reasons.push(`Session « ${state.activeSession.label} » en cours`);
    if (state.activeSession.strictMode) {
      strictLocked = true;
    }
    unlockAtMs = unlockAtMs
      ? Math.max(unlockAtMs, state.activeSession.phaseEndsAt)
      : state.activeSession.phaseEndsAt;
  }

  for (const rule of state.blockRules) {
    if (!rule.enabled) continue;
    if (!rule.appIds.includes(app.id)) continue;
    if (!rule.daysOfWeek.includes(day)) continue;
    if (isTimeInWindow(nowDate, rule.startTime, rule.endTime)) {
      reasons.push(`Règle « ${rule.name} » (${rule.startTime}–${rule.endTime})`);
      if (rule.strictProtected) {
        strictLocked = true;
      }
    }
  }

  for (const rest of state.restPeriods) {
    if (!rest.enabled || !rest.blockDistractions) continue;
    if (!rest.daysOfWeek.includes(day)) continue;
    if (app.category === 'Productivité') continue;
    if (isTimeInWindow(nowDate, rest.startTime, rest.endTime)) {
      reasons.push(`Temps de repos « ${rest.name} »`);
    }
  }

  if (
    state.strict.globalStrictActive &&
    (!state.strict.strictLockUntil || state.strict.strictLockUntil > nowMs)
  ) {
    if (reasons.length > 0) {
      strictLocked = true;
    }
  }

  return {
    isBlocked: reasons.length > 0,
    reasons,
    strictLocked,
    unlockAtMs,
  };
}

export function isAnyFocusScheduleActiveNow(state: FocusProState, nowMs: number = Date.now()): boolean {
  const d = new Date(nowMs);
  const day = d.getDay();
  return state.restPeriods.some(
    (r) => r.enabled && r.daysOfWeek.includes(day) && isTimeInWindow(d, r.startTime, r.endTime)
  );
}

export function getActiveRestPeriod(state: FocusProState, nowMs: number = Date.now()) {
  const d = new Date(nowMs);
  const day = d.getDay();
  return state.restPeriods.find(
    (r) => r.enabled && r.daysOfWeek.includes(day) && isTimeInWindow(d, r.startTime, r.endTime)
  );
}

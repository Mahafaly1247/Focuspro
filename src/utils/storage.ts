import { DailyStatRecord, FocusProState, MonitoredApp } from '../types';

const DB_NAME = 'FocusProDB';
const DB_VERSION = 1;
const STORE_NAME = 'appState';
const STATE_KEY = 'primary_state_v1';
const LOCAL_STORAGE_KEY = 'focuspro_state_backup_v1';

export function getTodayISO(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getPastDateISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return getTodayISO(d);
}

const DEFAULT_APPS: MonitoredApp[] = [
  {
    id: 'instagram',
    name: 'Instagram',
    packageName: 'com.instagram.android',
    category: 'Réseaux sociaux',
    accentColor: '#E11D48',
    iconGlyph: 'IG',
    usageSecondsToday: 42 * 60 + 18,
    opensToday: 19,
    dailyLimitMinutes: 45,
    limitEnabled: true,
    isBlockedManually: false,
    quickBlockUntil: null,
    notified80Today: true,
    notified100Today: false,
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    packageName: 'com.zhiliaoapp.musically',
    category: 'Vidéo & Streaming',
    accentColor: '#F43F5E',
    iconGlyph: 'TT',
    usageSecondsToday: 31 * 60 + 40,
    opensToday: 14,
    dailyLimitMinutes: 30,
    limitEnabled: true,
    isBlockedManually: false,
    quickBlockUntil: null,
    notified80Today: true,
    notified100Today: true,
  },
  {
    id: 'youtube',
    name: 'YouTube',
    packageName: 'com.google.android.youtube',
    category: 'Vidéo & Streaming',
    accentColor: '#EF4444',
    iconGlyph: 'YT',
    usageSecondsToday: 54 * 60 + 12,
    opensToday: 8,
    dailyLimitMinutes: 60,
    limitEnabled: true,
    isBlockedManually: false,
    quickBlockUntil: null,
    notified80Today: true,
    notified100Today: false,
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    packageName: 'com.whatsapp',
    category: 'Messagerie',
    accentColor: '#10B981',
    iconGlyph: 'WA',
    usageSecondsToday: 26 * 60 + 5,
    opensToday: 28,
    dailyLimitMinutes: null,
    limitEnabled: false,
    isBlockedManually: false,
    quickBlockUntil: null,
    notified80Today: false,
    notified100Today: false,
  },
  {
    id: 'x-twitter',
    name: 'X (Twitter)',
    packageName: 'com.twitter.android',
    category: 'Actualités',
    accentColor: '#A1A1AA',
    iconGlyph: 'X',
    usageSecondsToday: 18 * 60 + 44,
    opensToday: 11,
    dailyLimitMinutes: 25,
    limitEnabled: true,
    isBlockedManually: false,
    quickBlockUntil: null,
    notified80Today: false,
    notified100Today: false,
  },
  {
    id: 'clash-royale',
    name: 'Jeux mobiles',
    packageName: 'com.supercell.clashroyale',
    category: 'Jeux',
    accentColor: '#8B5CF6',
    iconGlyph: 'JM',
    usageSecondsToday: 14 * 60 + 10,
    opensToday: 3,
    dailyLimitMinutes: 30,
    limitEnabled: true,
    isBlockedManually: true,
    quickBlockUntil: null,
    notified80Today: false,
    notified100Today: false,
  },
  {
    id: 'reddit',
    name: 'Reddit',
    packageName: 'com.reddit.frontpage',
    category: 'Réseaux sociaux',
    accentColor: '#F97316',
    iconGlyph: 'RD',
    usageSecondsToday: 11 * 60 + 30,
    opensToday: 5,
    dailyLimitMinutes: 30,
    limitEnabled: false,
    isBlockedManually: false,
    quickBlockUntil: null,
    notified80Today: false,
    notified100Today: false,
  },
  {
    id: 'notion',
    name: 'Notion',
    packageName: 'notion.id',
    category: 'Productivité',
    accentColor: '#7C3AED',
    iconGlyph: 'NT',
    usageSecondsToday: 22 * 60 + 50,
    opensToday: 6,
    dailyLimitMinutes: null,
    limitEnabled: false,
    isBlockedManually: false,
    quickBlockUntil: null,
    notified80Today: false,
    notified100Today: false,
  },
];

function buildInitialHistory(): DailyStatRecord[] {
  const templates = [
    { daysAgo: 13, mins: 245, focus: 50, blocks: 6, opens: 92 },
    { daysAgo: 12, mins: 228, focus: 75, blocks: 8, opens: 84 },
    { daysAgo: 11, mins: 260, focus: 45, blocks: 5, opens: 98 },
    { daysAgo: 10, mins: 198, focus: 90, blocks: 9, opens: 74 },
    { daysAgo: 9, mins: 215, focus: 60, blocks: 7, opens: 81 },
    { daysAgo: 8, mins: 185, focus: 110, blocks: 11, opens: 68 },
    { daysAgo: 7, mins: 204, focus: 75, blocks: 8, opens: 79 },
    { daysAgo: 6, mins: 232, focus: 60, blocks: 7, opens: 88 },
    { daysAgo: 5, mins: 190, focus: 100, blocks: 10, opens: 72 },
    { daysAgo: 4, mins: 176, focus: 120, blocks: 12, opens: 65 },
    { daysAgo: 3, mins: 210, focus: 80, blocks: 9, opens: 77 },
    { daysAgo: 2, mins: 164, focus: 135, blocks: 14, opens: 59 },
    { daysAgo: 1, mins: 152, focus: 145, blocks: 11, opens: 54 },
  ];

  return templates.map((t, idx) => {
    const totalSec = t.mins * 60;
    const hourly = Array.from({ length: 24 }, (_, h) => {
      if (h < 7 || h > 23) return 0;
      if (h >= 9 && h <= 12) return Math.round(t.mins * 0.05 + (idx % 3));
      if (h >= 13 && h <= 17) return Math.round(t.mins * 0.04 + ((h + idx) % 4));
      if (h >= 19 && h <= 22) return Math.round(t.mins * 0.09 + ((h * 2 + idx) % 6));
      return Math.round(t.mins * 0.03);
    });
    return {
      date: getPastDateISO(t.daysAgo),
      totalScreenSeconds: totalSec,
      focusSeconds: t.focus * 60,
      blocksTriggered: t.blocks,
      opensCount: t.opens,
      byAppSeconds: {
        instagram: Math.round(totalSec * 0.24),
        tiktok: Math.round(totalSec * 0.2),
        youtube: Math.round(totalSec * 0.26),
        whatsapp: Math.round(totalSec * 0.12),
        'x-twitter': Math.round(totalSec * 0.08),
        'clash-royale': Math.round(totalSec * 0.05),
        reddit: Math.round(totalSec * 0.03),
        notion: Math.round(totalSec * 0.02),
      },
      hourlyMinutes: hourly,
    };
  });
}

export function createDefaultState(): FocusProState {
  const hourlyToday = Array.from({ length: 24 }, (_, h) => {
    const nowHour = new Date().getHours();
    if (h > nowHour) return 0;
    if (h < 7) return 0;
    if (h === 8) return 14;
    if (h === 9) return 18;
    if (h === 12) return 29;
    if (h === 13) return 24;
    if (h >= 18 && h <= 21) return 22;
    return 11;
  });

  return {
    version: 1,
    lastActiveDate: getTodayISO(),
    apps: DEFAULT_APPS,
    blockRules: [
      {
        id: 'rule-work',
        name: 'Travail & Études',
        enabled: true,
        appIds: ['instagram', 'tiktok', 'youtube', 'x-twitter', 'clash-royale'],
        daysOfWeek: [1, 2, 3, 4, 5],
        startTime: '09:00',
        endTime: '12:30',
        strictProtected: false,
      },
      {
        id: 'rule-evening',
        name: 'Soirée sans défilement',
        enabled: false,
        appIds: ['tiktok', 'instagram', 'reddit'],
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        startTime: '21:30',
        endTime: '23:59',
        strictProtected: true,
      },
    ],
    focusSchedules: [
      {
        id: 'fsched-morning',
        name: 'Bloc concentration matin',
        enabled: true,
        daysOfWeek: [1, 2, 3, 4, 5],
        startTime: '09:30',
        durationMinutes: 50,
        appIds: ['instagram', 'tiktok', 'youtube', 'x-twitter'],
        strictMode: true,
      },
    ],
    restPeriods: [
      {
        id: 'rest-lunch',
        name: 'Pause déjeuner',
        enabled: true,
        daysOfWeek: [1, 2, 3, 4, 5],
        startTime: '12:30',
        endTime: '13:30',
        blockDistractions: false,
      },
      {
        id: 'rest-sleep',
        name: 'Temps de repos nocturne',
        enabled: true,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        startTime: '22:30',
        endTime: '07:00',
        blockDistractions: true,
      },
    ],
    activeSession: null,
    strict: {
      globalStrictActive: false,
      method: 'challenge_phrase',
      pinCode: '2580',
      strictLockUntil: null,
      cooldownSeconds: 15,
    },
    history: buildInitialHistory(),
    todayHourlyMinutes: hourlyToday,
    todayFocusSeconds: 50 * 60,
    todayBlocksTriggered: 4,
    settings: {
      dailyGoalMinutes: 180,
      notifyAt80Percent: true,
      notifyAtLimit: true,
      soundAlertsEnabled: true,
      autoBlockOnLimit: true,
      showRemainingBanner: true,
      themeContrast: 'carbon',
      notificationsPermissionAsked: false,
      usageAccessGrantedSim: true,
      accessibilityServiceGrantedSim: true,
      overlayPermissionGrantedSim: true,
      bootPersistenceVerified: true,
    },
  };
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadFocusProState(): Promise<FocusProState> {
  let loaded: FocusProState | null = null;

  try {
    const db = await openDB();
    loaded = await new Promise<FocusProState | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve((req.result as FocusProState) || null);
      req.onerror = () => resolve(null);
    });
    db.close();
  } catch {
    loaded = null;
  }

  if (!loaded) {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        loaded = JSON.parse(raw) as FocusProState;
      }
    } catch {
      loaded = null;
    }
  }

  const base = loaded ? loaded : createDefaultState();
  return reconcileStateAfterReload(base);
}

export async function saveFocusProState(state: FocusProState): Promise<void> {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Fallback already persisted in localStorage
  }
}

/**
 * Reconciles wall-clock timestamps after phone reboot, browser restart, or day rollover.
 */
export function reconcileStateAfterReload(state: FocusProState): FocusProState {
  const now = Date.now();
  const today = getTodayISO(new Date(now));
  let next = { ...state };

  // 1. Handle day rollover cleanly: archive yesterday's usage into history
  if (next.lastActiveDate !== today) {
    const byAppSeconds: Record<string, number> = {};
    let totalScreenSeconds = 0;
    let opensCount = 0;

    for (const app of next.apps) {
      byAppSeconds[app.id] = app.usageSecondsToday;
      totalScreenSeconds += app.usageSecondsToday;
      opensCount += app.opensToday;
    }

    const archived: DailyStatRecord = {
      date: next.lastActiveDate,
      totalScreenSeconds,
      focusSeconds: next.todayFocusSeconds,
      blocksTriggered: next.todayBlocksTriggered,
      opensCount,
      byAppSeconds,
      hourlyMinutes: next.todayHourlyMinutes,
    };

    const existingIdx = next.history.findIndex((h) => h.date === next.lastActiveDate);
    const updatedHistory = [...next.history];
    if (existingIdx >= 0) {
      updatedHistory[existingIdx] = archived;
    } else {
      updatedHistory.push(archived);
    }

    next = {
      ...next,
      lastActiveDate: today,
      history: updatedHistory.slice(-30),
      todayHourlyMinutes: Array(24).fill(0),
      todayFocusSeconds: 0,
      todayBlocksTriggered: 0,
      apps: next.apps.map((app) => ({
        ...app,
        usageSecondsToday: 0,
        opensToday: 0,
        notified80Today: false,
        notified100Today: false,
      })),
    };
  }

  // 2. Clear expired quick blocks
  next.apps = next.apps.map((app) => {
    if (app.quickBlockUntil && app.quickBlockUntil <= now) {
      return { ...app, quickBlockUntil: null };
    }
    return app;
  });

  // 3. Clear expired standalone strict lock
  if (next.strict.strictLockUntil && next.strict.strictLockUntil <= now) {
    next.strict = {
      ...next.strict,
      globalStrictActive: false,
      strictLockUntil: null,
    };
  }

  // 4. Reconcile active focus session if device was off/restarted
  if (next.activeSession && !next.activeSession.isPaused) {
    const session = next.activeSession;
    if (session.phaseEndsAt <= now) {
      if (session.phase === 'focus') {
        next.todayFocusSeconds += session.focusDurationSec;
      }
      // If there are remaining cycles or break phase
      if (session.phase === 'focus' && session.breakDurationSec > 0) {
        const breakEnd = session.phaseEndsAt + session.breakDurationSec * 1000;
        if (breakEnd > now) {
          next.activeSession = {
            ...session,
            phase: 'break',
            startedAt: session.phaseEndsAt,
            phaseEndsAt: breakEnd,
          };
        } else {
          next.activeSession = null;
        }
      } else {
        next.activeSession = null;
      }
    }
  }

  return next;
}

export function formatDurationCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours} h ${String(minutes).padStart(2, '0')} min`;
  }
  if (minutes > 0) {
    return `${minutes} min`;
  }
  return `${seconds} s`;
}

export function formatDigitalClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function isTimeInWindow(now: Date, startTime: string, endTime: string): boolean {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  const currentMin = now.getHours() * 60 + now.getMinutes();
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;

  if (startMin <= endMin) {
    return currentMin >= startMin && currentMin < endMin;
  }
  // Overnight window (e.g. 22:30 -> 07:00)
  return currentMin >= startMin || currentMin < endMin;
}

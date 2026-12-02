export type ScreenTab = 'home' | 'apps' | 'block' | 'focus' | 'stats' | 'settings';

export type AppCategory = 'Réseaux sociaux' | 'Vidéo & Streaming' | 'Jeux' | 'Messagerie' | 'Productivité' | 'Actualités';

export interface MonitoredApp {
  id: string;
  name: string;
  packageName: string;
  category: AppCategory;
  accentColor: string;
  iconGlyph: string; // Short 2-letter monogram or icon key
  usageSecondsToday: number;
  opensToday: number;
  dailyLimitMinutes: number | null; // null = no limit
  limitEnabled: boolean;
  isBlockedManually: boolean;
  quickBlockUntil: number | null; // UTC ms timestamp
  notified80Today: boolean;
  notified100Today: boolean;
}

export interface BlockRule {
  id: string;
  name: string;
  enabled: boolean;
  appIds: string[];
  daysOfWeek: number[]; // 0 = Dimanche .. 6 = Samedi
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  strictProtected: boolean;
}

export interface FocusPreset {
  id: string;
  label: string;
  focusMinutes: number;
  breakMinutes: number;
  cycles: number;
}

export interface FocusSchedule {
  id: string;
  name: string;
  enabled: boolean;
  daysOfWeek: number[];
  startTime: string; // "HH:MM"
  durationMinutes: number;
  appIds: string[];
  strictMode: boolean;
}

export interface RestPeriod {
  id: string;
  name: string;
  enabled: boolean;
  daysOfWeek: number[];
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  blockDistractions: boolean;
}

export interface ActiveFocusSession {
  id: string;
  label: string;
  phase: 'focus' | 'break';
  startedAt: number; // UTC ms
  phaseEndsAt: number; // UTC ms
  focusDurationSec: number;
  breakDurationSec: number;
  currentCycle: number;
  totalCycles: number;
  blockedAppIds: string[];
  strictMode: boolean;
  isPaused: boolean;
  remainingSecWhenPaused: number | null;
}

export type StrictUnlockMethod = 'timer_lock' | 'challenge_phrase' | 'pin';

export interface StrictSettings {
  globalStrictActive: boolean;
  method: StrictUnlockMethod;
  pinCode: string; // 4-digit string
  strictLockUntil: number | null; // UTC ms for standalone strict lock
  cooldownSeconds: number;
}

export interface DailyStatRecord {
  date: string; // YYYY-MM-DD
  totalScreenSeconds: number;
  focusSeconds: number;
  blocksTriggered: number;
  opensCount: number;
  byAppSeconds: Record<string, number>;
  hourlyMinutes: number[]; // 24 entries (0..23h)
}

export interface UserSettings {
  dailyGoalMinutes: number;
  notifyAt80Percent: boolean;
  notifyAtLimit: boolean;
  soundAlertsEnabled: boolean;
  autoBlockOnLimit: boolean;
  showRemainingBanner: boolean;
  themeContrast: 'oled' | 'carbon';
  notificationsPermissionAsked: boolean;
  usageAccessGrantedSim: boolean;
  accessibilityServiceGrantedSim: boolean;
  overlayPermissionGrantedSim: boolean;
  bootPersistenceVerified: boolean;
}

export interface FocusProState {
  version: number;
  lastActiveDate: string; // YYYY-MM-DD
  apps: MonitoredApp[];
  blockRules: BlockRule[];
  focusSchedules: FocusSchedule[];
  restPeriods: RestPeriod[];
  activeSession: ActiveFocusSession | null;
  strict: StrictSettings;
  history: DailyStatRecord[];
  todayHourlyMinutes: number[];
  todayFocusSeconds: number;
  todayBlocksTriggered: number;
  settings: UserSettings;
}

export interface ToastNotification {
  id: string;
  title: string;
  message: string;
  variant: 'info' | 'warning' | 'danger' | 'success';
  timestamp: number;
}

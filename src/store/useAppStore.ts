'use client';

import { create } from 'zustand';
import type {
  AccountRecord,
  AppLanguage,
  DateRange,
  DateRangePreset,
  ThemeMode,
} from '@/types/models';
import { buildDateRange } from '@/utils/time';
import { listAccounts } from '@/repositories/analyticsRepository';

const PREFS_KEY = 'nexora_social_web_prefs_v1';

interface PersistedPrefs {
  themeMode: ThemeMode;
  language: AppLanguage;
  privacyMode: boolean;
  hideUsernames: boolean;
  hideSensitiveStats: boolean;
  activeAccountId: string | null;
}

interface AppState {
  initialized: boolean;
  themeMode: ThemeMode;
  language: AppLanguage;
  privacyMode: boolean;
  hideUsernames: boolean;
  hideSensitiveStats: boolean;
  isDemoMode: boolean;
  accounts: AccountRecord[];
  activeAccountId: string | null;
  dataRevision: number;
  dateRange: DateRange;

  hydrate: () => Promise<void>;
  refreshAccounts: () => Promise<void>;
  setThemeMode: (mode: ThemeMode) => void;
  setLanguage: (lang: AppLanguage) => void;
  setPrivacyMode: (v: boolean) => void;
  setHideUsernames: (v: boolean) => void;
  setHideSensitiveStats: (v: boolean) => void;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  setActiveAccount: (accountId: string | null) => void;
  bumpDataRevision: () => void;
  setDateRangePreset: (preset: DateRangePreset, customStart?: number | null, customEnd?: number | null) => void;
  resetStore: () => void;
}

function savePrefs(p: PersistedPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    // ignore
  }
}

export const useAppStore = create<AppState>((set, get) => {
  const persist = () => {
    const s = get();
    savePrefs({
      themeMode: s.themeMode,
      language: s.language,
      privacyMode: s.privacyMode,
      hideUsernames: s.hideUsernames,
      hideSensitiveStats: s.hideSensitiveStats,
      activeAccountId: s.activeAccountId,
    });
  };

  return {
    initialized: false,
    themeMode: 'dark',
    language: 'en',
    privacyMode: false,
    hideUsernames: false,
    hideSensitiveStats: false,
    isDemoMode: false,
    accounts: [],
    activeAccountId: null,
    dataRevision: 0,
    dateRange: buildDateRange('all'),

    hydrate: async () => {
      if (typeof window === 'undefined') return;
      try {
        const raw = localStorage.getItem(PREFS_KEY);
        const prefs: Partial<PersistedPrefs> = raw ? JSON.parse(raw) : {};
        const accounts = await listAccounts();
        const activeAccountId =
          prefs.activeAccountId && accounts.some((a) => a.id === prefs.activeAccountId)
            ? prefs.activeAccountId
            : accounts[0]?.id ?? null;
        set({
          initialized: true,
          themeMode: prefs.themeMode ?? 'dark',
          language: prefs.language ?? 'en',
          privacyMode: Boolean(prefs.privacyMode),
          hideUsernames: Boolean(prefs.hideUsernames),
          hideSensitiveStats: Boolean(prefs.hideSensitiveStats),
          accounts,
          activeAccountId,
        });
      } catch {
        set({ initialized: true });
      }
    },

    refreshAccounts: async () => {
      const accounts = await listAccounts();
      const s = get();
      const activeAccountId =
        s.activeAccountId && accounts.some((a) => a.id === s.activeAccountId)
          ? s.activeAccountId
          : accounts[0]?.id ?? null;
      set({ accounts, activeAccountId, dataRevision: s.dataRevision + 1 });
      persist();
    },

    setThemeMode: (themeMode) => {
      set({ themeMode });
      persist();
    },
    setLanguage: (language) => {
      set({ language });
      persist();
    },
    setPrivacyMode: (privacyMode) => {
      set({
        privacyMode,
        hideUsernames: privacyMode ? true : get().hideUsernames,
        hideSensitiveStats: privacyMode ? true : get().hideSensitiveStats,
      });
      persist();
    },
    setHideUsernames: (hideUsernames) => {
      set({ hideUsernames });
      persist();
    },
    setHideSensitiveStats: (hideSensitiveStats) => {
      set({ hideSensitiveStats });
      persist();
    },
    enterDemoMode: () => {
      set({ isDemoMode: true, dateRange: buildDateRange('all'), dataRevision: get().dataRevision + 1 });
    },
    exitDemoMode: () => {
      set({ isDemoMode: false, dateRange: buildDateRange('all'), dataRevision: get().dataRevision + 1 });
    },
    setActiveAccount: (activeAccountId) => {
      set({ activeAccountId, isDemoMode: false, dataRevision: get().dataRevision + 1 });
      persist();
    },
    bumpDataRevision: () => set({ dataRevision: get().dataRevision + 1 }),
    setDateRangePreset: (preset, customStart, customEnd) => {
      set({ dateRange: buildDateRange(preset, Date.now(), customStart, customEnd) });
    },
    resetStore: () => {
      if (typeof window !== 'undefined') localStorage.removeItem(PREFS_KEY);
      set({
        themeMode: 'dark',
        language: 'en',
        privacyMode: false,
        hideUsernames: false,
        hideSensitiveStats: false,
        isDemoMode: false,
        accounts: [],
        activeAccountId: null,
        dataRevision: get().dataRevision + 1,
        dateRange: buildDateRange('all'),
      });
    },
  };
});

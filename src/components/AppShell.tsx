'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Bookmark,
  Calendar,
  Download,
  FileText,
  FlaskConical,
  Heart,
  Home,
  MessageCircle,
  MessageSquare,
  Moon,
  PlayCircle,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';
import { HexoraLogo } from './HexoraLogo';
import { DownloadAppBanner } from './DownloadAppBanner';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hydrate = useAppStore((s) => s.hydrate);
  const initialized = useAppStore((s) => s.initialized);
  const themeMode = useAppStore((s) => s.themeMode);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const isDemoMode = useAppStore((s) => s.isDemoMode);
  const exitDemoMode = useAppStore((s) => s.exitDemoMode);
  const accounts = useAppStore((s) => s.accounts);
  const activeAccountId = useAppStore((s) => s.activeAccountId);
  const { t } = useTranslation();

  useEffect(() => {
    void hydrate();
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, [hydrate]);

  useEffect(() => {
    const root = document.documentElement;
    const apply = (dark: boolean) => {
      root.classList.toggle('light', !dark);
      root.classList.toggle('dark', dark);
    };
    if (themeMode === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: light)');
      apply(!mq.matches);
      const listener = (e: MediaQueryListEvent) => apply(!e.matches);
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    }
    apply(themeMode === 'dark');
  }, [themeMode]);

  const activeAccount = accounts.find((a) => a.id === activeAccountId);

  const mainNav = [
    { href: '/', label: t('tabHome'), icon: Home },
    { href: '/import', label: t('tabImport'), icon: Upload, highlight: true },
    { href: '/insights', label: t('tabInsights'), icon: Sparkles },
    { href: '/reports', label: t('catReports'), icon: FileText },
    { href: '/settings', label: t('tabSettings'), icon: Settings },
  ];

  const suiteNav = [
    { href: '/followers', label: t('catFollowers'), icon: Users },
    { href: '/messages', label: t('catMessages'), icon: MessageCircle },
    { href: '/likes', label: t('catLikes'), icon: Heart },
    { href: '/comments', label: t('catComments'), icon: MessageSquare },
    { href: '/reels', label: t('catReels'), icon: PlayCircle },
    { href: '/saved', label: t('catSaved'), icon: Bookmark },
    { href: '/searches', label: t('catSearches'), icon: Search },
    { href: '/calendar', label: t('catCalendar'), icon: Calendar },
  ];

  const mobileTabs = [
    { href: '/', label: t('tabHome'), icon: Home },
    { href: '/followers', label: t('tabAnalytics'), icon: BarChart3 },
    { href: '/import', label: t('tabImport'), icon: Upload, center: true },
    { href: '/insights', label: t('tabInsights'), icon: Sparkles },
    { href: '/settings', label: t('tabSettings'), icon: Settings },
  ];

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <div className="min-h-screen flex overflow-x-clip" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      {/* Desktop Sidebar */}
      <aside
        className="hidden lg:flex flex-col w-64 shrink-0 sticky top-0 h-screen px-4 py-5 border-r"
        style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)' }}
      >
        <Link href="/" className="flex items-center gap-3 px-2 mb-6">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center border"
            style={{ background: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <HexoraLogo size={26} />
          </div>
          <div>
            <div className="font-extrabold text-base tracking-tight">Hexora Social</div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {t('localOnlyBadge')}
            </div>
          </div>
        </Link>

        <nav className="flex-1 overflow-y-auto space-y-6 scrollbar-none">
          <div className="space-y-1">
            {mainNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    item.highlight && !active ? 'nx-gradient-btn shadow-lg shadow-violet-600/20 my-1' : ''
                  }`}
                  style={
                    item.highlight && !active
                      ? undefined
                      : {
                          background: active ? 'var(--primary-soft)' : 'transparent',
                          color: active ? 'var(--primary)' : 'var(--text-secondary)',
                        }
                  }
                >
                  <Icon className="w-[18px] h-[18px]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div>
            <div
              className="text-[10.5px] font-bold uppercase tracking-wider px-3 mb-2"
              style={{ color: 'var(--text-muted)' }}
            >
              {t('analyticsHubTitle')}
            </div>
            <div className="space-y-1">
              {suiteNav.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors"
                    style={{
                      background: active ? 'var(--primary-soft)' : 'transparent',
                      color: active ? 'var(--primary)' : 'var(--text-secondary)',
                    }}
                  >
                    <Icon className="w-[17px] h-[17px]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>

        <div className="pt-4 mt-4 border-t space-y-2" style={{ borderColor: 'var(--border)' }}>
          <a
            href="https://github.com/sheliyanehil55-sys/hexora-social-web/releases/download/v1.0.4/Hexora-Social.apk"
            download="Hexora-Social.apk"
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold nx-gradient-btn shadow-md shadow-violet-600/20"
            title="Android only (7.0+)"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Get Android APK</span>
          </a>
          <div className="text-[10px] text-center" style={{ color: 'var(--text-muted)' }}>
            Android Only • v1.0.4
          </div>
          <div className="text-[9px] text-center leading-tight opacity-70 px-1" style={{ color: 'var(--text-muted)' }}>
            APK file — download at your own risk.
          </div>
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium"
            style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {isDemoMode
                ? 'Demo Mode Active'
                : activeAccount
                ? `@${activeAccount.username}`
                : '100% Browser Local'}
            </span>
          </div>
          <button
            onClick={() => setThemeMode(themeMode === 'dark' ? 'light' : 'dark')}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer border"
            style={{
              background: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--text-secondary)',
            }}
          >
            <span>{themeMode === 'dark' ? 'Switch to Light' : 'Switch to Dark'}</span>
            {themeMode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar — crisp, fixed-height header tuned for all phones down to 320px */}
        <header
          className="lg:hidden sticky top-0 z-40 w-full border-b"
          style={{
            background: 'var(--bg)',
            borderColor: 'var(--border)',
            paddingTop: 'env(safe-area-inset-top)',
            paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
            paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
          }}
        >
          <div className="h-14 flex items-center justify-between gap-2 min-w-0">
            <Link href="/" className="flex items-center gap-2 min-w-0 flex-1">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center border shrink-0"
                style={{ background: 'var(--card)', borderColor: 'var(--border)' }}
              >
                <HexoraLogo size={20} />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="font-extrabold text-[14px] sm:text-base tracking-tight truncate">
                  Hexora Social
                </div>
                <div
                  className="text-[10px] font-medium truncate flex items-center gap-1"
                  style={{ color: 'var(--success)' }}
                >
                  <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">
                    {isDemoMode
                      ? 'Demo Mode'
                      : activeAccount
                      ? `@${activeAccount.username}`
                      : t('localOnlyBadge')}
                  </span>
                </div>
              </div>
            </Link>

            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href="/import"
                className="nx-gradient-btn h-9 px-2.5 sm:px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-[11px] font-bold whitespace-nowrap"
                aria-label="Import ZIP"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden min-[380px]:inline">Import</span>
              </Link>
              <button
                onClick={() => setThemeMode(themeMode === 'dark' ? 'light' : 'dark')}
                className="w-9 h-9 rounded-xl border inline-flex items-center justify-center shrink-0 cursor-pointer"
                style={{ background: 'var(--card)', borderColor: 'var(--border)' }}
                aria-label="Toggle theme"
              >
                {themeMode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-5 pb-24 lg:pb-10 min-w-0">
          {isDemoMode && (
            <div
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border mb-5 text-xs sm:text-sm font-semibold"
              style={{
                background: 'var(--warning-soft)',
                borderColor: 'var(--warning)',
                color: 'var(--warning)',
              }}
            >
              <FlaskConical className="w-4 h-4 shrink-0" />
              <span className="flex-1 truncate">{t('demoModeBanner')}</span>
              <button onClick={exitDemoMode} className="hover:opacity-75 cursor-pointer" aria-label="Exit demo">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {!initialized ? (
            <div className="space-y-4">
              <div className="h-44 rounded-3xl animate-pulse" style={{ background: 'var(--card)' }} />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-28 rounded-2xl animate-pulse" style={{ background: 'var(--card)' }} />
                ))}
              </div>
            </div>
          ) : (
            children
          )}

          <DownloadAppBanner />
        </main>

        {/* Mobile Bottom Navigation — tuned for 320px+ with safe-area bottom inset */}
        <nav
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 flex items-end justify-around px-1 pt-1.5 border-t"
          style={{
            background: 'var(--bg-secondary)',
            borderColor: 'var(--border)',
            paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
            paddingLeft: 'max(0.25rem, env(safe-area-inset-left))',
            paddingRight: 'max(0.25rem, env(safe-area-inset-right))',
          }}
        >
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active = isActive(tab.href);
            if (tab.center) {
              return (
                <Link key={tab.href} href={tab.href} className="flex flex-col items-center -mt-5 flex-1 min-w-0 px-0.5">
                  <div className="nx-gradient-btn w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shadow-lg shadow-violet-600/35 shrink-0">
                    <Icon className="w-5 h-5 text-white" />
                  </div>
                  <span
                    className="text-[9.5px] sm:text-[10.5px] font-semibold mt-0.5 truncate max-w-full"
                    style={{ color: active ? 'var(--primary)' : 'var(--text-muted)' }}
                  >
                    {tab.label}
                  </span>
                </Link>
              );
            }
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className="flex flex-col items-center gap-0.5 py-1 flex-1 min-w-0 px-0.5"
                style={{ color: active ? 'var(--primary)' : 'var(--text-muted)' }}
              >
                <Icon className="w-[19px] h-[19px] sm:w-5 sm:h-5 shrink-0" />
                <span className="text-[9.5px] sm:text-[10.5px] font-medium truncate max-w-full">{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

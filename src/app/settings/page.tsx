'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Database, EyeOff, Globe, Moon, RotateCcw, Shield, Sun, Trash2, Users } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';
import { deleteAccount, getStorageSummary, renameAccount, resetAllWebData } from '@/repositories/analyticsRepository';
import { formatBytes } from '@/utils/format';
import type { AppLanguage, ThemeMode } from '@/types/models';

export default function SettingsPage() {
  const { t } = useTranslation();
  const themeMode = useAppStore((s) => s.themeMode);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const language = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const privacyMode = useAppStore((s) => s.privacyMode);
  const setPrivacyMode = useAppStore((s) => s.setPrivacyMode);
  const hideUsernames = useAppStore((s) => s.hideUsernames);
  const setHideUsernames = useAppStore((s) => s.setHideUsernames);
  const hideSensitiveStats = useAppStore((s) => s.hideSensitiveStats);
  const setHideSensitiveStats = useAppStore((s) => s.setHideSensitiveStats);
  const accounts = useAppStore((s) => s.accounts);
  const activeAccountId = useAppStore((s) => s.activeAccountId);
  const setActiveAccount = useAppStore((s) => s.setActiveAccount);
  const refreshAccounts = useAppStore((s) => s.refreshAccounts);
  const resetStore = useAppStore((s) => s.resetStore);
  const dataRevision = useAppStore((s) => s.dataRevision);

  const [storage, setStorage] = useState({ accounts: 0, imports: 0, totalRows: 0, estimatedBytes: 0 });
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');

  useEffect(() => {
    void getStorageSummary().then(setStorage);
  }, [dataRevision]);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('settingsTitle')}</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>Manage local accounts, theme, language &amp; privacy.</p>
      </div>

      {/* Accounts */}
      <div className="nx-card p-5 space-y-3">
        <div className="flex items-center gap-2 font-bold text-base"><Users className="w-4 h-4" style={{ color: 'var(--primary)' }} /> Accounts ({accounts.length})</div>
        {accounts.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>No local accounts imported yet.</p>
        ) : (
          <div className="space-y-2">
            {accounts.map((acc) => {
              const active = acc.id === activeAccountId;
              return (
                <div key={acc.id} className="p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3" style={{ borderColor: active ? 'var(--primary)' : 'var(--border)', background: 'var(--bg-secondary)' }}>
                  <button onClick={() => setActiveAccount(acc.id)} className="text-left flex-1 cursor-pointer">
                    <div className="font-bold text-sm flex items-center gap-2">
                      {acc.displayName}
                      {active && <Check className="w-4 h-4" style={{ color: 'var(--primary)' }} />}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>@{acc.username}</div>
                  </button>
                  {renamingId === acc.id ? (
                    <div className="flex gap-2">
                      <input value={renameVal} onChange={(e) => setRenameVal(e.target.value)} className="px-2.5 py-1 rounded-lg border text-xs" style={{ background: 'var(--card)', borderColor: 'var(--border)' }} />
                      <button
                        onClick={async () => {
                          if (renameVal.trim()) await renameAccount(acc.id, renameVal.trim());
                          setRenamingId(null);
                          await refreshAccounts();
                        }}
                        className="px-3 py-1 rounded-lg text-xs font-bold cursor-pointer"
                        style={{ background: 'var(--primary)', color: '#FFF' }}
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <button onClick={() => { setRenamingId(acc.id); setRenameVal(acc.displayName); }} className="px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer" style={{ borderColor: 'var(--border)' }}>Rename</button>
                      <button
                        onClick={async () => {
                          if (window.confirm(`Delete all local data for @${acc.username}?`)) {
                            await deleteAccount(acc.id);
                            await refreshAccounts();
                          }
                        }}
                        className="p-1.5 rounded-lg cursor-pointer"
                        style={{ background: 'var(--error-soft)', color: 'var(--error)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Appearance & Language */}
      <div className="nx-card p-5 space-y-5">
        <div>
          <div className="font-bold text-sm mb-2.5">Theme</div>
          <div className="grid grid-cols-3 gap-2">
            {([
              { key: 'dark', label: t('themeDark'), icon: Moon },
              { key: 'light', label: t('themeLight'), icon: Sun },
              { key: 'system', label: t('themeSystem'), icon: Globe },
            ] as { key: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }[]).map((opt) => {
              const Icon = opt.icon;
              const active = themeMode === opt.key;
              return (
                <button
                  key={opt.key}
                  onClick={() => setThemeMode(opt.key)}
                  className="py-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    background: active ? 'var(--primary)' : 'var(--bg-secondary)',
                    borderColor: active ? 'var(--primary)' : 'var(--border)',
                    color: active ? '#FFF' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5" /> {opt.label}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <div className="font-bold text-sm mb-2.5">{t('language')}</div>
          <div className="grid grid-cols-3 gap-2">
            {([
              { key: 'en', label: 'English' },
              { key: 'gu', label: 'ગુજરાતી' },
              { key: 'hi', label: 'हिन्दी' },
            ] as { key: AppLanguage; label: string }[]).map((opt) => {
              const active = language === opt.key;
              return (
                <button
                  key={opt.key}
                  onClick={() => setLanguage(opt.key)}
                  className="py-2.5 rounded-xl border text-xs font-bold cursor-pointer"
                  style={{
                    background: active ? 'var(--primary)' : 'var(--bg-secondary)',
                    borderColor: active ? 'var(--primary)' : 'var(--border)',
                    color: active ? '#FFF' : 'var(--text-secondary)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Privacy & Storage */}
      <div className="nx-card p-5 space-y-4">
        <label className="flex items-center justify-between cursor-pointer">
          <span className="flex items-center gap-2.5 text-sm font-semibold"><Shield className="w-4 h-4" style={{ color: 'var(--success)' }} /> {t('privacyMode')}</span>
          <input type="checkbox" checked={privacyMode} onChange={(e) => setPrivacyMode(e.target.checked)} className="w-4 h-4 accent-violet-500" />
        </label>
        <label className="flex items-center justify-between cursor-pointer">
          <span className="flex items-center gap-2.5 text-sm font-semibold"><EyeOff className="w-4 h-4" /> {t('hideUsernames')}</span>
          <input type="checkbox" checked={hideUsernames} onChange={(e) => setHideUsernames(e.target.checked)} className="w-4 h-4 accent-violet-500" />
        </label>
        <label className="flex items-center justify-between cursor-pointer">
          <span className="flex items-center gap-2.5 text-sm font-semibold"><EyeOff className="w-4 h-4" /> {t('hideSensitiveStats')}</span>
          <input type="checkbox" checked={hideSensitiveStats} onChange={(e) => setHideSensitiveStats(e.target.checked)} className="w-4 h-4 accent-violet-500" />
        </label>
        <div className="pt-3 border-t flex items-center gap-3 text-sm" style={{ borderColor: 'var(--border-subtle)' }}>
          <Database className="w-4 h-4" style={{ color: 'var(--primary)' }} />
          <span>IndexedDB Usage: <strong>~{formatBytes(storage.estimatedBytes)}</strong> ({storage.totalRows.toLocaleString()} rows)</span>
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            onClick={async () => {
              if (window.confirm('Reset all local browser data and preferences?')) {
                await resetAllWebData();
                resetStore();
              }
            }}
            className="px-4 py-2.5 rounded-xl font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
            style={{ background: 'var(--error-soft)', color: 'var(--error)' }}
          >
            <RotateCcw className="w-4 h-4" /> {t('resetApp')}
          </button>
          <Link href="/privacy" className="px-4 py-2.5 rounded-xl font-bold text-xs border" style={{ borderColor: 'var(--border)' }}>
            Privacy Policy →
          </Link>
        </div>
      </div>

      <p className="text-xs text-center leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        Hexora Social is an independent local analytics tool not affiliated with Instagram or Meta.
      </p>
    </div>
  );
}

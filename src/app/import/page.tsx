'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileArchive,
  FlaskConical,
  Loader2,
  Lock,
  ShieldCheck,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';
import {
  commitWebImport,
  ImportCancelledError,
  parseBrowserFiles,
  type PreparedWebImport,
} from '@/services/import/webImportPipeline';
import type { ImportProgressEvent, ImportRecord } from '@/types/models';
import { formatBytes, formatNumber } from '@/utils/format';
import { formatShortDate } from '@/utils/time';

type Phase = 'idle' | 'selected' | 'processing' | 'identity' | 'complete' | 'error';

const STAGE_KEYS = [
  'stageReadingZip',
  'stageDiscovering',
  'stageExtracting',
  'stageFollowers',
  'stageMessages',
  'stageActivity',
  'stageInsights',
  'stagePreparing',
] as const;

export default function ImportPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const accounts = useAppStore((s) => s.accounts);
  const refreshAccounts = useAppStore((s) => s.refreshAccounts);
  const setActiveAccount = useAppStore((s) => s.setActiveAccount);
  const enterDemoMode = useAppStore((s) => s.enterDemoMode);

  const inputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);

  const [phase, setPhase] = useState<Phase>('idle');
  const [dragging, setDragging] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<ImportProgressEvent | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [howToOpen, setHowToOpen] = useState(false);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');

  const [prepared, setPrepared] = useState<PreparedWebImport | null>(null);
  const [selectedOwner, setSelectedOwner] = useState<string | null>(null);
  const [customUsername, setCustomUsername] = useState('');
  const [completedImport, setCompletedImport] = useState<ImportRecord | null>(null);
  const [completedUsername, setCompletedUsername] = useState('');

  const pickFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setFiles(Array.from(list));
    setErrorMsg(null);
    setPhase('selected');
  };

  const finalize = async (prep: PreparedWebImport, owner: string | null, userInput: string) => {
    const cleanUser = userInput.trim().replace(/^@+/, '') || prep.accumulator.profile.username || owner || 'instagram_user';
    const existing = accounts.find((a) => a.username.toLowerCase() === cleanUser.toLowerCase()) ?? null;
    const res = await commitWebImport({
      prepared: prep,
      accountUsername: cleanUser,
      selectedOwnerName: owner,
      mode: existing ? importMode : 'replace',
      existingAccount: existing,
      onProgress: setProgress,
    });
    await refreshAccounts();
    setActiveAccount(res.account.id);
    setPrepared(null);
    setCompletedImport(res.importRecord);
    setCompletedUsername(res.account.username);
    setPhase('complete');
  };

  const startImport = async () => {
    if (files.length === 0) return;
    cancelRef.current = false;
    setErrorMsg(null);
    setPhase('processing');
    setProgress({ stageIndex: 0, stageKey: 'reading_zip', progress: 0.05 });

    try {
      const prep = await parseBrowserFiles({
        files,
        onProgress: setProgress,
        isCancelled: () => cancelRef.current,
      });
      setPrepared(prep);
      setSelectedOwner(prep.detectedOwnerName ?? prep.candidateOwnerNames[0] ?? null);
      setCustomUsername(prep.accumulator.profile.username ?? prep.detectedOwnerName ?? '');
      if (prep.needsIdentitySelection || prep.needsAccountName) {
        setPhase('identity');
        return;
      }
      await finalize(prep, prep.detectedOwnerName, prep.accumulator.profile.username ?? prep.detectedOwnerName ?? '');
    } catch (err) {
      if (err instanceof ImportCancelledError) {
        setPhase('selected');
        setProgress(null);
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Failed to parse ZIP file.');
      setPhase('error');
    }
  };

  const totalSize = files.reduce((s, f) => s + f.size, 0);

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t('importTitle')}</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          {t('importSubtitle')}
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".zip,.json,application/zip,application/json"
        multiple
        className="hidden"
        onChange={(e) => pickFiles(e.target.files)}
      />

      {phase === 'idle' && (
        <div className="space-y-4">
          {/* Drag and Drop Hero */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pickFiles(e.dataTransfer.files);
            }}
            onClick={() => inputRef.current?.click()}
            className="nx-hero p-10 text-center text-white cursor-pointer transition-transform hover:scale-[1.005]"
            style={{ outline: dragging ? '3px dashed #ffffff' : 'none', outlineOffset: -10 }}
          >
            <div className="w-16 h-16 rounded-2xl bg-white/15 mx-auto flex items-center justify-center mb-4">
              <FileArchive className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-extrabold">{dragging ? 'Drop your Instagram ZIP here' : t('importMainCta')}</h2>
            <p className="text-sm text-white/85 mt-1.5 max-w-md mx-auto">
              Drag &amp; drop your Instagram JSON ZIP (even 200 MB–2 GB!) or click to browse. Photos &amp; videos are skipped automatically — parsed 100% locally in your browser.
            </p>
            <div className="inline-flex items-center gap-2 bg-white text-violet-800 font-bold px-6 py-3 rounded-xl mt-6 text-sm">
              <Upload className="w-4 h-4" /> Select ZIP / JSON Files
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => {
                enterDemoMode();
                router.push('/');
              }}
              className="nx-card p-3.5 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer hover:border-amber-500/60"
            >
              <FlaskConical className="w-4 h-4" style={{ color: 'var(--warning)' }} />
              {t('exploreDemoCta')}
            </button>
            <a
              href="/sample-instagram-export.zip"
              download
              className="nx-card p-3.5 font-semibold text-sm flex items-center justify-center gap-2 hover:border-violet-500/60"
            >
              <Download className="w-4 h-4" style={{ color: 'var(--primary)' }} />
              Download Sample ZIP
            </a>
          </div>

          <div className="nx-card p-5 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--success)' }} />
              100% Private Browser-Only Processing
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t('privacyNote')} Your files never leave your computer or phone — processed locally via <code className="font-mono">File.slice()</code> and stored in IndexedDB.
            </p>
          </div>

          <div className="nx-card p-5">
            <button
              onClick={() => setHowToOpen((v) => !v)}
              className="w-full flex items-center justify-between font-bold text-sm cursor-pointer"
            >
              <span>{t('howToTitle')}</span>
              {howToOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {howToOpen && (
              <div className="mt-4 space-y-3">
                {[t('howToStep1'), t('howToStep2'), t('howToStep3'), t('howToStep4')].map((s, i) => (
                  <div key={i} className="flex items-start gap-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
                    <span
                      className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                      style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
                    >
                      {i + 1}
                    </span>
                    <span>{s}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {phase === 'selected' && (
        <div className="space-y-4">
          <div className="nx-card p-5 space-y-4" style={{ borderColor: 'var(--primary)' }}>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
                <FileArchive className="w-7 h-7" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>{t('selectedFile')}</div>
                <div className="font-bold text-base truncate">
                  {files.length === 1 ? files[0].name : `${files.length} files selected`}
                </div>
                <div className="text-xs font-semibold mt-0.5" style={{ color: 'var(--primary)' }}>
                  {t('fileSize')}: {formatBytes(totalSize)}
                </div>
              </div>
            </div>

            {accounts.length > 0 && (
              <div className="pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
                <div className="text-xs font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
                  If account already exists:
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['replace', 'merge'] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => setImportMode(m)}
                      className="py-2.5 rounded-xl border text-xs font-bold cursor-pointer"
                      style={{
                        background: importMode === m ? 'var(--primary-soft)' : 'var(--bg-secondary)',
                        borderColor: importMode === m ? 'var(--primary)' : 'var(--border)',
                        color: importMode === m ? 'var(--primary)' : 'var(--text-secondary)',
                      }}
                    >
                      {m === 'replace' ? 'Replace Data' : 'Merge Snapshot'}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-start gap-2.5 p-3.5 rounded-xl text-xs font-medium" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{t('privacyNote')}</span>
          </div>

          <div className="flex gap-3">
            <button onClick={startImport} className="nx-gradient-btn flex-1 py-3.5 rounded-xl font-bold text-sm cursor-pointer">
              {t('startImport')}
            </button>
            <button
              onClick={() => {
                setFiles([]);
                setPhase('idle');
              }}
              className="px-6 py-3.5 rounded-xl font-semibold text-sm border cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
            >
              {t('cancel')}
            </button>
          </div>
        </div>
      )}

      {phase === 'processing' && (
        <div className="nx-card p-7 space-y-5">
          <div className="text-center space-y-2">
            <Loader2 className="w-10 h-10 animate-spin mx-auto" style={{ color: 'var(--primary)' }} />
            <h3 className="font-bold text-lg">
              {progress ? t(STAGE_KEYS[progress.stageIndex]) : t('stageReadingZip')}
            </h3>
            {progress?.detail && (
              <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                {progress.detail}
              </p>
            )}
          </div>

          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-secondary)' }}>
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${Math.max(8, Math.round((progress?.progress ?? 0.3) * 100))}%`,
                background: 'linear-gradient(90deg, #8B5CF6, #3B82F6)',
              }}
            />
          </div>

          <div className="space-y-2">
            {STAGE_KEYS.map((key, idx) => {
              const cur = progress?.stageIndex ?? 0;
              const done = idx < cur;
              const active = idx === cur;
              return (
                <div key={key} className="flex items-center gap-2.5 text-sm">
                  <CheckCircle2
                    className="w-4 h-4 shrink-0"
                    style={{ color: done ? 'var(--success)' : active ? 'var(--primary)' : 'var(--text-muted)' }}
                  />
                  <span style={{ color: done ? 'var(--text)' : active ? 'var(--primary)' : 'var(--text-muted)', fontWeight: active ? 700 : 500 }}>
                    {t(key)}
                  </span>
                </div>
              );
            })}
          </div>

          <button
            onClick={() => {
              cancelRef.current = true;
            }}
            className="w-full py-2.5 rounded-xl border text-sm font-semibold cursor-pointer"
            style={{ borderColor: 'var(--border)' }}
          >
            {t('cancel')}
          </button>
        </div>
      )}

      {phase === 'identity' && prepared && (
        <div className="nx-card p-6 space-y-4" style={{ borderColor: 'var(--primary)' }}>
          <div className="flex items-center gap-2 font-bold text-lg">
            <UserCheck className="w-5 h-5" style={{ color: 'var(--primary)' }} />
            {t('chooseIdentityTitle')}
          </div>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t('chooseIdentityDesc')}
          </p>
          <input
            value={customUsername}
            onChange={(e) => setCustomUsername(e.target.value)}
            placeholder="Instagram username"
            className="w-full px-4 py-3 rounded-xl border text-sm"
            style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
          {prepared.candidateOwnerNames.length > 0 && (
            <div className="space-y-2">
              {prepared.candidateOwnerNames.slice(0, 8).map((name) => (
                <button
                  key={name}
                  onClick={() => setSelectedOwner(name)}
                  className="w-full text-left px-4 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer"
                  style={{
                    background: selectedOwner === name ? 'var(--primary-soft)' : 'var(--bg-secondary)',
                    borderColor: selectedOwner === name ? 'var(--primary)' : 'var(--border)',
                    color: selectedOwner === name ? 'var(--primary)' : 'var(--text)',
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          <button
            onClick={() => void finalize(prepared, selectedOwner, customUsername || selectedOwner || 'instagram_user')}
            className="nx-gradient-btn w-full py-3 rounded-xl font-bold text-sm cursor-pointer"
          >
            {t('confirm')}
          </button>
        </div>
      )}

      {phase === 'complete' && completedImport && (
        <div className="space-y-4">
          <div className="nx-card p-6 space-y-5" style={{ borderColor: 'var(--success)' }}>
            <div className="text-center space-y-1">
              <div className="w-14 h-14 rounded-full mx-auto flex items-center justify-center mb-2" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-extrabold">{t('importComplete')}</h2>
              <div className="font-bold text-base" style={{ color: 'var(--primary)' }}>@{completedUsername}</div>
              {completedImport.minTimestampMs && completedImport.maxTimestampMs && (
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {formatShortDate(completedImport.minTimestampMs)} — {formatShortDate(completedImport.maxTimestampMs)}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-xl text-center" style={{ background: 'var(--bg-secondary)' }}>
                <div className="text-2xl font-extrabold">{formatNumber(completedImport.filesParsed)}</div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('filesAnalyzed')}</div>
              </div>
              <div className="p-4 rounded-xl text-center" style={{ background: 'var(--bg-secondary)' }}>
                <div className="text-2xl font-extrabold">{formatNumber(completedImport.totalRecords)}</div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t('activityRecords')}</div>
              </div>
            </div>
            <div>
              <div className="text-xs font-bold mb-2" style={{ color: 'var(--success)' }}>
                {t('availableCategories')} ({completedImport.availableCategories.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {completedImport.availableCategories.map((c) => (
                  <span key={c} className="px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                    {c.replace(/_/g, ' ')}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <button
            onClick={() => router.push('/')}
            className="nx-gradient-btn w-full py-3.5 rounded-xl font-bold text-sm cursor-pointer"
          >
            {t('viewDashboard')}
          </button>
        </div>
      )}

      {phase === 'error' && (
        <div className="nx-card p-6 space-y-4" style={{ borderColor: 'var(--error)' }}>
          <div className="flex items-center gap-2 font-bold" style={{ color: 'var(--error)' }}>
            <AlertCircle className="w-5 h-5" /> Import Failed
          </div>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{errorMsg}</p>
          <div className="flex gap-3">
            <button onClick={startImport} className="px-5 py-2.5 rounded-xl font-bold text-sm cursor-pointer" style={{ background: 'var(--error-soft)', color: 'var(--error)' }}>
              {t('retry')}
            </button>
            <button onClick={() => setPhase('idle')} className="px-5 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer" style={{ borderColor: 'var(--border)' }}>
              {t('cancel')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

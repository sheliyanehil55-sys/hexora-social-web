'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileArchive,
  FileJson,
  FlaskConical,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  Upload,
  UserCheck,
  X,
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
import { consumeSharedFiles, isAndroidBrowser, isMobileBrowser } from '@/utils/sharedInbox';

type Phase = 'idle' | 'selected' | 'processing' | 'identity' | 'complete' | 'error';

const PICKER_PENDING_KEY = 'hexora_web_picker_pending_at';
const APK_DOWNLOAD_URL =
  'https://github.com/sheliyanehil55-sys/hexora-social-web/releases/download/v1.0.4/Hexora-Social.apk';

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

interface LaunchQueueConsumerParams {
  files?: Array<{ getFile: () => Promise<File> }>;
}

interface ExtendedWindow extends Window {
  showOpenFilePicker?: (opts?: {
    multiple?: boolean;
    types?: Array<{ description?: string; accept: Record<string, string[]> }>;
  }) => Promise<Array<{ getFile: () => Promise<File> }>>;
  launchQueue?: {
    setConsumer: (cb: (params: LaunchQueueConsumerParams) => void | Promise<void>) => void;
  };
}

function setPickerPending(): void {
  try {
    localStorage.setItem(PICKER_PENDING_KEY, String(Date.now()));
  } catch {
    // ignore storage errors
  }
}

function clearPickerPending(): void {
  try {
    localStorage.removeItem(PICKER_PENDING_KEY);
  } catch {
    // ignore storage errors
  }
}

function consumeRecentPickerPending(): boolean {
  try {
    const raw = localStorage.getItem(PICKER_PENDING_KEY);
    if (!raw) return false;
    localStorage.removeItem(PICKER_PENDING_KEY);
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < 5 * 60 * 1000;
  } catch {
    return false;
  }
}

export default function ImportPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const accounts = useAppStore((s) => s.accounts);
  const refreshAccounts = useAppStore((s) => s.refreshAccounts);
  const setActiveAccount = useAppStore((s) => s.setActiveAccount);
  const enterDemoMode = useAppStore((s) => s.enterDemoMode);

  const zipInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);

  const [phase, setPhase] = useState<Phase>('idle');
  const [dragging, setDragging] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<ImportProgressEvent | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [howToOpen, setHowToOpen] = useState(false);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [lowMemoryRecovered, setLowMemoryRecovered] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);

  const [prepared, setPrepared] = useState<PreparedWebImport | null>(null);
  const [selectedOwner, setSelectedOwner] = useState<string | null>(null);
  const [customUsername, setCustomUsername] = useState('');
  const [completedImport, setCompletedImport] = useState<ImportRecord | null>(null);
  const [completedUsername, setCompletedUsername] = useState('');

  const acceptFiles = useCallback((list: File[] | FileList | null) => {
    clearPickerPending();
    if (!list) return;
    const arr = Array.isArray(list) ? list : Array.from(list);
    if (arr.length === 0) return;
    setLowMemoryRecovered(false);
    setFiles(arr);
    setErrorMsg(null);
    setPhase('selected');
  }, []);

  // Detect browser reload after Android OS low-memory kill during file picker,
  // AND auto-pick files delivered via PWA Share Target (/import?shared=1) or launchQueue.
  useEffect(() => {
    setIsAndroid(isAndroidBrowser());

    // 1. Detect if the browser tab was killed & reloaded while the file picker was open
    const params = new URLSearchParams(window.location.search);
    const sharedFlag = params.get('shared');
    if (sharedFlag === '1') {
      clearPickerPending();
      void consumeSharedFiles().then((sharedFiles) => {
        if (sharedFiles.length > 0) {
          acceptFiles(sharedFiles);
        } else {
          setErrorMsg('Could not read the shared file. Please try selecting JSON files or sharing again.');
          setPhase('error');
        }
        window.history.replaceState({}, '', '/import');
      });
      return;
    }

    if (consumeRecentPickerPending()) {
      setLowMemoryRecovered(true);
    }

    // 2. PWA File Handling API (zero upload, opened directly from Android/Desktop Files app)
    const extWin = window as ExtendedWindow;
    if (extWin.launchQueue) {
      extWin.launchQueue.setConsumer(async (launchParams) => {
        if (!launchParams.files || launchParams.files.length === 0) return;
        try {
          const opened: File[] = [];
          for (const handle of launchParams.files) {
            opened.push(await handle.getFile());
          }
          if (opened.length > 0) {
            acceptFiles(opened);
          }
        } catch {
          // ignore cancelled handles
        }
      });
    }
  }, [acceptFiles]);

  // Clear pending flag if user simply returns from file picker without reloading AND picks nothing (cancel).
  useEffect(() => {
    const onFocus = () => {
      // Give onChange ~800ms to fire before assuming user cancelled
      setTimeout(() => {
        clearPickerPending();
      }, 800);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const openZipPicker = async () => {
    setErrorMsg(null);
    setLowMemoryRecovered(false);
    setPickerPending();

    // Prefer File System Access API on supported Chromium browsers (lighter handle-based read,
    // zero temp copy inside browser sandbox!) with instant fallback to <input type="file">.
    const extWin = window as ExtendedWindow;
    if (extWin.showOpenFilePicker && !isMobileBrowser()) {
      try {
        const handles = await extWin.showOpenFilePicker({
          multiple: false,
          types: [
            {
              description: 'Instagram ZIP Export',
              accept: { 'application/zip': ['.zip'] },
            },
          ],
        });
        const picked: File[] = [];
        for (const h of handles) {
          picked.push(await h.getFile());
        }
        acceptFiles(picked);
        return;
      } catch (err) {
        clearPickerPending();
        if (err instanceof DOMException && err.name === 'AbortError') return;
        // Fallback to classic input if browser rejects showOpenFilePicker
        setPickerPending();
      }
    }

    if (zipInputRef.current) {
      zipInputRef.current.value = '';
      zipInputRef.current.click();
    }
  };

  const openJsonPicker = () => {
    setErrorMsg(null);
    setLowMemoryRecovered(false);
    setPickerPending();
    if (jsonInputRef.current) {
      jsonInputRef.current.value = '';
      jsonInputRef.current.click();
    }
  };

  const finalize = async (prep: PreparedWebImport, owner: string | null, userInput: string) => {
    const cleanUser =
      userInput.trim().replace(/^@+/, '') || prep.accumulator.profile.username || owner || 'instagram_user';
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

      {/* Lightweight single-ZIP input (no `multiple` so Android launches lightest native Files picker!) */}
      <input
        ref={zipInputRef}
        type="file"
        accept=".zip,application/zip,application/x-zip-compressed"
        className="hidden"
        onChange={(e) => {
          acceptFiles(e.target.files);
          e.currentTarget.value = '';
        }}
      />

      {/* Separate JSON-only input (ultra-low memory — works even on 2 GB RAM phones!) */}
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,application/json"
        multiple
        className="hidden"
        onChange={(e) => {
          acceptFiles(e.target.files);
          e.currentTarget.value = '';
        }}
      />

      {/* Automatic Low-Memory Recovery Card shown when Android Chrome killed & reloaded the tab */}
      {lowMemoryRecovered && phase === 'idle' && (
        <div
          className="nx-card p-5 space-y-3.5"
          style={{ borderColor: 'var(--warning)', background: 'var(--warning-soft)' }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 font-extrabold text-sm sm:text-base" style={{ color: 'var(--warning)' }}>
              <AlertTriangle className="w-5 h-5 shrink-0" />
              Mobile Browser Ran Low on Memory
            </div>
            <button
              onClick={() => setLowMemoryRecovered(false)}
              className="p-1 rounded-lg cursor-pointer"
              aria-label="Dismiss"
              style={{ color: 'var(--text-secondary)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text)' }}>
            Android reloaded this browser tab while the file picker was open (this is a known Android Chrome low-RAM limitation with large ZIP files). Use one of these <strong>guaranteed fixes</strong>:
          </p>

          <div className="space-y-2.5 text-xs sm:text-[13px]">
            <div className="p-3 rounded-xl border" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="font-bold flex items-center gap-1.5">
                <Smartphone className="w-4 h-4" style={{ color: 'var(--primary)' }} />
                1. Best Fix: Use Hexora Social Android App (Zero Reload)
              </div>
              <p className="mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                The APK includes <strong>native Android low-RAM kill recovery</strong> (<code>onActivityResult</code>) and direct <strong>Share → Hexora Social</strong> — works on slow &amp; low-RAM phones.
              </p>
              <a
                href={APK_DOWNLOAD_URL}
                download="Hexora-Social.apk"
                className="mt-2.5 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs nx-gradient-btn"
              >
                <Download className="w-3.5 h-3.5" /> Download Android APK (v1.0.4)
              </a>
              <div className="text-[10px] mt-1 opacity-75" style={{ color: 'var(--text-muted)' }}>
                Android only (7.0+). Direct APK file — download &amp; install at your own risk.
              </div>
            </div>

            <div className="p-3 rounded-xl border" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="font-bold flex items-center gap-1.5">
                <FileJson className="w-4 h-4" style={{ color: 'var(--success)' }} />
                2. Works in This Browser on Any Phone: Select JSON Files
              </div>
              <p className="mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Unzip your Instagram folder in your phone&apos;s File Manager, then tap below to pick only the small <code>.json</code> files (e.g. <code>followers_1.json</code>, <code>following.json</code>, <code>liked_posts.json</code>).
              </p>
              <button
                onClick={openJsonPicker}
                className="mt-2.5 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs border cursor-pointer"
                style={{ background: 'var(--success-soft)', borderColor: 'var(--success)', color: 'var(--success)' }}
              >
                <FileJson className="w-3.5 h-3.5" /> Select JSON File(s)
              </button>
            </div>

            <div className="p-3 rounded-xl border" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
              <div className="font-bold">3. Or Install as Home Screen App &amp; Share Directly</div>
              <p className="mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                In Chrome menu (⋮) tap <strong>&ldquo;Add to Home screen&rdquo;</strong>, then open your File Manager → select ZIP → <strong>Share → Hexora Social</strong> (bypasses Chrome&apos;s file picker completely, 100% locally on your phone).
              </p>
            </div>
          </div>
        </div>
      )}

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
              acceptFiles(e.dataTransfer.files);
            }}
            onClick={() => void openZipPicker()}
            className="nx-hero p-8 sm:p-10 text-center text-white cursor-pointer transition-transform hover:scale-[1.005]"
            style={{ outline: dragging ? '3px dashed #ffffff' : 'none', outlineOffset: -10 }}
          >
            <div className="w-16 h-16 rounded-2xl bg-white/15 mx-auto flex items-center justify-center mb-4">
              <FileArchive className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-extrabold">
              {dragging ? 'Drop your Instagram ZIP here' : t('importMainCta')}
            </h2>
            <p className="text-sm text-white/85 mt-1.5 max-w-md mx-auto">
              Select your Instagram JSON ZIP (even 200 MB–2 GB!). Photos &amp; videos are skipped automatically — parsed 100% locally in your browser.
            </p>
            <div className="inline-flex items-center gap-2 bg-white text-violet-800 font-bold px-6 py-3 rounded-xl mt-6 text-sm">
              <Upload className="w-4 h-4" /> Select Instagram ZIP
            </div>
          </div>

          {/* Dedicated lightweight JSON picker button (ideal for low-RAM Android phones!) */}
          <button
            onClick={openJsonPicker}
            className="nx-card w-full p-3.5 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer hover:border-emerald-500/60"
          >
            <FileJson className="w-4 h-4" style={{ color: 'var(--success)' }} />
            Low RAM Phone? Select Extracted JSON File(s) Instead
          </button>

          {isAndroid && (
            <div className="nx-card p-4 space-y-2" style={{ borderColor: 'rgba(139,92,246,0.35)' }}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 font-bold text-xs sm:text-sm">
                  <Smartphone className="w-4 h-4 shrink-0" style={{ color: 'var(--primary)' }} />
                  Tip for Slow / Low-RAM Android Phones
                </div>
                <a
                  href={APK_DOWNLOAD_URL}
                  download="Hexora-Social.apk"
                  className="text-[11px] font-bold px-3 py-1 rounded-lg nx-gradient-btn"
                >
                  Get APK
                </a>
              </div>
              <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                If Chrome shows <em>&ldquo;low memory&rdquo;</em> when picking a large ZIP: close other tabs, use <strong>Select Extracted JSON File(s)</strong> above, install this site to Home Screen and use <strong>Share → Hexora Social</strong>, or install the native Android APK (supports direct ZIP share &amp; kill-recovery).
              </p>
              <p className="text-[9.5px] opacity-75" style={{ color: 'var(--text-muted)' }}>
                Note: APK is Android only (7.0+), not from Play Store — download &amp; install at your own risk.
              </p>
            </div>
          )}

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
              {t('privacyNote')} Your files never leave your computer or phone — processed locally via{' '}
              <code className="font-mono">File.slice()</code> and stored in IndexedDB.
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
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
                style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
              >
                <FileArchive className="w-7 h-7" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {t('selectedFile')}
                </div>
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

          <div
            className="flex items-start gap-2.5 p-3.5 rounded-xl text-xs font-medium"
            style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
          >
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
                  <span
                    style={{
                      color: done ? 'var(--text)' : active ? 'var(--primary)' : 'var(--text-muted)',
                      fontWeight: active ? 700 : 500,
                    }}
                  >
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
              <div
                className="w-14 h-14 rounded-full mx-auto flex items-center justify-center mb-2"
                style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
              >
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-extrabold">{t('importComplete')}</h2>
              <div className="font-bold text-base" style={{ color: 'var(--primary)' }}>
                @{completedUsername}
              </div>
              {completedImport.minTimestampMs && completedImport.maxTimestampMs && (
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {formatShortDate(completedImport.minTimestampMs)} — {formatShortDate(completedImport.maxTimestampMs)}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-xl text-center" style={{ background: 'var(--bg-secondary)' }}>
                <div className="text-2xl font-extrabold">{formatNumber(completedImport.filesParsed)}</div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {t('filesAnalyzed')}
                </div>
              </div>
              <div className="p-4 rounded-xl text-center" style={{ background: 'var(--bg-secondary)' }}>
                <div className="text-2xl font-extrabold">{formatNumber(completedImport.totalRecords)}</div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {t('activityRecords')}
                </div>
              </div>
            </div>
            <div>
              <div className="text-xs font-bold mb-2" style={{ color: 'var(--success)' }}>
                {t('availableCategories')} ({completedImport.availableCategories.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {completedImport.availableCategories.map((c) => (
                  <span
                    key={c}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize"
                    style={{ background: 'var(--success-soft)', color: 'var(--success)' }}
                  >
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
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {errorMsg}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={startImport}
              className="px-5 py-2.5 rounded-xl font-bold text-sm cursor-pointer"
              style={{ background: 'var(--error-soft)', color: 'var(--error)' }}
            >
              {t('retry')}
            </button>
            <button
              onClick={openJsonPicker}
              className="px-5 py-2.5 rounded-xl font-bold text-sm cursor-pointer border"
              style={{ borderColor: 'var(--success)', color: 'var(--success)' }}
            >
              Select JSON File(s)
            </button>
            <button
              onClick={() => setPhase('idle')}
              className="px-5 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
            >
              {t('cancel')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

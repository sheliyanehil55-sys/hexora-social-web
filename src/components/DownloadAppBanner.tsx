'use client';

import React, { useEffect, useState } from 'react';
import { Download, Info, ShieldCheck, Smartphone, X } from 'lucide-react';

type DeviceType = 'android' | 'ios' | 'desktop';

function detectDevice(): DeviceType {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'android';
  if (/iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  return 'desktop';
}

export function DownloadAppBanner() {
  const [device, setDevice] = useState<DeviceType>('desktop');
  const [showIosNotice, setShowIosNotice] = useState(false);

  useEffect(() => {
    setDevice(detectDevice());
  }, []);

  const isIos = device === 'ios';

  const handleAction = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (isIos) {
      e.preventDefault();
      setShowIosNotice(true);
    }
  };

  return (
    <footer className="mt-10 pt-2">
      <div
        className="relative overflow-hidden rounded-2xl sm:rounded-3xl border p-4 sm:p-6"
        style={{
          background:
            'linear-gradient(135deg, rgba(139,92,246,0.16) 0%, rgba(59,130,246,0.12) 55%, rgba(236,72,153,0.10) 100%), var(--card)',
          borderColor: 'rgba(139, 92, 246, 0.35)',
        }}
      >
        {/* Subtle decorative glow */}
        <div
          className="pointer-events-none absolute -top-12 -right-12 w-40 h-40 rounded-full blur-2xl opacity-30"
          style={{ background: '#8B5CF6' }}
        />

        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div
              className="w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center shadow-lg"
              style={{
                background: 'linear-gradient(135deg, #8B5CF6, #3B82F6)',
                color: '#FFFFFF',
              }}
            >
              <Smartphone className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-extrabold text-base sm:text-lg tracking-tight">
                  Get Hexora Social App
                </h3>
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wide"
                  style={{
                    background: 'var(--success-soft)',
                    color: 'var(--success)',
                  }}
                >
                  <ShieldCheck className="w-3 h-3" /> Android Only
                </span>
              </div>
              <p className="text-xs sm:text-[13px] mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Direct APK install — 100% offline, native SQLite &amp; fast ZIP parsing.
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                <span>v1.0.4</span>
                <span>•</span>
                <span>58 MB APK</span>
                <span>•</span>
                <span>Android 7.0+</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-1.5 shrink-0">
            <a
              href="https://github.com/sheliyanehil55-sys/hexora-social-web/releases/download/v1.0.4/Hexora-Social.apk"
              download="Hexora-Social.apk"
              onClick={handleAction}
              className={`px-5 py-3 rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-[0.98] whitespace-nowrap ${
                isIos ? 'border cursor-pointer' : 'nx-gradient-btn shadow-violet-600/30'
              }`}
              style={
                isIos
                  ? {
                      background: 'var(--bg-secondary)',
                      borderColor: 'var(--border)',
                      color: 'var(--text-secondary)',
                    }
                  : undefined
              }
            >
              {isIos ? <Info className="w-4 h-4" /> : <Download className="w-4 h-4" />}
              {isIos ? 'Android Only (APK)' : 'Download Android APK'}
            </a>
            <span className="text-[10.5px] text-center sm:text-right" style={{ color: 'var(--text-muted)' }}>
              {isIos
                ? 'iPhone: Tap Share → Add to Home Screen'
                : 'For Android phones only (not compatible with iOS)'}
            </span>
            <span className="text-[9.5px] text-center sm:text-right opacity-75 leading-tight max-w-[260px]" style={{ color: 'var(--text-muted)' }}>
              Note: Direct APK file (not from Play Store). Download &amp; install at your own risk.
            </span>
          </div>
        </div>
      </div>

      {/* Tiny clean footer note */}
      <div
        className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] mt-4 px-1"
        style={{ color: 'var(--text-muted)' }}
      >
        <span>Hexora Social • 100% Local &amp; Private Instagram Analytics</span>
        <span>Independent tool • Not affiliated with Instagram or Meta</span>
      </div>

      {/* iOS restriction info modal */}
      {showIosNotice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setShowIosNotice(false)}
        >
          <div className="nx-card p-6 w-full max-w-sm space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 font-bold text-base">
                <Info className="w-5 h-5" style={{ color: 'var(--warning)' }} />
                Android Only Download
              </div>
              <button
                onClick={() => setShowIosNotice(false)}
                className="p-1.5 rounded-lg cursor-pointer"
                style={{ background: 'var(--bg-secondary)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              This <strong>.apk</strong> installer works only on <strong>Android devices (7.0+)</strong>. iPhone does not support APK files.
            </p>
            <p className="text-xs leading-relaxed p-3 rounded-xl" style={{ background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
              <strong>On iPhone:</strong> Open this website in <strong>Safari</strong> → tap <strong>Share</strong> → select <strong>&ldquo;Add to Home Screen&rdquo;</strong> to use Hexora Social like an app!
            </p>
            <button
              onClick={() => setShowIosNotice(false)}
              className="nx-gradient-btn w-full py-2.5 rounded-xl font-bold text-sm cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </footer>
  );
}

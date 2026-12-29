'use client';

import React from 'react';
import Link from 'next/link';
import { FlaskConical, ShieldCheck, Upload } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useTranslation } from '@/i18n';

export function EmptyDataCard({ title, description }: { title?: string; description?: string }) {
  const enterDemoMode = useAppStore((s) => s.enterDemoMode);
  const { t } = useTranslation();

  return (
    <div className="nx-card p-5 sm:p-10 text-center max-w-xl mx-auto my-4 sm:my-8">
      <div
        className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl mx-auto flex items-center justify-center mb-4 sm:mb-5"
        style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
      >
        <Upload className="w-7 h-7 sm:w-8 sm:h-8" />
      </div>
      <h2 className="text-lg sm:text-xl font-extrabold mb-2">{title ?? t('noDataTitle')}</h2>
      <p className="text-xs sm:text-sm leading-relaxed mb-5 sm:mb-6" style={{ color: 'var(--text-secondary)' }}>
        {description ?? t('noDataDesc')}
      </p>
      <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 justify-center">
        <Link href="/import" className="nx-gradient-btn px-5 sm:px-6 py-3 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2">
          <Upload className="w-4 h-4 shrink-0" />
          {t('importMainCta')}
        </Link>
        <button
          onClick={enterDemoMode}
          className="px-5 sm:px-6 py-3 rounded-xl font-bold text-xs sm:text-sm border inline-flex items-center justify-center gap-2 cursor-pointer"
          style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          <FlaskConical className="w-4 h-4 shrink-0" style={{ color: 'var(--warning)' }} />
          {t('exploreDemoCta')}
        </button>
      </div>
      <div className="flex items-center justify-center gap-1.5 mt-4 sm:mt-5 text-[11px] sm:text-xs font-medium" style={{ color: 'var(--success)' }}>
        <ShieldCheck className="w-4 h-4 shrink-0" />
        <span>100% private — parsed locally in your browser</span>
      </div>
    </div>
  );
}

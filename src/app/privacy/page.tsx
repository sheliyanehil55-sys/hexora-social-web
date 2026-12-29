import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Privacy Policy — 100% Local Processing',
  description:
    'Hexora Social processes your Instagram export ZIP locally in your browser or device with zero uploads, zero logins, and zero tracking.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-3xl mx-auto nx-card p-6 sm:p-8 space-y-5 leading-relaxed text-sm" style={{ color: 'var(--text-secondary)' }}>
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold" style={{ color: 'var(--text)' }}>
          Privacy Policy — Hexora Social
        </h1>
        <p className="text-xs mt-1">Last updated: December 29, 2026</p>
      </div>

      <section className="space-y-2">
        <h2 className="text-base font-bold" style={{ color: 'var(--text)' }}>1. 100% On-Device Processing</h2>
        <p>
          Hexora Social (Android App &amp; Web App) processes your Instagram exported ZIP or JSON files completely locally on your own device or browser. No files, messages, usernames, statistics, or personal data are ever uploaded to any external server.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold" style={{ color: 'var(--text)' }}>2. Zero Data Collection &amp; Zero Tracking</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>No Instagram login, password, or API token is required or stored.</li>
          <li>No analytics SDKs, advertising SDKs, or third-party trackers are embedded.</li>
          <li>No user data is sold, rented, or shared with third parties.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold" style={{ color: 'var(--text)' }}>3. Local Storage &amp; Deletion</h2>
        <p>
          Imported analytics are saved locally in SQLite (Android/iOS) or IndexedDB (Web) purely so you can reopen your dashboard without re-importing. You can delete any account or reset the entire application anytime inside <strong>Settings</strong>.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold" style={{ color: 'var(--text)' }}>4. Affiliation Disclaimer</h2>
        <p>
          Hexora Social is an independent personal analytics tool and is not affiliated with, endorsed by, or connected to Instagram or Meta Platforms, Inc.
        </p>
      </section>
    </div>
  );
}

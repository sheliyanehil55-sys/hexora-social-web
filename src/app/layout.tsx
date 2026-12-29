import React, { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { AppShell } from '@/components/AppShell';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://hexora-social-web.vercel.app';
const SITE_NAME = 'Hexora Social';
const DEFAULT_TITLE = 'Hexora Social — Free Private Instagram Analytics & Export ZIP Analyzer';
const DEFAULT_DESC =
  'Analyze your official Instagram JSON export ZIP 100% locally in your browser or Android app. Track mutual followers, non-followers, likes, DMs, reels, saved posts, heatmaps & insights with zero uploads and zero login.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: '%s | Hexora Social',
  },
  description: DEFAULT_DESC,
  applicationName: SITE_NAME,
  category: 'technology',
  classification: 'Social Media Analytics',
  keywords: [
    'Hexora Social',
    'Instagram analytics',
    'Instagram data export analyzer',
    'Instagram ZIP viewer',
    'Instagram JSON parser',
    'who does not follow me back Instagram',
    'Instagram non followers checker free',
    'Instagram mutual followers tool',
    'private Instagram insights',
    'local Instagram analytics',
    'no login Instagram tracker',
    'Instagram DM analytics',
    'Instagram likes analyzer',
    'Instagram activity heatmap',
    'Instagram saved posts viewer',
    'Instagram search history analyzer',
    'Instagram reels watch history',
    'Instagram export PDF report',
    'Instagram snapshot comparison',
    'offline Instagram analytics Android APK',
    'Gujarati Instagram analytics',
    'Hindi Instagram analytics',
    'privacy first analytics dashboard',
  ],
  authors: [{ name: 'Hexora Social' }],
  creator: 'Hexora Social',
  publisher: 'Hexora Social',
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: '/',
    siteName: SITE_NAME,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESC,
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Hexora Social — Private Instagram Analytics Dashboard',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: DEFAULT_TITLE,
    description: DEFAULT_DESC,
    images: ['/og-image.png'],
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32 48x48', type: 'image/x-icon' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: ['/favicon.ico'],
    apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#080B14' },
    { media: '(prefers-color-scheme: light)', color: '#F6F7FB' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: SITE_NAME,
  applicationCategory: 'UtilitiesApplication',
  operatingSystem: 'Web, Android 7.0+',
  description: DEFAULT_DESC,
  url: SITE_URL,
  image: `${SITE_URL}/og-image.png`,
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
  featureList: [
    '100% local Instagram JSON ZIP parsing with zero uploads',
    'Followers, mutuals, non-followers & snapshot comparison',
    'Direct messages, likes, comments, saved posts & search analytics',
    'Interactive activity heatmap calendar & smart insights',
    'PDF and CSV report exports',
    'English, Gujarati & Hindi support',
    'Dark, Light & System themes',
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} dark`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="antialiased">
        <Suspense fallback={<div className="min-h-screen" style={{ background: 'var(--bg)' }} />}>
          <AppShell>{children}</AppShell>
        </Suspense>
      </body>
    </html>
  );
}

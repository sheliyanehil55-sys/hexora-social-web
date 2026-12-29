import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://hexora-social-web.vercel.app';

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    { path: '', priority: 1.0, changeFrequency: 'weekly' as const },
    { path: '/import', priority: 0.9, changeFrequency: 'monthly' as const },
    { path: '/followers', priority: 0.9, changeFrequency: 'weekly' as const },
    { path: '/messages', priority: 0.8, changeFrequency: 'weekly' as const },
    { path: '/likes', priority: 0.8, changeFrequency: 'weekly' as const },
    { path: '/comments', priority: 0.7, changeFrequency: 'weekly' as const },
    { path: '/reels', priority: 0.8, changeFrequency: 'weekly' as const },
    { path: '/saved', priority: 0.7, changeFrequency: 'weekly' as const },
    { path: '/searches', priority: 0.7, changeFrequency: 'weekly' as const },
    { path: '/calendar', priority: 0.8, changeFrequency: 'weekly' as const },
    { path: '/insights', priority: 0.8, changeFrequency: 'weekly' as const },
    { path: '/reports', priority: 0.8, changeFrequency: 'monthly' as const },
    { path: '/settings', priority: 0.5, changeFrequency: 'monthly' as const },
    { path: '/privacy', priority: 0.6, changeFrequency: 'yearly' as const },
  ];

  const now = new Date();
  return routes.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    lastModified: now,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));
}

import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Saved Posts & Collections Viewer',
  description: 'Browse your saved Instagram posts, reels, collections, and top saved creators locally.',
};
export default function Layout({ children }: { children: React.ReactNode }) { return children; }

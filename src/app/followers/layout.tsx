import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Followers & Non-Followers Analyzer',
  description: 'See mutual followers, accounts not following you back, fans, pending requests, and compare snapshots across Instagram exports.',
};
export default function Layout({ children }: { children: React.ReactNode }) { return children; }

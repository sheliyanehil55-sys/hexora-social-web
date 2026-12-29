import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Smart Local Insights',
  description: 'Discover accurate, rule-based insights generated locally from your Instagram export with zero external AI APIs.',
};
export default function Layout({ children }: { children: React.ReactNode }) { return children; }

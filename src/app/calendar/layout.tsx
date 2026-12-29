import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Activity Calendar & Contribution Heatmap',
  description: 'Visualize daily Instagram activity intensity, streaks, active days, and peak weekdays in an interactive contribution heatmap.',
};
export default function Layout({ children }: { children: React.ReactNode }) { return children; }

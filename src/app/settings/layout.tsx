import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Settings, Languages & Privacy',
  description: 'Switch between Dark/Light/System themes, English/Gujarati/Hindi languages, manage local accounts, and control privacy settings.',
};
export default function Layout({ children }: { children: React.ReactNode }) { return children; }

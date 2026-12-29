'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { loadAccountDataset, type LoadedAccountDataset } from '@/repositories/analyticsRepository';
import { computeDashboardAnalytics } from '@/services/analytics/analyticsEngine';
import { getDemoDataset } from '@/fixtures/demoData';
import type { DashboardAnalytics } from '@/types/models';

export function useDashboardData() {
  const isDemoMode = useAppStore((s) => s.isDemoMode);
  const activeAccountId = useAppStore((s) => s.activeAccountId);
  const dataRevision = useAppStore((s) => s.dataRevision);
  const dateRange = useAppStore((s) => s.dateRange);

  const [dataset, setDataset] = useState<LoadedAccountDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    if (isDemoMode) {
      setDataset(getDemoDataset());
      setLoading(false);
      return;
    }
    if (!activeAccountId) {
      setDataset(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const loaded = await loadAccountDataset(activeAccountId);
      setDataset(loaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load local analytics');
      setDataset(null);
    } finally {
      setLoading(false);
    }
  }, [isDemoMode, activeAccountId]);

  useEffect(() => {
    void refresh();
  }, [refresh, dataRevision]);

  const analytics: DashboardAnalytics | null = useMemo(() => {
    if (!dataset) return null;
    return computeDashboardAnalytics(dataset, dateRange);
  }, [dataset, dateRange]);

  return {
    loading,
    error,
    dataset,
    analytics,
    isDemo: isDemoMode,
    hasData: Boolean(dataset && analytics),
    refresh,
  };
}

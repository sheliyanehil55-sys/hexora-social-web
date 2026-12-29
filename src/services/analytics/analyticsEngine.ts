import type {
  ActivityRecord,
  ConversationSummary,
  DashboardAnalytics,
  DateRange,
  DayActivityBreakdown,
  DistributionSlice,
  FollowerComparison,
  FollowRecord,
  ImportRecord,
  NamedCount,
  PeriodComparison,
  SnapshotDiff,
  TimeSeriesPoint,
} from '@/types/models';
import type { LoadedAccountDataset } from '@/repositories/analyticsRepository';
import {
  computeStreaks,
  formatHourLabel,
  formatShortDate,
  getDateKeysBetween,
  getLocalDateKey,
  getLocalHour,
  getLocalMonthKey,
  getLocalWeekday,
  getMonthLabel,
  getWeekdayName,
  isInRange,
} from '@/utils/time';
import { categoryColors } from '@/theme/tokens';
import { generateSmartInsights } from '@/services/insights/insightsEngine';

function countToSortedNamed(map: Map<string, number>, limit = 15): NamedCount[] {
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

function buildDailySeries(map: Map<string, number>, maxPoints = 31): TimeSeriesPoint[] {
  const keys = Array.from(map.keys()).sort();
  const sliced = keys.length > maxPoints ? keys.slice(keys.length - maxPoints) : keys;
  return sliced.map((key) => {
    const [, m, d] = key.split('-');
    return {
      key,
      label: `${Number(m)}/${Number(d)}`,
      count: map.get(key) ?? 0,
    };
  });
}

function buildMonthlySeries(map: Map<string, number>): TimeSeriesPoint[] {
  return Array.from(map.keys())
    .sort()
    .map((key) => ({
      key,
      label: getMonthLabel(key),
      count: map.get(key) ?? 0,
    }));
}

function buildWeeklySeries(dailyMap: Map<string, number>): TimeSeriesPoint[] {
  const weekMap = new Map<string, number>();
  for (const [dateKey, count] of dailyMap.entries()) {
    const d = new Date(`${dateKey}T12:00:00`);
    const day = d.getDay();
    const weekStart = new Date(d.getTime() - day * 86400000);
    const wk = getLocalDateKey(weekStart.getTime());
    weekMap.set(wk, (weekMap.get(wk) ?? 0) + count);
  }
  const keys = Array.from(weekMap.keys()).sort().slice(-12);
  return keys.map((k) => {
    const [, m, d] = k.split('-');
    return { key: k, label: `${Number(m)}/${Number(d)}`, count: weekMap.get(k) ?? 0 };
  });
}

function peakIndex(counts: number[]): number | null {
  let bestIdx = -1;
  let bestVal = 0;
  for (let i = 0; i < counts.length; i++) {
    if (counts[i] > bestVal) {
      bestVal = counts[i];
      bestIdx = i;
    }
  }
  return bestIdx >= 0 ? bestIdx : null;
}

function peakKey(map: Map<string, number>): string | null {
  let bestKey: string | null = null;
  let bestVal = 0;
  for (const [k, v] of map.entries()) {
    if (v > bestVal) {
      bestVal = v;
      bestKey = k;
    }
  }
  return bestKey;
}

export function computeFollowersComparison(
  followRecords: FollowRecord[],
  hasFollowersData: boolean,
  hasFollowingData: boolean
): FollowerComparison {
  const followers: FollowRecord[] = [];
  const following: FollowRecord[] = [];
  const pending: FollowRecord[] = [];
  const recentlyUnfollowed: FollowRecord[] = [];
  const blocked: FollowRecord[] = [];
  const closeFriends: FollowRecord[] = [];

  for (const r of followRecords) {
    switch (r.listType) {
      case 'follower':
        followers.push(r);
        break;
      case 'following':
        following.push(r);
        break;
      case 'pending':
        pending.push(r);
        break;
      case 'recently_unfollowed':
        recentlyUnfollowed.push(r);
        break;
      case 'blocked':
        blocked.push(r);
        break;
      case 'close_friends':
        closeFriends.push(r);
        break;
    }
  }

  const followerSet = new Set(followers.map((f) => f.username));
  const followingSet = new Set(following.map((f) => f.username));

  const mutual = hasFollowersData && hasFollowingData
    ? following.filter((f) => followerSet.has(f.username))
    : [];
  const notFollowingBack = hasFollowersData && hasFollowingData
    ? following.filter((f) => !followerSet.has(f.username))
    : [];
  const youDontFollowBack = hasFollowersData && hasFollowingData
    ? followers.filter((f) => !followingSet.has(f.username))
    : [];

  return {
    followersCount: hasFollowersData ? followers.length : null,
    followingCount: hasFollowingData ? following.length : null,
    mutual,
    notFollowingBack,
    youDontFollowBack,
    followers,
    following,
    pending,
    recentlyUnfollowed,
    blocked,
    closeFriends,
    hasFollowersData,
    hasFollowingData,
  };
}

export function computeSnapshotDiff(imports: ImportRecord[]): SnapshotDiff | null {
  // Find two most recent imports that both have follower/following lists
  const withLists = imports
    .filter((i) => i.followerUsernames.length > 0 || i.followingUsernames.length > 0)
    .sort((a, b) => b.importedAt - a.importedAt);

  if (withLists.length < 2) return null;
  const current = withLists[0];
  const previous = withLists[1];

  const curFollowers = new Set(current.followerUsernames);
  const prevFollowers = new Set(previous.followerUsernames);
  const curFollowing = new Set(current.followingUsernames);
  const prevFollowing = new Set(previous.followingUsernames);

  const newFollowers = current.followerUsernames.filter((u) => !prevFollowers.has(u));
  const missingFollowers = previous.followerUsernames.filter((u) => !curFollowers.has(u));
  const newFollowing = current.followingUsernames.filter((u) => !prevFollowing.has(u));
  const removedFollowing = previous.followingUsernames.filter((u) => !curFollowing.has(u));

  return {
    previousImportDate: previous.importedAt,
    currentImportDate: current.importedAt,
    newFollowers,
    missingFollowers,
    newFollowing,
    removedFollowing,
    netFollowerChange: newFollowers.length - missingFollowers.length,
  };
}

export function computeDashboardAnalytics(
  dataset: LoadedAccountDataset,
  range: DateRange
): DashboardAnalytics {
  const cats = new Set(dataset.availableCategories);

  const hasFollowers = cats.has('followers');
  const hasFollowing = cats.has('following');
  const hasLikesPosts = cats.has('liked_posts');
  const hasLikesComments = cats.has('liked_comments');
  const hasComments = cats.has('post_comments') || cats.has('reels_comments');
  const hasSaved = cats.has('saved_posts') || cats.has('saved_collections');
  const hasMessages = cats.has('messages');
  const hasVideosWatched = cats.has('videos_watched');
  const hasReelsWatched = cats.has('reels_watched');
  const hasSearches = cats.has('profile_searches') || cats.has('word_searches');
  const hasPostsPub = cats.has('posts_published');
  const hasReelsPub = cats.has('reels_published');
  const hasStoriesPub = cats.has('stories_published');

  // Determine overall verified timestamp coverage from ALL records
  let coverageStartMs: number | null = null;
  let coverageEndMs: number | null = null;
  const expandCoverage = (ts: number) => {
    if (coverageStartMs === null || ts < coverageStartMs) coverageStartMs = ts;
    if (coverageEndMs === null || ts > coverageEndMs) coverageEndMs = ts;
  };
  for (const a of dataset.activityRecords) expandCoverage(a.timestampMs);
  for (const m of dataset.messages) expandCoverage(m.timestampMs);
  for (const mp of dataset.mediaPublished) expandCoverage(mp.timestampMs);

  // Filter records by date range
  const filteredActivities = dataset.activityRecords.filter((a) => isInRange(a.timestampMs, range));
  const filteredMessages = dataset.messages.filter((m) => isInRange(m.timestampMs, range));
  const filteredMedia = dataset.mediaPublished.filter((mp) => isInRange(mp.timestampMs, range));

  // Period comparison (only if bounded range with duration > 0)
  let periodComparison: PeriodComparison = {
    currentCount: 0,
    previousCount: null,
    percentChange: null,
    delta: null,
  };

  // Global aggregations
  const dailyMap = new Map<string, number>();
  const monthlyMap = new Map<string, number>();
  const hourCounts = new Array(24).fill(0);
  const weekdayCounts = new Array(7).fill(0);
  const heatmapDays: Record<string, DayActivityBreakdown> = {};

  const touchHeatmap = (ts: number, field: keyof Omit<DayActivityBreakdown, 'dateKey' | 'total' | 'inCoverage'>) => {
    const dk = getLocalDateKey(ts);
    let cell = heatmapDays[dk];
    if (!cell) {
      cell = {
        dateKey: dk,
        total: 0,
        likes: 0,
        comments: 0,
        messages: 0,
        searches: 0,
        saved: 0,
        videoViews: 0,
        other: 0,
        inCoverage: true,
      };
      heatmapDays[dk] = cell;
    }
    cell[field]++;
    cell.total++;

    dailyMap.set(dk, (dailyMap.get(dk) ?? 0) + 1);
    const mk = getLocalMonthKey(ts);
    monthlyMap.set(mk, (monthlyMap.get(mk) ?? 0) + 1);
    hourCounts[getLocalHour(ts)]++;
    weekdayCounts[getLocalWeekday(ts)]++;
  };

  // Per-category accumulators
  const likePosts: ActivityRecord[] = [];
  const likeComments: ActivityRecord[] = [];
  const commentsAll: ActivityRecord[] = [];
  const savedAll: ActivityRecord[] = [];
  const videosAll: ActivityRecord[] = [];
  const reelsWatchedAll: ActivityRecord[] = [];
  const searchesAll: ActivityRecord[] = [];

  const likeDaily = new Map<string, number>();
  const likeMonthly = new Map<string, number>();
  const likeAccounts = new Map<string, number>();
  const likeHours = new Array(24).fill(0);
  const likeDays = new Map<string, number>();

  const commentDaily = new Map<string, number>();
  const commentMonthly = new Map<string, number>();
  const commentAccounts = new Map<string, number>();
  const commentEmojis = new Map<string, number>();
  const commentHours = new Array(24).fill(0);
  const commentDays = new Map<string, number>();
  let reelsCommentsCount = 0;
  let postCommentsCount = 0;

  const savedCreators = new Map<string, number>();
  const savedCollections = new Map<string, number>();
  const savedMonthly = new Map<string, number>();
  let savedReelsCount = 0;

  const videoDaily = new Map<string, number>();
  const videoMonthly = new Map<string, number>();
  const videoCreators = new Map<string, number>();
  const videoUniqueKeys = new Set<string>();
  const videoHours = new Array(24).fill(0);
  const videoDays = new Map<string, number>();
  let repeatWatchEvents = 0;

  const searchProfiles = new Map<string, number>();
  const searchWords = new Map<string, number>();
  const searchDaily = new Map<string, number>();
  const searchMonthly = new Map<string, number>();

  let reelsLikedCount = 0;

  for (const a of filteredActivities) {
    const dk = getLocalDateKey(a.timestampMs);
    const mk = getLocalMonthKey(a.timestampMs);
    const hr = getLocalHour(a.timestampMs);

    switch (a.type) {
      case 'like_post':
        likePosts.push(a);
        if (a.isReel) reelsLikedCount++;
        likeDaily.set(dk, (likeDaily.get(dk) ?? 0) + 1);
        likeMonthly.set(mk, (likeMonthly.get(mk) ?? 0) + 1);
        if (a.targetUsername) likeAccounts.set(a.targetUsername, (likeAccounts.get(a.targetUsername) ?? 0) + 1);
        likeHours[hr]++;
        likeDays.set(dk, (likeDays.get(dk) ?? 0) + 1);
        touchHeatmap(a.timestampMs, 'likes');
        break;
      case 'like_comment':
        likeComments.push(a);
        touchHeatmap(a.timestampMs, 'likes');
        break;
      case 'comment_post':
      case 'comment_reel':
        commentsAll.push(a);
        if (a.type === 'comment_reel' || a.isReel) reelsCommentsCount++;
        else postCommentsCount++;
        commentDaily.set(dk, (commentDaily.get(dk) ?? 0) + 1);
        commentMonthly.set(mk, (commentMonthly.get(mk) ?? 0) + 1);
        if (a.targetUsername) commentAccounts.set(a.targetUsername, (commentAccounts.get(a.targetUsername) ?? 0) + 1);
        if (a.content) {
          const matches = a.content.match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu);
          if (matches) {
            for (const em of matches) commentEmojis.set(em, (commentEmojis.get(em) ?? 0) + 1);
          }
        }
        commentHours[hr]++;
        commentDays.set(dk, (commentDays.get(dk) ?? 0) + 1);
        touchHeatmap(a.timestampMs, 'comments');
        break;
      case 'saved_post':
        savedAll.push(a);
        if (a.isReel) savedReelsCount++;
        if (a.targetUsername) savedCreators.set(a.targetUsername, (savedCreators.get(a.targetUsername) ?? 0) + 1);
        if (a.collectionName) savedCollections.set(a.collectionName, (savedCollections.get(a.collectionName) ?? 0) + 1);
        savedMonthly.set(mk, (savedMonthly.get(mk) ?? 0) + 1);
        touchHeatmap(a.timestampMs, 'saved');
        break;
      case 'video_watched':
      case 'reel_watched': {
        if (a.type === 'reel_watched') reelsWatchedAll.push(a);
        videosAll.push(a);
        const uKey = a.href || `${a.targetUsername ?? 'unknown'}:${a.type}`;
        if (videoUniqueKeys.has(uKey)) repeatWatchEvents++;
        else videoUniqueKeys.add(uKey);
        videoDaily.set(dk, (videoDaily.get(dk) ?? 0) + 1);
        videoMonthly.set(mk, (videoMonthly.get(mk) ?? 0) + 1);
        if (a.targetUsername) videoCreators.set(a.targetUsername, (videoCreators.get(a.targetUsername) ?? 0) + 1);
        videoHours[hr]++;
        videoDays.set(dk, (videoDays.get(dk) ?? 0) + 1);
        touchHeatmap(a.timestampMs, 'videoViews');
        break;
      }
      case 'search_profile':
        searchesAll.push(a);
        if (a.content) searchProfiles.set(a.content, (searchProfiles.get(a.content) ?? 0) + 1);
        searchDaily.set(dk, (searchDaily.get(dk) ?? 0) + 1);
        searchMonthly.set(mk, (searchMonthly.get(mk) ?? 0) + 1);
        touchHeatmap(a.timestampMs, 'searches');
        break;
      case 'search_word':
        searchesAll.push(a);
        if (a.content) searchWords.set(a.content, (searchWords.get(a.content) ?? 0) + 1);
        searchDaily.set(dk, (searchDaily.get(dk) ?? 0) + 1);
        searchMonthly.set(mk, (searchMonthly.get(mk) ?? 0) + 1);
        touchHeatmap(a.timestampMs, 'searches');
        break;
      default:
        touchHeatmap(a.timestampMs, 'other');
    }
  }

  // Messages aggregation
  let sentCount = 0;
  let receivedCount = 0;
  const msgDaily = new Map<string, number>();
  const msgMonthly = new Map<string, number>();
  const msgHours = new Array(24).fill(0);
  const msgEmojis = new Map<string, number>();
  const mediaCounts = { images: 0, videos: 0, audio: 0, links: 0, shares: 0 };

  const convBuckets = new Map<
    string,
    {
      sent: number;
      received: number;
      firstMs: number | null;
      lastMs: number | null;
      monthly: Map<string, number>;
      emojis: Map<string, number>;
    }
  >();

  for (const m of filteredMessages) {
    if (m.isSentByOwner) sentCount++;
    else receivedCount++;
    const dk = getLocalDateKey(m.timestampMs);
    const mk = getLocalMonthKey(m.timestampMs);
    msgDaily.set(dk, (msgDaily.get(dk) ?? 0) + 1);
    msgMonthly.set(mk, (msgMonthly.get(mk) ?? 0) + 1);
    msgHours[getLocalHour(m.timestampMs)]++;
    for (const em of m.emojis) msgEmojis.set(em, (msgEmojis.get(em) ?? 0) + 1);

    if (m.mediaType === 'image') mediaCounts.images++;
    else if (m.mediaType === 'video') mediaCounts.videos++;
    else if (m.mediaType === 'audio') mediaCounts.audio++;
    else if (m.mediaType === 'link') mediaCounts.links++;
    else if (m.mediaType === 'share') mediaCounts.shares++;

    let bucket = convBuckets.get(m.conversationId);
    if (!bucket) {
      bucket = { sent: 0, received: 0, firstMs: null, lastMs: null, monthly: new Map(), emojis: new Map() };
      convBuckets.set(m.conversationId, bucket);
    }
    if (m.isSentByOwner) bucket.sent++;
    else bucket.received++;
    if (bucket.firstMs === null || m.timestampMs < bucket.firstMs) bucket.firstMs = m.timestampMs;
    if (bucket.lastMs === null || m.timestampMs > bucket.lastMs) bucket.lastMs = m.timestampMs;
    bucket.monthly.set(mk, (bucket.monthly.get(mk) ?? 0) + 1);
    for (const em of m.emojis) bucket.emojis.set(em, (bucket.emojis.get(em) ?? 0) + 1);

    touchHeatmap(m.timestampMs, 'messages');
  }

  // Media published
  let postsPubCount = 0;
  let reelsPubCount = 0;
  let storiesPubCount = 0;
  for (const mp of filteredMedia) {
    if (mp.mediaType === 'post') postsPubCount++;
    else if (mp.mediaType === 'reel') reelsPubCount++;
    else if (mp.mediaType === 'story') storiesPubCount++;
    touchHeatmap(mp.timestampMs, 'other');
  }

  const totalActivities = filteredActivities.length + filteredMessages.length + filteredMedia.length;

  // Fill coverage zero-activity days for accurate heatmap distinction
  let inactiveDaysInCoverage = 0;
  const activeDateKeys = new Set(Object.keys(heatmapDays));
  if (coverageStartMs !== null && coverageEndMs !== null) {
    const startCheck = range.startMs !== null ? Math.max(range.startMs, coverageStartMs) : coverageStartMs;
    const endCheck = range.endMs !== null ? Math.min(range.endMs, coverageEndMs) : coverageEndMs;
    // Cap loop at 400 days to remain instant even for 5-year exports
    const spanDays = Math.floor((endCheck - startCheck) / 86400000);
    if (spanDays >= 0 && spanDays <= 450) {
      for (const dk of getDateKeysBetween(startCheck, endCheck)) {
        if (!heatmapDays[dk]) {
          heatmapDays[dk] = {
            dateKey: dk,
            total: 0,
            likes: 0,
            comments: 0,
            messages: 0,
            searches: 0,
            saved: 0,
            videoViews: 0,
            other: 0,
            inCoverage: true,
          };
          inactiveDaysInCoverage++;
        }
      }
    } else if (spanDays > 450) {
      inactiveDaysInCoverage = Math.max(0, spanDays + 1 - activeDateKeys.size);
    }
  }

  // Previous period comparison
  if (range.startMs !== null && range.endMs !== null) {
    const span = range.endMs - range.startMs + 1;
    const prevStart = range.startMs - span;
    const prevEnd = range.startMs - 1;
    const hasPrevCoverage = coverageStartMs !== null && coverageStartMs <= prevEnd;
    if (hasPrevCoverage) {
      const prevCount =
        dataset.activityRecords.filter((a) => a.timestampMs >= prevStart && a.timestampMs <= prevEnd).length +
        dataset.messages.filter((m) => m.timestampMs >= prevStart && m.timestampMs <= prevEnd).length +
        dataset.mediaPublished.filter((mp) => mp.timestampMs >= prevStart && mp.timestampMs <= prevEnd).length;
      const pct = prevCount > 0 ? ((totalActivities - prevCount) / prevCount) * 100 : null;
      periodComparison = {
        currentCount: totalActivities,
        previousCount: prevCount,
        percentChange: pct,
        delta: totalActivities - prevCount,
      };
    } else {
      periodComparison = { currentCount: totalActivities, previousCount: null, percentChange: null, delta: null };
    }
  } else {
    periodComparison = { currentCount: totalActivities, previousCount: null, percentChange: null, delta: null };
  }

  const streaks = computeStreaks(activeDateKeys, coverageEndMs);
  const likeStreaks = computeStreaks(new Set(likeDays.keys()), coverageEndMs);

  // Conversation summaries
  const convSummaries: ConversationSummary[] = dataset.conversations
    .map((c) => {
      const b = convBuckets.get(c.id);
      const total = b ? b.sent + b.received : 0;
      return {
        id: c.id,
        title: c.title,
        isGroup: c.isGroup,
        participants: c.participants,
        totalMessages: total,
        sent: b?.sent ?? 0,
        received: b?.received ?? 0,
        firstMessageMs: b?.firstMs ?? (range.preset === 'all' ? c.firstMessageMs : null),
        lastMessageMs: b?.lastMs ?? (range.preset === 'all' ? c.lastMessageMs : null),
        monthlySeries: b ? buildMonthlySeries(b.monthly) : [],
        topEmojis: b ? countToSortedNamed(b.emojis, 8) : [],
      };
    })
    .filter((c) => range.preset === 'all' || c.totalMessages > 0)
    .sort((a, b) => b.totalMessages - a.totalMessages);

  const individualConvs = convSummaries.filter((c) => !c.isGroup);
  const groupConvs = convSummaries.filter((c) => c.isGroup);

  // Distribution donut
  const rawSlices = [
    { key: 'likes', label: 'Likes', count: likePosts.length + likeComments.length, color: categoryColors.likes },
    { key: 'messages', label: 'Messages', count: filteredMessages.length, color: categoryColors.messages },
    { key: 'comments', label: 'Comments', count: commentsAll.length, color: categoryColors.comments },
    { key: 'saved', label: 'Saved', count: savedAll.length, color: categoryColors.saved },
    { key: 'videos', label: 'Video Views', count: videosAll.length, color: categoryColors.videos },
    { key: 'searches', label: 'Searches', count: searchesAll.length, color: categoryColors.searches },
    { key: 'posts', label: 'Published', count: filteredMedia.length, color: categoryColors.posts },
  ].filter((s) => s.count > 0);
  const distTotal = rawSlices.reduce((sum, s) => sum + s.count, 0) || 1;
  const distribution: DistributionSlice[] = rawSlices.map((s) => ({
    ...s,
    percentage: (s.count / distTotal) * 100,
  }));

  const mostActiveDayKey = peakKey(dailyMap);
  const mostActiveHourIdx = peakIndex(hourCounts);
  const mostActiveWeekdayIdx = peakIndex(weekdayCounts);
  const mostActiveMonthKey = peakKey(monthlyMap);
  const followers = computeFollowersComparison(dataset.followRecords, hasFollowers, hasFollowing);
  const snapshotDiff = computeSnapshotDiff(dataset.imports);

  const partial: Omit<DashboardAnalytics, 'insights'> = {
    totalActivities,
    mostActiveDayLabel: mostActiveDayKey ? formatShortDate(new Date(`${mostActiveDayKey}T12:00:00`).getTime()) : null,
    mostActiveHour: mostActiveHourIdx,
    mostActiveWeekday: mostActiveWeekdayIdx !== null ? getWeekdayName(mostActiveWeekdayIdx) : null,
    mostActiveMonthLabel: mostActiveMonthKey ? getMonthLabel(mostActiveMonthKey) : null,
    periodComparison,
    coverageStartMs,
    coverageEndMs,
    metrics: {
      followers: followers.followersCount,
      following: followers.followingCount,
      postsLiked: hasLikesPosts ? likePosts.length : null,
      commentsLiked: hasLikesComments ? likeComments.length : null,
      commentsMade: hasComments ? commentsAll.length : null,
      savedPosts: hasSaved ? savedAll.length : null,
      messagesSent: hasMessages ? sentCount : null,
      messagesReceived: hasMessages ? receivedCount : null,
      totalMessages: hasMessages ? filteredMessages.length : null,
      totalConversations: hasMessages ? convSummaries.length : null,
      videoViews: hasVideosWatched || hasReelsWatched ? videosAll.length : null,
      reelsWatched: hasReelsWatched ? reelsWatchedAll.length : null,
      searchActivities: hasSearches ? searchesAll.length : null,
      postsPublished: hasPostsPub ? postsPubCount : null,
      reelsPublished: hasReelsPub ? reelsPubCount : null,
      storiesPublished: hasStoriesPub ? storiesPubCount : null,
    },
    dailySeries: buildDailySeries(dailyMap, 30),
    weeklySeries: buildWeeklySeries(dailyMap),
    monthlySeries: buildMonthlySeries(monthlyMap),
    hourlySeries: hourCounts.map((count, hr) => ({
      key: String(hr),
      label: formatHourLabel(hr),
      count,
    })),
    weekdaySeries: weekdayCounts.map((count, wd) => ({
      key: String(wd),
      label: getWeekdayName(wd),
      count,
    })),
    distribution,
    heatmapDays,
    activeDaysCount: activeDateKeys.size,
    inactiveDaysInCoverage,
    longestStreak: streaks.longest,
    currentStreak: streaks.current,
    followers,
    likes: {
      totalPostsLiked: hasLikesPosts ? likePosts.length : null,
      totalCommentsLiked: hasLikesComments ? likeComments.length : null,
      dailySeries: buildDailySeries(likeDaily, 30),
      monthlySeries: buildMonthlySeries(likeMonthly),
      topAccounts: countToSortedNamed(likeAccounts, 15),
      mostActiveHour: peakIndex(likeHours),
      mostActiveDay: peakKey(likeDays),
      avgDaily: likeDays.size > 0 ? Math.round((likePosts.length / likeDays.size) * 10) / 10 : 0,
      longestStreak: likeStreaks.longest,
      recent: likePosts.slice(0, 120),
    },
    comments: {
      totalMade: hasComments ? commentsAll.length : null,
      reelsComments: reelsCommentsCount,
      postComments: postCommentsCount,
      dailySeries: buildDailySeries(commentDaily, 30),
      monthlySeries: buildMonthlySeries(commentMonthly),
      topAccounts: countToSortedNamed(commentAccounts, 15),
      topEmojis: countToSortedNamed(commentEmojis, 12),
      mostActiveHour: peakIndex(commentHours),
      mostActiveDay: peakKey(commentDays),
      avgDaily: commentDays.size > 0 ? Math.round((commentsAll.length / commentDays.size) * 10) / 10 : 0,
      recent: commentsAll.slice(0, 120),
    },
    messages: {
      hasData: hasMessages,
      totalConversations: convSummaries.length,
      individualConversations: individualConvs.length,
      groupConversations: groupConvs.length,
      totalMessages: filteredMessages.length,
      sent: sentCount,
      received: receivedCount,
      topPartners: individualConvs.slice(0, 10),
      topConversations: convSummaries.slice(0, 20),
      dailySeries: buildDailySeries(msgDaily, 30),
      monthlySeries: buildMonthlySeries(msgMonthly),
      hourlySeries: msgHours.map((count, hr) => ({
        key: String(hr),
        label: formatHourLabel(hr),
        count,
      })),
      mostActiveHour: peakIndex(msgHours),
      topEmojis: countToSortedNamed(msgEmojis, 16),
      mediaCounts,
      avgPerActiveDay: msgDaily.size > 0 ? Math.round((filteredMessages.length / msgDaily.size) * 10) / 10 : 0,
    },
    reelsAndVideos: {
      hasWatchData: hasVideosWatched || hasReelsWatched,
      hasReelsWatchData: hasReelsWatched,
      totalVideoWatchEvents: hasVideosWatched || hasReelsWatched ? videosAll.length : null,
      recordedReelsViews: hasReelsWatched ? reelsWatchedAll.length : null,
      uniqueVideosWatched: hasVideosWatched || hasReelsWatched ? videoUniqueKeys.size : null,
      repeatWatchEvents: hasVideosWatched || hasReelsWatched ? repeatWatchEvents : null,
      reelsLiked: reelsLikedCount,
      reelsSaved: savedReelsCount,
      reelsCommented: reelsCommentsCount,
      reelsPublished: reelsPubCount,
      dailySeries: buildDailySeries(videoDaily, 30),
      monthlySeries: buildMonthlySeries(videoMonthly),
      mostActiveHour: peakIndex(videoHours),
      mostActiveDay: peakKey(videoDays),
      topCreators: countToSortedNamed(videoCreators, 15),
    },
    searches: {
      hasData: hasSearches,
      totalSearches: hasSearches ? searchesAll.length : null,
      profileSearches: countToSortedNamed(searchProfiles, 20),
      keywordSearches: countToSortedNamed(searchWords, 20),
      recent: searchesAll.slice(0, 100),
      dailySeries: buildDailySeries(searchDaily, 30),
      monthlySeries: buildMonthlySeries(searchMonthly),
    },
    saved: {
      hasData: hasSaved,
      totalSaved: hasSaved ? savedAll.length : null,
      savedReels: savedReelsCount,
      topCreators: countToSortedNamed(savedCreators, 15),
      collections: countToSortedNamed(savedCollections, 20),
      recent: savedAll.slice(0, 120),
      monthlySeries: buildMonthlySeries(savedMonthly),
    },
    snapshotDiff,
  };

  const insights = generateSmartInsights(partial);
  return { ...partial, insights };
}

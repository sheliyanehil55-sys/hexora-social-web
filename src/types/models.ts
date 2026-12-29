export type ThemeMode = 'dark' | 'light' | 'system';
export type AppLanguage = 'en' | 'gu' | 'hi';

export type DateRangePreset =
  | 'all'
  | 'today'
  | '7d'
  | '30d'
  | '90d'
  | 'year'
  | 'custom';

export interface DateRange {
  preset: DateRangePreset;
  startMs: number | null; // inclusive
  endMs: number | null; // inclusive
}

export type DataCategory =
  | 'profile'
  | 'followers'
  | 'following'
  | 'pending_requests'
  | 'recently_unfollowed'
  | 'blocked'
  | 'close_friends'
  | 'liked_posts'
  | 'liked_comments'
  | 'post_comments'
  | 'reels_comments'
  | 'saved_posts'
  | 'saved_collections'
  | 'messages'
  | 'videos_watched'
  | 'reels_watched'
  | 'profile_searches'
  | 'word_searches'
  | 'posts_published'
  | 'stories_published'
  | 'reels_published'
  | 'login_activity';

export type FollowListType =
  | 'follower'
  | 'following'
  | 'pending'
  | 'recently_unfollowed'
  | 'blocked'
  | 'close_friends';

export interface FollowRecord {
  id: string;
  accountId: string;
  importId: string;
  listType: FollowListType;
  username: string; // normalized lowercase trimmed
  displayUsername: string;
  href: string | null;
  timestampMs: number | null;
}

export type ActivityType =
  | 'like_post'
  | 'like_comment'
  | 'comment_post'
  | 'comment_reel'
  | 'saved_post'
  | 'video_watched'
  | 'reel_watched'
  | 'search_profile'
  | 'search_word'
  | 'story_interaction';

export interface ActivityRecord {
  id: string;
  accountId: string;
  importId: string;
  type: ActivityType;
  targetUsername: string | null;
  content: string | null;
  collectionName: string | null;
  href: string | null;
  isReel: boolean;
  timestampMs: number;
  metadata?: string | null;
}

export interface ConversationRecord {
  id: string; // thread path / stable hash
  accountId: string;
  importId: string;
  threadPath: string;
  title: string;
  participants: string[];
  isGroup: boolean;
  messageCount: number;
  sentCount: number;
  receivedCount: number;
  firstMessageMs: number | null;
  lastMessageMs: number | null;
}

export type MessageMediaType = 'text' | 'image' | 'video' | 'audio' | 'link' | 'share' | 'other';

export interface MessageRecord {
  id: string;
  accountId: string;
  importId: string;
  conversationId: string;
  senderName: string;
  isSentByOwner: boolean;
  timestampMs: number;
  content: string | null;
  mediaType: MessageMediaType;
  emojis: string[];
}

export interface MediaPublishedRecord {
  id: string;
  accountId: string;
  importId: string;
  mediaType: 'post' | 'reel' | 'story';
  title: string | null;
  uri: string | null;
  timestampMs: number;
}

export interface LoginEventRecord {
  id: string;
  accountId: string;
  importId: string;
  timestampMs: number;
  device: string | null;
  location: string | null;
}

export interface ProfileInfo {
  username: string | null;
  fullName: string | null;
  email: string | null;
  bio: string | null;
  isPrivate: boolean | null;
  dateJoined: string | null;
}

export interface AccountRecord {
  id: string;
  username: string;
  displayName: string;
  isDemo: boolean;
  lastImportId: string | null;
  lastImportedAt: number | null;
  createdAt: number;
}

export interface ImportDiagnostic {
  filePath: string;
  category: DataCategory | 'unknown' | 'skipped_media' | 'error';
  status: 'parsed' | 'skipped' | 'error' | 'warning';
  recordCount: number;
  message?: string;
}

export interface ImportRecord {
  id: string;
  accountId: string;
  fileName: string;
  fileSizeBytes: number;
  importedAt: number;
  minTimestampMs: number | null;
  maxTimestampMs: number | null;
  filesDiscovered: number;
  filesParsed: number;
  filesSkipped: number;
  filesErrored: number;
  totalRecords: number;
  availableCategories: DataCategory[];
  missingCategories: DataCategory[];
  detectedOwnerName: string | null;
  followerUsernames: string[];
  followingUsernames: string[];
  diagnostics: ImportDiagnostic[];
}

export interface ParsedDataset {
  profile: ProfileInfo;
  followRecords: FollowRecord[];
  activityRecords: ActivityRecord[];
  conversations: ConversationRecord[];
  messages: MessageRecord[];
  mediaPublished: MediaPublishedRecord[];
  loginEvents: LoginEventRecord[];
  availableCategories: DataCategory[];
  missingCategories: DataCategory[];
  diagnostics: ImportDiagnostic[];
  candidateOwnerNames: string[];
  detectedOwnerName: string | null;
  minTimestampMs: number | null;
  maxTimestampMs: number | null;
  filesDiscovered: number;
  filesParsed: number;
  filesSkipped: number;
  filesErrored: number;
}

export interface TimeSeriesPoint {
  key: string;
  label: string;
  count: number;
  timestampMs?: number;
}

export interface DistributionSlice {
  key: string;
  label: string;
  count: number;
  color: string;
  percentage: number;
}

export interface NamedCount {
  name: string;
  count: number;
  secondaryCount?: number;
  subtitle?: string;
  href?: string | null;
}

export interface FollowerComparison {
  followersCount: number | null;
  followingCount: number | null;
  mutual: FollowRecord[];
  notFollowingBack: FollowRecord[];
  youDontFollowBack: FollowRecord[];
  followers: FollowRecord[];
  following: FollowRecord[];
  pending: FollowRecord[];
  recentlyUnfollowed: FollowRecord[];
  blocked: FollowRecord[];
  closeFriends: FollowRecord[];
  hasFollowersData: boolean;
  hasFollowingData: boolean;
}

export interface SnapshotDiff {
  previousImportDate: number;
  currentImportDate: number;
  newFollowers: string[];
  missingFollowers: string[];
  newFollowing: string[];
  removedFollowing: string[];
  netFollowerChange: number;
}

export interface PeriodComparison {
  currentCount: number;
  previousCount: number | null;
  percentChange: number | null; // null if previous is null or 0
  delta: number | null;
}

export interface DashboardAnalytics {
  totalActivities: number;
  mostActiveDayLabel: string | null;
  mostActiveHour: number | null;
  mostActiveWeekday: string | null;
  mostActiveMonthLabel: string | null;
  periodComparison: PeriodComparison;
  coverageStartMs: number | null;
  coverageEndMs: number | null;

  // Core metric cards (null = Data unavailable)
  metrics: {
    followers: number | null;
    following: number | null;
    postsLiked: number | null;
    commentsLiked: number | null;
    commentsMade: number | null;
    savedPosts: number | null;
    messagesSent: number | null;
    messagesReceived: number | null;
    totalMessages: number | null;
    totalConversations: number | null;
    videoViews: number | null;
    reelsWatched: number | null;
    searchActivities: number | null;
    postsPublished: number | null;
    reelsPublished: number | null;
    storiesPublished: number | null;
  };

  // Charts
  dailySeries: TimeSeriesPoint[];
  weeklySeries: TimeSeriesPoint[];
  monthlySeries: TimeSeriesPoint[];
  hourlySeries: TimeSeriesPoint[];
  weekdaySeries: TimeSeriesPoint[];
  distribution: DistributionSlice[];

  // Heatmap
  heatmapDays: Record<string, DayActivityBreakdown>;
  activeDaysCount: number;
  inactiveDaysInCoverage: number;
  longestStreak: number;
  currentStreak: number;

  // Sub-analytics
  followers: FollowerComparison;
  likes: {
    totalPostsLiked: number | null;
    totalCommentsLiked: number | null;
    dailySeries: TimeSeriesPoint[];
    monthlySeries: TimeSeriesPoint[];
    topAccounts: NamedCount[];
    mostActiveHour: number | null;
    mostActiveDay: string | null;
    avgDaily: number;
    longestStreak: number;
    recent: ActivityRecord[];
  };
  comments: {
    totalMade: number | null;
    reelsComments: number;
    postComments: number;
    dailySeries: TimeSeriesPoint[];
    monthlySeries: TimeSeriesPoint[];
    topAccounts: NamedCount[];
    topEmojis: NamedCount[];
    mostActiveHour: number | null;
    mostActiveDay: string | null;
    avgDaily: number;
    recent: ActivityRecord[];
  };
  messages: {
    hasData: boolean;
    totalConversations: number;
    individualConversations: number;
    groupConversations: number;
    totalMessages: number;
    sent: number;
    received: number;
    topPartners: ConversationSummary[];
    topConversations: ConversationSummary[];
    dailySeries: TimeSeriesPoint[];
    monthlySeries: TimeSeriesPoint[];
    hourlySeries: TimeSeriesPoint[];
    mostActiveHour: number | null;
    topEmojis: NamedCount[];
    mediaCounts: {
      images: number;
      videos: number;
      audio: number;
      links: number;
      shares: number;
    };
    avgPerActiveDay: number;
  };
  reelsAndVideos: {
    hasWatchData: boolean;
    hasReelsWatchData: boolean;
    totalVideoWatchEvents: number | null;
    recordedReelsViews: number | null;
    uniqueVideosWatched: number | null;
    repeatWatchEvents: number | null;
    reelsLiked: number;
    reelsSaved: number;
    reelsCommented: number;
    reelsPublished: number;
    dailySeries: TimeSeriesPoint[];
    monthlySeries: TimeSeriesPoint[];
    mostActiveHour: number | null;
    mostActiveDay: string | null;
    topCreators: NamedCount[];
  };
  searches: {
    hasData: boolean;
    totalSearches: number | null;
    profileSearches: NamedCount[];
    keywordSearches: NamedCount[];
    recent: ActivityRecord[];
    dailySeries: TimeSeriesPoint[];
    monthlySeries: TimeSeriesPoint[];
  };
  saved: {
    hasData: boolean;
    totalSaved: number | null;
    savedReels: number;
    topCreators: NamedCount[];
    collections: NamedCount[];
    recent: ActivityRecord[];
    monthlySeries: TimeSeriesPoint[];
  };
  insights: SmartInsight[];
  snapshotDiff: SnapshotDiff | null;
}

export interface ConversationSummary {
  id: string;
  title: string;
  isGroup: boolean;
  participants: string[];
  totalMessages: number;
  sent: number;
  received: number;
  firstMessageMs: number | null;
  lastMessageMs: number | null;
  monthlySeries: TimeSeriesPoint[];
  topEmojis: NamedCount[];
}

export interface DayActivityBreakdown {
  dateKey: string; // YYYY-MM-DD
  total: number;
  likes: number;
  comments: number;
  messages: number;
  searches: number;
  saved: number;
  videoViews: number;
  other: number;
  inCoverage: boolean;
}

export type InsightCategory = 'activity' | 'messages' | 'likes' | 'followers' | 'saved' | 'videos' | 'searches';

export interface SmartInsight {
  id: string;
  category: InsightCategory;
  title: string;
  description: string;
  highlightValue: string;
  trend?: 'up' | 'down' | 'neutral';
  miniData?: number[];
  icon: string;
  color: string;
}

export interface ImportProgressEvent {
  stageIndex: number; // 0..7
  stageKey:
    | 'reading_zip'
    | 'discovering_files'
    | 'extracting_json'
    | 'analyzing_followers'
    | 'processing_messages'
    | 'calculating_activity'
    | 'generating_insights'
    | 'preparing_dashboard';
  progress: number | null; // 0..1 or null for indeterminate
  detail?: string;
}

export const ALL_DATA_CATEGORIES: DataCategory[] = [
  'profile',
  'followers',
  'following',
  'pending_requests',
  'recently_unfollowed',
  'blocked',
  'close_friends',
  'liked_posts',
  'liked_comments',
  'post_comments',
  'reels_comments',
  'saved_posts',
  'saved_collections',
  'messages',
  'videos_watched',
  'reels_watched',
  'profile_searches',
  'word_searches',
  'posts_published',
  'stories_published',
  'reels_published',
  'login_activity',
];

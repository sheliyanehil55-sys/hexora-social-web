import {
  ALL_DATA_CATEGORIES,
  type ActivityRecord,
  type ConversationRecord,
  type DataCategory,
  type FollowListType,
  type FollowRecord,
  type ImportDiagnostic,
  type LoginEventRecord,
  type MediaPublishedRecord,
  type MessageMediaType,
  type MessageRecord,
  type ParsedDataset,
  type ProfileInfo,
} from '@/types/models';
import {
  cleanDisplayUsername,
  decodeInstagramText,
  extractEmojis,
  extractUsernameFromHref,
  isReelUrl,
  isValidInstagramUrl,
  normalizeUsername,
  stableHash,
} from '@/utils/text';
import { toTimestampMs } from '@/utils/time';
import { detectCategoryBySchema } from './schemaDetector';

function asArray(val: unknown): unknown[] {
  return Array.isArray(val) ? val : [];
}

function asObj(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val) ? (val as Record<string, unknown>) : null;
}

function getStringMapValue(map: Record<string, unknown> | null, keys: string[]): { value: string | null; href: string | null; timestampMs: number | null } {
  if (!map) return { value: null, href: null, timestampMs: null };
  for (const key of keys) {
    const entry = asObj(map[key]);
    if (entry) {
      const value = typeof entry.value === 'string' ? decodeInstagramText(entry.value) : null;
      const href = typeof entry.href === 'string' ? entry.href : null;
      const timestampMs = toTimestampMs(entry.timestamp);
      return { value, href, timestampMs };
    }
  }
  return { value: null, href: null, timestampMs: null };
}

function extractFirstArray(data: unknown, candidateKeys: string[]): unknown[] {
  if (Array.isArray(data)) return data;
  const obj = asObj(data);
  if (!obj) return [];
  for (const key of candidateKeys) {
    if (Array.isArray(obj[key])) return obj[key] as unknown[];
  }
  // Support single-object Instagram 2026 label_values entries (e.g. recently_unfollowed_profiles.json)
  if (Array.isArray(obj.label_values) || 'timestamp' in obj) {
    return [obj];
  }
  // Fallback: first array value in object
  for (const val of Object.values(obj)) {
    if (Array.isArray(val)) return val;
  }
  return [];
}

/**
 * Helper for Instagram's 2026 `label_values` JSON schema used in liked_posts,
 * videos_watched, saved_posts, recent_searches, recently_unfollowed_profiles, etc.
 */
function parseLabelValues(item: Record<string, unknown>): {
  url: string | null;
  caption: string | null;
  title: string | null;
  searchQuery: string | null;
  username: string | null;
  name: string | null;
  ownerUsername: string | null;
  ownerName: string | null;
  ownerUrl: string | null;
} {
  const result = {
    url: null as string | null,
    caption: null as string | null,
    title: null as string | null,
    searchQuery: null as string | null,
    username: null as string | null,
    name: null as string | null,
    ownerUsername: null as string | null,
    ownerName: null as string | null,
    ownerUrl: null as string | null,
  };
  const lvs = asArray(item.label_values);
  for (const raw of lvs) {
    const lv = asObj(raw);
    if (!lv) continue;
    const lbl = typeof lv.label === 'string' ? lv.label.toLowerCase().trim() : '';
    const dictTitle = typeof lv.title === 'string' ? lv.title.toLowerCase().trim() : '';
    const val = typeof lv.value === 'string' ? decodeInstagramText(lv.value).trim() : '';
    const href = typeof lv.href === 'string' ? lv.href.trim() : '';

    if (lbl === 'url') {
      if (href) result.url = href;
      else if (val && /^https?:\/\//i.test(val)) result.url = val;
    } else if (lbl === 'caption' && val) {
      result.caption = val;
    } else if (lbl === 'title' && val) {
      result.title = val;
    } else if (lbl === 'search query' && val) {
      result.searchQuery = val;
    } else if (lbl === 'username' && val) {
      result.username = val;
    } else if (lbl === 'name' && val) {
      result.name = val;
    } else if (dictTitle === 'owner' && Array.isArray(lv.dict)) {
      for (const outer of lv.dict) {
        const outerObj = asObj(outer);
        const innerDict = asArray(outerObj?.dict);
        for (const inner of innerDict) {
          const d = asObj(inner);
          if (!d) continue;
          const dl = typeof d.label === 'string' ? d.label.toLowerCase().trim() : '';
          const dv = typeof d.value === 'string' ? decodeInstagramText(d.value).trim() : '';
          const dh = typeof d.href === 'string' ? d.href.trim() : '';
          if (dl === 'username' && dv) result.ownerUsername = dv;
          else if (dl === 'name' && dv) result.ownerName = dv;
          else if (dl === 'url' && (dh || dv)) result.ownerUrl = dh || dv;
        }
      }
    }
  }
  return result;
}

export interface RawJsonFile {
  path: string;
  text: string;
}

export interface RawMessageBuffer {
  threadPath: string;
  title: string;
  participants: string[];
  rawMessages: {
    senderName: string;
    timestampMs: number;
    content: string | null;
    mediaType: MessageMediaType;
    emojis: string[];
    dedupeSalt: string;
  }[];
}

export interface ParseAccumulator {
  profile: ProfileInfo;
  followRecords: FollowRecord[];
  activityRecords: ActivityRecord[];
  mediaPublished: MediaPublishedRecord[];
  loginEvents: LoginEventRecord[];
  rawThreads: Map<string, RawMessageBuffer>;
  availableCategories: Set<DataCategory>;
  diagnostics: ImportDiagnostic[];
  followDedupe: Set<string>;
  activityDedupe: Set<string>;
  mediaDedupe: Set<string>;
  loginDedupe: Set<string>;
  messageDedupe: Set<string>;
  filesDiscovered: number;
  filesParsed: number;
  filesSkipped: number;
  filesErrored: number;
}

export function createParseAccumulator(): ParseAccumulator {
  return {
    profile: {
      username: null,
      fullName: null,
      email: null,
      bio: null,
      isPrivate: null,
      dateJoined: null,
    },
    followRecords: [],
    activityRecords: [],
    mediaPublished: [],
    loginEvents: [],
    rawThreads: new Map(),
    availableCategories: new Set(),
    diagnostics: [],
    followDedupe: new Set(),
    activityDedupe: new Set(),
    mediaDedupe: new Set(),
    loginDedupe: new Set(),
    messageDedupe: new Set(),
    filesDiscovered: 0,
    filesParsed: 0,
    filesSkipped: 0,
    filesErrored: 0,
  };
}

function addFollowRecord(
  acc: ParseAccumulator,
  accountId: string,
  importId: string,
  listType: FollowListType,
  rawUsername: unknown,
  href: string | null,
  timestampMs: number | null
): number {
  const displayUsername =
    cleanDisplayUsername(rawUsername) || (href ? extractUsernameFromHref(href) ?? '' : '');
  const username = normalizeUsername(displayUsername);
  if (!username) return 0;
  const dedupeKey = `${listType}:${username}`;
  if (acc.followDedupe.has(dedupeKey)) return 0;
  acc.followDedupe.add(dedupeKey);
  acc.followRecords.push({
    id: stableHash([accountId, listType, username]),
    accountId,
    importId,
    listType,
    username,
    displayUsername: displayUsername || username,
    href: isValidInstagramUrl(href) ? href : null,
    timestampMs,
  });
  return 1;
}

function addActivityRecord(acc: ParseAccumulator, record: ActivityRecord, salt: string): number {
  // Include type, timestamp, target, content, href, and salt so two distinct
  // actions at the exact same timestamp are NEVER erroneously collapsed!
  const id = stableHash([
    record.type,
    record.timestampMs,
    record.targetUsername,
    record.content,
    record.href,
    record.collectionName,
    salt,
  ]);
  if (acc.activityDedupe.has(id)) return 0;
  acc.activityDedupe.add(id);
  record.id = id;
  acc.activityRecords.push(record);
  return 1;
}

function parseProfile(acc: ParseAccumulator, data: unknown): number {
  const list = extractFirstArray(data, ['profile_user', 'profile_account_insights', 'users']);
  let found = 0;
  for (const item of list) {
    const obj = asObj(item);
    const map = asObj(obj?.string_map_data);
    if (!map) continue;
    const username = getStringMapValue(map, ['Username', 'username']).value;
    const fullName = getStringMapValue(map, ['Name', 'name', 'Full Name']).value;
    const email = getStringMapValue(map, ['Email', 'email', 'Email Address']).value;
    const bio = getStringMapValue(map, ['Bio', 'bio']).value;
    const privVal = getStringMapValue(map, ['Private Account', 'private_account']).value;
    const dateJoined = getStringMapValue(map, ['Date of joining', 'Date Joined', 'date_joined']).value;

    if (username && !acc.profile.username) {
      acc.profile.username = normalizeUsername(username);
      found++;
    }
    if (fullName && !acc.profile.fullName) {
      acc.profile.fullName = fullName;
      found++;
    }
    if (email && !acc.profile.email) acc.profile.email = email;
    if (bio && !acc.profile.bio) acc.profile.bio = bio;
    if (privVal && acc.profile.isPrivate === null) {
      acc.profile.isPrivate = /^true|yes$/i.test(privVal.trim());
    }
    if (dateJoined && !acc.profile.dateJoined) acc.profile.dateJoined = dateJoined;
  }
  if (found > 0) acc.availableCategories.add('profile');
  return found;
}

function parseFollowList(
  acc: ParseAccumulator,
  accountId: string,
  importId: string,
  data: unknown,
  category: DataCategory,
  listType: FollowListType,
  candidateKeys: string[]
): number {
  const items = extractFirstArray(data, candidateKeys);
  let added = 0;

  for (const item of items) {
    const obj = asObj(item);
    if (!obj) continue;
    const stringList = asArray(obj.string_list_data);
    if (stringList.length > 0) {
      for (const entry of stringList) {
        const eObj = asObj(entry);
        if (!eObj) continue;
        const href = typeof eObj.href === 'string' ? eObj.href : null;
        const ts = toTimestampMs(eObj.timestamp);
        const rawUser = eObj.value || obj.title;
        added += addFollowRecord(acc, accountId, importId, listType, rawUser, href, ts);
      }
    } else if (obj.string_map_data) {
      const map = asObj(obj.string_map_data);
      const u = getStringMapValue(map, ['Username', 'Name', 'User']);
      added += addFollowRecord(
        acc,
        accountId,
        importId,
        listType,
        u.value ?? obj.title,
        u.href,
        u.timestampMs
      );
    } else if (Array.isArray(obj.label_values)) {
      const lv = parseLabelValues(obj);
      const ts = toTimestampMs(obj.timestamp);
      const rawUser = lv.username || lv.ownerUsername || lv.name || extractUsernameFromHref(lv.url);
      added += addFollowRecord(acc, accountId, importId, listType, rawUser, lv.url, ts);
    } else if (typeof obj.title === 'string' && obj.title.trim()) {
      added += addFollowRecord(acc, accountId, importId, listType, obj.title, null, null);
    }
  }

  // Even an empty array in a known file means the category was present in the export
  if (Array.isArray(data) || asObj(data)) {
    acc.availableCategories.add(category);
  }
  return added;
}

function parseLikes(
  acc: ParseAccumulator,
  accountId: string,
  importId: string,
  data: unknown,
  category: 'liked_posts' | 'liked_comments'
): number {
  const key = category === 'liked_posts' ? 'likes_media_likes' : 'likes_comment_likes';
  const items = extractFirstArray(data, [key]);
  let added = 0;

  for (let idx = 0; idx < items.length; idx++) {
    const item = asObj(items[idx]);
    if (!item) continue;
    const title = typeof item.title === 'string' ? decodeInstagramText(item.title) : null;
    const entries = asArray(item.string_list_data);
    if (entries.length > 0) {
      for (let j = 0; j < entries.length; j++) {
        const e = asObj(entries[j]);
        if (!e) continue;
        const ts = toTimestampMs(e.timestamp);
        if (!ts) continue;
        const href = typeof e.href === 'string' ? e.href : null;
        const val = typeof e.value === 'string' ? decodeInstagramText(e.value) : null;
        const targetUser = normalizeUsername(title || extractUsernameFromHref(href) || '') || null;
        added += addActivityRecord(
          acc,
          {
            id: '',
            accountId,
            importId,
            type: category === 'liked_posts' ? 'like_post' : 'like_comment',
            targetUsername: targetUser,
            content: val,
            collectionName: null,
            href: isValidInstagramUrl(href) ? href : null,
            isReel: isReelUrl(href),
            timestampMs: ts,
          },
          `${category}:${idx}:${j}`
        );
      }
      continue;
    }

    // Instagram 2026 label_values schema
    if (Array.isArray(item.label_values)) {
      const ts = toTimestampMs(item.timestamp);
      if (!ts) continue;
      const lv = parseLabelValues(item);
      const href = lv.url;
      const targetUser =
        normalizeUsername(lv.ownerUsername || lv.ownerName || extractUsernameFromHref(lv.ownerUrl) || extractUsernameFromHref(href) || '') || null;
      added += addActivityRecord(
        acc,
        {
          id: '',
          accountId,
          importId,
          type: category === 'liked_posts' ? 'like_post' : 'like_comment',
          targetUsername: targetUser,
          content: lv.caption || lv.title || null,
          collectionName: null,
          href: isValidInstagramUrl(href) ? href : null,
          isReel: isReelUrl(href),
          timestampMs: ts,
        },
        `${category}:lv:${idx}`
      );
    }
  }

  acc.availableCategories.add(category);
  return added;
}

function parseComments(
  acc: ParseAccumulator,
  accountId: string,
  importId: string,
  data: unknown,
  category: 'post_comments' | 'reels_comments'
): number {
  const items = extractFirstArray(data, [
    'comments_reels_comments',
    'comments_media_comments',
    'media_comments',
  ]);
  let added = 0;

  for (let idx = 0; idx < items.length; idx++) {
    const item = asObj(items[idx]);
    if (!item) continue;

    // Newer schema: string_map_data
    const map = asObj(item.string_map_data);
    if (map) {
      const commentField = getStringMapValue(map, ['Comment', 'comment', 'Text']);
      const ownerField = getStringMapValue(map, ['Media Owner', 'media_owner', 'Owner']);
      const timeField = getStringMapValue(map, ['Time', 'time', 'Date']);
      const ts = timeField.timestampMs ?? commentField.timestampMs ?? toTimestampMs(item.timestamp);
      if (!ts) continue;
      const target = normalizeUsername(ownerField.value || extractUsernameFromHref(ownerField.href) || '') || null;
      const href = ownerField.href || commentField.href;
      added += addActivityRecord(
        acc,
        {
          id: '',
          accountId,
          importId,
          type: category === 'reels_comments' ? 'comment_reel' : 'comment_post',
          targetUsername: target,
          content: commentField.value,
          collectionName: null,
          href: isValidInstagramUrl(href) ? href : null,
          isReel: category === 'reels_comments' || isReelUrl(href),
          timestampMs: ts,
        },
        `${category}:map:${idx}`
      );
      continue;
    }

    // Older schema: string_list_data array [timestamp, comment, media_owner]
    const list = asArray(item.string_list_data);
    if (list.length > 0) {
      for (let j = 0; j < list.length; j++) {
        const e = asObj(list[j]);
        if (!e) continue;
        const ts = toTimestampMs(e.timestamp);
        if (!ts) continue;
        const content = typeof e.value === 'string' ? decodeInstagramText(e.value) : null;
        const href = typeof e.href === 'string' ? e.href : null;
        const target = normalizeUsername(
          (typeof item.title === 'string' ? item.title : '') || extractUsernameFromHref(href) || ''
        ) || null;
        added += addActivityRecord(
          acc,
          {
            id: '',
            accountId,
            importId,
            type: category === 'reels_comments' ? 'comment_reel' : 'comment_post',
            targetUsername: target,
            content,
            collectionName: null,
            href: isValidInstagramUrl(href) ? href : null,
            isReel: category === 'reels_comments' || isReelUrl(href),
            timestampMs: ts,
          },
          `${category}:list:${idx}:${j}`
        );
      }
    }
  }

  acc.availableCategories.add(category);
  return added;
}

function parseSaved(
  acc: ParseAccumulator,
  accountId: string,
  importId: string,
  data: unknown,
  category: 'saved_posts' | 'saved_collections'
): number {
  const items = extractFirstArray(data, ['saved_saved_media', 'saved_saved_collections']);
  let added = 0;
  let currentCollection: string | null = null;

  for (let idx = 0; idx < items.length; idx++) {
    const item = asObj(items[idx]);
    if (!item) continue;
    const map = asObj(item.string_map_data);
    if (category === 'saved_collections') {
      const nameField = getStringMapValue(map, ['Name', 'name']);
      if (nameField.value) {
        currentCollection = nameField.value;
        continue;
      }
      const savedOn = getStringMapValue(map, ['Shared By', 'Saved On', 'Added Time', 'Time']);
      const ts = savedOn.timestampMs ?? nameField.timestampMs ?? toTimestampMs(item.timestamp);
      if (!ts) continue;
      const target = normalizeUsername(savedOn.value || extractUsernameFromHref(savedOn.href) || '') || null;
      added += addActivityRecord(
        acc,
        {
          id: '',
          accountId,
          importId,
          type: 'saved_post',
          targetUsername: target,
          content: null,
          collectionName: currentCollection,
          href: isValidInstagramUrl(savedOn.href) ? savedOn.href : null,
          isReel: isReelUrl(savedOn.href),
          timestampMs: ts,
        },
        `saved_col:${idx}`
      );
      continue;
    }

    const title = typeof item.title === 'string' ? decodeInstagramText(item.title) : null;
    const savedOn = getStringMapValue(map, ['Saved on', 'Saved On', 'Time']);
    if (savedOn.timestampMs) {
      const target = normalizeUsername(title || extractUsernameFromHref(savedOn.href) || '') || null;
      added += addActivityRecord(
        acc,
        {
          id: '',
          accountId,
          importId,
          type: 'saved_post',
          targetUsername: target,
          content: null,
          collectionName: null,
          href: isValidInstagramUrl(savedOn.href) ? savedOn.href : null,
          isReel: isReelUrl(savedOn.href),
          timestampMs: savedOn.timestampMs,
        },
        `saved:${idx}`
      );
      continue;
    }

    if (Array.isArray(item.label_values)) {
      const ts = toTimestampMs(item.timestamp);
      if (!ts) continue;
      const lv = parseLabelValues(item);
      const target =
        normalizeUsername(lv.ownerUsername || lv.ownerName || extractUsernameFromHref(lv.ownerUrl) || extractUsernameFromHref(lv.url) || title || '') || null;
      added += addActivityRecord(
        acc,
        {
          id: '',
          accountId,
          importId,
          type: 'saved_post',
          targetUsername: target,
          content: lv.caption || lv.title || null,
          collectionName: null,
          href: isValidInstagramUrl(lv.url) ? lv.url : null,
          isReel: isReelUrl(lv.url),
          timestampMs: ts,
        },
        `saved:lv:${idx}`
      );
    }
  }

  acc.availableCategories.add(category);
  return added;
}

function parseVideosWatched(
  acc: ParseAccumulator,
  accountId: string,
  importId: string,
  data: unknown,
  category: 'videos_watched' | 'reels_watched'
): number {
  const items = extractFirstArray(data, [
    'impressions_history_reels_watched',
    'impressions_history_videos_watched',
    'videos_watched',
  ]);
  let added = 0;

  for (let idx = 0; idx < items.length; idx++) {
    const item = asObj(items[idx]);
    if (!item) continue;
    const map = asObj(item.string_map_data);
    if (map) {
      const author = getStringMapValue(map, ['Author', 'author', 'Creator', 'Username']);
      const time = getStringMapValue(map, ['Time', 'time', 'Timestamp']);
      const ts = time.timestampMs ?? author.timestampMs;
      if (!ts) continue;
      const href = author.href || time.href;
      const isReel = category === 'reels_watched' || isReelUrl(href);
      const target = normalizeUsername(author.value || extractUsernameFromHref(href) || '') || null;

      added += addActivityRecord(
        acc,
        {
          id: '',
          accountId,
          importId,
          type: category === 'reels_watched' ? 'reel_watched' : 'video_watched',
          targetUsername: target,
          content: null,
          collectionName: null,
          href: isValidInstagramUrl(href) ? href : null,
          isReel,
          timestampMs: ts,
        },
        `${category}:${idx}`
      );
      continue;
    }

    if (Array.isArray(item.label_values)) {
      const ts = toTimestampMs(item.timestamp);
      if (!ts) continue;
      const lv = parseLabelValues(item);
      const href = lv.url;
      const isReel = category === 'reels_watched' || isReelUrl(href);
      const target =
        normalizeUsername(lv.ownerUsername || lv.ownerName || extractUsernameFromHref(lv.ownerUrl) || extractUsernameFromHref(href) || '') || null;

      added += addActivityRecord(
        acc,
        {
          id: '',
          accountId,
          importId,
          type: isReel ? 'reel_watched' : 'video_watched',
          targetUsername: target,
          content: lv.caption || lv.title || null,
          collectionName: null,
          href: isValidInstagramUrl(href) ? href : null,
          isReel,
          timestampMs: ts,
        },
        `${category}:lv:${idx}`
      );
    }
  }

  acc.availableCategories.add(category);
  return added;
}

function parseSearches(
  acc: ParseAccumulator,
  accountId: string,
  importId: string,
  data: unknown,
  category: 'profile_searches' | 'word_searches'
): number {
  const items = extractFirstArray(data, ['searches_user', 'searches_keyword', 'recent_searches']);
  let added = 0;

  for (let idx = 0; idx < items.length; idx++) {
    const item = asObj(items[idx]);
    if (!item) continue;
    const map = asObj(item.string_map_data);
    if (map) {
      const searchField = getStringMapValue(map, ['Search', 'search', 'Query', 'Value']);
      const timeField = getStringMapValue(map, ['Time', 'time']);
      const ts = timeField.timestampMs ?? searchField.timestampMs;
      if (!ts) continue;
      const val = searchField.value;
      if (!val) continue;
      added += addActivityRecord(
        acc,
        {
          id: '',
          accountId,
          importId,
          type: category === 'profile_searches' ? 'search_profile' : 'search_word',
          targetUsername: category === 'profile_searches' ? normalizeUsername(val) : null,
          content: val,
          collectionName: null,
          href: isValidInstagramUrl(searchField.href) ? searchField.href : null,
          isReel: false,
          timestampMs: ts,
        },
        `${category}:map:${idx}`
      );
      continue;
    }

    if (Array.isArray(item.label_values)) {
      const ts = toTimestampMs(item.timestamp);
      const lv = parseLabelValues(item);
      const val = lv.searchQuery || lv.username || lv.name;
      if (!ts || !val) continue;
      added += addActivityRecord(
        acc,
        {
          id: '',
          accountId,
          importId,
          type: category === 'profile_searches' ? 'search_profile' : 'search_word',
          targetUsername: category === 'profile_searches' ? normalizeUsername(val) : null,
          content: val,
          collectionName: null,
          href: isValidInstagramUrl(lv.url) ? lv.url : null,
          isReel: false,
          timestampMs: ts,
        },
        `${category}:lv:${idx}`
      );
      continue;
    }

    const list = asArray(item.string_list_data);
    for (let j = 0; j < list.length; j++) {
      const e = asObj(list[j]);
      if (!e) continue;
      const ts = toTimestampMs(e.timestamp);
      const val = typeof e.value === 'string' ? decodeInstagramText(e.value) : null;
      if (!ts || !val) continue;
      added += addActivityRecord(
        acc,
        {
          id: '',
          accountId,
          importId,
          type: category === 'profile_searches' ? 'search_profile' : 'search_word',
          targetUsername: category === 'profile_searches' ? normalizeUsername(val) : null,
          content: val,
          collectionName: null,
          href: isValidInstagramUrl(e.href) ? e.href : null,
          isReel: false,
          timestampMs: ts,
        },
        `${category}:list:${idx}:${j}`
      );
    }
  }

  acc.availableCategories.add(category);
  return added;
}

function classifyMessageMedia(msg: Record<string, unknown>, content: string | null): MessageMediaType {
  if (Array.isArray(msg.photos) && msg.photos.length > 0) return 'image';
  if (Array.isArray(msg.videos) && msg.videos.length > 0) return 'video';
  if (Array.isArray(msg.audio_files) && msg.audio_files.length > 0) return 'audio';
  if (msg.share && typeof msg.share === 'object') {
    const share = msg.share as Record<string, unknown>;
    if (typeof share.link === 'string' && share.link.length > 0) return 'share';
    return 'share';
  }
  if (content && /https?:\/\/\S+/i.test(content)) return 'link';
  return 'text';
}

function extractThreadKey(filePath: string, data: Record<string, unknown>): string {
  if (typeof data.thread_path === 'string' && data.thread_path.trim()) {
    return data.thread_path.trim().toLowerCase();
  }
  // Use parent directory path so message_1.json and message_2.json merge cleanly into ONE thread
  const parts = filePath.replace(/\\/g, '/').split('/');
  parts.pop();
  return parts.join('/').toLowerCase() || filePath.toLowerCase();
}

function parseMessagesFile(acc: ParseAccumulator, filePath: string, data: unknown): number {
  const obj = asObj(data);
  if (!obj) return 0;
  const rawMessages = asArray(obj.messages);
  const participants = asArray(obj.participants)
    .map((p) => {
      const po = asObj(p);
      return po && typeof po.name === 'string' ? decodeInstagramText(po.name).trim() : '';
    })
    .filter(Boolean);

  const threadPath = extractThreadKey(filePath, obj);
  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? decodeInstagramText(obj.title).trim()
      : participants.join(', ') || 'Conversation';

  let thread = acc.rawThreads.get(threadPath);
  if (!thread) {
    thread = {
      threadPath,
      title,
      participants: [...participants],
      rawMessages: [],
    };
    acc.rawThreads.set(threadPath, thread);
  } else {
    const pSet = new Set(thread.participants);
    for (const p of participants) {
      if (!pSet.has(p)) {
        pSet.add(p);
        thread.participants.push(p);
      }
    }
  }

  let added = 0;
  for (let idx = 0; idx < rawMessages.length; idx++) {
    const m = asObj(rawMessages[idx]);
    if (!m) continue;
    const senderName = typeof m.sender_name === 'string' ? decodeInstagramText(m.sender_name).trim() : 'Unknown';
    const ts = toTimestampMs(m.timestamp_ms ?? m.timestamp);
    if (!ts) continue;

    let content: string | null = null;
    if (typeof m.content === 'string') {
      content = decodeInstagramText(m.content);
    } else if (asObj(m.share) && typeof (m.share as Record<string, unknown>).share_text === 'string') {
      content = decodeInstagramText((m.share as Record<string, unknown>).share_text);
    }

    const mediaType = classifyMessageMedia(m, content);
    const dedupeKey = stableHash([threadPath, senderName, ts, content, mediaType, idx]);
    if (acc.messageDedupe.has(dedupeKey)) continue;
    acc.messageDedupe.add(dedupeKey);

    const emojis = extractEmojis(content);
    thread.rawMessages.push({
      senderName,
      timestampMs: ts,
      content,
      mediaType,
      emojis,
      dedupeSalt: `${filePath}:${idx}`,
    });
    added++;
  }

  acc.availableCategories.add('messages');
  return added;
}

function parseMediaPublished(
  acc: ParseAccumulator,
  accountId: string,
  importId: string,
  data: unknown,
  category: 'posts_published' | 'reels_published' | 'stories_published'
): number {
  const mediaType =
    category === 'reels_published' ? 'reel' : category === 'stories_published' ? 'story' : 'post';
  const items = extractFirstArray(data, ['ig_reels_media', 'ig_stories', 'posts', 'media']);
  let added = 0;

  for (let idx = 0; idx < items.length; idx++) {
    const item = asObj(items[idx]);
    if (!item) continue;
    const nestedMedia = asArray(item.media);
    const targetObj = nestedMedia.length > 0 ? asObj(nestedMedia[0]) ?? item : item;
    const ts = toTimestampMs(targetObj.creation_timestamp ?? item.creation_timestamp ?? item.timestamp);
    if (!ts) continue;
    const title =
      typeof item.title === 'string' && item.title.trim()
        ? decodeInstagramText(item.title)
        : typeof targetObj.title === 'string' && targetObj.title.trim()
        ? decodeInstagramText(targetObj.title)
        : null;
    const uri = typeof targetObj.uri === 'string' ? targetObj.uri : null;
    const id = stableHash([mediaType, ts, title, uri, idx]);
    if (acc.mediaDedupe.has(id)) continue;
    acc.mediaDedupe.add(id);
    acc.mediaPublished.push({
      id,
      accountId,
      importId,
      mediaType,
      title,
      uri,
      timestampMs: ts,
    });
    added++;
  }

  acc.availableCategories.add(category);
  return added;
}

function parseLoginActivity(
  acc: ParseAccumulator,
  accountId: string,
  importId: string,
  data: unknown
): number {
  const items = extractFirstArray(data, ['account_history_login_history']);
  let added = 0;

  for (let idx = 0; idx < items.length; idx++) {
    const item = asObj(items[idx]);
    const map = asObj(item?.string_map_data);
    if (!map) continue;
    const time = getStringMapValue(map, ['Time', 'time']);
    if (!time.timestampMs) continue;
    const device = getStringMapValue(map, ['User Agent', 'Device', 'user_agent']).value;
    const location = getStringMapValue(map, ['Location', 'IP Address', 'location']).value;
    const id = stableHash(['login', time.timestampMs, device, location, idx]);
    if (acc.loginDedupe.has(id)) continue;
    acc.loginDedupe.add(id);
    acc.loginEvents.push({
      id,
      accountId,
      importId,
      timestampMs: time.timestampMs,
      device,
      location,
    });
    added++;
  }

  acc.availableCategories.add('login_activity');
  return added;
}

/**
 * Parses a single discovered JSON file and merges its records into `acc`.
 */
export function ingestJsonFile(
  acc: ParseAccumulator,
  filePath: string,
  jsonText: string,
  accountId: string,
  importId: string
): void {
  acc.filesDiscovered++;

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    acc.filesErrored++;
    acc.diagnostics.push({
      filePath,
      category: 'error',
      status: 'error',
      recordCount: 0,
      message: err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON',
    });
    return;
  }

  const detected = detectCategoryBySchema(parsed, filePath);
  if (detected.category === 'unknown') {
    acc.filesSkipped++;
    acc.diagnostics.push({
      filePath,
      category: 'unknown',
      status: 'skipped',
      recordCount: 0,
      message: 'Unrecognized JSON schema',
    });
    return;
  }

  let count = 0;
  try {
    switch (detected.category) {
      case 'profile':
        count = parseProfile(acc, parsed);
        break;
      case 'followers':
        count = parseFollowList(acc, accountId, importId, parsed, 'followers', 'follower', [
          'relationships_followers',
          'followers',
        ]);
        break;
      case 'following':
        count = parseFollowList(acc, accountId, importId, parsed, 'following', 'following', [
          'relationships_following',
          'following',
        ]);
        break;
      case 'pending_requests':
        count = parseFollowList(acc, accountId, importId, parsed, 'pending_requests', 'pending', [
          'relationships_follow_requests_sent',
        ]);
        break;
      case 'recently_unfollowed':
        count = parseFollowList(
          acc,
          accountId,
          importId,
          parsed,
          'recently_unfollowed',
          'recently_unfollowed',
          ['relationships_unfollowed_users']
        );
        break;
      case 'blocked':
        count = parseFollowList(acc, accountId, importId, parsed, 'blocked', 'blocked', [
          'relationships_blocked_users',
        ]);
        break;
      case 'close_friends':
        count = parseFollowList(acc, accountId, importId, parsed, 'close_friends', 'close_friends', [
          'relationships_close_friends',
        ]);
        break;
      case 'liked_posts':
      case 'liked_comments':
        count = parseLikes(acc, accountId, importId, parsed, detected.category);
        break;
      case 'post_comments':
      case 'reels_comments':
        count = parseComments(acc, accountId, importId, parsed, detected.category);
        break;
      case 'saved_posts':
      case 'saved_collections':
        count = parseSaved(acc, accountId, importId, parsed, detected.category);
        break;
      case 'videos_watched':
      case 'reels_watched':
        count = parseVideosWatched(acc, accountId, importId, parsed, detected.category);
        break;
      case 'profile_searches':
      case 'word_searches':
        count = parseSearches(acc, accountId, importId, parsed, detected.category);
        break;
      case 'messages':
        count = parseMessagesFile(acc, filePath, parsed);
        break;
      case 'posts_published':
      case 'reels_published':
      case 'stories_published':
        count = parseMediaPublished(acc, accountId, importId, parsed, detected.category);
        break;
      case 'login_activity':
        count = parseLoginActivity(acc, accountId, importId, parsed);
        break;
    }

    acc.filesParsed++;
    acc.diagnostics.push({
      filePath,
      category: detected.category,
      status: 'parsed',
      recordCount: count,
    });
  } catch (err) {
    acc.filesErrored++;
    acc.diagnostics.push({
      filePath,
      category: detected.category,
      status: 'error',
      recordCount: 0,
      message: err instanceof Error ? err.message : 'Parser error',
    });
  }
}

/**
 * Infers the most likely account owner name across message threads & profile.
 * If multiple names appear in every thread, returns the one with highest thread presence.
 */
export function detectCandidateOwnerNames(acc: ParseAccumulator): {
  detected: string | null;
  candidates: string[];
} {
  if (acc.rawThreads.size === 0) {
    const profileName = acc.profile.fullName || acc.profile.username || null;
    return { detected: profileName, candidates: profileName ? [profileName] : [] };
  }

  const threadCount = new Map<string, number>();
  const msgCount = new Map<string, number>();

  for (const thread of acc.rawThreads.values()) {
    const unique = new Set(thread.participants);
    for (const p of unique) {
      threadCount.set(p, (threadCount.get(p) ?? 0) + 1);
    }
    for (const m of thread.rawMessages) {
      msgCount.set(m.senderName, (msgCount.get(m.senderName) ?? 0) + 1);
    }
  }

  const candidates = Array.from(threadCount.entries())
    .sort((a, b) => b[1] - a[1] || (msgCount.get(b[0]) ?? 0) - (msgCount.get(a[0]) ?? 0))
    .map(([name]) => name);

  // Match profile fullName / username cleanly first
  const profFull = acc.profile.fullName?.toLowerCase();
  const profUser = acc.profile.username?.toLowerCase();
  for (const c of candidates) {
    const cl = c.toLowerCase();
    if ((profFull && cl === profFull) || (profUser && cl === profUser)) {
      return { detected: c, candidates };
    }
  }

  // Reliable detection: appears in >= 2 threads and strictly more threads than #2
  if (candidates.length === 1) {
    return { detected: candidates[0], candidates };
  }
  if (candidates.length >= 2) {
    const topCount = threadCount.get(candidates[0]) ?? 0;
    const secondCount = threadCount.get(candidates[1]) ?? 0;
    if (acc.rawThreads.size >= 2 && topCount > secondCount && topCount === acc.rawThreads.size) {
      return { detected: candidates[0], candidates };
    }
    if (acc.rawThreads.size >= 3 && topCount >= Math.ceil(acc.rawThreads.size * 0.7) && topCount > secondCount) {
      return { detected: candidates[0], candidates };
    }
  }

  // Ambiguous — ask the user to confirm!
  return { detected: null, candidates };
}

/**
 * Finalizes accumulated records into a normalized `ParsedDataset` using the
 * confirmed `ownerName` (so sent vs received messages are accurately attributed).
 */
export function finalizeParsedDataset(
  acc: ParseAccumulator,
  accountId: string,
  importId: string,
  selectedOwnerName?: string | null
): ParsedDataset {
  const { detected, candidates } = detectCandidateOwnerNames(acc);
  const effectiveOwner = selectedOwnerName || detected || acc.profile.fullName || acc.profile.username || null;
  const effectiveOwnerLower = effectiveOwner ? effectiveOwner.toLowerCase().trim() : null;

  const conversations: ConversationRecord[] = [];
  const messages: MessageRecord[] = [];

  for (const thread of acc.rawThreads.values()) {
    const convId = stableHash([accountId, thread.threadPath]);
    const isGroup = thread.participants.length > 2;
    let sentCount = 0;
    let receivedCount = 0;
    let firstMessageMs: number | null = null;
    let lastMessageMs: number | null = null;

    for (const rm of thread.rawMessages) {
      const isSent = Boolean(effectiveOwnerLower && rm.senderName.toLowerCase().trim() === effectiveOwnerLower);
      if (isSent) sentCount++;
      else receivedCount++;

      if (firstMessageMs === null || rm.timestampMs < firstMessageMs) firstMessageMs = rm.timestampMs;
      if (lastMessageMs === null || rm.timestampMs > lastMessageMs) lastMessageMs = rm.timestampMs;

      messages.push({
        id: stableHash([convId, rm.senderName, rm.timestampMs, rm.content, rm.mediaType, rm.dedupeSalt]),
        accountId,
        importId,
        conversationId: convId,
        senderName: rm.senderName,
        isSentByOwner: isSent,
        timestampMs: rm.timestampMs,
        content: rm.content,
        mediaType: rm.mediaType,
        emojis: rm.emojis,
      });
    }

    conversations.push({
      id: convId,
      accountId,
      importId,
      threadPath: thread.threadPath,
      title: thread.title,
      participants: thread.participants,
      isGroup,
      messageCount: thread.rawMessages.length,
      sentCount,
      receivedCount,
      firstMessageMs,
      lastMessageMs,
    });
  }

  let minTs: number | null = null;
  let maxTs: number | null = null;
  const touchTs = (ts: number | null) => {
    if (!ts) return;
    if (minTs === null || ts < minTs) minTs = ts;
    if (maxTs === null || ts > maxTs) maxTs = ts;
  };
  for (const a of acc.activityRecords) touchTs(a.timestampMs);
  for (const m of messages) touchTs(m.timestampMs);
  for (const mp of acc.mediaPublished) touchTs(mp.timestampMs);
  for (const f of acc.followRecords) touchTs(f.timestampMs);
  for (const le of acc.loginEvents) touchTs(le.timestampMs);

  const availableCategories = Array.from(acc.availableCategories);
  const missingCategories = ALL_DATA_CATEGORIES.filter((c) => !acc.availableCategories.has(c));

  return {
    profile: acc.profile,
    followRecords: acc.followRecords,
    activityRecords: acc.activityRecords,
    conversations: conversations.sort((a, b) => b.messageCount - a.messageCount),
    messages,
    mediaPublished: acc.mediaPublished,
    loginEvents: acc.loginEvents,
    availableCategories,
    missingCategories,
    diagnostics: acc.diagnostics,
    candidateOwnerNames: candidates,
    detectedOwnerName: effectiveOwner,
    minTimestampMs: minTs,
    maxTimestampMs: maxTs,
    filesDiscovered: acc.filesDiscovered,
    filesParsed: acc.filesParsed,
    filesSkipped: acc.filesSkipped,
    filesErrored: acc.filesErrored,
  };
}

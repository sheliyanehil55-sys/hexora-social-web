import type { DataCategory } from '@/types/models';

export interface DetectedFileCategory {
  category: DataCategory | 'unknown';
  confidence: 'high' | 'medium' | 'low';
}

/**
 * First-pass path/filename pattern matching. Works regardless of root folder name
 * or extra nesting levels.
 */
export function detectCategoryByPath(filePath: string): DetectedFileCategory {
  const p = filePath.toLowerCase().replace(/\\/g, '/');
  const fileName = p.split('/').pop() ?? p;

  // Never mix Threads exports into Instagram analytics
  if (p.includes('/threads/') || p.startsWith('threads/')) {
    return { category: 'unknown', confidence: 'high' };
  }

  // Profile & account info
  if (
    /personal_information.*\.json$/.test(fileName) ||
    /personal_info\.json$/.test(fileName) ||
    /profile_info\.json$/.test(fileName) ||
    /account_information.*\.json$/.test(fileName) ||
    p.includes('/personal_information/personal_information')
  ) {
    return { category: 'profile', confidence: 'high' };
  }

  // Followers & Following
  if (/followers_\d+\.json$/.test(fileName) || fileName === 'followers.json' || fileName.includes('followers_and_following/followers')) {
    return { category: 'followers', confidence: 'high' };
  }
  if (fileName === 'following.json' || fileName === 'following_1.json') {
    return { category: 'following', confidence: 'high' };
  }
  if (fileName.includes('pending_follow_requests') || fileName.includes('sent_follow_requests')) {
    return { category: 'pending_requests', confidence: 'high' };
  }
  if (fileName.includes('recently_unfollowed')) {
    return { category: 'recently_unfollowed', confidence: 'high' };
  }
  if (fileName.includes('blocked_accounts') || fileName.includes('blocked_profiles')) {
    return { category: 'blocked', confidence: 'high' };
  }
  if (fileName.includes('close_friends')) {
    return { category: 'close_friends', confidence: 'high' };
  }

  // Likes
  if (fileName.includes('liked_posts')) {
    return { category: 'liked_posts', confidence: 'high' };
  }
  if (fileName.includes('liked_comments')) {
    return { category: 'liked_comments', confidence: 'high' };
  }

  // Comments
  if (fileName.includes('reels_comments')) {
    return { category: 'reels_comments', confidence: 'high' };
  }
  if (/post_comments(_\d+)?\.json$/.test(fileName) || (p.includes('/comments/') && fileName.includes('comment'))) {
    return { category: 'post_comments', confidence: 'high' };
  }

  // Saved
  if (fileName.includes('saved_collections')) {
    return { category: 'saved_collections', confidence: 'high' };
  }
  if (fileName.includes('saved_posts')) {
    return { category: 'saved_posts', confidence: 'high' };
  }

  // Messages
  if (
    (p.includes('/messages/') || p.includes('/inbox/') || p.includes('/e2ee_cutover/') || p.includes('/message_requests/')) &&
    /^message(_\d+)?\.json$/.test(fileName)
  ) {
    return { category: 'messages', confidence: 'high' };
  }

  // Videos & Reels watched (strictly separated from likes!)
  if (fileName.includes('reels_watched') || fileName.includes('watched_reels')) {
    return { category: 'reels_watched', confidence: 'high' };
  }
  if (fileName.includes('videos_watched') || fileName.includes('watched_videos')) {
    return { category: 'videos_watched', confidence: 'high' };
  }

  // Searches
  if (fileName.includes('profile_searches') || fileName.includes('accounts_searched')) {
    return { category: 'profile_searches', confidence: 'high' };
  }
  if (fileName.includes('word_or_phrase_searches') || fileName.includes('keyword_searches') || fileName.includes('recent_searches')) {
    return { category: 'word_searches', confidence: 'high' };
  }

  // Published media
  if (/^reels(_\d+)?\.json$/.test(fileName) && (p.includes('/media/') || p.includes('/content/'))) {
    return { category: 'reels_published', confidence: 'high' };
  }
  if (/^stories(_\d+)?\.json$/.test(fileName) && (p.includes('/media/') || p.includes('/content/'))) {
    return { category: 'stories_published', confidence: 'high' };
  }
  if (/^posts(_\d+)?\.json$/.test(fileName) && (p.includes('/media/') || p.includes('/content/'))) {
    return { category: 'posts_published', confidence: 'high' };
  }

  // Login activity
  if (fileName.includes('login_activity')) {
    return { category: 'login_activity', confidence: 'high' };
  }

  return { category: 'unknown', confidence: 'low' };
}

/**
 * Second-pass schema inspection for renamed, restructured, or custom JSON exports.
 */
export function detectCategoryBySchema(data: unknown, filePath: string): DetectedFileCategory {
  const byPath = detectCategoryByPath(filePath);
  if (byPath.category !== 'unknown' && byPath.confidence === 'high') {
    return byPath;
  }

  if (!data || typeof data !== 'object') {
    return { category: 'unknown', confidence: 'low' };
  }

  if (Array.isArray(data)) {
    const sample = data[0];
    if (sample && typeof sample === 'object') {
      const s = sample as Record<string, unknown>;
      if ('string_list_data' in s && !('title' in s)) {
        // Followers arrays are often bare arrays of { string_list_data: [...] }
        if (filePath.toLowerCase().includes('follow')) {
          return { category: 'followers', confidence: 'medium' };
        }
      }
      if ('string_map_data' in s && ('Comment' in (s.string_map_data as object) || 'comment' in (s.string_map_data as object))) {
        return { category: 'post_comments', confidence: 'medium' };
      }
      if ('creation_timestamp' in s && ('media' in s || 'title' in s)) {
        if (filePath.toLowerCase().includes('reel')) return { category: 'reels_published', confidence: 'medium' };
        if (filePath.toLowerCase().includes('stor')) return { category: 'stories_published', confidence: 'medium' };
        return { category: 'posts_published', confidence: 'medium' };
      }
    }
    return { category: 'unknown', confidence: 'low' };
  }

  const obj = data as Record<string, unknown>;
  if ('participants' in obj && 'messages' in obj && Array.isArray(obj.messages)) {
    return { category: 'messages', confidence: 'high' };
  }
  if ('relationships_following' in obj) return { category: 'following', confidence: 'high' };
  if ('relationships_follow_requests_sent' in obj) return { category: 'pending_requests', confidence: 'high' };
  if ('relationships_unfollowed_users' in obj) return { category: 'recently_unfollowed', confidence: 'high' };
  if ('relationships_blocked_users' in obj) return { category: 'blocked', confidence: 'high' };
  if ('relationships_close_friends' in obj) return { category: 'close_friends', confidence: 'high' };
  if ('likes_media_likes' in obj) return { category: 'liked_posts', confidence: 'high' };
  if ('likes_comment_likes' in obj) return { category: 'liked_comments', confidence: 'high' };
  if ('saved_saved_media' in obj) return { category: 'saved_posts', confidence: 'high' };
  if ('saved_saved_collections' in obj) return { category: 'saved_collections', confidence: 'high' };
  if ('impressions_history_videos_watched' in obj) return { category: 'videos_watched', confidence: 'high' };
  if ('impressions_history_reels_watched' in obj) return { category: 'reels_watched', confidence: 'high' };
  if ('searches_user' in obj) return { category: 'profile_searches', confidence: 'high' };
  if ('searches_keyword' in obj) return { category: 'word_searches', confidence: 'high' };
  if ('comments_reels_comments' in obj) return { category: 'reels_comments', confidence: 'high' };
  if ('comments_media_comments' in obj || 'media_comments' in obj) return { category: 'post_comments', confidence: 'high' };
  if ('ig_reels_media' in obj) return { category: 'reels_published', confidence: 'high' };
  if ('ig_stories' in obj) return { category: 'stories_published', confidence: 'high' };
  if ('account_history_login_history' in obj) return { category: 'login_activity', confidence: 'high' };
  if ('profile_user' in obj || 'profile_account_insights' in obj) return { category: 'profile', confidence: 'high' };

  return { category: 'unknown', confidence: 'low' };
}

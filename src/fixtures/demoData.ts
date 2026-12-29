import type { LoadedAccountDataset } from '@/repositories/analyticsRepository';
import {
  ALL_DATA_CATEGORIES,
  type ActivityRecord,
  type ConversationRecord,
  type FollowRecord,
  type MediaPublishedRecord,
  type MessageRecord,
} from '@/types/models';
import { extractEmojis, stableHash } from '@/utils/text';

// Deterministic Mulberry32 PRNG strictly for synthetic Demo Mode
function createSeededRandom(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cachedDemo: LoadedAccountDataset | null = null;

export function getDemoDataset(): LoadedAccountDataset {
  if (cachedDemo) return cachedDemo;

  const rand = createSeededRandom(20261228);
  const now = Date.now();
  const dayMs = 86400000;
  const accountId = 'demo_nexora_account';
  const importId = 'demo_import_1';
  const ownerName = 'Aarav Mehta';

  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const randomTs = (daysAgoMax: number, hourWeights?: number[]) => {
    const daysAgo = Math.floor(rand() * daysAgoMax);
    let hour = Math.floor(rand() * 24);
    if (hourWeights) {
      const sum = hourWeights.reduce((a, b) => a + b, 0);
      let r = rand() * sum;
      for (let i = 0; i < 24; i++) {
        r -= hourWeights[i];
        if (r <= 0) {
          hour = i;
          break;
        }
      }
    }
    const d = new Date(now - daysAgo * dayMs);
    d.setHours(hour, Math.floor(rand() * 60), Math.floor(rand() * 60), 0);
    return d.getTime();
  };

  // Realistic evening-peaking Instagram hourly pattern
  const hourCurve = [
    1, 1, 0, 0, 0, 1, 2, 4, 6, 7, 6, 7, 9, 8, 7, 8, 9, 11, 14, 17, 20, 22, 16, 7,
  ];

  const userPool = [
    'priya.desai', 'rohan_kapoor', 'kavya.patel', 'dev_sharma', 'ananya.visuals',
    'vikram.studio', 'meera_creates', 'siddharth.io', 'ishita.travels', 'neel_lens',
    'tanya.fitness', 'arjun_music', 'zoya.designs', 'harsh_codes', 'nisha.bakes',
    'kiran.photos', 'riya_style', 'manav.tech', 'simran.art', 'yash_films',
    'pooja.daily', 'aditya.runs', 'sneha_reads', 'kabir.vlogs', 'dhruv_edits',
  ];

  const followRecords: FollowRecord[] = [];
  // 22 followers, 20 following (15 mutual, 5 not back, 7 you don't follow back)
  for (let i = 0; i < 22; i++) {
    const u = userPool[i];
    followRecords.push({
      id: stableHash([accountId, 'follower', u]),
      accountId,
      importId,
      listType: 'follower',
      username: u,
      displayUsername: u,
      href: `https://www.instagram.com/${u}/`,
      timestampMs: randomTs(240),
    });
  }
  const followingIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 22, 23, 24];
  const extraFollowing = ['minimal.ui', 'natgeo.demo', 'expo.demo'];
  for (const idx of followingIndices) {
    const u = userPool[idx];
    followRecords.push({
      id: stableHash([accountId, 'following', u]),
      accountId,
      importId,
      listType: 'following',
      username: u,
      displayUsername: u,
      href: `https://www.instagram.com/${u}/`,
      timestampMs: randomTs(260),
    });
  }
  for (const u of extraFollowing) {
    followRecords.push({
      id: stableHash([accountId, 'following', u]),
      accountId,
      importId,
      listType: 'following',
      username: u,
      displayUsername: u,
      href: `https://www.instagram.com/${u}/`,
      timestampMs: randomTs(200),
    });
  }
  for (const u of ['studio.north', 'craft.daily', 'design.pulse']) {
    followRecords.push({
      id: stableHash([accountId, 'pending', u]),
      accountId,
      importId,
      listType: 'pending',
      username: u,
      displayUsername: u,
      href: `https://www.instagram.com/${u}/`,
      timestampMs: randomTs(45),
    });
  }
  for (const u of ['old_page_demo', 'temp_shop_demo']) {
    followRecords.push({
      id: stableHash([accountId, 'recently_unfollowed', u]),
      accountId,
      importId,
      listType: 'recently_unfollowed',
      username: u,
      displayUsername: u,
      href: `https://www.instagram.com/${u}/`,
      timestampMs: randomTs(60),
    });
  }
  for (const u of ['priya.desai', 'rohan_kapoor', 'kavya.patel', 'dev_sharma']) {
    followRecords.push({
      id: stableHash([accountId, 'close_friends', u]),
      accountId,
      importId,
      listType: 'close_friends',
      username: u,
      displayUsername: u,
      href: `https://www.instagram.com/${u}/`,
      timestampMs: randomTs(180),
    });
  }

  const activityRecords: ActivityRecord[] = [];
  const creators = userPool.slice(0, 14);
  const sampleComments = [
    'This frame is unreal! 🔥',
    'Love the color grading here ✨',
    'Adding this to my weekend list 🙌',
    'So clean and minimal 😍',
    'કમાલની ફોટોગ્રાફી છે! 📸',
    'बहुत शानदार काम है भाई 👏',
    'Obsessed with this vibe 💜',
    'How did you edit this lighting? 🙌',
  ];
  const sampleKeywords = [
    'react native ui', 'minimal workspace', 'ahmedabad cafes', 'travel reels',
    'ui animation', 'coffee recipe', 'night photography', 'weekend trek',
  ];
  const collections = ['Design Inspo', 'Travel Ideas', 'Coding Tips', 'Recipes'];

  // Liked posts (280)
  for (let i = 0; i < 280; i++) {
    const creator = pick(creators);
    const isReel = rand() < 0.38;
    const ts = randomTs(180, hourCurve);
    activityRecords.push({
      id: `demo_like_${i}`,
      accountId,
      importId,
      type: 'like_post',
      targetUsername: creator,
      content: '👍',
      collectionName: null,
      href: `https://www.instagram.com/${isReel ? 'reel' : 'p'}/DEMO${i}/`,
      isReel,
      timestampMs: ts,
    });
  }

  // Liked comments (42)
  for (let i = 0; i < 42; i++) {
    activityRecords.push({
      id: `demo_clike_${i}`,
      accountId,
      importId,
      type: 'like_comment',
      targetUsername: pick(creators),
      content: '👍',
      collectionName: null,
      href: `https://www.instagram.com/p/DEMO_C${i}/`,
      isReel: false,
      timestampMs: randomTs(160, hourCurve),
    });
  }

  // Comments made (58)
  for (let i = 0; i < 58; i++) {
    const isReel = rand() < 0.45;
    activityRecords.push({
      id: `demo_cmt_${i}`,
      accountId,
      importId,
      type: isReel ? 'comment_reel' : 'comment_post',
      targetUsername: pick(creators),
      content: pick(sampleComments),
      collectionName: null,
      href: `https://www.instagram.com/${isReel ? 'reel' : 'p'}/DEMO_M${i}/`,
      isReel,
      timestampMs: randomTs(170, hourCurve),
    });
  }

  // Saved posts (64)
  for (let i = 0; i < 64; i++) {
    const isReel = rand() < 0.4;
    activityRecords.push({
      id: `demo_save_${i}`,
      accountId,
      importId,
      type: 'saved_post',
      targetUsername: pick(creators),
      content: null,
      collectionName: pick(collections),
      href: `https://www.instagram.com/${isReel ? 'reel' : 'p'}/DEMO_S${i}/`,
      isReel,
      timestampMs: randomTs(175, hourCurve),
    });
  }

  // Videos & Reels watched (140 video + 95 reels)
  for (let i = 0; i < 140; i++) {
    const vidIdx = Math.floor(rand() * 110); // creates realistic repeat watches
    activityRecords.push({
      id: `demo_vid_${i}`,
      accountId,
      importId,
      type: 'video_watched',
      targetUsername: pick(creators),
      content: null,
      collectionName: null,
      href: `https://www.instagram.com/p/VID_${vidIdx}/`,
      isReel: false,
      timestampMs: randomTs(120, hourCurve),
    });
  }
  for (let i = 0; i < 95; i++) {
    const reelIdx = Math.floor(rand() * 78);
    activityRecords.push({
      id: `demo_reelw_${i}`,
      accountId,
      importId,
      type: 'reel_watched',
      targetUsername: pick(creators),
      content: null,
      collectionName: null,
      href: `https://www.instagram.com/reel/REEL_${reelIdx}/`,
      isReel: true,
      timestampMs: randomTs(120, hourCurve),
    });
  }

  // Searches (48)
  for (let i = 0; i < 28; i++) {
    const u = pick(userPool);
    activityRecords.push({
      id: `demo_srchp_${i}`,
      accountId,
      importId,
      type: 'search_profile',
      targetUsername: u,
      content: u,
      collectionName: null,
      href: `https://www.instagram.com/${u}/`,
      isReel: false,
      timestampMs: randomTs(140, hourCurve),
    });
  }
  for (let i = 0; i < 20; i++) {
    activityRecords.push({
      id: `demo_srchw_${i}`,
      accountId,
      importId,
      type: 'search_word',
      targetUsername: null,
      content: pick(sampleKeywords),
      collectionName: null,
      href: null,
      isReel: false,
      timestampMs: randomTs(140, hourCurve),
    });
  }

  // Conversations & Messages (private content hidden by default in UI!)
  const threadDefs = [
    { title: 'Priya Desai', participants: [ownerName, 'Priya Desai'], count: 148, isGroup: false },
    { title: 'Rohan Kapoor', participants: [ownerName, 'Rohan Kapoor'], count: 112, isGroup: false },
    { title: 'Kavya Patel', participants: [ownerName, 'Kavya Patel'], count: 84, isGroup: false },
    { title: 'Dev Sharma', participants: [ownerName, 'Dev Sharma'], count: 56, isGroup: false },
    { title: 'Weekend Crew', participants: [ownerName, 'Priya Desai', 'Rohan Kapoor', 'Dev Sharma'], count: 92, isGroup: true },
    { title: 'Ananya Visuals', participants: [ownerName, 'Ananya Visuals'], count: 38, isGroup: false },
  ];

  const sampleTexts = [
    'Hey! Are we still on for coffee? ☕',
    'Sent you the latest edit 🔥',
    'Haha totally agree 😂',
    'Check out this reel when you are free ✨',
    'Awesome, thank you so much! 🙏',
    'See you at 6 PM 🙌',
    'Looks super crisp! 💜',
    'મજા આવી ગઈ આજે! 🎉',
    'कल मिलते हैं भाई! 😄',
  ];

  const conversations: ConversationRecord[] = [];
  const messages: MessageRecord[] = [];

  for (let tIdx = 0; tIdx < threadDefs.length; tIdx++) {
    const td = threadDefs[tIdx];
    const convId = `demo_conv_${tIdx}`;
    let sent = 0;
    let received = 0;
    let firstMs: number | null = null;
    let lastMs: number | null = null;

    for (let i = 0; i < td.count; i++) {
      const isSent = rand() < 0.48;
      const sender = isSent ? ownerName : pick(td.participants.filter((p) => p !== ownerName));
      const ts = randomTs(160, hourCurve);
      if (isSent) sent++;
      else received++;
      if (firstMs === null || ts < firstMs) firstMs = ts;
      if (lastMs === null || ts > lastMs) lastMs = ts;

      const rMedia = rand();
      const mediaType: MessageRecord['mediaType'] =
        rMedia < 0.08 ? 'image' : rMedia < 0.13 ? 'video' : rMedia < 0.18 ? 'audio' : rMedia < 0.25 ? 'share' : rMedia < 0.30 ? 'link' : 'text';
      const content = mediaType === 'text' ? pick(sampleTexts) : mediaType === 'link' ? 'https://instagram.com/reel/DEMO/' : null;

      messages.push({
        id: `demo_msg_${tIdx}_${i}`,
        accountId,
        importId,
        conversationId: convId,
        senderName: sender,
        isSentByOwner: isSent,
        timestampMs: ts,
        content,
        mediaType,
        emojis: extractEmojis(content),
      });
    }

    conversations.push({
      id: convId,
      accountId,
      importId,
      threadPath: `inbox/demo_${tIdx}`,
      title: td.title,
      participants: td.participants,
      isGroup: td.isGroup,
      messageCount: td.count,
      sentCount: sent,
      receivedCount: received,
      firstMessageMs: firstMs,
      lastMessageMs: lastMs,
    });
  }

  const mediaPublished: MediaPublishedRecord[] = [];
  for (let i = 0; i < 18; i++) {
    mediaPublished.push({
      id: `demo_post_${i}`,
      accountId,
      importId,
      mediaType: 'post',
      title: `Demo post #${i + 1}`,
      uri: null,
      timestampMs: randomTs(180, hourCurve),
    });
  }
  for (let i = 0; i < 11; i++) {
    mediaPublished.push({
      id: `demo_reelpub_${i}`,
      accountId,
      importId,
      mediaType: 'reel',
      title: `Demo reel #${i + 1}`,
      uri: null,
      timestampMs: randomTs(150, hourCurve),
    });
  }
  for (let i = 0; i < 34; i++) {
    mediaPublished.push({
      id: `demo_story_${i}`,
      accountId,
      importId,
      mediaType: 'story',
      title: null,
      uri: null,
      timestampMs: randomTs(90, hourCurve),
    });
  }

  activityRecords.sort((a, b) => b.timestampMs - a.timestampMs);
  messages.sort((a, b) => b.timestampMs - a.timestampMs);

  const curFollowers = followRecords.filter((f) => f.listType === 'follower').map((f) => f.username);
  const curFollowing = followRecords.filter((f) => f.listType === 'following').map((f) => f.username);

  cachedDemo = {
    account: {
      id: accountId,
      username: 'aarav.demo',
      displayName: 'Aarav Mehta (Demo)',
      isDemo: true,
      lastImportId: importId,
      lastImportedAt: now,
      createdAt: now - 30 * dayMs,
    },
    imports: [
      {
        id: importId,
        accountId,
        fileName: 'sample-instagram-export.zip (Demo)',
        fileSizeBytes: 245760,
        importedAt: now,
        minTimestampMs: now - 180 * dayMs,
        maxTimestampMs: now,
        filesDiscovered: 16,
        filesParsed: 16,
        filesSkipped: 0,
        filesErrored: 0,
        totalRecords: activityRecords.length + messages.length + followRecords.length + mediaPublished.length,
        availableCategories: [...ALL_DATA_CATEGORIES],
        missingCategories: [],
        detectedOwnerName: ownerName,
        followerUsernames: curFollowers,
        followingUsernames: curFollowing,
        diagnostics: [],
      },
      {
        id: 'demo_import_prev',
        accountId,
        fileName: 'previous-export-snapshot.zip (Demo)',
        fileSizeBytes: 210400,
        importedAt: now - 30 * dayMs,
        minTimestampMs: now - 210 * dayMs,
        maxTimestampMs: now - 30 * dayMs,
        filesDiscovered: 14,
        filesParsed: 14,
        filesSkipped: 0,
        filesErrored: 0,
        totalRecords: 980,
        availableCategories: [...ALL_DATA_CATEGORIES],
        missingCategories: [],
        detectedOwnerName: ownerName,
        followerUsernames: [...curFollowers.slice(2), 'former_demo_acc'],
        followingUsernames: [...curFollowing.slice(1), 'old_follow_demo'],
        diagnostics: [],
      },
    ],
    latestImport: null,
    availableCategories: [...ALL_DATA_CATEGORIES],
    followRecords,
    activityRecords,
    conversations: conversations.sort((a, b) => b.messageCount - a.messageCount),
    messages,
    mediaPublished,
    loginEvents: [],
  };
  cachedDemo.latestImport = cachedDemo.imports[0];

  return cachedDemo;
}

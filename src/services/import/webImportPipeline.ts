import {
  DEFAULT_ZIP_LIMITS,
  extractZipEntryText,
  isInstagramJsonCandidate,
  isMediaOrSkippedAsset,
  readZipDirectory,
  shouldSkipIrrelevantJson,
  type RandomAccessReader,
  type ZipEntry,
} from '@/services/zip/zipReader';
import {
  createParseAccumulator,
  detectCandidateOwnerNames,
  finalizeParsedDataset,
  ingestJsonFile,
  type ParseAccumulator,
} from '@/services/parsers/instagramParsers';
import { detectCategoryByPath } from '@/services/parsers/schemaDetector';
import { saveImportedDataset } from '@/repositories/analyticsRepository';
import { isMobileBrowser } from '@/utils/sharedInbox';
import type {
  AccountRecord,
  ImportProgressEvent,
  ImportRecord,
  ParsedDataset,
} from '@/types/models';
import { normalizeUsername, stableHash } from '@/utils/text';

export class ImportCancelledError extends Error {
  constructor() {
    super('Import cancelled by user.');
    this.name = 'ImportCancelledError';
  }
}

export interface PreparedWebImport {
  accumulator: ParseAccumulator;
  accountId: string;
  importId: string;
  fileName: string;
  totalSizeBytes: number;
  detectedOwnerName: string | null;
  candidateOwnerNames: string[];
  needsIdentitySelection: boolean;
  needsAccountName: boolean;
  skippedMediaCount: number;
}

const yieldFrame = (ms = 0) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Browser random-access ZIP reader backed by File.slice().arrayBuffer().
 * Reads ONLY the Central Directory and relevant JSON slices — zero upload,
 * zero full-file RAM load (handles multi-hundred-MB and GB Instagram ZIPs!).
 */
function createBrowserFileReader(file: File): RandomAccessReader {
  return {
    size: file.size,
    async read(offset: number, length: number): Promise<Uint8Array> {
      const end = Math.min(offset + length, file.size);
      const blob = file.slice(offset, end);
      const ab = await blob.arrayBuffer();
      return new Uint8Array(ab);
    },
    close() {},
  };
}

export async function parseBrowserFiles(params: {
  files: File[];
  onProgress?: (event: ImportProgressEvent) => void;
  isCancelled?: () => boolean;
}): Promise<PreparedWebImport> {
  const { files, onProgress, isCancelled } = params;
  const checkCancel = () => {
    if (isCancelled?.()) throw new ImportCancelledError();
  };

  const importId = `imp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const tempAccountId = `acc_pending_${Date.now()}`;
  const acc = createParseAccumulator();
  let totalSizeBytes = 0;
  let skippedMediaCount = 0;
  let totalExtractedBytes = 0;

  onProgress?.({
    stageIndex: 0,
    stageKey: 'reading_zip',
    progress: 0.05,
    detail: files.map((f) => f.name).join(', '),
  });
  await yieldFrame();
  checkCancel();

  const isMobile = isMobileBrowser();
  const limits = isMobile
    ? {
        ...DEFAULT_ZIP_LIMITS,
        maxSingleEntryBytes: 24 * 1024 * 1024, // 24 MB single JSON cap on mobile browsers
        maxTotalExtractedBytes: 128 * 1024 * 1024, // 128 MB total extracted JSON cap on mobile browsers
      }
    : DEFAULT_ZIP_LIMITS;

  const queue: { name: string; reader?: RandomAccessReader; entry?: ZipEntry; file?: File }[] = [];

  for (let i = 0; i < files.length; i++) {
    checkCancel();
    const f = files[i];
    totalSizeBytes += f.size;

    if (f.name.toLowerCase().endsWith('.json')) {
      queue.push({ name: f.name, file: f });
      continue;
    }

    onProgress?.({
      stageIndex: 1,
      stageKey: 'discovering_files',
      progress: (i + 0.5) / files.length,
      detail: f.name,
    });
    await yieldFrame(8);

    const reader = createBrowserFileReader(f);
    const entries = await readZipDirectory(reader, limits);
    for (const entry of entries) {
      if (entry.isDirectory) continue;
      if (isInstagramJsonCandidate(entry.normalizedPath)) {
        if (shouldSkipIrrelevantJson(entry.normalizedPath)) {
          acc.filesSkipped++;
          continue;
        }
        // Pre-filter large unknown JSON files BEFORE decompressing so low-RAM mobile browsers stay safe
        const detected = detectCategoryByPath(entry.normalizedPath);
        if (detected.category === 'unknown' && entry.uncompressedSize > 2 * 1024 * 1024) {
          acc.filesSkipped++;
          continue;
        }
        queue.push({ name: entry.normalizedPath, reader, entry });
      } else if (isMediaOrSkippedAsset(entry.normalizedPath)) {
        skippedMediaCount++;
      }
    }
  }

  if (queue.length === 0) {
    throw new Error(
      'No Instagram JSON files found. Please make sure you downloaded your Instagram export in JSON format (not HTML).'
    );
  }

  const total = queue.length;
  for (let idx = 0; idx < total; idx++) {
    checkCancel();
    const item = queue[idx];
    const isLarge = Boolean(item.entry && item.entry.uncompressedSize > 256 * 1024);
    if (idx % (isMobile ? 2 : 6) === 0 || isLarge || idx === total - 1) {
      onProgress?.({
        stageIndex: 2,
        stageKey: 'extracting_json',
        progress: (idx + 1) / total,
        detail: `${idx + 1} / ${total} • ${item.name.split('/').pop()}`,
      });
      await yieldFrame(isLarge ? 12 : 0);
    }

    try {
      let jsonText: string | null = null;
      if (item.reader && item.entry) {
        totalExtractedBytes += item.entry.uncompressedSize;
        if (totalExtractedBytes > limits.maxTotalExtractedBytes) {
          acc.filesSkipped++;
          continue;
        }
        jsonText = await extractZipEntryText(item.reader, item.entry, limits);
      } else if (item.file) {
        jsonText = await item.file.text();
      } else {
        continue;
      }
      ingestJsonFile(acc, item.name, jsonText, tempAccountId, importId);
      jsonText = null;
      if (isLarge) {
        await yieldFrame(12);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Extraction error';
      acc.filesErrored++;
      acc.diagnostics.push({
        filePath: item.name,
        category: 'error',
        status: 'error',
        recordCount: 0,
        message: msg,
      });
    }
  }

  checkCancel();
  onProgress?.({ stageIndex: 3, stageKey: 'analyzing_followers', progress: 0.78 });
  await yieldFrame();

  const { detected, candidates } = detectCandidateOwnerNames(acc);
  const resolvedUsername = normalizeUsername(acc.profile.username || detected || '');

  return {
    accumulator: acc,
    accountId: resolvedUsername ? `acc_${stableHash([resolvedUsername])}` : tempAccountId,
    importId,
    fileName: files.length === 1 ? files[0].name : `${files.length} files (${files[0].name}...)`,
    totalSizeBytes,
    detectedOwnerName: detected,
    candidateOwnerNames: candidates,
    needsIdentitySelection: acc.rawThreads.size > 0 && !detected && candidates.length > 1,
    needsAccountName: !resolvedUsername,
    skippedMediaCount,
  };
}

export async function commitWebImport(params: {
  prepared: PreparedWebImport;
  accountUsername: string;
  selectedOwnerName?: string | null;
  mode: 'replace' | 'merge';
  existingAccount?: AccountRecord | null;
  onProgress?: (event: ImportProgressEvent) => void;
}): Promise<{ account: AccountRecord; importRecord: ImportRecord; dataset: ParsedDataset }> {
  const { prepared, onProgress } = params;
  const cleanUser = normalizeUsername(params.accountUsername) || 'instagram_user';
  const accountId = params.existingAccount?.id ?? `acc_${stableHash([cleanUser])}`;

  onProgress?.({ stageIndex: 4, stageKey: 'processing_messages', progress: 0.82 });
  await yieldFrame();

  const dataset = finalizeParsedDataset(
    prepared.accumulator,
    accountId,
    prepared.importId,
    params.selectedOwnerName ?? prepared.detectedOwnerName
  );
  // Release raw parsed structures & dedupe sets immediately to cut peak mobile browser RAM during IndexedDB save
  prepared.accumulator.rawThreads.clear();
  prepared.accumulator.followRecords.length = 0;
  prepared.accumulator.activityRecords.length = 0;
  prepared.accumulator.mediaPublished.length = 0;
  prepared.accumulator.loginEvents.length = 0;
  prepared.accumulator.followDedupe.clear();
  prepared.accumulator.activityDedupe.clear();
  prepared.accumulator.mediaDedupe.clear();
  prepared.accumulator.loginDedupe.clear();
  prepared.accumulator.messageDedupe.clear();
  await yieldFrame(8);

  for (const r of dataset.followRecords) r.accountId = accountId;
  for (const r of dataset.activityRecords) r.accountId = accountId;
  for (const c of dataset.conversations) c.accountId = accountId;
  for (const m of dataset.messages) m.accountId = accountId;
  for (const mp of dataset.mediaPublished) mp.accountId = accountId;
  for (const le of dataset.loginEvents) le.accountId = accountId;

  onProgress?.({ stageIndex: 6, stageKey: 'generating_insights', progress: 0.92 });
  await yieldFrame();

  const now = Date.now();
  const account: AccountRecord = {
    id: accountId,
    username: cleanUser,
    displayName: params.existingAccount?.displayName || `@${cleanUser}`,
    isDemo: false,
    lastImportId: prepared.importId,
    lastImportedAt: now,
    createdAt: params.existingAccount?.createdAt ?? now,
  };

  const importRecord: ImportRecord = {
    id: prepared.importId,
    accountId,
    fileName: prepared.fileName,
    fileSizeBytes: prepared.totalSizeBytes,
    importedAt: now,
    minTimestampMs: dataset.minTimestampMs,
    maxTimestampMs: dataset.maxTimestampMs,
    filesDiscovered: dataset.filesDiscovered,
    filesParsed: dataset.filesParsed,
    filesSkipped: dataset.filesSkipped,
    filesErrored: dataset.filesErrored,
    totalRecords:
      dataset.followRecords.length +
      dataset.activityRecords.length +
      dataset.messages.length +
      dataset.mediaPublished.length +
      dataset.loginEvents.length,
    availableCategories: dataset.availableCategories,
    missingCategories: dataset.missingCategories,
    detectedOwnerName: dataset.detectedOwnerName,
    followerUsernames: dataset.followRecords.filter((f) => f.listType === 'follower').map((f) => f.username),
    followingUsernames: dataset.followRecords.filter((f) => f.listType === 'following').map((f) => f.username),
    diagnostics: dataset.diagnostics,
  };

  try {
    await saveImportedDataset({ account, importRecord, dataset, mode: params.mode });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/quota/i.test(msg)) {
      throw new Error(
        'Browser storage is full (low storage/memory). Free some space or delete old accounts in Settings, then retry.'
      );
    }
    throw err;
  }
  onProgress?.({ stageIndex: 7, stageKey: 'preparing_dashboard', progress: 1 });
  return { account, importRecord, dataset };
}

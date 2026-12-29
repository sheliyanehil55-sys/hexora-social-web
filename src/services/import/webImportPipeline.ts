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
import { saveImportedDataset } from '@/repositories/analyticsRepository';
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

const yieldFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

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
    await yieldFrame();

    const reader = createBrowserFileReader(f);
    const entries = await readZipDirectory(reader, DEFAULT_ZIP_LIMITS);
    for (const entry of entries) {
      if (entry.isDirectory) continue;
      if (isInstagramJsonCandidate(entry.normalizedPath)) {
        if (shouldSkipIrrelevantJson(entry.normalizedPath)) {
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
    if (idx % 6 === 0 || idx === total - 1) {
      onProgress?.({
        stageIndex: 2,
        stageKey: 'extracting_json',
        progress: (idx + 1) / total,
        detail: `${idx + 1} / ${total} • ${item.name.split('/').pop()}`,
      });
      await yieldFrame();
    }

    try {
      let jsonText: string;
      if (item.reader && item.entry) {
        totalExtractedBytes += item.entry.uncompressedSize;
        if (totalExtractedBytes > DEFAULT_ZIP_LIMITS.maxTotalExtractedBytes) {
          acc.filesSkipped++;
          continue;
        }
        jsonText = await extractZipEntryText(item.reader, item.entry, DEFAULT_ZIP_LIMITS);
      } else if (item.file) {
        jsonText = await item.file.text();
      } else {
        continue;
      }
      ingestJsonFile(acc, item.name, jsonText, tempAccountId, importId);
    } catch (err) {
      acc.filesErrored++;
      acc.diagnostics.push({
        filePath: item.name,
        category: 'error',
        status: 'error',
        recordCount: 0,
        message: err instanceof Error ? err.message : 'Extraction error',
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

  await saveImportedDataset({ account, importRecord, dataset, mode: params.mode });
  onProgress?.({ stageIndex: 7, stageKey: 'preparing_dashboard', progress: 1 });
  return { account, importRecord, dataset };
}

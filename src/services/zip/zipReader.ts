import { inflateSync, strFromU8 } from 'fflate';

/**
 * Abstract random-access binary reader so the exact same ZIP/ZIP64 Central
 * Directory parser runs on:
 *   1) expo-file-system FileHandle on iOS/Android Expo Go & APK (zero full-file RAM!)
 *   2) Uint8Array / fs.readSync in automated Node.js tests
 */
export interface RandomAccessReader {
  readonly size: number;
  read(offset: number, length: number): Promise<Uint8Array>;
  close(): void;
}

export function createBufferReader(buffer: Uint8Array): RandomAccessReader {
  return {
    size: buffer.byteLength,
    async read(offset: number, length: number): Promise<Uint8Array> {
      const start = Math.max(0, Math.min(offset, buffer.byteLength));
      const end = Math.max(start, Math.min(start + length, buffer.byteLength));
      return buffer.subarray(start, end);
    },
    close() {},
  };
}

export interface ZipEntry {
  name: string;
  normalizedPath: string;
  compressionMethod: number; // 0 = store, 8 = deflate
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
  isDirectory: boolean;
  isEncrypted: boolean;
}

export interface ZipSafetyLimits {
  maxEntries: number;
  maxSingleEntryBytes: number; // max uncompressed JSON entry size
  maxTotalExtractedBytes: number;
  maxCompressionRatio: number;
}

export const DEFAULT_ZIP_LIMITS: ZipSafetyLimits = {
  maxEntries: 150_000,
  maxSingleEntryBytes: 64 * 1024 * 1024, // 64 MB per single JSON
  maxTotalExtractedBytes: 256 * 1024 * 1024, // 256 MB total extracted JSON
  maxCompressionRatio: 200, // protect against zip bombs
};

const SIG_LOCAL_FILE_HEADER = 0x04034b50;
const SIG_CENTRAL_DIR = 0x02014b50;
const SIG_EOCD = 0x06054b50;
const SIG_ZIP64_EOCD = 0x06064b50;
const SIG_ZIP64_LOCATOR = 0x07064b50;

/**
 * Pure-JS UTF-8 decoder using fflate.strFromU8 so Hermes on Android NEVER crashes
 * with missing/partial native TextDecoder options on multi-MB JSON buffers.
 */
function decodeUtf8(bytes: Uint8Array): string {
  return strFromU8(bytes);
}

function readUint16LE(buf: Uint8Array, off: number): number {
  return buf[off] | (buf[off + 1] << 8);
}

function readUint32LE(buf: Uint8Array, off: number): number {
  return (buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16) | (buf[off + 3] << 24)) >>> 0;
}

function readUint64LE(buf: Uint8Array, off: number): number {
  const lo = readUint32LE(buf, off);
  const hi = readUint32LE(buf, off + 4);
  return hi * 4294967296 + lo;
}

/**
 * Validates and normalizes an archive entry path to prevent Zip Slip / path traversal.
 * Returns null if path is unsafe.
 */
export function sanitizeZipPath(rawName: string): string | null {
  if (!rawName || rawName.includes('\0')) return null;
  const normalized = rawName.replace(/\\/g, '/').trim();
  if (normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized)) {
    return null;
  }
  const segments = normalized.split('/');
  const safe: string[] = [];
  for (const seg of segments) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') return null; // Reject path traversal
    safe.push(seg);
  }
  return safe.join('/');
}

/**
 * Parses the ZIP / ZIP64 Central Directory by reading ONLY the tail of the file
 * and the Central Directory region. Media entries (photos/videos) are listed
 * only as lightweight metadata and NEVER decompressed.
 */
export async function readZipDirectory(
  reader: RandomAccessReader,
  limits: ZipSafetyLimits = DEFAULT_ZIP_LIMITS
): Promise<ZipEntry[]> {
  const fileSize = reader.size;
  if (fileSize < 22) {
    throw new Error('The selected file is too small to be a valid ZIP archive.');
  }

  const maxTail = Math.min(fileSize, 65536 + 22);
  const tailOffset = fileSize - maxTail;
  const tail = await reader.read(tailOffset, maxTail);

  // Locate EOCD signature scanning backward
  let eocdPosInTail = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (readUint32LE(tail, i) === SIG_EOCD) {
      const commentLen = readUint16LE(tail, i + 20);
      if (i + 22 + commentLen <= tail.length) {
        eocdPosInTail = i;
        break;
      }
    }
  }

  if (eocdPosInTail < 0) {
    throw new Error('Invalid ZIP file: End of Central Directory record not found.');
  }

  let totalEntries = readUint16LE(tail, eocdPosInTail + 10);
  let cdSize = readUint32LE(tail, eocdPosInTail + 12);
  let cdOffset = readUint32LE(tail, eocdPosInTail + 16);

  // Check for ZIP64 locator immediately before EOCD
  const locatorPosInTail = eocdPosInTail - 20;
  if (locatorPosInTail >= 0 && readUint32LE(tail, locatorPosInTail) === SIG_ZIP64_LOCATOR) {
    const zip64EocdOffset = readUint64LE(tail, locatorPosInTail + 8);
    if (zip64EocdOffset >= 0 && zip64EocdOffset + 56 <= fileSize) {
      const z64 = await reader.read(zip64EocdOffset, 56);
      if (readUint32LE(z64, 0) === SIG_ZIP64_EOCD) {
        totalEntries = readUint64LE(z64, 32);
        cdSize = readUint64LE(z64, 40);
        cdOffset = readUint64LE(z64, 48);
      }
    }
  }

  if (totalEntries > limits.maxEntries) {
    throw new Error(`Archive contains too many entries (${totalEntries}). Limit is ${limits.maxEntries}.`);
  }
  if (cdOffset + cdSize > fileSize || (cdSize === 0 && totalEntries > 0)) {
    throw new Error('Invalid ZIP file: Central Directory offset is out of bounds.');
  }
  if (cdSize > 128 * 1024 * 1024) {
    throw new Error('Archive directory exceeds safe memory limit (128 MB).');
  }

  const cdBuf = await reader.read(cdOffset, cdSize);
  const entries: ZipEntry[] = [];
  let cursor = 0;

  while (cursor + 46 <= cdBuf.length && entries.length < totalEntries) {
    const sig = readUint32LE(cdBuf, cursor);
    if (sig !== SIG_CENTRAL_DIR) {
      break;
    }

    const gpFlag = readUint16LE(cdBuf, cursor + 8);
    const compressionMethod = readUint16LE(cdBuf, cursor + 10);
    let compressedSize = readUint32LE(cdBuf, cursor + 20);
    let uncompressedSize = readUint32LE(cdBuf, cursor + 24);
    const nameLen = readUint16LE(cdBuf, cursor + 28);
    const extraLen = readUint16LE(cdBuf, cursor + 30);
    const commentLen = readUint16LE(cdBuf, cursor + 32);
    let localHeaderOffset = readUint32LE(cdBuf, cursor + 42);

    if (cursor + 46 + nameLen + extraLen + commentLen > cdBuf.length) {
      break;
    }

    const nameBytes = cdBuf.subarray(cursor + 46, cursor + 46 + nameLen);
    const rawName = decodeUtf8(nameBytes);

    // Parse ZIP64 extended extra field if sentinel 0xFFFFFFFF values present
    if (
      uncompressedSize === 0xffffffff ||
      compressedSize === 0xffffffff ||
      localHeaderOffset === 0xffffffff
    ) {
      let exPos = cursor + 46 + nameLen;
      const exEnd = exPos + extraLen;
      while (exPos + 4 <= exEnd) {
        const headerId = readUint16LE(cdBuf, exPos);
        const dataSize = readUint16LE(cdBuf, exPos + 2);
        let fieldPos = exPos + 4;
        if (headerId === 0x0001) {
          if (uncompressedSize === 0xffffffff && fieldPos + 8 <= exPos + 4 + dataSize) {
            uncompressedSize = readUint64LE(cdBuf, fieldPos);
            fieldPos += 8;
          }
          if (compressedSize === 0xffffffff && fieldPos + 8 <= exPos + 4 + dataSize) {
            compressedSize = readUint64LE(cdBuf, fieldPos);
            fieldPos += 8;
          }
          if (localHeaderOffset === 0xffffffff && fieldPos + 8 <= exPos + 4 + dataSize) {
            localHeaderOffset = readUint64LE(cdBuf, fieldPos);
            fieldPos += 8;
          }
          break;
        }
        exPos += 4 + dataSize;
      }
    }

    cursor += 46 + nameLen + extraLen + commentLen;

    const isDirectory = rawName.endsWith('/') || rawName.endsWith('\\');
    const normalizedPath = sanitizeZipPath(rawName);
    if (!normalizedPath) continue;

    entries.push({
      name: rawName,
      normalizedPath,
      compressionMethod,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
      isDirectory,
      isEncrypted: (gpFlag & 0x1) !== 0,
    });
  }

  return entries;
}

/**
 * Extracts and decompresses a single ZIP entry directly via random-access read.
 */
export async function extractZipEntryBytes(
  reader: RandomAccessReader,
  entry: ZipEntry,
  limits: ZipSafetyLimits = DEFAULT_ZIP_LIMITS
): Promise<Uint8Array> {
  if (entry.isEncrypted) {
    throw new Error(`Entry "${entry.normalizedPath}" is password-protected.`);
  }
  if (entry.uncompressedSize > limits.maxSingleEntryBytes) {
    throw new Error(
      `Entry "${entry.normalizedPath}" exceeds max JSON size limit (${Math.round(
        limits.maxSingleEntryBytes / (1024 * 1024)
      )} MB).`
    );
  }
  if (entry.compressionMethod !== 0 && entry.compressionMethod !== 8) {
    throw new Error(`Unsupported compression method (${entry.compressionMethod}) for "${entry.normalizedPath}".`);
  }
  if (
    entry.compressionMethod === 8 &&
    entry.compressedSize > 0 &&
    entry.uncompressedSize / entry.compressedSize > limits.maxCompressionRatio &&
    entry.uncompressedSize > 1024 * 1024
  ) {
    throw new Error(`Suspicious compression ratio detected in "${entry.normalizedPath}".`);
  }

  const lh = await reader.read(entry.localHeaderOffset, 30);
  if (lh.length < 30 || readUint32LE(lh, 0) !== SIG_LOCAL_FILE_HEADER) {
    throw new Error(`Corrupted local file header for "${entry.normalizedPath}".`);
  }
  const nameLen = readUint16LE(lh, 26);
  const extraLen = readUint16LE(lh, 28);
  const dataOffset = entry.localHeaderOffset + 30 + nameLen + extraLen;

  if (dataOffset + entry.compressedSize > reader.size) {
    throw new Error(`Entry data out of bounds for "${entry.normalizedPath}".`);
  }

  const compressed = await reader.read(dataOffset, entry.compressedSize);
  if (entry.compressionMethod === 0) {
    return compressed;
  }

  const decompressed = inflateSync(compressed);
  if (decompressed.byteLength > limits.maxSingleEntryBytes) {
    throw new Error(`Decompressed entry "${entry.normalizedPath}" exceeded safety limit.`);
  }
  return decompressed;
}

export async function extractZipEntryText(
  reader: RandomAccessReader,
  entry: ZipEntry,
  limits: ZipSafetyLimits = DEFAULT_ZIP_LIMITS
): Promise<string> {
  const bytes = await extractZipEntryBytes(reader, entry, limits);
  return decodeUtf8(bytes);
}

export function isInstagramJsonCandidate(normalizedPath: string): boolean {
  const lower = normalizedPath.toLowerCase();
  if (!lower.endsWith('.json')) return false;
  if (lower.includes('__macosx/')) return false;
  const base = lower.split('/').pop() ?? '';
  if (base.startsWith('._')) return false;
  return true;
}

/**
 * Skips known large non-analytics JSON files (like 12 MB stories_viewed.json,
 * ad advertiser lists, synced contacts, and Threads exports) before reading
 * them into JS memory.
 */
export function shouldSkipIrrelevantJson(normalizedPath: string): boolean {
  const lower = normalizedPath.toLowerCase();
  // Exclude Threads export so it never contaminates Instagram followers/following/profile
  if (lower.includes('/threads/') || lower.startsWith('threads/')) return true;
  // Exclude huge unused tracking / insights / ad / contact folders to stay ultra-fast & low-RAM
  if (lower.includes('ads_information/')) return true;
  if (lower.includes('past_instagram_insights/')) return true;
  if (lower.includes('apps_and_websites_off_of_instagram/')) return true;
  if (lower.includes('monetization/')) return true;
  if (lower.includes('preferences/')) return true;
  if (lower.includes('information_about_you/')) return true;
  if (lower.includes('stories_viewed.json')) return true;
  if (lower.includes('posts_viewed.json')) return true;
  if (lower.includes('advertisers_using_your_activity')) return true;
  if (lower.includes('synced_contacts.json')) return true;
  if (lower.includes('other_content.json')) return true;
  if (lower.includes('ads_clicked.json')) return true;
  if (lower.includes('ad_preferences.json')) return true;
  return false;
}

export function isMediaOrSkippedAsset(normalizedPath: string): boolean {
  const lower = normalizedPath.toLowerCase();
  return /\.(jpg|jpeg|png|gif|webp|heic|heif|mp4|mov|m4v|avi|mkv|mp3|wav|aac|opus|ogg|m4a|pdf|html|css|js|svg|txt|csv|ds_store)$/i.test(
    lower
  );
}

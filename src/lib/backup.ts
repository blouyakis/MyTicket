/** Saves the mariner's records as files: the backup (.json) and the summary (.txt). */
import { encode } from 'base64-arraybuffer';
import { deliverFile } from './files';
import {
  buildBackup,
  buildSummaryText,
  isJpeg,
  todayStr,
  type Credential,
  type Trip,
} from './logic';
import { photoBytes } from './photos';

/**
 * Downloads a backup of everything: name, credentials with their photos, and trips.
 * Returns how many photos couldn't be included, so the screen can say so.
 */
export async function downloadBackup(args: {
  name: string;
  credentials: Credential[];
  trips: Trip[];
}): Promise<{ photosMissing: number }> {
  const photos: Record<string, string> = {};
  let photosMissing = 0;
  for (const c of args.credentials.filter((c) => c.photoPath)) {
    try {
      const bytes = await photoBytes(c.photoPath!);
      if (bytes && isJpeg(bytes)) {
        // slice: hand encode exactly these bytes, not a larger shared buffer
        photos[c.id] = encode(
          bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
        );
      } else photosMissing++;
    } catch {
      photosMissing++;
    }
  }
  const text = buildBackup({ ...args, photos });
  await deliverFile(
    new TextEncoder().encode(text),
    'myticket-backup-' + todayStr() + '.json',
    'application/json',
  );
  return { photosMissing };
}

/** Saves the same text that Copy summary copies, as a .txt file. */
export async function saveSummaryText(args: {
  name: string;
  credentials: Credential[];
  trips: Trip[];
}): Promise<void> {
  const text = buildSummaryText(args.name, args.credentials, args.trips);
  await deliverFile(
    new TextEncoder().encode(text),
    'myticket-summary-' + todayStr() + '.txt',
    'text/plain',
  );
}

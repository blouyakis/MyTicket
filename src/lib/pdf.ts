/** Makes a PDF and hands it to the mariner (share sheet on phones, download on the web). */
import { deliverFile } from './files';
import { byExpiration, slug, todayStr, type Credential, type Trip } from './logic';
import { buildSignoffPdf, buildSummaryPdf, type PdfPhoto } from './pdfBuild';
import { photoBytes } from './photos';

/* ---------- Make and hand over ---------- */

export async function makeSummaryPdf(args: {
  name: string;
  credentials: Credential[];
  trips: Trip[];
  includePhotos: boolean;
}) {
  const photos: PdfPhoto[] = [];
  if (args.includePhotos) {
    for (const c of args.credentials
      .slice()
      .sort(byExpiration)
      .filter((c) => c.photoPath)) {
      try {
        const bytes = await photoBytes(c.photoPath!);
        if (bytes) photos.push({ cred: c, bytes });
      } catch {
        // skip a photo that won't load
      }
    }
  }
  const bytes = await buildSummaryPdf({ ...args, photos });
  await deliverFile(bytes, 'myticket-summary-' + todayStr() + '.pdf', 'application/pdf');
}

export async function makeSignoffPdf(args: {
  name: string;
  vesselName: string;
  trips: Trip[];
  period: string;
}) {
  const bytes = await buildSignoffPdf(args);
  await deliverFile(
    bytes,
    'signoff-' + slug(args.vesselName) + '-' + todayStr() + '.pdf',
    'application/pdf',
  );
}

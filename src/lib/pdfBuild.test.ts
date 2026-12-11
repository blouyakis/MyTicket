import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { buildSignoffPdf, buildSummaryPdf, pdfSafe } from './pdfBuild';
import type { Credential, Trip } from './logic';

const c = (o: Partial<Credential>): Credential => ({
  id: o.name ?? 'x',
  name: 'X',
  type: 'License',
  number: '',
  issueDate: '',
  expirationDate: '',
  issuer: '',
  warnDays: null,
  photoPath: null,
  createdAt: '2026-01-01',
  ...o,
});
const t = (o: Partial<Trip>): Trip => ({
  id: Math.random().toString(36),
  vessel: 'Ocean Star',
  days: 1,
  startDate: '',
  endDate: '',
  year: null,
  role: 'Mate',
  notes: '',
  createdAt: '2026-01-01',
  ...o,
});

const credentials = [
  c({
    name: 'Master 200 GRT',
    number: 'MMC-4471029',
    expirationDate: '2028-10-01',
    issuer: 'U.S. Coast Guard NMC',
    warnDays: 240,
  }),
  c({ name: 'Medical certificate', type: 'Medical', expirationDate: '2026-12-30' }),
  c({ name: 'STCW Basic Training', type: 'Certificate', expirationDate: '2026-01-01' }),
  c({ name: 'TWIC', type: 'ID card', number: 'T-0099341' }),
];
const trips = [
  t({ startDate: '2026-10-05', endDate: '2026-10-14', notes: 'Wind farm safety standby' }),
  t({ startDate: '2026-08-01', endDate: '2026-08-07' }),
  t({ vessel: 'Sea Hawk', days: 8, year: 2025, role: 'Deckhand' }),
];

test('pdfSafe keeps accents, drops what the fonts cannot draw', () => {
  assert.equal(pdfSafe('Ñúñez “Skip” ⚓ 船'), 'Ñúñez “Skip”  ');
});

test('summary PDF builds', async () => {
  const bytes = await buildSummaryPdf({ name: 'Pat O’Neill', credentials, trips, photos: [] });
  assert.ok(bytes.length > 2000);
  assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), '%PDF-');
  if (process.env.PDF_OUT) writeFileSync(process.env.PDF_OUT + '/summary.pdf', bytes);
});

test('sign-off PDF builds and spills onto a second page when long', async () => {
  const many = Array.from({ length: 30 }, (_, i) =>
    t({
      startDate: `2026-0${1 + (i % 9)}-01`,
      endDate: `2026-0${1 + (i % 9)}-05`,
      notes: i % 3 ? '' : 'Note ' + i,
    }),
  );
  const bytes = await buildSignoffPdf({
    name: '',
    vesselName: 'Ocean Star',
    trips: many,
    period: 'All logged trips',
  });
  assert.ok((await PDFDocument.load(bytes)).getPageCount() >= 2);
  if (process.env.PDF_OUT) writeFileSync(process.env.PDF_OUT + '/signoff.pdf', bytes);
});

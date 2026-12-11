/**
 * Builds MyTicket's PDFs (the summary and the per-vessel sign-off sheet) with pdf-lib, so the same code
 * runs on iPhone, Android and the web. Pure: no file or network access, so it can be tested in Node.
 * Ported from the web artifact's PDF kit.
 */
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';
import {
  byExpiration,
  credStatus,
  fmtDate,
  plural,
  todayStr,
  tripDateText,
  tripDays,
  tripSortKey,
  vesselTotals,
  type Credential,
  type Trip,
} from './logic';

const WINANSI_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';

/** The PDF's built-in fonts can't draw every character; swap in the closest one they can. */
export function pdfSafe(s: unknown): string {
  return Array.from(String(s ?? ''))
    .map((ch) => {
      const c = ch.charCodeAt(0);
      if ((c >= 32 && c < 127) || (c >= 160 && c <= 255) || WINANSI_EXTRA.includes(ch)) return ch;
      if (/\s/.test(ch)) return ' ';
      return ch.normalize('NFKD').replace(/[^\x20-\x7E]/g, '');
    })
    .join('');
}

type Fonts = { serif: PDFFont; serifI: PDFFont; sans: PDFFont; sansB: PDFFont };

const hex = (h: string): RGB =>
  rgb(
    parseInt(h.slice(1, 3), 16) / 255,
    parseInt(h.slice(3, 5), 16) / 255,
    parseInt(h.slice(5, 7), 16) / 255,
  );
const C = {
  ink: hex('#1F2D3A'),
  soft: hex('#55626B'),
  rule: hex('#B8AC86'),
  magenta: hex('#9C2370'),
  red: hex('#A6261C'),
  blue: hex('#1F5F7C'),
  water: hex('#D4E7EE'),
  white: rgb(1, 1, 1),
};
const W = 612,
  H = 792,
  M = 58,
  L = M,
  R = W - M,
  BOTTOM = M + 16; // US Letter, in points

/** Shared drawing kit: fonts, the chart neatline and compass rose, and a y-cursor that flows onto new pages. */
class PdfKit {
  page!: PDFPage;
  y = 0;
  footer = 'Prepared with MyTicket on ' + fmtDate(todayStr()) + '.';
  constructor(
    public doc: PDFDocument,
    public F: Fonts,
  ) {}

  static async create(title: string): Promise<PdfKit> {
    const doc = await PDFDocument.create();
    doc.setTitle(pdfSafe(title));
    doc.setCreator('MyTicket');
    doc.setProducer('MyTicket');
    const F = {
      serif: await doc.embedFont(StandardFonts.TimesRoman),
      serifI: await doc.embedFont(StandardFonts.TimesRomanItalic),
      sans: await doc.embedFont(StandardFonts.Helvetica),
      sansB: await doc.embedFont(StandardFonts.HelveticaBold),
    };
    return new PdfKit(doc, F);
  }

  width(t: string, f: PDFFont, s: number) {
    return f.widthOfTextAtSize(pdfSafe(t), s);
  }

  fit(t: string, f: PDFFont, s: number, max: number): string {
    let out = pdfSafe(t);
    if (f.widthOfTextAtSize(out, s) <= max) return out;
    while (out.length > 1 && f.widthOfTextAtSize(out + '…', s) > max) out = out.slice(0, -1);
    return out.trimEnd() + '…';
  }

  wrap(t: string, f: PDFFont, s: number, max: number): string[] {
    const lines: string[] = [];
    let line = '';
    for (const w of pdfSafe(t).split(/\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + w : w;
      if (f.widthOfTextAtSize(next, s) <= max || !line) line = next;
      else {
        lines.push(line);
        line = w;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  text(t: string, x: number, y: number, f: PDFFont, s: number, color: RGB = C.ink) {
    this.page.drawText(pdfSafe(t), { x, y, font: f, size: s, color });
  }
  textRight(t: string, x: number, y: number, f: PDFFont, s: number, color?: RGB) {
    this.text(t, x - this.width(t, f, s), y, f, s, color);
  }
  line(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    thickness: number,
    color: RGB = C.ink,
    dashArray?: number[],
  ) {
    this.page.drawLine({
      start: { x: x1, y: y1 },
      end: { x: x2, y: y2 },
      thickness,
      color,
      dashArray,
    });
  }
  newPage() {
    this.page = this.doc.addPage([W, H]);
    this.y = H - M;
  }
  ensure(need: number) {
    if (this.y - need < BOTTOM) {
      this.newPage();
      this.text('Continued', L, this.y - 10, this.F.serifI, 12, C.soft);
      this.y -= 24;
    }
  }
  section(title: string) {
    this.ensure(70);
    this.y -= 12;
    this.text(title, L, this.y - 15, this.F.serifI, 18);
    this.y -= 22;
    this.line(L, this.y, R, this.y, 0.8);
    this.y -= 4;
  }
  dotted() {
    this.line(L, this.y, R, this.y, 0.6, C.rule, [1, 2.5]);
  }
  doubleRule() {
    this.line(L, this.y, R, this.y, 0.8);
    this.line(L, this.y - 2.5, R, this.y - 2.5, 0.8);
  }
  note(t: string) {
    this.text(t, L, this.y - 15, this.F.sans, 10, C.soft);
    this.y -= 24;
  }

  /** The magenta compass rose, as on the app's header. */
  compassRose(cx: number, cy: number, r: number) {
    const p = this.page,
      s = r / 50;
    p.drawCircle({ x: cx, y: cy, size: 47 * s, borderColor: C.magenta, borderWidth: 0.7 });
    p.drawCircle({ x: cx, y: cy, size: 39 * s, borderColor: C.magenta, borderWidth: 0.4 });
    for (let i = 0; i < 72; i++) {
      const a = (i * 5 * Math.PI) / 180,
        r1 = (i % 18 === 0 ? 39 : i % 2 ? 44 : 42) * s,
        r2 = 47 * s;
      p.drawLine({
        start: { x: cx + r1 * Math.sin(a), y: cy + r1 * Math.cos(a) },
        end: { x: cx + r2 * Math.sin(a), y: cy + r2 * Math.cos(a) },
        thickness: i % 18 === 0 ? 0.9 : 0.4,
        color: C.magenta,
      });
    }
    const pt = (deg: number, len: number) => {
      const a = (deg * Math.PI) / 180;
      return (50 + len * Math.sin(a)).toFixed(2) + ' ' + (50 - len * Math.cos(a)).toFixed(2);
    };
    const at = { x: cx - 50 * s, y: cy + 50 * s, scale: s };
    const star: [number, number, number][] = [
      [45, 24, 4],
      [135, 24, 4],
      [225, 24, 4],
      [315, 24, 4],
      [0, 36, 6],
      [90, 36, 6],
      [180, 36, 6],
      [270, 36, 6],
    ];
    for (const [deg, len, w] of star) {
      p.drawSvgPath('M 50 50 L ' + pt(deg, len) + ' L ' + pt(deg - 45, w) + ' Z', {
        ...at,
        color: C.magenta,
      });
      p.drawSvgPath('M 50 50 L ' + pt(deg, len) + ' L ' + pt(deg + 45, w) + ' Z', {
        ...at,
        color: C.white,
        borderColor: C.magenta,
        borderWidth: 0.8,
      });
    }
    p.drawCircle({ x: cx, y: cy, size: 1.6 * s, color: C.magenta });
  }

  /** First page: compass rose, a large heading and up to three lines of detail. */
  titleBlock(heading: string, lines: [string, PDFFont, number, RGB?][]) {
    this.newPage();
    const top = this.y;
    this.compassRose(R - 36, top - 38, 38);
    this.text('MyTicket', L, top - 12, this.F.serifI, 12, C.magenta);
    this.text(this.fit(heading, this.F.serif, 30, R - L - 100), L, top - 46, this.F.serif, 30);
    let yy = top - 64 - Math.max(0, (lines[0]?.[2] ?? 11) - 11);
    for (const [t, f, s, c] of lines) {
      this.text(this.fit(t, f, s, R - L - 100), L, yy, f, s, c ?? C.soft);
      yy -= s + 5;
    }
    this.y = Math.min(yy + 2, top - 92);
  }

  /** The chart neatline: double border with an alternating scale, on every page. */
  private frame(p: PDFPage, n: number, total: number) {
    const o = 24,
      i = 32,
      band = i - o,
      step = 24;
    for (let x = i, j = 0; x < W - i; x += step, j++)
      if (j % 2 === 0) {
        const w = Math.min(step, W - i - x);
        p.drawRectangle({ x, y: H - i, width: w, height: band, color: C.ink });
        p.drawRectangle({ x, y: o, width: w, height: band, color: C.ink });
      }
    for (let yy = i, j = 0; yy < H - i; yy += step, j++)
      if (j % 2 === 0) {
        const hh = Math.min(step, H - i - yy);
        p.drawRectangle({ x: o, y: yy, width: band, height: hh, color: C.ink });
        p.drawRectangle({ x: W - i, y: yy, width: band, height: hh, color: C.ink });
      }
    for (const [x, yy] of [
      [o, o],
      [W - i, o],
      [o, H - i],
      [W - i, H - i],
    ])
      p.drawRectangle({ x, y: yy, width: band, height: band, color: C.ink });
    p.drawRectangle({
      x: o,
      y: o,
      width: W - 2 * o,
      height: H - 2 * o,
      borderColor: C.ink,
      borderWidth: 1.2,
    });
    p.drawRectangle({
      x: i,
      y: i,
      width: W - 2 * i,
      height: H - 2 * i,
      borderColor: C.ink,
      borderWidth: 0.6,
    });
    p.drawText(pdfSafe(this.footer), {
      x: L,
      y: i + 12,
      font: this.F.sans,
      size: 8,
      color: C.soft,
    });
    const pg = 'Page ' + n + ' of ' + total;
    p.drawText(pg, {
      x: R - this.F.sans.widthOfTextAtSize(pg, 8),
      y: i + 12,
      font: this.F.sans,
      size: 8,
      color: C.soft,
    });
  }

  finish(): Promise<Uint8Array> {
    const pages = this.doc.getPages();
    pages.forEach((p, i) => this.frame(p, i + 1, pages.length));
    return this.doc.save();
  }
}

export type PdfPhoto = { cred: Credential; bytes: Uint8Array };

/** B1: the summary of current credentials and sea time, with optional credential photos. */
export async function buildSummaryPdf({
  name,
  credentials,
  trips,
  photos,
}: {
  name: string;
  credentials: Credential[];
  trips: Trip[];
  photos: PdfPhoto[];
}) {
  const k = await PdfKit.create('Credentials and sea time' + (name ? ', ' + name : ''));
  const { F } = k;
  k.footer =
    'Prepared with MyTicket on ' +
    fmtDate(todayStr()) +
    '. Check against the original credentials.';
  const sorted = credentials.slice().sort(byExpiration);
  const current = sorted.filter((c) => credStatus(c).key !== 'expired');
  const expired = sorted.filter((c) => credStatus(c).key === 'expired');
  const soon = sorted.filter((c) => credStatus(c).key === 'soon').length;
  const totals = vesselTotals(trips);
  const total = totals.reduce((s, v) => s + v.days, 0);
  const maxDays = totals.length ? totals[0].days : 1;

  const facts = [
    plural(credentials.length, 'credential'),
    expired.length ? expired.length + ' expired' : null,
    soon ? soon + ' expiring soon' : null,
    plural(total, 'sea day') + ' on ' + plural(totals.length, 'vessel'),
  ]
    .filter(Boolean)
    .join(', ');
  k.titleBlock(name || 'Mariner', [
    ['Credentials and sea time as of ' + fmtDate(todayStr()), F.sans, 11],
    [facts, F.sans, 10],
  ]);

  const credRow = (c: Credential) => {
    k.ensure(36);
    const s = credStatus(c),
      t = k.y - 15;
    k.text(k.fit(c.name, F.sansB, 11.5, R - L - 170), L, t, F.sansB, 11.5);
    const sub = [c.type, c.number ? 'No. ' + c.number : null, c.issuer || null]
      .filter(Boolean)
      .join(', ');
    k.text(k.fit(sub, F.sans, 9, R - L - 170), L, t - 13, F.sans, 9, C.soft);
    k.textRight(c.expirationDate ? fmtDate(c.expirationDate) : 'No date', R, t, F.sans, 11);
    const label = s.key === 'valid' ? 'Valid' : s.key === 'none' ? 'No expiration date' : s.label;
    k.textRight(
      label,
      R,
      t - 13,
      F.sansB,
      8.5,
      { valid: C.blue, soon: C.magenta, expired: C.red, none: C.soft }[s.key],
    );
    k.y -= 33;
    k.dotted();
  };
  k.section('Current credentials');
  if (current.length) current.forEach(credRow);
  else k.note('None recorded.');
  if (expired.length) {
    k.section('Expired');
    expired.forEach(credRow);
  }

  k.section('Sea time by vessel');
  if (!totals.length) k.note('No trips logged.');
  for (const v of totals) {
    k.ensure(38);
    const t = k.y - 16;
    k.text(k.fit(v.name, F.serifI, 14, R - L - 130), L, t, F.serifI, 14);
    k.textRight(plural(v.days, 'day'), R, t, F.sansB, 11);
    k.textRight(plural(v.trips, 'trip'), R, t - 13, F.sans, 9, C.soft);
    const barW = R - L - 100;
    k.page.drawRectangle({ x: L, y: t - 12, width: barW, height: 4, color: C.water });
    k.page.drawRectangle({
      x: L,
      y: t - 12,
      width: Math.max(3, (barW * v.days) / maxDays),
      height: 4,
      color: C.blue,
    });
    k.y -= 34;
  }
  if (totals.length) {
    k.ensure(30);
    k.doubleRule();
    k.text('Total', L, k.y - 19, F.serif, 14);
    k.textRight(
      plural(total, 'day') + ' on ' + plural(totals.length, 'vessel'),
      R,
      k.y - 19,
      F.sansB,
      11,
    );
    k.y -= 30;
  }

  if (photos.length) {
    k.newPage();
    k.y += 12;
    k.section('Credential photos');
    for (const ph of photos) {
      let img;
      try {
        img = await k.doc.embedJpg(ph.bytes);
      } catch {
        try {
          img = await k.doc.embedPng(ph.bytes);
        } catch {
          continue;
        }
      }
      const sc = Math.min((R - L) / img.width, 250 / img.height); // two photos fit on a page
      const w = img.width * sc,
        hh = img.height * sc;
      k.ensure(hh + 48);
      const c = ph.cred;
      k.text(k.fit(c.name, F.sansB, 11.5, R - L), L, k.y - 16, F.sansB, 11.5);
      k.text(
        [
          c.number ? 'No. ' + c.number : null,
          c.expirationDate ? 'Expires ' + fmtDate(c.expirationDate) : null,
        ]
          .filter(Boolean)
          .join(', ') || c.type,
        L,
        k.y - 29,
        F.sans,
        9,
        C.soft,
      );
      k.y -= 36;
      k.page.drawImage(img, { x: L, y: k.y - hh, width: w, height: hh });
      k.page.drawRectangle({
        x: L,
        y: k.y - hh,
        width: w,
        height: hh,
        borderColor: C.rule,
        borderWidth: 0.6,
      });
      k.y -= hh + 18;
    }
  }
  return k.finish();
}

/** C1: a sheet the vessel's owner or operator can check and sign, listing every trip aboard. */
export async function buildSignoffPdf({
  name,
  vesselName,
  trips,
  period,
}: {
  name: string;
  vesselName: string;
  trips: Trip[];
  period: string;
}) {
  const k = await PdfKit.create('Sea service sign-off, ' + vesselName);
  const { F } = k;
  k.footer =
    'Prepared with MyTicket on ' + fmtDate(todayStr()) + '. Not an official Coast Guard form.';
  const list = trips.slice().sort((a, b) => tripSortKey(a).localeCompare(tripSortKey(b))); // oldest first
  const total = list.reduce((s, t) => s + tripDays(t), 0);
  const roles = Array.from(new Set(list.map((t) => (t.role || '').trim()).filter(Boolean)));

  k.titleBlock('Sea service sign-off', [
    ['Vessel: ' + vesselName, F.serifI, 16, C.ink],
    ['Mariner: ' + (name || '______________________________'), F.sans, 11, C.ink],
    [
      period +
        ': ' +
        plural(list.length, 'trip') +
        ', ' +
        plural(total, 'day') +
        (roles.length ? '. Role: ' + roles.join(', ') : ''),
      F.sans,
      10,
    ],
  ]);

  k.section('Trips aboard');
  const roleX = L + 250;
  k.text('Dates', L, k.y - 13, F.sansB, 9, C.soft);
  k.text('Role', roleX, k.y - 13, F.sansB, 9, C.soft);
  k.textRight('Days', R, k.y - 13, F.sansB, 9, C.soft);
  k.y -= 19;
  k.dotted();
  for (const t of list) {
    const rowH = t.notes ? 33 : 24;
    k.ensure(rowH + 4);
    const base = k.y - 15;
    k.text(k.fit(tripDateText(t), F.sans, 10.5, 240), L, base, F.sans, 10.5);
    k.text(k.fit(t.role || '', F.sans, 10.5, R - roleX - 60), roleX, base, F.sans, 10.5);
    k.textRight(String(tripDays(t)), R, base, F.sansB, 10.5);
    if (t.notes) k.text(k.fit(t.notes, F.sans, 8.5, R - L - 60), L, base - 12, F.sans, 8.5, C.soft);
    k.y -= rowH;
    k.dotted();
  }
  k.ensure(30);
  k.y -= 6;
  k.doubleRule();
  k.text('Total days aboard', L, k.y - 19, F.serif, 14);
  k.textRight(plural(total, 'day'), R, k.y - 19, F.sansB, 12);
  k.y -= 30;

  k.ensure(250);
  k.section('Owner or operator confirmation');
  for (const line of k.wrap(
    'I confirm that the mariner named above served aboard this vessel on the trips and for the number of days listed.',
    F.sans,
    10.5,
    R - L,
  )) {
    k.text(line, L, k.y - 15, F.sans, 10.5);
    k.y -= 15;
  }
  k.y -= 6;
  const mid = L + (R - L) / 2 + 10;
  for (const [a, b] of [
    ['Name (printed)', 'Title or position'],
    ['Signature', 'Date'],
    ['Phone or email', 'Vessel official number'],
  ]) {
    k.y -= 36;
    k.line(L, k.y, mid - 20, k.y, 0.7);
    k.line(mid, k.y, R, k.y, 0.7);
    k.text(a, L, k.y - 11, F.sans, 8.5, C.soft);
    k.text(b, mid, k.y - 11, F.sans, 8.5, C.soft);
    k.y -= 12;
  }
  return k.finish();
}

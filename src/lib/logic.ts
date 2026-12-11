/**
 * MyTicket business rules, ported from the web artifact.
 * Pure functions only (no React, no Supabase), so they can be unit tested.
 */

export const CREDENTIAL_TYPES = [
  'License',
  'Endorsement',
  'Certificate',
  'Medical',
  'Training',
  'ID card',
  'Other',
] as const;
export type CredentialType = (typeof CREDENTIAL_TYPES)[number];

export const SOON_DAYS = 90; // default warning window

export const WARN_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: '90 days before (default)' },
  { value: '30', label: '30 days before' },
  { value: '60', label: '60 days before' },
  { value: '120', label: '4 months before' },
  { value: '180', label: '6 months before' },
  { value: '240', label: '8 months before' },
  { value: '365', label: '1 year before' },
];

export const COMMON_CREDENTIALS = [
  'Merchant Mariner Credential (MMC)',
  'Master 100 GRT',
  'Master 200 GRT',
  'Master 500 GRT',
  'Master 1600 GRT',
  'Mate 200 GRT',
  'Towing endorsement',
  'STCW Basic Training',
  'Medical certificate',
  'TWIC',
  'Radar Observer (Unlimited)',
  'ARPA',
  'GMDSS Operator',
  'First Aid and CPR',
  'Able Seafarer Deck',
  'Proficiency in Survival Craft',
  'Vessel Security Officer',
  'Global Wind Organisation (GWO)',
];

export const COMMON_ROLES = [
  'Master',
  'Mate',
  'Deckhand',
  'Engineer',
  'Able seaman',
  'Cook',
  'Observer',
];

/** A credential as the app uses it. Dates are 'YYYY-MM-DD' strings or ''. */
export type Credential = {
  id: string;
  name: string;
  type: CredentialType;
  number: string;
  issueDate: string;
  expirationDate: string;
  issuer: string;
  warnDays: number | null;
  photoPath: string | null;
  createdAt: string;
};

/** A trip. Days are required; dates and year are optional. */
export type Trip = {
  id: string;
  vessel: string;
  days: number;
  startDate: string;
  endDate: string;
  year: number | null;
  role: string;
  notes: string;
  createdAt: string;
};

export type StatusKey = 'valid' | 'soon' | 'expired' | 'none';
export type Status = { key: StatusKey; label: string; short: string };

/* ---------- Dates ---------- */

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateStr(d: Date): string {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

export function todayStr(now: Date = new Date()): string {
  return toDateStr(now);
}

/** Parses 'YYYY-MM-DD' into a local Date, or null if it isn't a real calendar date. */
export function parseDate(s: string | null | undefined): Date | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? dt : null;
}

export function daysUntil(s: string, today: string = todayStr()): number | null {
  const d = parseDate(s);
  const t = parseDate(today);
  if (!d || !t) return null;
  return Math.round((d.getTime() - t.getTime()) / 86400000);
}

/** Days from start to end, counting both the first and last day. Null if either is missing or end is before start. */
export function inclusiveDays(start: string, end: string): number | null {
  const s = parseDate(start);
  const e = parseDate(end);
  if (!s || !e || e < s) return null;
  return Math.round((e.getTime() - s.getTime()) / 86400000) + 1;
}

export function fmtDate(s: string): string {
  const d = parseDate(s);
  return d
    ? d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
    : '';
}

export function plural(n: number, word: string): string {
  return n + ' ' + word + (n === 1 ? '' : 's');
}

/* ---------- Credentials (A2, C2) ---------- */

/** How many days ahead a credential counts as "expiring soon": its own setting, or the 90-day default. */
export function warnWindow(c: Pick<Credential, 'warnDays'>): number {
  const w = Number(c.warnDays);
  return Number.isInteger(w) && w > 0 ? w : SOON_DAYS;
}

export function warnLabel(c: Pick<Credential, 'warnDays'>): string {
  const match = WARN_OPTIONS.find((o) => o.value === (c.warnDays ? String(c.warnDays) : ''));
  return match ? match.label : plural(warnWindow(c), 'day') + ' before';
}

/** Works out a credential's status from its expiration date and today's date. */
export function credStatus(
  c: Pick<Credential, 'expirationDate' | 'warnDays'>,
  today: string = todayStr(),
): Status {
  const n = daysUntil(c.expirationDate, today);
  if (n === null) return { key: 'none', label: 'No expiration date recorded', short: 'No date' };
  if (n < 0)
    return {
      key: 'expired',
      label: n === -1 ? 'Expired yesterday' : 'Expired ' + plural(-n, 'day') + ' ago',
      short: 'Expired',
    };
  if (n === 0) return { key: 'soon', label: 'Expires today', short: 'Due today' };
  if (n <= warnWindow(c))
    return {
      key: 'soon',
      label: n === 1 ? 'Expires tomorrow' : 'Expires in ' + plural(n, 'day'),
      short: plural(n, 'day') + ' left',
    };
  return { key: 'valid', label: 'Valid for ' + plural(n, 'more day'), short: 'Valid' };
}

export function needsAttention(
  c: Pick<Credential, 'expirationDate' | 'warnDays'>,
  today?: string,
): boolean {
  const k = credStatus(c, today).key;
  return k === 'soon' || k === 'expired';
}

/** Soonest expiration first; credentials with no date go last, by name. */
export function byExpiration(a: Credential, b: Credential): number {
  if (a.expirationDate && b.expirationDate) return a.expirationDate.localeCompare(b.expirationDate);
  if (a.expirationDate) return -1;
  if (b.expirationDate) return 1;
  return (a.name || '').localeCompare(b.name || '');
}

/**
 * The Caution list on the Credentials tab: every credential that has expired or is inside its own warning
 * window (default 90 days), soonest expiration first, each with the line shown, like
 * "expires in 97 days (Mar 17, 2027)". Credentials with no expiration date never show here.
 */
export function cautionList<C extends Credential>(
  credentials: C[],
  today: string = todayStr(),
): { credential: C; text: string }[] {
  return credentials
    .filter((c) => needsAttention(c, today))
    .sort(byExpiration)
    .map((c) => ({
      credential: c,
      text: credStatus(c, today).label.toLowerCase() + ' (' + fmtDate(c.expirationDate) + ')',
    }));
}

/* ---------- Trips (B2, C1) ---------- */

/** Days that count for a trip: the inclusive date range when both dates exist, otherwise the days entered. */
export function tripDays(t: Pick<Trip, 'startDate' | 'endDate' | 'days'>): number {
  return inclusiveDays(t.startDate, t.endDate) || Number(t.days) || 0;
}

/** The year a trip belongs to: from its dates, else its year-only field, else null. */
export function tripYear(t: Pick<Trip, 'startDate' | 'endDate' | 'year'>): string | null {
  const d = t.endDate || t.startDate;
  if (d) return d.slice(0, 4);
  return t.year ? String(t.year) : null;
}

export function tripSortKey(t: Trip): string {
  return (t.endDate || t.startDate || (t.year ? t.year + '-00-00' : '0000')) + '|' + t.createdAt;
}

export function tripDateText(t: Pick<Trip, 'startDate' | 'endDate' | 'year'>): string {
  if (t.startDate && t.endDate) return fmtDate(t.startDate) + ' to ' + fmtDate(t.endDate);
  if (t.endDate) return 'Ended ' + fmtDate(t.endDate);
  if (t.startDate) return 'Started ' + fmtDate(t.startDate);
  return t.year ? t.year + ', no exact dates' : 'No dates';
}

export function vesselKey(name: string): string {
  return (name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export type VesselTotal = { key: string; name: string; days: number; trips: number };

/** C1: total days per vessel, matching names regardless of case or spacing. Largest first. */
export function vesselTotals(trips: Trip[]): VesselTotal[] {
  const m = new Map<string, VesselTotal>();
  for (const t of trips) {
    const name = (t.vessel || '').trim();
    if (!name) continue;
    const k = vesselKey(name);
    const e = m.get(k) || { key: k, name, days: 0, trips: 0 };
    e.days += tripDays(t);
    e.trips += 1;
    m.set(k, e);
  }
  return Array.from(m.values()).sort((a, b) => b.days - a.days);
}

/**
 * Trips shown for a year filter. Trips with neither a date nor a year can't be placed,
 * so they show under every year (the screen explains this with a note).
 */
export function tripsForYear(trips: Trip[], year: string): Trip[] {
  if (year === 'all') return trips;
  return trips.filter((t) => !tripYear(t) || tripYear(t) === year);
}

export function tripYears(trips: Trip[]): string[] {
  return Array.from(new Set(trips.map(tripYear).filter((y): y is string => !!y)))
    .sort()
    .reverse();
}

/* ---------- Validation ---------- */

export type CredentialInput = Omit<Credential, 'id' | 'photoPath' | 'createdAt'>;
export type TripInput = Omit<Trip, 'id' | 'createdAt'>;

export function validateCredential(f: CredentialInput): Record<string, string> {
  const er: Record<string, string> = {};
  if (!f.name.trim()) er.name = 'Enter the credential’s name.';
  if (f.issueDate && !parseDate(f.issueDate)) er.issueDate = 'Enter a full date.';
  if (f.expirationDate && !parseDate(f.expirationDate)) er.expirationDate = 'Enter a full date.';
  if (
    !er.issueDate &&
    !er.expirationDate &&
    f.issueDate &&
    f.expirationDate &&
    f.expirationDate < f.issueDate
  ) {
    er.expirationDate = 'The expiration date is before the issue date.';
  }
  return er;
}

export function validateTrip(f: TripInput): Record<string, string> {
  const er: Record<string, string> = {};
  const days = tripDays(f);
  if (!f.vessel.trim()) er.vessel = 'Enter the vessel’s name.';
  if (f.startDate && !parseDate(f.startDate)) er.startDate = 'Enter a full date.';
  if (f.endDate && !parseDate(f.endDate)) er.endDate = 'Enter a full date.';
  if (!er.startDate && !er.endDate && f.startDate && f.endDate && f.endDate < f.startDate)
    er.endDate = 'The end date is before the start date.';
  else if (!days || !Number.isInteger(days) || days < 1)
    er.days = 'Enter the number of days, 1 or more.';
  else if (days > 366) er.days = 'That’s more than a year. Log long hitches as separate trips.';
  return er;
}

/* ---------- Summary text (B1) ---------- */

export function buildSummaryText(
  name: string,
  credentials: Credential[],
  trips: Trip[],
  today: string = todayStr(),
): string {
  const sorted = credentials.slice().sort(byExpiration);
  const current = sorted.filter((c) => credStatus(c, today).key !== 'expired');
  const expired = sorted.filter((c) => credStatus(c, today).key === 'expired');
  const totals = vesselTotals(trips);
  const total = totals.reduce((s, v) => s + v.days, 0);
  const line = (c: Credential) =>
    '- ' +
    c.name +
    (c.number ? ' (No. ' + c.number + ')' : '') +
    (c.expirationDate ? ', expires ' + fmtDate(c.expirationDate) : '');
  const out = [
    'Credentials and sea time' + (name ? ' for ' + name : ''),
    'As of ' + fmtDate(today),
    '',
    'Current credentials',
  ];
  out.push(...(current.length ? current.map(line) : ['- None recorded']));
  if (expired.length) {
    out.push('', 'Expired');
    out.push(...expired.map(line));
  }
  out.push('', 'Sea time by vessel');
  out.push(
    ...(totals.length
      ? totals.map((v) => '- ' + v.name + ': ' + plural(v.days, 'day'))
      : ['- None logged']),
  );
  if (totals.length)
    out.push('Total: ' + plural(total, 'day') + ' on ' + plural(totals.length, 'vessel'));
  return out.join('\n');
}

/* ---------- Passwords ---------- */

export const PASSWORD_MIN = 8;

/** Checks the Change password form before anything is sent. Returns what to fix, or '' when it's ready. */
export function checkPasswordChange(current: string, next: string, again: string): string {
  if (!current) return 'Enter your current password.';
  if (next.length < PASSWORD_MIN)
    return 'Use a new password of at least ' + PASSWORD_MIN + ' characters.';
  if (next === current) return 'Pick a new password that’s different from your current one.';
  if (next !== again) return 'The two new passwords don’t match. Type them again.';
  return '';
}

/* ---------- Links ---------- */

/** True for the address Supabase sends a "reset your password" link to: `#access_token=...&type=recovery`. */
export function isRecoveryLink(hash: string, search = ''): boolean {
  return [hash, search].some(
    (part) => new URLSearchParams(part.replace(/^[#?]/, '')).get('type') === 'recovery',
  );
}

export function slug(s: string): string {
  return (
    (s || 'file')
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase() || 'file'
  );
}

/* ---------- Backup import (files exported by the MyTicket artifact) ---------- */

export type BackupCredential = { input: CredentialInput; photoBase64: string | null };
export type ParsedBackup = {
  profileName: string;
  credentials: BackupCredential[];
  trips: TripInput[];
  /** Entries that couldn't be read, with the reason, so the mariner can re-enter them. */
  skipped: string[];
  /** Photos that came with the file but couldn't be used (not a JPEG). */
  photosSkipped: number;
};

const str = (v: unknown): string =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';
const intOrNull = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  return Number.isInteger(n) ? n : null;
};

/**
 * Reads a MyTicket backup (the artifact's "Download backup" JSON) into inputs ready to save.
 * Throws a plain-language error when the file isn't a MyTicket backup at all.
 */
export function parseBackup(text: string): ParsedBackup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file isn’t a MyTicket backup. Choose the .json file MyTicket saved.');
  }
  const d = data as Record<string, unknown>;
  if (
    !d ||
    typeof d !== 'object' ||
    d.app !== 'MyTicket' ||
    (!Array.isArray(d.credentials) && !Array.isArray(d.trips))
  ) {
    throw new Error('That file isn’t a MyTicket backup. Choose the .json file MyTicket saved.');
  }
  const photos = (d.photos && typeof d.photos === 'object' ? d.photos : {}) as Record<
    string,
    unknown
  >;
  const out: ParsedBackup = {
    profileName: str((d.profile as Record<string, unknown> | undefined)?.name).trim(),
    credentials: [],
    trips: [],
    skipped: [],
    photosSkipped: 0,
  };

  for (const raw of (Array.isArray(d.credentials) ? d.credentials : []) as Record<
    string,
    unknown
  >[]) {
    const type = (CREDENTIAL_TYPES as readonly string[]).includes(str(raw?.type))
      ? (str(raw.type) as CredentialType)
      : 'Other';
    const warn = intOrNull(raw?.warnDays);
    const input: CredentialInput = {
      name: str(raw?.name).trim(),
      type,
      number: str(raw?.number).trim(),
      issueDate: str(raw?.issueDate),
      expirationDate: str(raw?.expirationDate),
      issuer: str(raw?.issuer).trim(),
      warnDays: warn && warn >= 1 && warn <= 366 ? warn : null,
    };
    const errors = Object.values(validateCredential(input));
    if (errors.length) {
      out.skipped.push('Credential “' + (input.name || 'no name') + '”: ' + errors[0]);
      continue;
    }
    let photoBase64: string | null = null;
    const photo = str(photos[str(raw?.id)]);
    if (photo) {
      const m = /^data:image\/jpe?g;base64,(.+)$/i.exec(photo);
      if (m) photoBase64 = m[1];
      else out.photosSkipped++;
    }
    out.credentials.push({ input, photoBase64 });
  }

  for (const raw of (Array.isArray(d.trips) ? d.trips : []) as Record<string, unknown>[]) {
    const input: TripInput = {
      vessel: str(raw?.vessel).trim(),
      days: intOrNull(raw?.days) ?? 0,
      startDate: str(raw?.startDate),
      endDate: str(raw?.endDate),
      year: intOrNull(raw?.year),
      role: str(raw?.role).trim(),
      notes: str(raw?.notes).trim(),
    };
    if (input.year !== null && (input.year < 1950 || input.year > 2100)) input.year = null;
    const errors = Object.values(validateTrip(input));
    if (errors.length) {
      out.skipped.push('Trip on “' + (input.vessel || 'no vessel') + '”: ' + errors[0]);
      continue;
    }
    out.trips.push(input);
  }
  return out;
}

/* ---------- Backup download (same format the import reads, and the artifact wrote) ---------- */

/** True when the bytes start like a JPEG (FF D8 FF). Import only takes JPEG photos. */
export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/**
 * Builds the backup file's text: profile, credentials, trips, and each credential's photo as a JPEG
 * data URL keyed by credential id. parseBackup reads it back with nothing lost.
 * photos maps credential id to base64 JPEG (no data: prefix).
 */
export function buildBackup(args: {
  name: string;
  credentials: Credential[];
  trips: Trip[];
  photos: Record<string, string>;
  exportedAt?: string;
}): string {
  const photos: Record<string, string> = {};
  for (const c of args.credentials) {
    if (args.photos[c.id]) photos[c.id] = 'data:image/jpeg;base64,' + args.photos[c.id];
  }
  const data = {
    app: 'MyTicket',
    version: 1,
    exportedAt: args.exportedAt ?? new Date().toISOString(),
    profile: { name: args.name.trim() },
    credentials: args.credentials.map((c) => ({
      id: c.id,
      name: c.name,
      type: c.type,
      number: c.number,
      issueDate: c.issueDate,
      expirationDate: c.expirationDate,
      issuer: c.issuer,
      warnDays: c.warnDays,
      createdAt: c.createdAt,
    })),
    trips: args.trips.map((t) => ({
      id: t.id,
      vessel: t.vessel,
      days: t.days,
      startDate: t.startDate,
      endDate: t.endDate,
      year: t.year,
      role: t.role,
      notes: t.notes,
      createdAt: t.createdAt,
    })),
    photos,
  };
  return JSON.stringify(data, null, 2);
}

/** Same credential, for skipping ones already saved when a backup is imported twice. */
export function credentialMatchKey(
  c: Pick<Credential, 'name' | 'type' | 'number' | 'expirationDate'>,
): string {
  return [
    c.name.trim().toLowerCase(),
    c.type,
    c.number.trim().toLowerCase(),
    c.expirationDate,
  ].join('|');
}

/** Same trip: same vessel, dates or year, days and notes. */
export function tripMatchKey(
  t: Pick<Trip, 'vessel' | 'startDate' | 'endDate' | 'year' | 'days' | 'notes'>,
): string {
  const dated = !!(t.startDate || t.endDate);
  return [
    vesselKey(t.vessel),
    t.startDate,
    t.endDate,
    dated ? '' : (t.year ?? ''),
    tripDays(t),
    t.notes.trim().toLowerCase(),
  ].join('|');
}

/* ---------- AI helpers: checking what Claude filled in ---------- */
/* Claude's answer is treated like anything else typed into a form: only clean values are kept, and the
   mariner still checks every filled field and presses Save. Nothing here saves anything. */

export type CredentialFill = {
  /** Only the fields Claude could read, cleaned. */
  fields: Partial<
    Pick<CredentialInput, 'name' | 'type' | 'number' | 'issueDate' | 'expirationDate' | 'issuer'>
  >;
  /** Something for the mariner to check, in plain words, or ''. */
  note: string;
};

export type TripFill = {
  fields: Partial<
    Pick<TripInput, 'vessel' | 'role' | 'startDate' | 'endDate' | 'days' | 'year' | 'notes'>
  >;
  /** Mismatches and assumptions to show above the form. */
  warnings: string[];
};

const cleanText = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const cleanDate = (v: unknown): string => (typeof v === 'string' && parseDate(v) ? v : '');

/** Keeps only the readable, well-formed values from Claude's reading of a credential photo. */
export function cleanCredentialFill(raw: unknown): CredentialFill {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const fields: CredentialFill['fields'] = {};
  const name = cleanText(r.name, 200);
  const number = cleanText(r.number, 100);
  const issuer = cleanText(r.issuer, 200);
  const issueDate = cleanDate(r.issueDate);
  const expirationDate = cleanDate(r.expirationDate);
  if (name) fields.name = name;
  if ((CREDENTIAL_TYPES as readonly string[]).includes(String(r.type)))
    fields.type = r.type as CredentialType;
  if (number) fields.number = number;
  if (issueDate) fields.issueDate = issueDate;
  if (expirationDate) fields.expirationDate = expirationDate;
  if (issuer) fields.issuer = issuer;
  let note = cleanText(r.note, 300);
  if (r.readable === false || !Object.keys(fields).length) {
    return {
      fields: {},
      note: note || 'Claude couldn’t read this photo. Try a clearer one, or fill it in by hand.',
    };
  }
  if (issueDate && expirationDate && expirationDate < issueDate) {
    note =
      (note ? note + ' ' : '') +
      'The dates look swapped or misread. Check them against the credential.';
  }
  return { fields, note };
}

/**
 * Keeps only the clean values from Claude's reading of a trip description, matches the vessel to one already
 * logged, and explains any mismatch. When both dates are there they decide the day count (as in tripDays),
 * so a different number of days the mariner typed is pointed out rather than saved.
 */
export function cleanTripFill(
  raw: unknown,
  knownVessels: string[],
  today: string = todayStr(),
): TripFill {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const warnings: string[] = [];
  const fields: TripFill['fields'] = {};

  let vessel = cleanText(r.vessel, 200).replace(/^the\s+/i, '');
  const match = knownVessels.find(
    (v) =>
      vesselKey(v) === vesselKey(vessel) || vesselKey(v).replace(/^the /, '') === vesselKey(vessel),
  );
  if (match) vessel = match.trim();
  if (vessel) fields.vessel = vessel;
  const role = cleanText(r.role, 100);
  if (role) fields.role = role;
  const notes = cleanText(r.notes, 1000);
  if (notes) fields.notes = notes;

  let start = cleanDate(r.startDate);
  let end = cleanDate(r.endDate);
  if (start && end && end < start) {
    warnings.push(
      'The end date was before the start date, so the dates were left out. Enter them by hand.',
    );
    start = end = '';
  }
  if (start) fields.startDate = start;
  if (end) fields.endDate = end;

  const stated =
    Number.isInteger(r.days) && (r.days as number) > 0 && (r.days as number) <= 366
      ? (r.days as number)
      : 0;
  const range = inclusiveDays(start, end);
  if (range) {
    fields.days = range;
    if (stated && stated !== range) {
      warnings.push(
        `You said ${plural(stated, 'day')}, but ${fmtDate(start)} to ${fmtDate(end)} is ${plural(range, 'day')}, counting the first and last day. MyTicket goes by the dates, so check them.`,
      );
    }
  } else if (stated) {
    fields.days = stated;
  }

  if (
    !start &&
    !end &&
    Number.isInteger(r.year) &&
    (r.year as number) >= 1950 &&
    (r.year as number) <= 2100
  )
    fields.year = r.year as number;
  if (r.yearAssumed === true && (start || end)) {
    warnings.push(
      `You didn’t give the year, so ${(end || start).slice(0, 4)} was used. Change the dates if that’s wrong.`,
    );
  }
  if ((end || start) > today) warnings.push('The trip ends after today. Check the dates.');
  if (!fields.days && !range) warnings.push('Enter the number of days aboard.');

  if (r.understood === false || (!fields.vessel && !fields.days && !start && !end)) {
    return {
      fields: {},
      warnings: [
        'That doesn’t read like a trip. Try something like “6 days on the Ocean Star as deckhand, Oct 5 to Oct 10”.',
      ],
    };
  }
  return { fields, warnings };
}

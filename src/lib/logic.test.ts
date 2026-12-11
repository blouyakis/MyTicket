import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  credStatus,
  inclusiveDays,
  parseDate,
  tripDays,
  tripYear,
  tripsForYear,
  tripYears,
  vesselTotals,
  byExpiration,
  validateTrip,
  validateCredential,
  buildSummaryText,
  warnWindow,
  isRecoveryLink,
  parseBackup,
  credentialMatchKey,
  tripMatchKey,
  cleanCredentialFill,
  cleanTripFill,
  buildBackup,
  isJpeg,
  cautionList,
  type Credential,
  type Trip,
} from './logic';
import { checkPasswordChange } from './logic';

const TODAY = '2026-10-17';
const cred = (over: Partial<Credential>): Credential => ({
  id: Math.random().toString(36),
  name: 'X',
  type: 'License',
  number: '',
  issueDate: '',
  expirationDate: '',
  issuer: '',
  warnDays: null,
  photoPath: null,
  createdAt: '2026-01-01T00:00:00Z',
  ...over,
});
const trip = (over: Partial<Trip>): Trip => ({
  id: Math.random().toString(36),
  vessel: 'Ocean Star',
  days: 1,
  startDate: '',
  endDate: '',
  year: null,
  role: '',
  notes: '',
  createdAt: '2026-01-01T00:00:00Z',
  ...over,
});

test('parseDate rejects impossible dates', () => {
  assert.equal(parseDate('2029-02-30'), null);
  assert.equal(parseDate('2026-13-01'), null);
  assert.ok(parseDate('2028-02-29'));
});

test('inclusive day counts include first and last day', () => {
  assert.equal(inclusiveDays('2026-10-05', '2026-10-10'), 6);
  assert.equal(inclusiveDays('2026-10-05', '2026-10-05'), 1);
  assert.equal(inclusiveDays('2025-12-30', '2026-01-02'), 4);
  assert.equal(inclusiveDays('2026-10-10', '2026-10-05'), null);
});

test('status boundaries with default 90-day window', () => {
  assert.equal(credStatus(cred({ expirationDate: '2026-10-16' }), TODAY).key, 'expired');
  assert.equal(credStatus(cred({ expirationDate: '2026-10-17' }), TODAY).short, 'Due today');
  assert.equal(credStatus(cred({ expirationDate: '2027-01-15' }), TODAY).short, '90 days left');
  assert.equal(credStatus(cred({ expirationDate: '2027-01-16' }), TODAY).key, 'valid');
  assert.equal(credStatus(cred({}), TODAY).key, 'none');
});

test('custom warning window', () => {
  const c = cred({ expirationDate: '2027-05-05', warnDays: 240 }); // 200 days out
  assert.equal(warnWindow(c), 240);
  assert.equal(credStatus(c, TODAY).key, 'soon');
  assert.equal(credStatus({ ...c, warnDays: null }, TODAY).key, 'valid');
});

test('sort puts soonest first and undated last', () => {
  const list = [
    cred({ name: 'B', expirationDate: '2027-01-01' }),
    cred({ name: 'None' }),
    cred({ name: 'A', expirationDate: '2026-11-01' }),
  ];
  assert.deepEqual(
    list.sort(byExpiration).map((c) => c.name),
    ['A', 'B', 'None'],
  );
});

test('dates decide trip days, even if a different number was saved', () => {
  assert.equal(tripDays(trip({ days: 10, startDate: '2026-10-05', endDate: '2026-10-10' })), 6);
  assert.equal(tripDays(trip({ days: 8 })), 8);
});

test('vessel totals merge case and spacing', () => {
  const t = vesselTotals([
    trip({ vessel: 'Ocean Star', days: 3 }),
    trip({ vessel: ' ocean  star ', days: 4 }),
    trip({ vessel: 'Sea Hawk', days: 12 }),
  ]);
  assert.deepEqual(
    t.map((v) => [v.name, v.days, v.trips]),
    [
      ['Sea Hawk', 12, 1],
      ['Ocean Star', 7, 2],
    ],
  );
});

test('year filter: dated, year-only and undated trips', () => {
  const trips = [
    trip({ vessel: 'Ocean Star', startDate: '2026-10-05', endDate: '2026-10-14' }),
    trip({ vessel: 'Sea Hawk', startDate: '2025-06-01', endDate: '2025-06-12' }),
    trip({ vessel: 'Atlantic Prince', days: 8, year: 2025 }),
    trip({ vessel: 'Lady Grace', days: 5 }),
  ];
  assert.deepEqual(tripYears(trips), ['2026', '2025']);
  assert.equal(tripYear(trips[2]), '2025');
  const sum = (y: string) => tripsForYear(trips, y).reduce((s, t) => s + tripDays(t), 0);
  assert.equal(sum('all'), 35);
  assert.equal(sum('2026'), 15);
  assert.equal(sum('2025'), 25);
});

test('trip validation', () => {
  const base = {
    vessel: 'V',
    days: 0,
    startDate: '',
    endDate: '',
    year: null,
    role: '',
    notes: '',
  };
  assert.ok(validateTrip(base).days);
  assert.ok(validateTrip({ ...base, vessel: '' }).vessel);
  assert.ok(validateTrip({ ...base, startDate: '2026-10-10', endDate: '2026-10-01' }).endDate);
  assert.ok(validateTrip({ ...base, startDate: '2025-01-01', endDate: '2026-06-01' }).days);
  assert.deepEqual(validateTrip({ ...base, days: 1.5 }).days !== undefined, true);
  assert.deepEqual(validateTrip({ ...base, days: 3 }), {});
});

test('credential validation', () => {
  const base = {
    name: 'X',
    type: 'License' as const,
    number: '',
    issueDate: '',
    expirationDate: '',
    issuer: '',
    warnDays: null,
  };
  assert.ok(validateCredential({ ...base, name: ' ' }).name);
  assert.ok(
    validateCredential({ ...base, issueDate: '2026-05-01', expirationDate: '2026-01-01' })
      .expirationDate,
  );
  assert.deepEqual(validateCredential(base), {});
});

test('summary text lists current, expired and totals', () => {
  const text = buildSummaryText(
    'Pat',
    [cred({ name: 'Old', expirationDate: '2026-01-01' }), cred({ name: 'TWIC', number: 'T1' })],
    [trip({ days: 3 })],
    TODAY,
  );
  assert.match(text, /for Pat/);
  assert.match(text, /- TWIC \(No\. T1\)/);
  assert.match(text, /Expired\n- Old/);
  assert.match(text, /Total: 3 days on 1 vessel/);
});

test('parseBackup reads an artifact backup', () => {
  const b = parseBackup(
    JSON.stringify({
      app: 'MyTicket',
      version: 1,
      profile: { name: ' Pat Doe ' },
      credentials: [
        {
          id: 'a',
          name: 'Medical certificate',
          type: 'Medical',
          number: '123',
          issueDate: '2026-02-12',
          expirationDate: '2031-02-12',
          issuer: 'USCG',
        },
        {
          id: 'b',
          name: 'STCW Basic Training',
          type: 'Certificate',
          issueDate: '',
          expirationDate: '',
        },
        { id: 'c', name: '', type: 'License' },
        { id: 'd', name: 'Odd type', type: 'Badge', warnDays: '180' },
      ],
      trips: [
        {
          vessel: 'Ocean Star',
          days: 99,
          startDate: '2026-10-05',
          endDate: '2026-10-14',
          role: 'Observer',
          notes: 'Wind',
        },
        {
          vessel: 'Atlantic Prince',
          days: 2,
          startDate: '',
          endDate: '',
          year: '2025',
          role: 'Deckhand',
          notes: '',
        },
        { vessel: 'Bad dates', days: 3, startDate: '2026-10-14', endDate: '2026-10-05' },
      ],
      photos: { a: 'data:image/jpeg;base64,AAAA', b: 'data:image/png;base64,BBBB' },
    }),
  );
  assert.equal(b.profileName, 'Pat Doe');
  assert.equal(b.credentials.length, 3);
  assert.equal(b.credentials[0].photoBase64, 'AAAA');
  assert.equal(b.credentials[1].photoBase64, null);
  assert.equal(b.photosSkipped, 1);
  assert.equal(b.credentials[2].input.type, 'Other');
  assert.equal(b.credentials[2].input.warnDays, 180);
  assert.equal(b.trips.length, 2);
  assert.equal(b.trips[1].year, 2025);
  assert.equal(b.skipped.length, 2);
});

test('parseBackup refuses files that are not MyTicket backups', () => {
  assert.throws(() => parseBackup('not json'), /isn’t a MyTicket backup/);
  assert.throws(
    () => parseBackup(JSON.stringify({ app: 'Other', trips: [] })),
    /isn’t a MyTicket backup/,
  );
});

test('match keys find the same record again', () => {
  assert.equal(
    credentialMatchKey(
      cred({ name: 'TWIC ', type: 'ID card', number: 'A1', expirationDate: '2030-01-01' }),
    ),
    credentialMatchKey(
      cred({ name: 'twic', type: 'ID card', number: 'a1', expirationDate: '2030-01-01' }),
    ),
  );
  // a saved dated trip stores the day count from its dates and no year
  const imported = trip({
    vessel: 'Ocean  Star',
    days: 99,
    startDate: '2026-10-05',
    endDate: '2026-10-14',
    year: 2026,
    notes: 'Wind',
  });
  const saved = trip({
    vessel: 'ocean star',
    days: 10,
    startDate: '2026-10-05',
    endDate: '2026-10-14',
    year: null,
    notes: 'Wind',
  });
  assert.equal(tripMatchKey(imported), tripMatchKey(saved));
  assert.notEqual(tripMatchKey(saved), tripMatchKey({ ...saved, notes: 'Other trip' }));
});

test('password reset links are recognised, other sign-in links are not', () => {
  assert.equal(
    isRecoveryLink(
      '#access_token=abc&expires_in=3600&refresh_token=def&token_type=bearer&type=recovery',
    ),
    true,
  );
  assert.equal(isRecoveryLink('', '?type=recovery'), true);
  assert.equal(isRecoveryLink('#access_token=abc&type=signup'), false);
  assert.equal(isRecoveryLink('#error=access_denied&error_code=otp_expired'), false);
  assert.equal(isRecoveryLink(''), false);
});

test('change password: needs the current password, 8 characters, a real change, and a match', () => {
  assert.match(checkPasswordChange('', 'harbor-lights', 'harbor-lights'), /current password/);
  assert.match(checkPasswordChange('oldpass99', 'short', 'short'), /at least 8/);
  assert.match(checkPasswordChange('oldpass99', 'oldpass99', 'oldpass99'), /different/);
  assert.match(checkPasswordChange('oldpass99', 'harbor-lights', 'harbor-light'), /don’t match/);
  assert.equal(checkPasswordChange('oldpass99', 'harbor-lights', 'harbor-lights'), '');
});

/* ---------- AI helpers ---------- */

test('credential fill keeps clean values and drops bad dates and unknown types', () => {
  const r = cleanCredentialFill({
    readable: true,
    name: '  Merchant  Mariner Credential ',
    type: 'License',
    number: '0012345',
    issueDate: '2024-03-15',
    expirationDate: '2029-02-30',
    issuer: 'U.S. Coast Guard NMC',
    note: '',
  });
  assert.deepEqual(r.fields, {
    name: 'Merchant Mariner Credential',
    type: 'License',
    number: '0012345',
    issueDate: '2024-03-15',
    issuer: 'U.S. Coast Guard NMC',
  });
  assert.equal(r.note, '');
  assert.equal(cleanCredentialFill({ name: 'X', type: 'Passport' }).fields.type, undefined);
});

test('credential fill: unreadable photo fills nothing and says why', () => {
  const r = cleanCredentialFill({ readable: false, name: 'Something', note: '' });
  assert.deepEqual(r.fields, {});
  assert.match(r.note, /couldn’t read/);
  assert.deepEqual(cleanCredentialFill(null).fields, {});
});

test('credential fill flags an expiration before the issue date', () => {
  const r = cleanCredentialFill({
    readable: true,
    name: 'TWIC',
    issueDate: '2026-05-01',
    expirationDate: '2021-05-01',
    note: '',
  });
  assert.match(r.note, /dates look swapped/);
});

test('trip fill: dates decide the days, and a different stated count is pointed out', () => {
  const r = cleanTripFill(
    {
      understood: true,
      vessel: 'the lady  grace',
      role: 'Deckhand',
      startDate: '2026-10-01',
      endDate: '2026-10-05',
      days: 4,
      year: 0,
      yearAssumed: false,
      notes: '',
    },
    ['Lady Grace', 'Ocean Star'],
    TODAY,
  );
  assert.deepEqual(r.fields, {
    vessel: 'Lady Grace',
    role: 'Deckhand',
    startDate: '2026-10-01',
    endDate: '2026-10-05',
    days: 5,
  });
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /You said 4 days, but .* is 5 days/);
});

test('trip fill: matching days and dates need no warning; new vessels keep their name', () => {
  const r = cleanTripFill(
    {
      understood: true,
      vessel: 'Ocean Star',
      role: '',
      startDate: '2026-10-05',
      endDate: '2026-10-10',
      days: 6,
      year: 0,
      yearAssumed: false,
      notes: 'Hours 12 a day',
    },
    [],
    TODAY,
  );
  assert.deepEqual(r.warnings, []);
  assert.equal(r.fields.days, 6);
  assert.equal(r.fields.notes, 'Hours 12 a day');
});

test('trip fill: days without dates, a year only, and an assumed year', () => {
  const a = cleanTripFill(
    {
      understood: true,
      vessel: 'Sea Hawk',
      days: 12,
      year: 2025,
      startDate: '',
      endDate: '',
      yearAssumed: false,
    },
    [],
    TODAY,
  );
  assert.deepEqual(a.fields, { vessel: 'Sea Hawk', days: 12, year: 2025 });
  const b = cleanTripFill(
    {
      understood: true,
      vessel: 'Sea Hawk',
      days: 0,
      year: 0,
      startDate: '2026-10-01',
      endDate: '2026-10-03',
      yearAssumed: true,
    },
    [],
    TODAY,
  );
  assert.equal(b.fields.year, undefined);
  assert.match(b.warnings.join(' '), /didn’t give the year, so 2026/);
});

test('trip fill: reversed dates are dropped, future trips and missing days are flagged', () => {
  const a = cleanTripFill(
    {
      understood: true,
      vessel: 'Sea Hawk',
      startDate: '2026-10-10',
      endDate: '2026-10-05',
      days: 0,
    },
    [],
    TODAY,
  );
  assert.equal(a.fields.startDate, undefined);
  assert.match(a.warnings.join(' '), /end date was before/);
  assert.match(a.warnings.join(' '), /number of days/);
  const b = cleanTripFill(
    {
      understood: true,
      vessel: 'Sea Hawk',
      startDate: '2026-11-01',
      endDate: '2026-11-03',
      days: 3,
    },
    [],
    TODAY,
  );
  assert.match(b.warnings.join(' '), /after today/);
});

test('trip fill: text that isn’t a trip fills nothing', () => {
  const r = cleanTripFill({ understood: false, vessel: '', days: 0 }, ['Ocean Star'], TODAY);
  assert.deepEqual(r.fields, {});
  assert.match(r.warnings[0], /doesn’t read like a trip/);
});

test('a downloaded backup imports back with nothing lost', () => {
  const creds = [
    cred({
      id: 'c1',
      name: 'Medical certificate',
      type: 'Medical',
      number: 'M-1',
      issueDate: '2026-02-12',
      expirationDate: '2031-02-12',
      issuer: 'USCG',
      warnDays: 180,
      photoPath: 'u/c1.jpg',
    }),
    cred({
      id: 'c2',
      name: 'TWIC',
      type: 'ID card',
      number: '',
      issueDate: '',
      expirationDate: '',
      issuer: '',
      warnDays: null,
    }),
  ];
  const trips = [
    trip({
      vessel: 'Ocean Star',
      days: 10,
      startDate: '2026-10-05',
      endDate: '2026-10-14',
      role: 'Observer',
      notes: 'Wind farm',
    }),
    trip({ vessel: 'Atlantic Prince', days: 2, year: 2025, role: 'Deckhand' }),
  ];
  const text = buildBackup({
    name: ' Pat Doe ',
    credentials: creds,
    trips,
    photos: { c1: 'AAAA', gone: 'BBBB' },
    exportedAt: '2026-12-10T00:00:00Z',
  });
  const b = parseBackup(text);
  assert.equal(b.profileName, 'Pat Doe');
  assert.deepEqual(b.skipped, []);
  assert.equal(b.photosSkipped, 0);
  assert.deepEqual(
    b.credentials.map((c) => c.input),
    creds.map(({ id, photoPath, createdAt, ...input }) => input),
  );
  assert.deepEqual(
    b.credentials.map((c) => c.photoBase64),
    ['AAAA', null],
  );
  assert.deepEqual(
    b.trips,
    trips.map(({ id, createdAt, ...input }) => input),
  );
  // importing it into the same account finds every record already there
  assert.deepEqual(
    b.credentials.map((c) => credentialMatchKey(c.input)),
    creds.map(credentialMatchKey),
  );
  assert.deepEqual(b.trips.map(tripMatchKey), trips.map(tripMatchKey));
  // photos only for credentials in the file
  assert.deepEqual(Object.keys(JSON.parse(text).photos), ['c1']);
});

test('isJpeg checks the file start', () => {
  assert.equal(isJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0])), true);
  assert.equal(isJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0])), false);
});

test('Caution lists expired and expiring-soon credentials, soonest first, each by its own window', () => {
  const today = '2026-12-10';
  const list = cautionList(
    [
      cred({ name: 'Radar Observer (Unlimited)', expirationDate: '2027-03-17', warnDays: 120 }), // 97 days, 120-day window
      cred({ name: 'Medical certificate', expirationDate: '2026-12-02' }),
      cred({ name: 'TWIC', expirationDate: '2027-03-17' }), // 97 days, default 90: not yet
      cred({ name: 'Master 200 GRT', expirationDate: '2027-02-01' }), // 53 days, default 90
      cred({ name: 'STCW Basic Training', expirationDate: '2026-10-06' }),
      cred({ name: 'No date', expirationDate: '' }),
      cred({ name: 'Due today', expirationDate: today }),
    ],
    today,
  );
  assert.deepEqual(
    list.map((i) => i.credential.name + ': ' + i.text),
    [
      'STCW Basic Training: expired 65 days ago (Oct 6, 2026)',
      'Medical certificate: expired 8 days ago (Dec 2, 2026)',
      'Due today: expires today (Dec 10, 2026)',
      'Master 200 GRT: expires in 53 days (Feb 1, 2027)',
      'Radar Observer (Unlimited): expires in 97 days (Mar 17, 2027)',
    ],
  );
  assert.deepEqual(cautionList([cred({ expirationDate: '2030-01-01' })], today), []);
});

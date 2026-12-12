// Each mariner sees and changes only their own records and photos (row level security),
// and signed-out visitors get nothing. Runs against a local Supabase; see setup.ts.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  admin,
  anon,
  CHECK_FAILED,
  makeUser,
  PERMISSION_DENIED,
  removeUser,
  type TestUser,
} from './setup';

/**
 * Refused outright (no table access) or given an empty list (row level security). Which one depends on the
 * project: older Supabase projects, and the local copy, grant signed-out visitors table access by default,
 * and newer ones don't. Either way nothing may come back.
 */
function assertNothingRead(r: { data: unknown[] | null; error: { code: string } | null }) {
  if (r.error) assert.equal(r.error.code, PERMISSION_DENIED);
  else assert.deepEqual(r.data, []);
}

let alice: TestUser;
let bob: TestUser;

before(async () => {
  alice = await makeUser('alice');
  bob = await makeUser('bob');
});

after(async () => {
  await removeUser(alice);
  await removeUser(bob);
});

// One sample row per table, as the app saves them (user_id is filled in by the database).
type Sample = {
  row: Record<string, unknown>;
  change: Record<string, string>;
  bobsChange: Record<string, string>;
};
const samples: Record<'credentials' | 'trips', Sample> = {
  credentials: {
    row: { name: 'Merchant Mariner Credential', type: 'License', expiration_date: '2030-01-01' },
    change: { number: 'CHANGED' },
    bobsChange: { number: 'BOB WAS HERE' },
  },
  trips: {
    row: { vessel: 'Ocean Star', days: 6, start_date: '2026-10-05', end_date: '2026-10-10' },
    change: { role: 'CHANGED' },
    bobsChange: { role: 'BOB WAS HERE' },
  },
};

for (const [table, { row, change, bobsChange }] of Object.entries(samples)) {
  describe(table, () => {
    // The first test adds Alice's row and the rest reuse it, so run these in order and together.
    let aliceRowId: string;

    test('a mariner can add, read, change and delete their own', async () => {
      const added = await alice.client.from(table).insert(row).select().single();
      assert.equal(added.error, null);
      assert.equal(added.data.user_id, alice.id, 'the database fills in the owner');
      aliceRowId = added.data.id;

      const read = await alice.client.from(table).select().eq('id', aliceRowId);
      assert.equal(read.data?.length, 1);

      const changed = await alice.client.from(table).update(change).eq('id', aliceRowId).select();
      assert.equal(changed.data?.length, 1);

      const temp = await alice.client.from(table).insert(row).select().single();
      assert.equal(temp.error, null);
      const deleted = await alice.client.from(table).delete().eq('id', temp.data.id).select();
      assert.equal(deleted.data?.length, 1);
    });

    test('another mariner sees none of them', async () => {
      const byId = await bob.client.from(table).select().eq('id', aliceRowId);
      assert.equal(byId.error, null);
      assert.deepEqual(byId.data, []);

      const all = await bob.client.from(table).select('user_id');
      assert.ok(all.data!.every((r) => r.user_id === bob.id));
    });

    test('another mariner can’t change or delete them', async () => {
      const changed = await bob.client.from(table).update(bobsChange).eq('id', aliceRowId).select();
      assert.deepEqual(changed.data, []);
      const deleted = await bob.client.from(table).delete().eq('id', aliceRowId).select();
      assert.deepEqual(deleted.data, []);

      const still = await admin.from(table).select().eq('id', aliceRowId).single();
      assert.ok(still.data, 'the row is still there');
      for (const [k, v] of Object.entries(bobsChange)) assert.notEqual(still.data[k], v);
    });

    test('another mariner can’t add a record in their name, or take one over', async () => {
      const planted = await bob.client.from(table).insert({ ...row, user_id: alice.id });
      assert.equal(planted.error?.code, PERMISSION_DENIED);

      const ownRow = await bob.client.from(table).insert(row).select().single();
      assert.equal(ownRow.error, null);
      const moved = await bob.client
        .from(table)
        .update({ user_id: alice.id })
        .eq('id', ownRow.data.id);
      assert.equal(moved.error?.code, PERMISSION_DENIED);
    });

    test('a signed-out visitor can’t read or add any', async () => {
      assertNothingRead(await anon().from(table).select());
      const added = await anon().from(table).insert(row);
      assert.equal(added.error?.code, PERMISSION_DENIED);
    });
  });
}

describe('profiles', () => {
  test('a mariner can set their own name, and only theirs', async () => {
    const own = await alice.client.from('profiles').upsert({ id: alice.id, name: 'Alice' });
    assert.equal(own.error, null);

    const other = await bob.client.from('profiles').upsert({ id: alice.id, name: 'Not Alice' });
    assert.equal(other.error?.code, PERMISSION_DENIED);

    const seen = await bob.client.from('profiles').select().eq('id', alice.id);
    assert.deepEqual(seen.data, []);

    const name = await admin.from('profiles').select('name').eq('id', alice.id).single();
    assert.equal(name.data?.name, 'Alice');
  });

  test('a signed-out visitor can’t read any', async () => {
    assertNothingRead(await anon().from('profiles').select());
  });
});

describe('database rules', () => {
  test('an expiration date before the issue date is refused', async () => {
    const r = await alice.client
      .from('credentials')
      .insert({ name: 'Backwards', issue_date: '2026-05-01', expiration_date: '2026-01-01' });
    assert.equal(r.error?.code, CHECK_FAILED);
  });

  test('a trip of 0 days, or ending before it starts, is refused', async () => {
    const zero = await alice.client.from('trips').insert({ vessel: 'Ocean Star', days: 0 });
    assert.equal(zero.error?.code, CHECK_FAILED);
    const backwards = await alice.client
      .from('trips')
      .insert({ vessel: 'Ocean Star', days: 3, start_date: '2026-10-10', end_date: '2026-10-05' });
    assert.equal(backwards.error?.code, CHECK_FAILED);
  });
});

describe('credential photos', () => {
  // A tiny stand-in for a photo; storage checks the declared type, not the picture.
  const photo = new Uint8Array([
    0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 0xff, 0xd9,
  ]);
  const upload = { contentType: 'image/jpeg' };
  let alicePath: string;

  before(async () => {
    alicePath = `${alice.id}/credential-1.jpg`;
    const r = await alice.client.storage.from('credential-photos').upload(alicePath, photo, upload);
    assert.equal(r.error, null, 'Alice can upload to her own folder');
  });

  test('a mariner can open their own photo', async () => {
    const r = await alice.client.storage.from('credential-photos').download(alicePath);
    assert.equal(r.error, null);
    const link = await alice.client.storage
      .from('credential-photos')
      .createSignedUrl(alicePath, 60);
    assert.equal(link.error, null);
  });

  test('another mariner can’t open, list or link to it', async () => {
    const bucket = bob.client.storage.from('credential-photos');
    assert.ok((await bucket.download(alicePath)).error);
    assert.ok((await bucket.createSignedUrl(alicePath, 60)).error);
    const listed = await bucket.list(alice.id);
    assert.deepEqual(listed.data ?? [], []);
  });

  test('another mariner can’t replace, delete or add to it', async () => {
    const bucket = bob.client.storage.from('credential-photos');
    const replaced = await bucket.upload(alicePath, photo, { ...upload, upsert: true });
    assert.ok(replaced.error, 'replace refused');
    const added = await bucket.upload(`${alice.id}/planted.jpg`, photo, upload);
    assert.ok(added.error, 'adding to her folder refused');
    await bucket.remove([alicePath]);

    const still = await admin.storage.from('credential-photos').list(alice.id);
    assert.deepEqual(
      still.data?.map((f) => f.name),
      ['credential-1.jpg'],
      'her photo is still there and nothing was added',
    );
  });

  test('a signed-out visitor can’t open or add photos', async () => {
    const bucket = anon().storage.from('credential-photos');
    assert.ok((await bucket.download(alicePath)).error);
    assert.ok((await bucket.upload(`${alice.id}/anon.jpg`, photo, upload)).error);
  });
});

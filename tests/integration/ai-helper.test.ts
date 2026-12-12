// The AI helpers' daily limit (use_ai_helper) and the ai-helper Edge Function's checks.
// Every request here is turned away before the function would call Claude, so no test reaches Anthropic.
// The local function gets AI_DAILY_LIMIT=2 and a placeholder key from supabase/config.jsonc.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  admin,
  anon,
  local,
  makeUser,
  PERMISSION_DENIED,
  removeUser,
  type TestUser,
} from './setup';

const LIMIT = 2; // matches AI_DAILY_LIMIT in supabase/config.jsonc

let alice: TestUser;
let bob: TestUser;
let carol: TestUser;

before(async () => {
  [alice, bob, carol] = await Promise.all([makeUser('alice'), makeUser('bob'), makeUser('carol')]);
});

after(async () => {
  await Promise.all([removeUser(alice), removeUser(bob), removeUser(carol)]);
});

const useOne = (u: TestUser) => u.client.rpc('use_ai_helper', { daily_limit: LIMIT });

describe('daily limit (use_ai_helper)', () => {
  test('each use counts, and once the limit is reached nothing more is counted', async () => {
    assert.equal((await useOne(alice)).data, 1);
    assert.equal((await useOne(alice)).data, 0);
    assert.equal((await useOne(alice)).data, -1);
    assert.equal((await useOne(alice)).data, -1);

    const usage = await alice.client.from('ai_usage').select('uses');
    assert.deepEqual(usage.data, [{ uses: LIMIT }]);
  });

  test('one mariner’s uses don’t count against another’s', async () => {
    assert.equal((await useOne(bob)).data, 1);
    const seen = await bob.client.from('ai_usage').select('user_id');
    assert.deepEqual(
      seen.data?.map((r) => r.user_id),
      [bob.id],
      'Bob sees only his own count',
    );
  });

  test('nobody can reset or change their count directly', async () => {
    // Refused outright, or allowed to touch no rows (row level security has no update or delete rule).
    const reset = await alice.client
      .from('ai_usage')
      .update({ uses: 0 })
      .eq('user_id', alice.id)
      .select();
    assert.ok(reset.error?.code === PERMISSION_DENIED || reset.data?.length === 0, 'reset refused');
    const erased = await alice.client.from('ai_usage').delete().eq('user_id', alice.id).select();
    assert.ok(
      erased.error?.code === PERMISSION_DENIED || erased.data?.length === 0,
      'erase refused',
    );
    const planted = await alice.client
      .from('ai_usage')
      .insert({ user_id: alice.id, day: '2099-01-01', uses: 0 });
    assert.equal(planted.error?.code, PERMISSION_DENIED);

    const usage = await admin.from('ai_usage').select('uses').eq('user_id', alice.id).single();
    assert.equal(usage.data?.uses, LIMIT);
  });

  test('a signed-out visitor can’t use it', async () => {
    const r = await anon().rpc('use_ai_helper', { daily_limit: LIMIT });
    assert.equal(r.error?.code, PERMISSION_DENIED);
  });

  test('a signed-out visitor can’t see anyone’s counts', async () => {
    const r = await anon().from('ai_usage').select();
    if (r.error) assert.equal(r.error.code, PERMISSION_DENIED);
    else assert.deepEqual(r.data, []);
  });
});

describe('ai-helper function', () => {
  const callFunction = (body: unknown, token?: string, method = 'POST') =>
    fetch(`${local.url}/functions/v1/ai-helper`, {
      method,
      headers: {
        apikey: local.publishableKey,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: method === 'POST' ? JSON.stringify(body) : undefined,
    });
  const trip = { kind: 'trip', text: '6 days on the Ocean Star as deckhand, Oct 5 to Oct 10' };

  test('turns away a request without a sign-in, or with a fake one', async () => {
    const none = await callFunction(trip);
    assert.equal(none.status, 401);
    await none.body?.cancel();
    const fake = await callFunction(trip, 'not-a-real-token');
    assert.equal(fake.status, 401);
    await fake.body?.cancel();
  });

  test('turns away anything but POST', async () => {
    const r = await callFunction(undefined, carol.token, 'GET');
    assert.equal(r.status, 405);
    await r.body?.cancel();
  });

  test('turns away requests it can’t use', async () => {
    for (const body of [
      { kind: 'something-else' },
      { kind: 'trip', text: '   ' },
      { kind: 'trip', text: 'x'.repeat(5000) },
      { kind: 'credential', imageBase64: 'not base64!' },
    ]) {
      const r = await callFunction(body, carol.token);
      assert.equal(r.status, 400, JSON.stringify(body).slice(0, 60));
      await r.body?.cancel();
    }
  });

  test('stops at the daily limit, before asking Claude', async () => {
    // Put Carol far past any limit first, so this request is refused whatever limit the function is using
    // and can never go on to Claude.
    const today = new Date().toISOString().slice(0, 10); // UTC, as use_ai_helper counts
    const used = await admin.from('ai_usage').upsert({ user_id: carol.id, day: today, uses: 1000 });
    assert.equal(used.error, null);

    const r = await callFunction(trip, carol.token);
    assert.equal(r.status, 429);
    const body = await r.json();
    assert.equal(body.error, 'limit');
    assert.equal(
      body.limit,
      LIMIT,
      'the function uses AI_DAILY_LIMIT=2 from supabase/config.jsonc',
    );
  });
});

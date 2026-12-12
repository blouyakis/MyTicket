// Shared setup for the integration tests: they run against a local Supabase (`npx supabase start`),
// never the live project. Each run makes its own throwaway users and removes them at the end.
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type Local = { url: string; publishableKey: string; secretKey: string };

function readLocal(): Local {
  const env = process.env;
  if (env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY && env.SUPABASE_SECRET_KEY) {
    return {
      url: env.SUPABASE_URL,
      publishableKey: env.SUPABASE_PUBLISHABLE_KEY,
      secretKey: env.SUPABASE_SECRET_KEY,
    };
  }
  let out: string;
  try {
    out = execSync('npx supabase status -o json', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    throw new Error(
      'Local Supabase isn’t running. Start it with `npx supabase start`, then run the tests again.',
    );
  }
  const s = JSON.parse(out.slice(out.indexOf('{')));
  return {
    url: s.API_URL,
    publishableKey: s.PUBLISHABLE_KEY ?? s.ANON_KEY,
    secretKey: s.SECRET_KEY ?? s.SERVICE_ROLE_KEY,
  };
}

export const local = readLocal();

if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(local.url)) {
  throw new Error(`Integration tests only run against a local Supabase, not ${local.url}.`);
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

/** Signed out, like a visitor who hasn't logged in. */
export const anon = (): SupabaseClient => createClient(local.url, local.publishableKey, noSession);

/** Bypasses row level security. Only for setting up and cleaning up, never for the checks themselves. */
export const admin = createClient(local.url, local.secretKey, noSession);

export type TestUser = { id: string; email: string; client: SupabaseClient; token: string };

/** Makes a confirmed account and signs it in, the same way the app does. */
export async function makeUser(label: string): Promise<TestUser> {
  const email = `${label}-${randomUUID()}@myticket.test`;
  const password = `pw-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) throw new Error(`Couldn't make test user ${label}: ${error?.message}`);
  const client = anon();
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error || !signIn.data.session)
    throw new Error(`Couldn't sign in ${label}: ${signIn.error?.message}`);
  return { id: data.user.id, email, client, token: signIn.data.session.access_token };
}

/** Deletes a test user, their photos, and (through on delete cascade) their rows. */
export async function removeUser(user: TestUser | undefined): Promise<void> {
  if (!user) return;
  const bucket = admin.storage.from('credential-photos');
  const { data: files } = await bucket.list(user.id);
  if (files?.length) await bucket.remove(files.map((f) => `${user.id}/${f.name}`));
  await admin.auth.admin.deleteUser(user.id);
}

/** Postgres refused: no table access, or row level security's `with check` failed. */
export const PERMISSION_DENIED = '42501';
/** Postgres refused: a check constraint failed. */
export const CHECK_FAILED = '23514';

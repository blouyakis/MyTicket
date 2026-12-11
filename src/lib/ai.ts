import { encode } from 'base64-arraybuffer';
import { FunctionsHttpError } from '@supabase/supabase-js';
import {
  cleanCredentialFill,
  cleanTripFill,
  todayStr,
  type CredentialFill,
  type TripFill,
} from './logic';
import { photoBytes } from './photos';
import { supabase, supabaseConfigured } from './supabase';

/*
 * The two AI helpers from the MyTicket artifact. Both go through the ai-helper Edge Function
 * (supabase/functions/ai-helper), which holds the Claude API key and a daily limit per user.
 * They only fill in a form; nothing is saved until the mariner presses Save.
 */

const NOT_SET_UP = 'The AI helper isn’t set up yet. You can still fill this in by hand.';

async function callHelper(body: Record<string, unknown>): Promise<unknown> {
  if (!supabaseConfigured) throw new Error(NOT_SET_UP);
  const { data, error } = await supabase.functions.invoke('ai-helper', {
    body: { ...body, today: todayStr() },
  });
  if (!error) return (data as { fields?: unknown } | null)?.fields ?? null;

  let status = 0;
  let code = '';
  let limit = 0;
  if (error instanceof FunctionsHttpError) {
    const res = error.context as Response;
    status = res.status;
    try {
      const j = (await res.json()) as { error?: string; limit?: number };
      code = j.error ?? '';
      limit = j.limit ?? 0;
    } catch {
      /* not JSON */
    }
  }
  if (status === 404 || code === 'not_configured') throw new Error(NOT_SET_UP);
  if (status === 401) throw new Error('Sign in again, then try once more.');
  if (status === 429)
    throw new Error(
      `You’ve used the AI helper ${limit ? limit + ' times' : 'as much as you can'} today. It resets tomorrow. You can still fill this in by hand.`,
    );
  if (code === 'busy')
    throw new Error('Claude is busy right now. Try again in a minute, or fill it in by hand.');
  if (status === 400 && code) throw new Error(code);
  if (status) throw new Error('Claude couldn’t answer that one. Try again, or fill it in by hand.');
  throw new Error('MyTicket couldn’t reach the AI helper. Check your connection and try again.');
}

/** Reads a credential photo. Pass a freshly picked photo's base64, or a saved photo's path. */
export async function readCredentialPhoto(
  photo: { base64: string } | { path: string },
): Promise<CredentialFill> {
  let base64: string;
  if ('base64' in photo) {
    base64 = photo.base64;
  } else {
    const bytes = await photoBytes(photo.path);
    if (!bytes)
      throw new Error('The saved photo couldn’t be opened. Check your connection and try again.');
    base64 = encode(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
    );
  }
  return cleanCredentialFill(
    await callHelper({ kind: 'credential', imageBase64: base64, mediaType: 'image/jpeg' }),
  );
}

/** Turns "6 days on the Ocean Star as deckhand, Oct 5 to Oct 10" into a trip log entry to check. */
export async function readTripText(text: string, knownVessels: string[]): Promise<TripFill> {
  return cleanTripFill(
    await callHelper({ kind: 'trip', text, vessels: knownVessels }),
    knownVessels,
  );
}

/* A filled-in trip is handed from the Sea time box to the Log a trip screen through this store, so the
   description and dates don't end up in the web address. It lasts until the app is reloaded. */
const pendingTrips = new Map<string, TripFill>();

export function holdTripFill(fill: TripFill): string {
  const key = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  pendingTrips.set(key, fill);
  return key;
}

export function heldTripFill(key: string | undefined): TripFill | null {
  return key ? (pendingTrips.get(key) ?? null) : null;
}

import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { authStorage } from './authStorage';
import { isRecoveryLink } from './logic';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

/** False until .env.local holds the project's URL and publishable key (see README). Local Supabase (http://127.0.0.1) is allowed for development. */
export const supabaseConfigured =
  (/^https:\/\/.+/.test(url) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(url)) &&
  key.length > 20;

export const PHOTO_BUCKET = 'credential-photos';

/**
 * True when this page was opened from a "reset your password" email link. Read before the client is created,
 * because the client clears the link's details from the address bar as it signs the visitor in.
 */
export const openedFromRecoveryLink =
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  isRecoveryLink(window.location.hash, window.location.search);

export const supabase = createClient(
  supabaseConfigured ? url : 'https://example.supabase.co',
  supabaseConfigured ? key : 'not-configured',
  {
    auth: {
      storage: authStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
    },
  },
);

// Only refresh the session while the app is in the foreground (recommended by Supabase).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

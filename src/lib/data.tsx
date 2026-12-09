import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { CREDENTIAL_TYPES, type Credential, type CredentialInput, type CredentialType, type ParsedBackup, type Trip, type TripInput, credentialMatchKey, inclusiveDays, tripMatchKey } from './logic';
import { deletePhoto, photoPathFor, uploadPhoto, type PreparedPhoto } from './photos';
import { supabase, supabaseConfigured } from './supabase';

/* =====================================================================
   Auth: email and password sign-in through Supabase
   ===================================================================== */

type AuthState = {
  session: Session | null;
  ready: boolean;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<'signed-in' | 'check-email'>;
  resetPassword(email: string): Promise<void>;
  signOut(): Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

function authMessage(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'That email and password don’t match. Try again, or reset your password.';
  if (m.includes('email not confirmed')) return 'Confirm your email first: open the link Supabase sent you, then sign in.';
  if (m.includes('already registered')) return 'That email already has an account. Sign in instead.';
  if (m.includes('password')) return message;
  if (m.includes('fetch') || m.includes('network')) return 'MyTicket couldn’t reach the server. Check your connection and try again.';
  return message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabaseConfigured);

  useEffect(() => {
    if (!supabaseConfigured) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthState>(() => ({
    session,
    ready,
    async signIn(email, password) {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(authMessage(error.message));
    },
    async signUp(email, password) {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
      if (error) throw new Error(authMessage(error.message));
      return data.session ? 'signed-in' : 'check-email';
    },
    async resetPassword(email) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (error) throw new Error(authMessage(error.message));
    },
    async signOut() {
      await supabase.auth.signOut();
    },
  }), [session, ready]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(AuthContext);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}

/* =====================================================================
   Data: credentials, trips and the profile name, kept in sync with Supabase
   ===================================================================== */

type CredentialRow = {
  id: string; name: string; type: string; number: string; issue_date: string | null; expiration_date: string | null;
  issuer: string; warn_days: number | null; photo_path: string | null; created_at: string; updated_at: string;
};
type TripRow = {
  id: string; vessel: string; days: number; start_date: string | null; end_date: string | null; year: number | null;
  role: string; notes: string; created_at: string;
};

export type CredentialWithVersion = Credential & { updatedAt: string };

const toCredential = (r: CredentialRow): CredentialWithVersion => ({
  id: r.id,
  name: r.name,
  type: (CREDENTIAL_TYPES as readonly string[]).includes(r.type) ? (r.type as CredentialType) : 'Other',
  number: r.number ?? '',
  issueDate: r.issue_date ?? '',
  expirationDate: r.expiration_date ?? '',
  issuer: r.issuer ?? '',
  warnDays: r.warn_days,
  photoPath: r.photo_path,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toTrip = (r: TripRow): Trip => ({
  id: r.id,
  vessel: r.vessel,
  days: r.days,
  startDate: r.start_date ?? '',
  endDate: r.end_date ?? '',
  year: r.year,
  role: r.role ?? '',
  notes: r.notes ?? '',
  createdAt: r.created_at,
});

const credentialRow = (c: CredentialInput) => ({
  name: c.name.trim(),
  type: c.type,
  number: c.number.trim(),
  issue_date: c.issueDate || null,
  expiration_date: c.expirationDate || null,
  issuer: c.issuer.trim(),
  warn_days: c.warnDays || null,
});

const tripRow = (t: TripInput) => {
  const range = inclusiveDays(t.startDate, t.endDate);
  const dated = !!(t.startDate || t.endDate);
  return {
    vessel: t.vessel.trim(),
    days: range || Math.round(Number(t.days)),
    start_date: t.startDate || null,
    end_date: t.endDate || null,
    year: dated ? null : t.year || null, // with dates, the year comes from them
    role: t.role.trim(),
    notes: t.notes.trim(),
  };
};

function dbError(error: { message: string } | null, fallback: string): Error {
  if (!error) return new Error(fallback);
  if (/fetch|network/i.test(error.message)) return new Error('That didn’t save because the connection dropped. Try again.');
  return new Error(fallback);
}

/** Photo change on save: undefined = unchanged, null = remove, a photo = new or replacement. */
export type PhotoChange = PreparedPhoto | null | undefined;

type DataState = {
  credentials: CredentialWithVersion[];
  trips: Trip[];
  profileName: string;
  loading: boolean;
  loadError: string;
  refresh(): Promise<void>;
  saveCredential(input: CredentialInput, id: string | null, photo: PhotoChange): Promise<string>;
  deleteCredential(id: string): Promise<void>;
  saveTrip(input: TripInput, id: string | null): Promise<void>;
  deleteTrip(id: string): Promise<void>;
  saveProfileName(name: string): Promise<void>;
  importBackup(backup: ParsedBackup): Promise<ImportResult>;
};

export type ImportResult = { credentials: number; photos: number; photoFailed: number; trips: number; alreadyHere: number; failed: number };

const DataContext = createContext<DataState | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [credentials, setCredentials] = useState<CredentialWithVersion[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [profileName, setProfileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const refresh = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setLoadError('');
    const [c, t, p] = await Promise.all([
      supabase.from('credentials').select('*'),
      supabase.from('trips').select('*'),
      supabase.from('profiles').select('name').eq('id', userId).maybeSingle(),
    ]);
    if (c.error || t.error || p.error) {
      setLoadError('Your records couldn’t be loaded. Check your connection and try again.');
    } else {
      setCredentials((c.data as CredentialRow[]).map(toCredential));
      setTrips((t.data as TripRow[]).map(toTrip));
      setProfileName(p.data?.name ?? '');
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    if (userId) refresh();
    else { setCredentials([]); setTrips([]); setProfileName(''); }
  }, [userId, refresh]);

  const saveCredential = useCallback<DataState['saveCredential']>(async (input, id, photo) => {
    if (!userId) throw new Error('Sign in again to save.');
    const row = credentialRow(input);
    const res = id
      ? await supabase.from('credentials').update(row).eq('id', id).select('*').single()
      : await supabase.from('credentials').insert(row).select('*').single();
    if (res.error || !res.data) throw dbError(res.error, 'The credential didn’t save. Try again.');
    let saved = res.data as CredentialRow;

    if (photo) {
      const path = photoPathFor(userId, saved.id);
      await uploadPhoto(path, photo);
      const up = await supabase.from('credentials').update({ photo_path: path }).eq('id', saved.id).select('*').single();
      if (up.error || !up.data) throw dbError(up.error, 'The photo uploaded but couldn’t be attached. Try again.');
      saved = up.data as CredentialRow;
    } else if (photo === null && saved.photo_path) {
      await deletePhoto(saved.photo_path);
      const up = await supabase.from('credentials').update({ photo_path: null }).eq('id', saved.id).select('*').single();
      if (up.error || !up.data) throw dbError(up.error, 'The photo couldn’t be removed. Try again.');
      saved = up.data as CredentialRow;
    }

    const next = toCredential(saved);
    setCredentials(list => list.filter(c => c.id !== next.id).concat(next));
    return next.id;
  }, [userId]);

  const deleteCredential = useCallback<DataState['deleteCredential']>(async id => {
    const existing = credentials.find(c => c.id === id);
    const { error } = await supabase.from('credentials').delete().eq('id', id);
    if (error) throw dbError(error, 'The credential didn’t delete. Try again.');
    if (existing?.photoPath) await deletePhoto(existing.photoPath).catch(() => undefined);
    setCredentials(list => list.filter(c => c.id !== id));
  }, [credentials]);

  const saveTrip = useCallback<DataState['saveTrip']>(async (input, id) => {
    const row = tripRow(input);
    const res = id
      ? await supabase.from('trips').update(row).eq('id', id).select('*').single()
      : await supabase.from('trips').insert(row).select('*').single();
    if (res.error || !res.data) throw dbError(res.error, 'The trip didn’t save. Try again.');
    const next = toTrip(res.data as TripRow);
    setTrips(list => list.filter(t => t.id !== next.id).concat(next));
  }, []);

  const deleteTrip = useCallback<DataState['deleteTrip']>(async id => {
    const { error } = await supabase.from('trips').delete().eq('id', id);
    if (error) throw dbError(error, 'The trip didn’t delete. Try again.');
    setTrips(list => list.filter(t => t.id !== id));
  }, []);

  const saveProfileName = useCallback<DataState['saveProfileName']>(async name => {
    if (!userId) return;
    const { error } = await supabase.from('profiles').upsert({ id: userId, name: name.trim() });
    if (error) throw dbError(error, 'Your name didn’t save. Try again.');
    setProfileName(name.trim());
  }, [userId]);

  /** Adds a backup's records, skipping any already saved, so importing the same file twice is harmless. */
  const importBackup = useCallback<DataState['importBackup']>(async backup => {
    const result: ImportResult = { credentials: 0, photos: 0, photoFailed: 0, trips: 0, alreadyHere: 0, failed: 0 };
    const haveCreds = new Set(credentials.map(credentialMatchKey));
    const haveTrips = new Set(trips.map(tripMatchKey));
    for (const { input, photoBase64 } of backup.credentials) {
      const key = credentialMatchKey(input);
      if (haveCreds.has(key)) { result.alreadyHere++; continue; }
      let id: string;
      try { id = await saveCredential(input, null, undefined); } catch { result.failed++; continue; }
      haveCreds.add(key);
      result.credentials++;
      if (photoBase64) {
        // attached in a second step, so a failed upload leaves the credential saved without its photo
        try { await saveCredential(input, id, { previewUri: '', base64: photoBase64 }); result.photos++; }
        catch { result.photoFailed++; }
      }
    }
    for (const input of backup.trips) {
      const key = tripMatchKey(input);
      if (haveTrips.has(key)) { result.alreadyHere++; continue; }
      try { await saveTrip(input, null); haveTrips.add(key); result.trips++; } catch { result.failed++; }
    }
    if (backup.profileName && !profileName) await saveProfileName(backup.profileName).catch(() => undefined);
    return result;
  }, [credentials, trips, profileName, saveCredential, saveTrip, saveProfileName]);

  const value = useMemo<DataState>(() => ({
    credentials, trips, profileName, loading, loadError, refresh,
    saveCredential, deleteCredential, saveTrip, deleteTrip, saveProfileName, importBackup,
  }), [credentials, trips, profileName, loading, loadError, refresh, saveCredential, deleteCredential, saveTrip, deleteTrip, saveProfileName, importBackup]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataState {
  const v = useContext(DataContext);
  if (!v) throw new Error('useData must be used inside DataProvider');
  return v;
}

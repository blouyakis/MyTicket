// On iOS and Android, expo-sqlite provides a persistent localStorage for the Supabase session.
import 'expo-sqlite/localStorage/install';

export const authStorage = globalThis.localStorage;

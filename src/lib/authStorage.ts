// On the web, the browser's own localStorage keeps the Supabase session.
// Guarded so a blocked or missing storage (private mode) doesn't crash the app.
type KV = {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
};

const memory = new Map<string, string>();
const fallback: KV = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => {
    memory.set(k, v);
  },
  removeItem: (k) => {
    memory.delete(k);
  },
};

function browserStorage(): KV {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('myticket.test', '1');
      window.localStorage.removeItem('myticket.test');
      return window.localStorage;
    }
  } catch {
    // fall through to memory
  }
  return fallback;
}

export const authStorage: KV = browserStorage();

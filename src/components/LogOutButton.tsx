import { useState } from 'react';
import { confirmAction } from '../lib/confirm';
import { useAuth } from '../lib/data';
import { Button, useToast } from './ui';

/**
 * Logs out of MyTicket on this device after a quick check. Once the session is gone, the sign-in guard in
 * the root layout swaps the app for the sign-in screen, and the app's local copy of the records is cleared.
 */
export function LogOutButton({ small = true }: { small?: boolean }) {
  const { signOut } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function logOut() {
    const ok = await confirmAction(
      'Log out of MyTicket?',
      'Your records stay saved in your account. Sign in again to see them.',
      'Log out',
    );
    if (!ok) return;
    setBusy(true);
    try {
      await signOut();
    } catch {
      toast('MyTicket couldn’t log you out. Close the app and try again.');
      setBusy(false);
    }
  }

  return <Button small={small} variant="line" label="Log out" busy={busy} onPress={logOut} />;
}

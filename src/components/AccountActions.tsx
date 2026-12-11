import { useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '../lib/data';
import { checkPasswordChange, PASSWORD_MIN } from '../lib/logic';
import { LogOutButton } from './LogOutButton';
import { Button, Field, Hint, Input, Row, useToast } from './ui';

/**
 * The buttons in the Account panel: Change password (opens a short form right below) and Log out.
 * The current password is asked for first, so someone holding an unlocked phone can't take over the account.
 */
export function AccountActions() {
  const { changePassword } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function close() {
    setOpen(false);
    setCurrent('');
    setNext('');
    setAgain('');
    setError('');
  }

  async function save() {
    const problem = checkPasswordChange(current, next, again);
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      await changePassword(current, next);
      close();
      toast('Password changed. Use the new one next time you sign in.');
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <View>
      <Row>
        {open ? null : (
          <Button small variant="line" label="Change password" onPress={() => setOpen(true)} />
        )}
        <LogOutButton />
      </Row>
      {open ? (
        <View style={{ marginTop: 16, maxWidth: 440 }}>
          <Field label="Current password">
            <Input
              value={current}
              onChangeText={setCurrent}
              secureTextEntry
              autoComplete="current-password"
              textContentType="password"
              accessibilityLabel="Current password"
            />
          </Field>
          <Field label="New password" hint={'At least ' + PASSWORD_MIN + ' characters.'}>
            <Input
              value={next}
              onChangeText={setNext}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              accessibilityLabel="New password"
            />
          </Field>
          <Field label="New password again">
            <Input
              value={again}
              onChangeText={setAgain}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              accessibilityLabel="New password again"
              onSubmitEditing={save}
            />
          </Field>
          {error ? <Hint error>{error}</Hint> : null}
          <Row style={{ marginTop: 6 }}>
            <Button small label="Save new password" busy={busy} onPress={save} />
            <Button small variant="line" label="Cancel" disabled={busy} onPress={close} />
          </Row>
        </View>
      ) : null}
    </View>
  );
}

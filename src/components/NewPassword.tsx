import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useAuth } from '../lib/data';
import { fonts, usePalette } from '../lib/theme';
import { ChartHeader } from './ChartHeader';
import { Body, Button, Field, Hint, Input, Panel } from './ui';

/** Shown after they open a "reset your password" email link, so the reset actually changes the password. */
export function NewPassword() {
  const p = usePalette();
  const { setNewPassword, skipNewPassword } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    setError('');
    if (password.length < 8) {
      setError('Use a password of at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      await setNewPassword(password);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: p.paper }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ChartHeader />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingTop: 28 }}
      >
        <Panel style={{ width: '100%', maxWidth: 440, alignSelf: 'center' }}>
          <Text
            accessibilityRole="header"
            style={{ fontFamily: fonts.serifItalic, fontSize: 28, color: p.ink, marginBottom: 4 }}
          >
            Choose a new password
          </Text>
          <Body soft style={{ marginBottom: 16 }}>
            You opened a password reset link. Set your new password to finish.
          </Body>
          <Field label="New password" hint="At least 8 characters.">
            <Input
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              accessibilityLabel="New password"
              onSubmitEditing={save}
            />
          </Field>
          {error ? <Hint error>{error}</Hint> : null}
          <View style={{ gap: 10, marginTop: 14 }}>
            <Button label="Save new password" onPress={save} busy={busy} />
            <Button
              variant="line"
              small
              label="Keep my old password"
              disabled={busy}
              onPress={skipNewPassword}
            />
          </View>
        </Panel>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

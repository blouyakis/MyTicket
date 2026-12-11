import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { ChartHeader } from '../components/ChartHeader';
import { Body, Button, Field, Hint, Input, Panel } from '../components/ui';
import { useAuth } from '../lib/data';
import { fonts, usePalette } from '../lib/theme';

export default function SignIn() {
  const p = usePalette();
  const { signIn, signUp, resetPassword } = useAuth();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function submit() {
    setError('');
    setInfo('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter your email address.');
      return;
    }
    if (password.length < 8) {
      setError('Use a password of at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'in') await signIn(email, password);
      else if ((await signUp(email, password)) === 'check-email') {
        setInfo('Check your email for a link to confirm your account, then sign in here.');
        setMode('in');
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  async function reset() {
    setError('');
    setInfo('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter your email address first, then tap “Forgot password?” again.');
      return;
    }
    try {
      await resetPassword(email);
      setInfo('If that email has an account, a reset link is on its way.');
    } catch (e) {
      setError((e as Error).message);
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
            {mode === 'in' ? 'Sign in' : 'Create your account'}
          </Text>
          <Body soft style={{ marginBottom: 16 }}>
            {mode === 'in'
              ? 'Your credentials and sea time follow you to any phone or computer.'
              : 'One account keeps your records on every device.'}
          </Body>
          <Field label="Email">
            <Input
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              accessibilityLabel="Email"
            />
          </Field>
          <Field label="Password" hint={mode === 'up' ? 'At least 8 characters.' : undefined}>
            <Input
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              textContentType={mode === 'in' ? 'password' : 'newPassword'}
              accessibilityLabel="Password"
              onSubmitEditing={submit}
            />
          </Field>
          {error ? <Hint error>{error}</Hint> : null}
          {info ? (
            <Text
              style={{ fontFamily: fonts.bodySemi, fontSize: 14, color: p.magenta, marginTop: 4 }}
            >
              {info}
            </Text>
          ) : null}
          <View style={{ gap: 10, marginTop: 14 }}>
            <Button
              label={mode === 'in' ? 'Sign in' : 'Create account'}
              onPress={submit}
              busy={busy}
            />
            <Button
              variant="line"
              label={mode === 'in' ? 'New here? Create an account' : 'Have an account? Sign in'}
              onPress={() => {
                setMode(mode === 'in' ? 'up' : 'in');
                setError('');
                setInfo('');
              }}
            />
            {mode === 'in' ? (
              <Button variant="line" small label="Forgot password?" onPress={reset} />
            ) : null}
          </View>
        </Panel>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

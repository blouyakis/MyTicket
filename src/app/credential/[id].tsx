import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Text, View } from 'react-native';
import { DownloadIcon } from '../../components/icons';
import { LoadingOrMissing } from '../../components/Missing';
import { Button, Hint, Row, Screen, useToast } from '../../components/ui';
import { useData } from '../../lib/data';
import { deliverFile } from '../../lib/files';
import { credStatus, fmtDate, slug, warnLabel } from '../../lib/logic';
import { closeSheet } from '../../lib/nav';
import { photoBytes, photoUrl } from '../../lib/photos';
import { fonts, statusColor, usePalette } from '../../lib/theme';

export default function CredentialDetail() {
  const p = usePalette();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { credentials, loaded } = useData();
  const cred = credentials.find((c) => c.id === id);
  const [url, setUrl] = useState<string | null>(null);
  const [photoState, setPhotoState] = useState<'none' | 'loading' | 'ready' | 'error'>('none');
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!cred?.photoPath) {
      setUrl(null);
      setPhotoState('none');
      return;
    }
    setPhotoState('loading');
    photoUrl(cred.photoPath, cred.updatedAt).then((u) => {
      if (!alive) return;
      setUrl(u);
      setPhotoState(u ? 'ready' : 'error');
    });
    return () => {
      alive = false;
    };
  }, [cred?.photoPath, cred?.updatedAt]);

  if (!cred)
    return (
      <LoadingOrMissing
        loaded={loaded}
        title="Credential"
        what="credential"
        back="/"
        backLabel="Back to credentials"
      />
    );

  const s = credStatus(cred);
  const facts: [string, string][] = (
    [
      ['Type', cred.type],
      ['Number', cred.number],
      ['Issued', fmtDate(cred.issueDate)],
      ['Expires', fmtDate(cred.expirationDate)],
      ['Issued by', cred.issuer],
      ['Warns', cred.expirationDate ? warnLabel(cred) : ''],
    ] as [string, string][]
  ).filter((f) => f[1]);

  async function sharePhoto() {
    if (!cred?.photoPath) return;
    setSharing(true);
    try {
      const bytes = await photoBytes(cred.photoPath);
      if (!bytes) throw new Error();
      await deliverFile(bytes, slug(cred.name) + '.jpg', 'image/jpeg');
    } catch {
      toast('The photo couldn’t be shared. Check your connection and try again.');
    }
    setSharing(false);
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: cred.name }} />
      <View
        accessibilityRole="summary"
        style={{
          borderLeftWidth: 4,
          borderColor: s.key === 'none' ? p.rule : statusColor(p, s.key),
          backgroundColor: p.card,
          padding: 12,
          marginBottom: 14,
        }}
      >
        <Text
          style={{
            fontFamily: fonts.bodySemi,
            fontSize: 16,
            color: s.key === 'valid' ? p.ink : statusColor(p, s.key),
          }}
        >
          {s.label}
        </Text>
      </View>

      <View style={{ gap: 6, marginBottom: 16 }}>
        {facts.map(([k, v]) => (
          <View key={k} style={{ flexDirection: 'row', gap: 16 }}>
            <Text style={{ width: 84, fontFamily: fonts.body, fontSize: 16, color: p.inkSoft }}>
              {k}
            </Text>
            <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: 16, color: p.ink }}>{v}</Text>
          </View>
        ))}
      </View>

      {photoState === 'loading' ? (
        <ActivityIndicator color={p.magenta} style={{ marginVertical: 20 }} />
      ) : null}
      {photoState === 'error' ? (
        <Hint error>
          The photo couldn’t be loaded. Check your connection and reopen this credential.
        </Hint>
      ) : null}
      {photoState === 'ready' && url ? (
        <View style={{ marginBottom: 16, gap: 8 }}>
          <Image
            source={{ uri: url }}
            accessibilityLabel={'Photo of ' + cred.name}
            resizeMode="contain"
            style={{
              width: '100%',
              aspectRatio: 1.5,
              backgroundColor: p.card,
              borderWidth: 1,
              borderColor: p.rule,
            }}
          />
          <Row>
            <Button
              small
              variant="line"
              icon={DownloadIcon}
              label="Save or share photo"
              busy={sharing}
              onPress={sharePhoto}
            />
          </Row>
        </View>
      ) : null}
      {photoState === 'none' ? <Hint>No photo yet. Choose Edit to add one.</Hint> : null}

      <Row style={{ marginTop: 20, justifyContent: 'flex-end' }}>
        <Button variant="line" label="Close" onPress={() => closeSheet('/')} />
        <Button
          label="Edit"
          onPress={() => router.push({ pathname: '/credential/edit', params: { id: cred.id } })}
        />
      </Row>
    </Screen>
  );
}

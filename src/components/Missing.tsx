import { Stack } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { closeSheet } from '../lib/nav';
import { usePalette } from '../lib/theme';
import { Body, Button, Screen } from './ui';

/** For a sheet opened by id: a spinner while records load, then a plain note if the record isn't there. */
export function LoadingOrMissing({
  loaded,
  title,
  what,
  back,
  backLabel,
}: {
  loaded: boolean;
  title: string;
  what: string;
  back: '/' | '/sea-time';
  backLabel: string;
}) {
  const p = usePalette();
  return (
    <Screen>
      <Stack.Screen options={{ title }} />
      {loaded ? (
        <>
          <Body soft>{`This ${what} isn’t here any more. It may have been deleted.`}</Body>
          <Button
            style={{ marginTop: 14 }}
            variant="line"
            label={backLabel}
            onPress={() => closeSheet(back)}
          />
        </>
      ) : (
        <ActivityIndicator color={p.magenta} style={{ marginVertical: 30 }} />
      )}
    </Screen>
  );
}

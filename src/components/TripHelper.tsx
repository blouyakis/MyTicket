import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { holdTripFill, readTripText } from '../lib/ai';
import { usePalette } from '../lib/theme';
import { SparkleIcon } from './icons';
import { Body, Button, H3, Hint, Input, Panel } from './ui';

/**
 * "Just back from a trip?": the mariner describes a trip in their own words, Claude fills in the
 * Log a trip form, and they check it before saving. Nothing is logged until they press Log trip.
 */
export function TripHelper({ vessels }: { vessels: string[] }) {
  const p = usePalette();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function fill() {
    if (!text.trim()) {
      setProblem('Describe the trip first.');
      return;
    }
    setBusy(true);
    setProblem('');
    try {
      const result = await readTripText(text.trim(), vessels);
      if (!Object.keys(result.fields).length) {
        setProblem(result.warnings[0] ?? 'That doesn’t read like a trip.');
      } else {
        router.push({ pathname: '/trip/edit', params: { fill: holdTripFill(result) } });
        setText('');
      }
    } catch (e) {
      setProblem((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <Panel style={{ marginBottom: 22 }}>
      <H3>Just back from a trip?</H3>
      <Body soft style={{ marginBottom: 10 }}>
        Describe it in your own words. Claude fills in the log entry and you check it before saving.
      </Body>
      <Input
        accessibilityLabel="Describe your trip"
        value={text}
        onChangeText={(t) => {
          setText(t);
          if (problem) setProblem('');
        }}
        multiline
        maxLength={1000}
        placeholder="e.g. 6 days on the Ocean Star as deckhand, Oct 5 to Oct 10"
        error={!!problem}
        style={{ minHeight: 76, textAlignVertical: 'top' }}
      />
      {problem ? <Hint error>{problem}</Hint> : null}
      <View style={{ flexDirection: 'row', marginTop: 12 }}>
        <Button
          variant="line"
          icon={SparkleIcon}
          label={busy ? 'Filling in…' : 'Fill in trip'}
          busy={busy}
          onPress={fill}
          style={{ borderStyle: 'dashed', borderColor: p.magenta }}
        />
      </View>
    </Panel>
  );
}

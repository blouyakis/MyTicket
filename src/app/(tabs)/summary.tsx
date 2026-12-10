import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { LogOutButton } from '../../components/LogOutButton';
import { CopyIcon, DownloadIcon } from '../../components/icons';
import { Body, Button, Field, H3, Input, PageHead, Panel, Row, Screen, useToast } from '../../components/ui';
import { useAuth, useData } from '../../lib/data';
import { buildSummaryText, byExpiration, credStatus, fmtDate, plural, todayStr, vesselTotals, type Credential } from '../../lib/logic';
import { makeSummaryPdf } from '../../lib/pdf';
import { fonts, usePalette } from '../../lib/theme';

export default function SummaryScreen() {
  const p = usePalette();
  const toast = useToast();
  const { session } = useAuth();
  const { credentials, trips, profileName, saveProfileName, loading, refresh } = useData();
  const [name, setName] = useState(profileName);
  const [includePhotos, setIncludePhotos] = useState(true);
  const [pdfBusy, setPdfBusy] = useState(false);

  useEffect(() => { setName(profileName); }, [profileName]);

  const sorted = credentials.slice().sort(byExpiration);
  const current = sorted.filter(c => credStatus(c).key !== 'expired');
  const expired = sorted.filter(c => credStatus(c).key === 'expired');
  const totals = vesselTotals(trips);
  const total = totals.reduce((s, v) => s + v.days, 0);
  const withPhotos = credentials.filter(c => c.photoPath).length;

  async function commitName() {
    if (name.trim() === profileName) return;
    try { await saveProfileName(name); } catch (e) { toast((e as Error).message); }
  }

  async function copy() {
    try {
      await Clipboard.setStringAsync(buildSummaryText(name.trim(), credentials, trips));
      toast('Summary copied. Paste it into a text or email.');
    } catch {
      toast('Copying isn’t allowed here. Use Download PDF instead.');
    }
  }

  async function pdf() {
    setPdfBusy(true);
    try { await makeSummaryPdf({ name: name.trim(), credentials, trips, includePhotos }); }
    catch { toast('The PDF couldn’t be made. Try again, or use Copy summary.'); }
    setPdfBusy(false);
  }

  const credRow = (c: Credential) => (
    <View key={c.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6, borderBottomWidth: 1, borderStyle: 'dotted', borderColor: p.rule }}>
      <View style={{ flex: 1 }}>
        <Body>{c.name}</Body>
        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: p.inkSoft }}>{[c.type, c.number ? 'No. ' + c.number : null].filter(Boolean).join(', ')}</Text>
      </View>
      <Body>{c.expirationDate ? fmtDate(c.expirationDate) : 'No date'}</Body>
    </View>
  );
  const sub = (t: string) => (
    <Text style={{ fontFamily: fonts.serifItalic, fontSize: 20, color: p.ink, marginTop: 18, marginBottom: 6, paddingBottom: 3, borderBottomWidth: 1, borderColor: p.rule }}>{t}</Text>
  );

  return (
    <Screen onRefresh={refresh} refreshing={loading}>
      <PageHead title="Summary" subtitle="One page to show a captain, or send when you apply for work."
        action={(
          <Row>
            <Button label="Download PDF" icon={DownloadIcon} busy={pdfBusy} onPress={pdf} />
            <Button variant="line" label="Copy summary" icon={CopyIcon} onPress={copy} />
          </Row>
        )} />

      {withPhotos ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <Switch value={includePhotos} onValueChange={setIncludePhotos} trackColor={{ true: p.magenta, false: p.rule }}
            accessibilityLabel="Include credential photos in the PDF" />
          <Body>{`Include credential photos in the PDF (${withPhotos})`}</Body>
        </View>
      ) : null}

      <View style={{ maxWidth: 420 }}>
        <Field label="Your name, as it appears on your credentials">
          <Input accessibilityLabel="Your name" value={name} onChangeText={setName} onBlur={commitName} onSubmitEditing={commitName}
            autoComplete="name" textContentType="name" returnKeyType="done" />
        </Field>
      </View>

      <View style={{ backgroundColor: p.card, borderWidth: 1.5, borderColor: p.ink, padding: 6 }}>
        <View style={{ borderWidth: 1, borderColor: p.ink, padding: 18 }}>
          <Text style={{ fontFamily: fonts.serif, fontSize: 26, color: p.ink }}>{name.trim() || 'Mariner'}</Text>
          <Body soft>{'Credentials and sea time as of ' + fmtDate(todayStr())}</Body>
          {sub('Current credentials')}
          {current.length ? current.map(credRow) : <Body soft>None recorded.</Body>}
          {expired.length ? <>{sub('Expired')}{expired.map(credRow)}</> : null}
          {sub('Sea time by vessel')}
          {totals.length ? (
            <>
              {totals.map(v => (
                <View key={v.key} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6, borderBottomWidth: 1, borderStyle: 'dotted', borderColor: p.rule }}>
                  <View style={{ flex: 1 }}>
                    <Body>{v.name}</Body>
                    <Text style={{ fontFamily: fonts.body, fontSize: 13, color: p.inkSoft }}>{plural(v.trips, 'trip')}</Text>
                  </View>
                  <Body>{plural(v.days, 'day')}</Body>
                </View>
              ))}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8 }}>
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: p.ink }}>Total</Text>
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: p.ink }}>{plural(total, 'day')}</Text>
              </View>
            </>
          ) : <Body soft>No trips logged.</Body>}
        </View>
      </View>

      <Panel style={{ marginTop: 28 }}>
        <H3>Account</H3>
        <Body soft style={{ marginBottom: 12 }}>{'Signed in as ' + (session?.user.email ?? '')}</Body>
        <Row><LogOutButton /></Row>
      </Panel>
    </Screen>
  );
}

import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useState, type ReactNode } from 'react';
import { Switch, Text, View } from 'react-native';
import { AccountActions } from '../../components/AccountActions';
import { CopyIcon, DownloadIcon } from '../../components/icons';
import {
  Body,
  Button,
  Field,
  H3,
  Input,
  PageHead,
  Panel,
  Row,
  Screen,
  useToast,
} from '../../components/ui';
import { useAuth, useData, type ImportResult } from '../../lib/data';
import { downloadBackup, saveSummaryText } from '../../lib/backup';
import { confirmAction } from '../../lib/confirm';
import { readPickedText } from '../../lib/files';
import {
  buildSummaryText,
  byExpiration,
  credStatus,
  fmtDate,
  parseBackup,
  plural,
  todayStr,
  vesselTotals,
  type Credential,
} from '../../lib/logic';
import { makeSummaryPdf } from '../../lib/pdf';
import { fonts, usePalette } from '../../lib/theme';

export default function SummaryScreen() {
  const p = usePalette();
  const toast = useToast();
  const { session } = useAuth();
  const {
    credentials,
    trips,
    profileName,
    saveProfileName,
    importBackup,
    clearAllData,
    loading,
    loaded,
    loadError,
    refresh,
  } = useData();
  const [name, setName] = useState(profileName);
  const [includePhotos, setIncludePhotos] = useState(true);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupNote, setBackupNote] = useState('');
  const [clearBusy, setClearBusy] = useState(false);
  const [clearNote, setClearNote] = useState('');
  const [importNote, setImportNote] = useState('');

  useEffect(() => {
    setName(profileName);
  }, [profileName]);

  const sorted = credentials.slice().sort(byExpiration);
  const current = sorted.filter((c) => credStatus(c).key !== 'expired');
  const expired = sorted.filter((c) => credStatus(c).key === 'expired');
  const totals = vesselTotals(trips);
  const total = totals.reduce((s, v) => s + v.days, 0);
  const withPhotos = credentials.filter((c) => c.photoPath).length;

  async function commitName() {
    if (name.trim() === profileName) return;
    try {
      await saveProfileName(name);
    } catch (e) {
      toast((e as Error).message);
    }
  }

  async function copy() {
    try {
      await Clipboard.setStringAsync(buildSummaryText(name.trim(), credentials, trips));
      toast('Summary copied. Paste it into a text or email.');
    } catch {
      toast('Copying isn’t allowed here. Use Download PDF instead.');
    }
  }

  async function saveText() {
    try {
      await saveSummaryText({ name: name.trim(), credentials, trips });
    } catch {
      toast('The text file couldn’t be saved. Try again, or use Copy summary.');
    }
  }

  async function backup() {
    setBackupBusy(true);
    setBackupNote('');
    try {
      const { photosMissing } = await downloadBackup({ name: name.trim(), credentials, trips });
      setBackupNote(
        'Backup saved with ' +
          plural(credentials.length, 'credential') +
          ' and ' +
          plural(trips.length, 'trip') +
          '.' +
          (photosMissing
            ? ' ' +
              plural(photosMissing, 'photo') +
              ' couldn’t be added. Check your connection and download again.'
            : ''),
      );
    } catch {
      setBackupNote('The backup couldn’t be saved. Check your connection and try again.');
    }
    setBackupBusy(false);
  }

  async function clearAll() {
    const photos = credentials.filter((c) => c.photoPath).length;
    const what = [
      plural(credentials.length, 'credential'),
      plural(photos, 'photo'),
      plural(trips.length, 'trip'),
    ].join(', ');
    const ok = await confirmAction(
      'Clear all data?',
      'This deletes ' +
        what +
        ' from your account. It can’t be undone. Download a backup first if you might want them back.',
      'Delete everything',
    );
    if (!ok) return;
    setClearBusy(true);
    setClearNote('');
    setBackupNote('');
    setImportNote('');
    try {
      const r = await clearAllData();
      setClearNote(
        r.photoFailed
          ? 'Your credentials and trips are cleared. Some photo files didn’t delete; press Clear all data again to finish.'
          : 'All your credentials, photos and trips are cleared.',
      );
    } catch (e) {
      setClearNote(
        (e as Error).message || 'Nothing was cleared. Check your connection and try again.',
      );
    }
    setClearBusy(false);
  }

  async function pdf() {
    setPdfBusy(true);
    try {
      await makeSummaryPdf({ name: name.trim(), credentials, trips, includePhotos });
    } catch {
      toast('The PDF couldn’t be made. Try again, or use Copy summary.');
    }
    setPdfBusy(false);
  }

  async function importFile() {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain'],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets?.length) return;
    setImportBusy(true);
    setImportNote('');
    try {
      const backup = parseBackup(await readPickedText(picked.assets[0]));
      const r = await importBackup(backup);
      setImportNote(importSummary(r, backup.skipped, backup.photosSkipped));
    } catch (e) {
      setImportNote((e as Error).message || 'That backup couldn’t be read. Try again.');
    }
    setImportBusy(false);
  }

  const credRow = (c: Credential) => (
    <View
      key={c.id}
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 12,
        paddingVertical: 6,
        borderBottomWidth: 1,
        borderStyle: 'dotted',
        borderColor: p.rule,
      }}
    >
      <View style={{ flex: 1 }}>
        <Body>{c.name}</Body>
        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: p.inkSoft }}>
          {[c.type, c.number ? 'No. ' + c.number : null].filter(Boolean).join(', ')}
        </Text>
      </View>
      <Body>{c.expirationDate ? fmtDate(c.expirationDate) : 'No date'}</Body>
    </View>
  );
  const sub = (t: string) => (
    <Text
      style={{
        fontFamily: fonts.serifItalic,
        fontSize: 20,
        color: p.ink,
        marginTop: 18,
        marginBottom: 6,
        paddingBottom: 3,
        borderBottomWidth: 1,
        borderColor: p.rule,
      }}
    >
      {t}
    </Text>
  );

  return (
    <Screen onRefresh={refresh} refreshing={loading}>
      <PageHead
        title="Summary"
        subtitle="One page to show a captain, or send when you apply for work."
        action={
          <Row>
            <Button label="Download PDF" icon={DownloadIcon} busy={pdfBusy} onPress={pdf} />
            <Button variant="line" label="Copy summary" icon={CopyIcon} onPress={copy} />
            <Button variant="line" label="Save as text file" onPress={saveText} />
          </Row>
        }
      />

      {withPhotos ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <Switch
            value={includePhotos}
            onValueChange={setIncludePhotos}
            trackColor={{ true: p.magenta, false: p.rule }}
            accessibilityLabel="Include credential photos in the PDF"
          />
          <Body>{`Include credential photos in the PDF (${withPhotos})`}</Body>
        </View>
      ) : null}

      <View style={{ maxWidth: 420 }}>
        <Field label="Your name, as it appears on your credentials">
          <Input
            accessibilityLabel="Your name"
            value={name}
            onChangeText={setName}
            onBlur={commitName}
            onSubmitEditing={commitName}
            autoComplete="name"
            textContentType="name"
            returnKeyType="done"
          />
        </Field>
      </View>

      <View style={{ backgroundColor: p.card, borderWidth: 1.5, borderColor: p.ink, padding: 6 }}>
        <View style={{ borderWidth: 1, borderColor: p.ink, padding: 18 }}>
          <Text style={{ fontFamily: fonts.serif, fontSize: 26, color: p.ink }}>
            {name.trim() || 'Mariner'}
          </Text>
          <Body soft>{'Credentials and sea time as of ' + fmtDate(todayStr())}</Body>
          {sub('Current credentials')}
          {current.length ? current.map(credRow) : <Body soft>None recorded.</Body>}
          {expired.length ? (
            <>
              {sub('Expired')}
              {expired.map(credRow)}
            </>
          ) : null}
          {sub('Sea time by vessel')}
          {totals.length ? (
            <>
              {totals.map((v) => (
                <View
                  key={v.key}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    gap: 12,
                    paddingVertical: 6,
                    borderBottomWidth: 1,
                    borderStyle: 'dotted',
                    borderColor: p.rule,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Body>{v.name}</Body>
                    <Text style={{ fontFamily: fonts.body, fontSize: 13, color: p.inkSoft }}>
                      {plural(v.trips, 'trip')}
                    </Text>
                  </View>
                  <Body>{plural(v.days, 'day')}</Body>
                </View>
              ))}
              <View
                style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8 }}
              >
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: p.ink }}>
                  Total
                </Text>
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: p.ink }}>
                  {plural(total, 'day')}
                </Text>
              </View>
            </>
          ) : (
            <Body soft>No trips logged.</Body>
          )}
        </View>
      </View>

      <Panel style={{ marginTop: 28 }}>
        <H3>Your data</H3>
        <DataRow
          title="Backup"
          text="One file with everything, photos included. Keep it somewhere safe, like your email. Restoring adds the backup’s records to what’s here, and skips any already here."
          actions={
            <>
              <Button
                small
                variant="line"
                label="Download backup"
                icon={DownloadIcon}
                busy={backupBusy}
                disabled={!loaded || !!loadError}
                onPress={backup}
              />
              <Button
                small
                variant="line"
                label="Restore from backup"
                busy={importBusy}
                onPress={importFile}
              />
            </>
          }
        >
          {backupNote ? <Body style={{ marginTop: 8 }}>{backupNote}</Body> : null}
          {importNote ? <Body style={{ marginTop: 8 }}>{importNote}</Body> : null}
        </DataRow>
        <DataRow
          last
          title="Clear all data"
          text="Deletes every credential, photo and trip from your account. Download a backup first if you might want them back."
          actions={
            <Button
              small
              variant="danger"
              label="Clear all data"
              busy={clearBusy}
              disabled={!loaded || !!loadError}
              onPress={clearAll}
            />
          }
        >
          {clearNote ? <Body style={{ marginTop: 8 }}>{clearNote}</Body> : null}
        </DataRow>
      </Panel>

      <Panel style={{ marginTop: 16 }}>
        <H3>Account</H3>
        <Body soft style={{ marginBottom: 12 }}>
          {'Signed in as ' + (session?.user.email ?? '')}
        </Body>
        <AccountActions />
      </Panel>
    </Screen>
  );
}

/** One row of the Your data box: what it does on the left, its buttons on the right (below on a phone). */
function DataRow({
  title,
  text,
  actions,
  last,
  children,
}: {
  title: string;
  text: string;
  actions: ReactNode;
  last?: boolean;
  children?: ReactNode;
}) {
  const p = usePalette();
  return (
    <View style={{ paddingVertical: 14, borderBottomWidth: last ? 0 : 1, borderColor: p.rule }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 280 }}>
          <Text style={{ fontFamily: fonts.bodySemi, fontSize: 17, color: p.ink, marginBottom: 4 }}>
            {title}
          </Text>
          <Body soft>{text}</Body>
        </View>
        <Row>{actions}</Row>
      </View>
      {children}
    </View>
  );
}

function importSummary(r: ImportResult, skipped: string[], photosSkipped: number): string {
  const parts: string[] = [];
  if (r.credentials || r.trips) {
    parts.push(
      'Imported ' +
        [
          r.credentials
            ? plural(r.credentials, 'credential') +
              (r.photos ? ' (' + plural(r.photos, 'photo') + ')' : '')
            : '',
          r.trips ? plural(r.trips, 'trip') : '',
        ]
          .filter(Boolean)
          .join(' and ') +
        '.',
    );
  } else {
    parts.push('Nothing new to import.');
  }
  if (r.alreadyHere) parts.push(plural(r.alreadyHere, 'record') + ' already here, so skipped.');
  if (r.failed)
    parts.push(
      plural(r.failed, 'record') +
        ' didn’t save. Check your connection and import again; saved ones won’t repeat.',
    );
  if (r.photoFailed)
    parts.push(plural(r.photoFailed, 'photo') + ' didn’t upload. Add it from the credential.');
  if (photosSkipped)
    parts.push(plural(photosSkipped, 'photo') + ' wasn’t a JPEG, so add it from the credential.');
  if (skipped.length) parts.push('Couldn’t read: ' + skipped.join('; ') + '.');
  return parts.join(' ');
}

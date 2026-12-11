import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { CameraIcon, SparkleIcon } from '../../components/icons';
import { Combo, DateField, Select } from '../../components/pickers';
import { LoadingOrMissing } from '../../components/Missing';
import {
  Banner,
  Body,
  Button,
  DeleteButton,
  Field,
  Hint,
  Input,
  Row,
  Screen,
  useToast,
} from '../../components/ui';
import { readCredentialPhoto } from '../../lib/ai';
import {
  SavedWithoutPhotoError,
  useData,
  type CredentialWithVersion,
  type PhotoChange,
} from '../../lib/data';
import {
  COMMON_CREDENTIALS,
  CREDENTIAL_TYPES,
  WARN_OPTIONS,
  validateCredential,
  type CredentialInput,
  type CredentialType,
} from '../../lib/logic';
import { closeSheet } from '../../lib/nav';
import { photoUrl, pickPhoto } from '../../lib/photos';
import { usePalette } from '../../lib/theme';

export default function EditCredential() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { credentials, loaded } = useData();
  const initial = id ? credentials.find((c) => c.id === id) : undefined;
  // Opened to edit one (say, after a browser refresh) before the records arrive: wait, rather than showing
  // an empty "Add" form that would save a second copy.
  if (id && !initial)
    return (
      <LoadingOrMissing
        loaded={loaded}
        title="Credential"
        what="credential"
        back="/"
        backLabel="Back to credentials"
      />
    );
  return <CredentialForm initial={initial} />;
}

function CredentialForm({ initial }: { initial: CredentialWithVersion | undefined }) {
  const p = usePalette();
  const toast = useToast();
  const { saveCredential, deleteCredential } = useData();
  // Set if a new credential saved but its photo didn't, so Save again updates it instead of adding another.
  const [createdId, setCreatedId] = useState<string | null>(null);

  const [f, setF] = useState<CredentialInput>(() => ({
    name: initial?.name ?? '',
    type: initial?.type ?? 'License',
    number: initial?.number ?? '',
    issueDate: initial?.issueDate ?? '',
    expirationDate: initial?.expirationDate ?? '',
    issuer: initial?.issuer ?? '',
    warnDays: initial?.warnDays ?? null,
  }));
  const [photo, setPhoto] = useState<PhotoChange>(undefined);
  const [preview, setPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  // Fields the AI helper filled in, marked until the mariner changes them.
  const [filled, setFilled] = useState<Set<keyof CredentialInput>>(new Set());
  const [reading, setReading] = useState(false);
  const [readNote, setReadNote] = useState('');

  useEffect(() => {
    if (initial?.photoPath) photoUrl(initial.photoPath, initial.updatedAt).then(setPreview);
  }, []);

  const set =
    <K extends keyof CredentialInput>(k: K) =>
    (v: CredentialInput[K]) => {
      setF((prev) => ({ ...prev, [k]: v }));
      setFilled((prev) => {
        if (!prev.has(k)) return prev;
        const next = new Set(prev);
        next.delete(k);
        return next;
      });
    };

  // The photo to read: one just picked, or the saved one (unless it's being removed).
  const photoToRead = photo
    ? { base64: photo.base64 }
    : photo === undefined && initial?.photoPath
      ? { path: initial.photoPath }
      : null;

  async function fillFromPhoto() {
    if (!photoToRead) return;
    setReading(true);
    setReadNote('');
    try {
      const { fields, note } = await readCredentialPhoto(photoToRead);
      const keys = Object.keys(fields) as (keyof CredentialInput)[];
      setF((prev) => ({ ...prev, ...fields }));
      setFilled(new Set(keys));
      setErrors({});
      setReadNote(note);
      if (keys.length)
        toast(
          'Filled in ' +
            keys.length +
            (keys.length === 1 ? ' field' : ' fields') +
            '. Check them before saving.',
        );
    } catch (e) {
      toast((e as Error).message);
    }
    setReading(false);
  }

  async function choose(source: 'camera' | 'library') {
    setPicking(true);
    try {
      const picked = await pickPhoto(source);
      if (picked) {
        setPhoto(picked);
        setPreview(picked.previewUri);
        setReadNote('');
      }
    } catch (e) {
      toast((e as Error).message || 'That photo couldn’t be opened.');
    }
    setPicking(false);
  }

  async function save() {
    const er = validateCredential(f);
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const savedId = await saveCredential(f, initial?.id ?? createdId, photo);
      toast(initial ? 'Credential saved.' : 'Credential added.');
      if (initial) closeSheet(`/credential/${savedId}`);
      else router.replace(`/credential/${savedId}`);
    } catch (e) {
      if (e instanceof SavedWithoutPhotoError) {
        if (!initial) setCreatedId(e.savedId);
        toast('The details saved, but the photo didn’t. ' + e.message);
      } else {
        toast((e as Error).message);
      }
      setBusy(false);
    }
  }

  async function remove() {
    if (!initial) return;
    setBusy(true);
    try {
      await deleteCredential(initial.id);
      toast('Credential deleted.');
      router.dismissTo('/');
    } catch (e) {
      toast((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: initial ? 'Edit credential' : 'Add a credential' }} />

      <View
        style={{
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: p.rule,
          padding: 14,
          marginBottom: 16,
          alignItems: 'center',
          gap: 10,
        }}
      >
        {preview ? (
          <Image
            source={{ uri: preview }}
            accessibilityLabel={'Photo of ' + (f.name || 'this credential')}
            resizeMode="contain"
            style={{
              width: '100%',
              maxWidth: 420,
              aspectRatio: 1.5,
              borderWidth: 1,
              borderColor: p.rule,
            }}
          />
        ) : (
          <Hint center>
            Add a photo of the credential. Claude can read the details from it for you.
          </Hint>
        )}
        <Row style={{ justifyContent: 'center' }}>
          {Platform.OS !== 'web' ? (
            <Button
              small
              variant="line"
              icon={CameraIcon}
              label="Take photo"
              disabled={picking}
              onPress={() => choose('camera')}
            />
          ) : null}
          <Button
            small
            variant="line"
            icon={Platform.OS === 'web' && !preview ? CameraIcon : undefined}
            label={
              preview
                ? 'Replace from library'
                : Platform.OS === 'web'
                  ? 'Add photo'
                  : 'Choose from library'
            }
            disabled={picking}
            onPress={() => choose('library')}
          />
          {preview ? (
            <Button
              small
              variant="line"
              label="Remove photo"
              onPress={() => {
                setPhoto(null);
                setPreview(null);
                setReadNote('');
              }}
            />
          ) : null}
        </Row>
        {photoToRead ? (
          <View style={{ alignItems: 'center', gap: 4, marginTop: 4 }}>
            <Button
              small
              icon={SparkleIcon}
              label={reading ? 'Reading the photo…' : 'Fill in from photo'}
              busy={reading}
              disabled={picking || busy}
              onPress={fillFromPhoto}
            />
            <Hint>
              Claude reads the photo and fills in the details for you to check. The photo is sent to
              Anthropic to be read.
            </Hint>
          </View>
        ) : null}
      </View>

      {readNote ? (
        <Banner>
          <Body>{readNote}</Body>
        </Banner>
      ) : null}

      <Field filled={filled.has('name')} label="Name" error={errors.name}>
        <Combo
          label="Name"
          value={f.name}
          onChange={set('name')}
          options={COMMON_CREDENTIALS}
          placeholder="e.g. Master 200 GRT"
          error={!!errors.name}
        />
      </Field>
      <Field label="Type" filled={filled.has('type')}>
        <Select
          label="Type"
          value={f.type}
          onChange={(v) => set('type')(v as CredentialType)}
          options={CREDENTIAL_TYPES.map((t) => ({ value: t, label: t }))}
        />
      </Field>
      <Field filled={filled.has('number')} label="Number" optional>
        <Input
          accessibilityLabel="Number"
          value={f.number}
          onChangeText={set('number')}
          autoCorrect={false}
          autoCapitalize="characters"
        />
      </Field>
      <Field filled={filled.has('issueDate')} label="Issue date" optional error={errors.issueDate}>
        <DateField
          label="Issue date"
          value={f.issueDate}
          onChange={set('issueDate')}
          error={!!errors.issueDate}
        />
      </Field>
      <Field
        filled={filled.has('expirationDate')}
        label="Expiration date"
        error={errors.expirationDate}
        hint="Leave blank only if it doesn’t expire."
      >
        <DateField
          label="Expiration date"
          value={f.expirationDate}
          onChange={set('expirationDate')}
          error={!!errors.expirationDate}
        />
      </Field>
      <Field
        label="Warn me"
        hint="When this shows as “expiring soon.” Some credentials, like the MMC, can be renewed up to 8 months early."
      >
        <Select
          label="Warn me"
          value={f.warnDays ? String(f.warnDays) : ''}
          onChange={(v) => set('warnDays')(v ? Number(v) : null)}
          options={WARN_OPTIONS}
        />
      </Field>
      <Field
        filled={filled.has('issuer')}
        label="Issued by"
        optional
        hint="The school or agency, so you know who to call at renewal time."
      >
        <Input
          accessibilityLabel="Issued by"
          value={f.issuer}
          onChangeText={set('issuer')}
          placeholder="e.g. U.S. Coast Guard NMC"
        />
      </Field>

      <Row style={{ marginTop: 10, justifyContent: 'space-between' }}>
        {initial ? <DeleteButton label="Delete" onConfirm={remove} disabled={busy} /> : <View />}
        <Row>
          <Button
            variant="line"
            label="Cancel"
            disabled={busy}
            onPress={() => closeSheet(initial ? `/credential/${initial.id}` : '/')}
          />
          <Button
            label={initial ? 'Save changes' : 'Add credential'}
            busy={busy}
            disabled={picking || reading}
            onPress={save}
          />
        </Row>
      </Row>
    </Screen>
  );
}

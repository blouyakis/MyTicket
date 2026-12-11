import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Combo, DateField, Select } from '../../components/pickers';
import { LoadingOrMissing } from '../../components/Missing';
import {
  Banner,
  Body,
  Button,
  DeleteButton,
  Field,
  Input,
  Row,
  Screen,
  useToast,
} from '../../components/ui';
import { heldTripFill } from '../../lib/ai';
import { useData } from '../../lib/data';
import {
  COMMON_ROLES,
  inclusiveDays,
  parseDate,
  validateTrip,
  vesselTotals,
  type Trip,
  type TripFill,
  type TripInput,
} from '../../lib/logic';
import { closeSheet } from '../../lib/nav';

export default function EditTrip() {
  const { id, fill } = useLocalSearchParams<{ id?: string; fill?: string }>();
  const { trips, loaded } = useData();
  const initial = id ? trips.find((t) => t.id === id) : undefined;
  // Wait for the records before showing the form, so a refresh on this page can't turn an edit into a new trip.
  if (id && !initial)
    return (
      <LoadingOrMissing
        loaded={loaded}
        title="Trip"
        what="trip"
        back="/sea-time"
        backLabel="Back to sea time"
      />
    );
  // A new trip can arrive filled in by the "Just back from a trip?" box on Sea time.
  return <TripForm initial={initial} fill={initial ? null : heldTripFill(fill)} />;
}

function TripForm({ initial, fill }: { initial: Trip | undefined; fill: TripFill | null }) {
  const toast = useToast();
  const { trips, saveTrip, deleteTrip } = useData();
  const vessels = useMemo(() => vesselTotals(trips).map((v) => v.name), [trips]);

  const filledIn = fill?.fields ?? {};
  const [f, setF] = useState<TripInput>(() => ({
    vessel: initial?.vessel ?? filledIn.vessel ?? '',
    days: initial?.days ?? filledIn.days ?? 0,
    startDate: initial?.startDate ?? filledIn.startDate ?? '',
    endDate: initial?.endDate ?? filledIn.endDate ?? '',
    year: initial?.year ?? filledIn.year ?? null,
    role: initial?.role ?? filledIn.role ?? '',
    notes: initial?.notes ?? filledIn.notes ?? '',
  }));
  const [daysText, setDaysText] = useState(
    initial ? String(initial.days) : filledIn.days ? String(filledIn.days) : '',
  );
  // Fields Claude filled in, marked until the mariner changes them.
  const [filled, setFilled] = useState<Set<keyof TripInput>>(
    () => new Set(Object.keys(filledIn) as (keyof TripInput)[]),
  );
  const unmark = (k: keyof TripInput) =>
    setFilled((prev) => {
      if (!prev.has(k)) return prev;
      const next = new Set(prev);
      next.delete(k);
      return next;
    });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  // When both dates are filled in, they decide the day count (first and last day included).
  const range = inclusiveDays(f.startDate, f.endDate);
  // With dates, the year comes from them; without, the mariner can pick one.
  const dateYear = parseDate(f.endDate)
    ? f.endDate.slice(0, 4)
    : parseDate(f.startDate)
      ? f.startDate.slice(0, 4)
      : '';
  const thisYear = new Date().getFullYear();
  const yearOptions = [
    { value: '', label: 'Not sure' },
    ...Array.from({ length: 21 }, (_, i) => String(thisYear - i)).map((y) => ({
      value: y,
      label: y,
    })),
  ];
  if (f.year && !yearOptions.some((o) => o.value === String(f.year)))
    yearOptions.push({ value: String(f.year), label: String(f.year) });

  const set =
    <K extends keyof TripInput>(k: K) =>
    (v: TripInput[K]) => {
      setF((prev) => ({ ...prev, [k]: v }));
      unmark(k);
      if (k === 'startDate' || k === 'endDate') unmark('days'); // the count now comes from the mariner's dates
    };
  const input = (): TripInput => ({
    ...f,
    days: range || Number(daysText) || 0,
    year: dateYear ? null : f.year,
  });

  async function save() {
    const data = input();
    const er = validateTrip(data);
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await saveTrip(data, initial?.id ?? null);
      toast(initial ? 'Trip saved.' : 'Trip logged.');
      closeSheet('/sea-time');
    } catch (e) {
      toast((e as Error).message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!initial) return;
    setBusy(true);
    try {
      await deleteTrip(initial.id);
      toast('Trip deleted.');
      closeSheet('/sea-time');
    } catch (e) {
      toast((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: initial ? 'Edit trip' : 'Log a trip' }} />
      {fill ? (
        <Banner title="Check before saving">
          <Body>
            Claude filled in the marked fields from your description. Nothing is logged until you
            press Log trip.
          </Body>
          {fill.warnings.map((w) => (
            <Body key={w} style={{ marginTop: 6 }}>
              {w}
            </Body>
          ))}
        </Banner>
      ) : null}
      <Field
        filled={filled.has('vessel')}
        label="Vessel"
        error={errors.vessel}
        hint={
          vessels.length
            ? 'Pick a vessel you’ve logged before so its days add up together.'
            : undefined
        }
      >
        <Combo
          label="Vessel"
          value={f.vessel}
          onChange={set('vessel')}
          options={vessels}
          error={!!errors.vessel}
        />
      </Field>
      <Field filled={filled.has('startDate')} label="Start date" optional error={errors.startDate}>
        <DateField
          label="Start date"
          value={f.startDate}
          onChange={set('startDate')}
          error={!!errors.startDate}
        />
      </Field>
      <Field filled={filled.has('endDate')} label="End date" optional error={errors.endDate}>
        <DateField
          label="End date"
          value={f.endDate}
          onChange={set('endDate')}
          error={!!errors.endDate}
        />
      </Field>
      <Field
        filled={filled.has('year')}
        label="Year"
        optional
        hint={
          dateYear
            ? 'Taken from your dates.'
            : 'No exact dates? Pick the year so the trip counts in that year.'
        }
      >
        <Select
          label="Year"
          value={dateYear || (f.year ? String(f.year) : '')}
          disabled={!!dateYear}
          onChange={(v) => set('year')(v ? Number(v) : null)}
          options={yearOptions}
        />
      </Field>
      <Field
        filled={filled.has('days')}
        label="Days aboard"
        error={errors.days}
        hint={
          range
            ? 'Counted from your dates, including the first and last day.'
            : 'Required, even if you don’t have the dates.'
        }
      >
        <Input
          accessibilityLabel="Days aboard"
          keyboardType="number-pad"
          locked={!!range}
          value={range ? String(range) : daysText}
          onChangeText={(t) => {
            setDaysText(t.replace(/[^0-9]/g, ''));
            unmark('days');
          }}
          error={!!errors.days}
        />
      </Field>
      <Field filled={filled.has('role')} label="Role" optional>
        <Combo label="Role" value={f.role} onChange={set('role')} options={COMMON_ROLES} />
      </Field>
      <Field
        filled={filled.has('notes')}
        label="Notes"
        optional
        hint="Owner, route, hours per day, anything you’ll want at sign-off."
      >
        <Input
          accessibilityLabel="Notes"
          value={f.notes}
          onChangeText={set('notes')}
          multiline
          style={{ minHeight: 76, textAlignVertical: 'top' }}
        />
      </Field>

      <Row style={{ marginTop: 10, justifyContent: 'space-between' }}>
        {initial ? <DeleteButton label="Delete" onConfirm={remove} disabled={busy} /> : <View />}
        <Row>
          <Button
            variant="line"
            label="Cancel"
            disabled={busy}
            onPress={() => closeSheet('/sea-time')}
          />
          <Button label={initial ? 'Save changes' : 'Log trip'} busy={busy} onPress={save} />
        </Row>
      </Row>
    </Screen>
  );
}

import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { DownloadIcon, PlusIcon } from '../../components/icons';
import { Select } from '../../components/pickers';
import { TripHelper } from '../../components/TripHelper';
import {
  Body,
  Button,
  Empty,
  H3,
  Hint,
  PageHead,
  Panel,
  Row,
  Screen,
  useToast,
} from '../../components/ui';
import { useData } from '../../lib/data';
import {
  plural,
  tripDateText,
  tripDays,
  tripSortKey,
  tripsForYear,
  tripYear,
  tripYears,
  vesselKey,
  vesselTotals,
} from '../../lib/logic';
import { makeSignoffPdf } from '../../lib/pdf';
import { fonts, usePalette } from '../../lib/theme';

export default function SeaTimeScreen() {
  const p = usePalette();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const wide = width >= 760;
  const { trips, profileName, loading, refresh } = useData();
  const [year, setYear] = useState('all');
  const [vessel, setVessel] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const years = useMemo(() => tripYears(trips), [trips]);
  const inYear = tripsForYear(trips, year);
  const totals = vesselTotals(inYear);
  const allVessels = useMemo(() => vesselTotals(trips).map((v) => v.name), [trips]);
  const total = totals.reduce((s, v) => s + v.days, 0);
  const max = totals.length ? totals[0].days : 1;
  const listed = inYear
    .filter((t) => !vessel || vesselKey(t.vessel) === vessel)
    .sort((a, b) => tripSortKey(b).localeCompare(tripSortKey(a)));
  const selectedName = vessel ? (totals.find((v) => v.key === vessel)?.name ?? null) : null;
  const undatedTrips = year !== 'all' ? trips.filter((t) => !tripYear(t)) : [];
  const undatedDays = undatedTrips.reduce((s, t) => s + tripDays(t), 0);

  // Clear filters whose vessel or year no longer has any trips.
  useEffect(() => {
    if (vessel && !totals.some((v) => v.key === vessel)) setVessel(null);
  }, [trips, year]);
  useEffect(() => {
    if (year !== 'all' && !years.includes(year)) setYear('all');
  }, [years, year]);

  async function signoff() {
    if (!selectedName) return;
    setPdfBusy(true);
    try {
      const period =
        year === 'all'
          ? 'All logged trips'
          : 'Trips in ' + year + (undatedTrips.length ? ' (and trips without a date or year)' : '');
      await makeSignoffPdf({ name: profileName, vesselName: selectedName, trips: listed, period });
    } catch {
      toast('The sign-off sheet couldn’t be made. Try again.');
    }
    setPdfBusy(false);
  }

  const add = () => router.push('/trip/edit');

  const totalsPanel = (
    <Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <H3 style={{ flex: 1, marginBottom: 0 }}>Days by vessel</H3>
        {years.length ? (
          <View style={{ minWidth: 140 }}>
            <Select
              label="Year"
              value={year}
              onChange={setYear}
              options={[
                { value: 'all', label: 'All years' },
                ...years.map((y) => ({ value: y, label: y })),
              ]}
            />
          </View>
        ) : null}
      </View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'baseline',
          gap: 10,
          flexWrap: 'wrap',
          marginBottom: 10,
        }}
      >
        <Text style={{ fontFamily: fonts.serif, fontSize: 44, lineHeight: 48, color: p.ink }}>
          {total}
        </Text>
        <Body>
          {(total === 1 ? 'sea day' : 'sea days') +
            ' on ' +
            plural(totals.length, 'vessel') +
            (year === 'all' ? '' : ' in ' + year)}
        </Body>
      </View>
      {undatedTrips.length ? (
        <View
          accessibilityRole="text"
          style={{
            borderLeftWidth: 3,
            borderColor: p.magenta,
            paddingLeft: 10,
            paddingVertical: 4,
            marginBottom: 12,
          }}
        >
          <Text style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: p.inkSoft }}>
            {`Includes ${plural(undatedTrips.length, 'trip')} without a date or year (${plural(undatedDays, 'day')}). These appear under every year, because MyTicket can’t tell which year they belong to. Add a year to a trip to count it in its year only.`}
          </Text>
        </View>
      ) : null}
      {totals.length === 0 ? (
        <Hint>{trips.length ? 'No trips in ' + year + '.' : 'Your vessels will appear here.'}</Hint>
      ) : (
        <View style={{ gap: 4 }}>
          {totals.map((v) => {
            const on = vessel === v.key;
            return (
              <Pressable
                key={v.key}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${v.name}, ${plural(v.days, 'day')}`}
                onPress={() => setVessel(on ? null : v.key)}
                style={{
                  borderWidth: 1.5,
                  borderColor: on ? p.magenta : 'transparent',
                  backgroundColor: on ? p.paper : 'transparent',
                  borderRadius: 4,
                  padding: 8,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                  <Text
                    style={{
                      flexShrink: 1,
                      fontFamily: fonts.serifItalic,
                      fontSize: 19,
                      color: p.ink,
                    }}
                  >
                    {v.name}
                  </Text>
                  <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: p.ink }}>
                    {plural(v.days, 'day')}
                  </Text>
                </View>
                <View style={{ height: 6, backgroundColor: p.water, marginTop: 5 }}>
                  <View
                    style={{
                      height: 6,
                      width: `${Math.max(3, Math.round((v.days / max) * 100))}%`,
                      backgroundColor: p.blue,
                    }}
                  />
                </View>
              </Pressable>
            );
          })}
          <Hint>Tap a vessel to see only its trips and make a sign-off sheet for its owner.</Hint>
        </View>
      )}
    </Panel>
  );

  const tripList = (
    <View>
      <H3>{selectedName ? 'Trips on the ' + selectedName : 'Trip log'}</H3>
      {vessel ? (
        <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <Body soft>{'Showing ' + plural(listed.length, 'trip')}</Body>
          <Row>
            <Button
              small
              icon={DownloadIcon}
              label="Sign-off sheet"
              busy={pdfBusy}
              disabled={!listed.length}
              onPress={signoff}
            />
            <Button small variant="line" label="Show all vessels" onPress={() => setVessel(null)} />
          </Row>
        </Row>
      ) : null}
      {listed.length === 0 ? (
        <Empty
          text={
            trips.length ? 'No trips match.' : 'No trips logged yet. Log each trip when it ends.'
          }
        >
          <Button label="Log a trip" icon={PlusIcon} onPress={add} />
        </Empty>
      ) : (
        <View style={{ borderTopWidth: 1.5, borderColor: p.ink }}>
          {listed.map((t) => (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={`${t.vessel}, ${tripDateText(t)}, ${plural(tripDays(t), 'day')}`}
              onPress={() => router.push({ pathname: '/trip/edit', params: { id: t.id } })}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 12,
                paddingLeft: 14,
                paddingRight: 6,
                borderBottomWidth: 1,
                borderColor: p.rule,
                backgroundColor: pressed ? p.card : 'transparent',
              })}
            >
              <View
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 10,
                  bottom: 10,
                  width: 4,
                  backgroundColor: p.blue,
                }}
              />
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={{ fontFamily: fonts.serifItalic, fontSize: 19, color: p.ink }}
                >
                  {t.vessel}
                </Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 14, color: p.inkSoft }}>
                  {[tripDateText(t), t.role || null].filter(Boolean).join(', ')}
                </Text>
              </View>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: p.ink }}>
                {plural(tripDays(t), 'day')}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );

  return (
    <Screen onRefresh={refresh} refreshing={loading}>
      <PageHead
        title="Sea time"
        subtitle="Log each trip when it ends. Totals add up by vessel, ready for sign-off."
        action={<Button label="Log a trip" icon={PlusIcon} onPress={add} />}
      />
      {trips.length === 0 && !loading ? (
        <>
          <TripHelper vessels={allVessels} />
          <Empty text="No trips logged yet. Log each trip when it ends and MyTicket adds up your days on each vessel, so you know what each owner needs to sign off.">
            <Button label="Log your first trip" icon={PlusIcon} onPress={add} />
          </Empty>
        </>
      ) : (
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 22, alignItems: 'flex-start' }}>
          <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%' }}>
            <TripHelper vessels={allVessels} />
            {totalsPanel}
          </View>
          <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%' }}>
            {tripList}
          </View>
        </View>
      )}
    </Screen>
  );
}

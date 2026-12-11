import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { CameraIcon, PlusIcon } from '../../components/icons';
import { Banner, Body, Button, Empty, PageHead, Pill, Screen } from '../../components/ui';
import { useData } from '../../lib/data';
import {
  CREDENTIAL_TYPES,
  byExpiration,
  cautionList,
  credStatus,
  fmtDate,
  SOON_DAYS,
} from '../../lib/logic';
import { fonts, statusColor, usePalette } from '../../lib/theme';

export default function CredentialsScreen() {
  const p = usePalette();
  const { credentials, loading, loadError, refresh } = useData();
  const [filter, setFilter] = useState('All');

  const sorted = useMemo(() => credentials.slice().sort(byExpiration), [credentials]);
  const typesHeld = CREDENTIAL_TYPES.filter((t) => credentials.some((c) => c.type === t));
  const shown = filter === 'All' ? sorted : sorted.filter((c) => c.type === filter);
  const attention = useMemo(() => cautionList(credentials), [credentials]);

  // If the last credential of the filtered type is deleted, fall back to All so the list never sits empty.
  useEffect(() => {
    if (filter !== 'All' && !typesHeld.includes(filter as (typeof CREDENTIAL_TYPES)[number]))
      setFilter('All');
  }, [credentials, filter]);

  const add = () => router.push('/credential/edit');

  return (
    <Screen onRefresh={refresh} refreshing={loading}>
      <PageHead
        title="Credentials"
        subtitle={
          credentials.length
            ? `Soonest expiration first. Each one warns you ${SOON_DAYS} days ahead unless you set a different window.`
            : 'Licenses, endorsements, certificates and cards.'
        }
        action={<Button label="Add credential" icon={PlusIcon} onPress={add} />}
      />

      {loadError ? (
        <Banner tone="ink">
          <Body style={{ marginBottom: 8 }}>{loadError}</Body>
          <Button small label="Try again" onPress={refresh} />
        </Banner>
      ) : null}

      {attention.length ? (
        <Banner title="Caution">
          {attention.map(({ credential: c, text }) => (
            <Pressable
              key={c.id}
              accessibilityRole="link"
              onPress={() => router.push(`/credential/${c.id}`)}
              style={{ paddingVertical: 3 }}
            >
              <Text style={{ fontFamily: fonts.body, fontSize: 16, color: p.ink }}>
                <Text style={{ fontFamily: fonts.bodySemi, textDecorationLine: 'underline' }}>
                  {c.name}
                </Text>
                {': ' + text}
              </Text>
            </Pressable>
          ))}
        </Banner>
      ) : null}

      {credentials.length === 0 && !loading ? (
        <Empty text="Add your license, medical certificate, STCW and anything else you carry. MyTicket keeps them in order by expiration date and warns you here before one runs out.">
          <Button label="Add your first credential" icon={PlusIcon} onPress={add} />
        </Empty>
      ) : (
        <>
          {typesHeld.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 10 }}
            >
              {['All', ...typesHeld].map((t) => {
                const on = filter === t;
                return (
                  <Pressable
                    key={t}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => setFilter(t)}
                    style={{
                      borderWidth: 1.5,
                      borderColor: on ? p.ink : p.rule,
                      backgroundColor: on ? p.ink : 'transparent',
                      borderRadius: 18,
                      paddingHorizontal: 13,
                      paddingVertical: 6,
                      minHeight: 36,
                      justifyContent: 'center',
                    }}
                  >
                    <Text
                      style={{ fontFamily: fonts.body, fontSize: 14, color: on ? p.paper : p.ink }}
                    >
                      {t}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
          <View style={{ borderTopWidth: 1.5, borderColor: p.ink }}>
            {shown.map((c) => {
              const s = credStatus(c);
              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${c.name}, ${s.label}`}
                  onPress={() => router.push(`/credential/${c.id}`)}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 13,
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
                      backgroundColor: s.key === 'none' ? p.rule : statusColor(p, s.key),
                    }}
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          flexShrink: 1,
                          fontFamily: fonts.bodySemi,
                          fontSize: 17,
                          color: p.ink,
                        }}
                      >
                        {c.name}
                      </Text>
                      {c.photoPath ? <CameraIcon color={p.inkSoft} size={16} /> : null}
                    </View>
                    <Text style={{ fontFamily: fonts.body, fontSize: 14, color: p.inkSoft }}>
                      {[c.type, c.number ? 'No. ' + c.number : null].filter(Boolean).join(', ')}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={{ fontFamily: fonts.body, fontSize: 14, color: p.ink }}>
                      {c.expirationDate ? fmtDate(c.expirationDate) : 'No date'}
                    </Text>
                    <Pill status={s.key} label={s.short} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </Screen>
  );
}

import { router, usePathname } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { Platform, Pressable, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { ChartHeader } from '../../components/ChartHeader';
import { SummaryIcon, TicketIcon, WheelIcon } from '../../components/icons';
import { useData } from '../../lib/data';
import { cautionList } from '../../lib/logic';
import { fonts, usePalette } from '../../lib/theme';

/** Screens at least this wide (a computer, a tablet sideways) get the tabs across the top, under the header. */
const WIDE = 760;

const TABS = [
  { name: 'index', href: '/', title: 'Credentials' },
  { name: 'sea-time', href: '/sea-time', title: 'Sea time' },
  { name: 'summary', href: '/summary', title: 'Summary' },
] as const;

// On the web, hold the app to the visible window so only the page content scrolls and the tabs stay put.
// 100dvh is the height a phone browser actually shows, without the part hidden behind its toolbar.
const webFrame =
  Platform.OS === 'web'
    ? ({ height: '100dvh', maxHeight: '100dvh', overflow: 'hidden' } as unknown as ViewStyle)
    : null;

export default function TabsLayout() {
  const p = usePalette();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const { credentials } = useData();
  const attention = cautionList(credentials).length;

  return (
    <View style={[{ flex: 1, backgroundColor: p.paper }, webFrame]}>
      <ChartHeader account />
      {wide ? <TopTabs attention={attention} /> : null}
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: p.paper },
          // Wide screens use the tabs across the top instead.
          tabBarStyle: wide
            ? { display: 'none' }
            : {
                backgroundColor: p.paper,
                borderTopColor: p.ink,
                borderTopWidth: 1.5,
                minHeight: 60,
              },
          tabBarActiveTintColor: p.ink,
          tabBarInactiveTintColor: p.inkSoft,
          tabBarLabelStyle: { fontFamily: fonts.bodySemi, fontSize: 13 },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Credentials',
            tabBarIcon: ({ color }) => (
              <View>
                <TicketIcon color={String(color)} />
                {attention ? (
                  <View
                    accessibilityLabel={attention + ' need attention'}
                    style={{
                      position: 'absolute',
                      top: -5,
                      right: -12,
                      minWidth: 18,
                      height: 18,
                      borderRadius: 9,
                      backgroundColor: p.magenta,
                      alignItems: 'center',
                      justifyContent: 'center',
                      paddingHorizontal: 4,
                    }}
                  >
                    <Text style={{ color: p.paper, fontFamily: fonts.bodySemi, fontSize: 11 }}>
                      {attention}
                    </Text>
                  </View>
                ) : null}
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="sea-time"
          options={{
            title: 'Sea time',
            tabBarIcon: ({ color }) => <WheelIcon color={String(color)} />,
          }}
        />
        <Tabs.Screen
          name="summary"
          options={{
            title: 'Summary',
            tabBarIcon: ({ color }) => <SummaryIcon color={String(color)} />,
          }}
        />
      </Tabs>
    </View>
  );
}

/** The artifact's tab row: words only, the current tab underlined, the Credentials count beside its name. */
function TopTabs({ attention }: { attention: number }) {
  const p = usePalette();
  const path = usePathname();
  const current = TABS.find((t) => t.href !== '/' && path.startsWith(t.href))?.href ?? '/';

  return (
    <View style={{ backgroundColor: p.paper, borderBottomWidth: 1, borderColor: p.rule }}>
      <View
        accessibilityRole="tablist"
        style={{
          flexDirection: 'row',
          gap: 28,
          paddingHorizontal: 16,
          width: '100%',
          maxWidth: 980,
          alignSelf: 'center',
        }}
      >
        {TABS.map((t) => {
          const on = current === t.href;
          return (
            <Pressable
              key={t.name}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={
                t.name === 'index' && attention
                  ? `${t.title}, ${attention} need attention`
                  : t.title
              }
              onPress={() => {
                if (!on) router.navigate(t.href);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingTop: 14,
                paddingBottom: 11,
                borderBottomWidth: 3,
                borderColor: on ? p.magenta : 'transparent',
                marginBottom: -1,
              }}
            >
              <Text
                style={{
                  fontFamily: on ? fonts.bodySemi : fonts.body,
                  fontSize: 18,
                  color: on ? p.ink : p.inkSoft,
                }}
              >
                {t.title}
              </Text>
              {t.name === 'index' && attention ? (
                <View
                  style={{
                    minWidth: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: p.magenta,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: 5,
                  }}
                >
                  <Text style={{ color: p.paper, fontFamily: fonts.bodySemi, fontSize: 12 }}>
                    {attention}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

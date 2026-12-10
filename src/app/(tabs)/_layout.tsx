import { Tabs } from 'expo-router/tabs';
import { Text, View } from 'react-native';
import { ChartHeader } from '../../components/ChartHeader';
import { SummaryIcon, TicketIcon, WheelIcon } from '../../components/icons';
import { useData } from '../../lib/data';
import { needsAttention } from '../../lib/logic';
import { fonts, usePalette } from '../../lib/theme';

export default function TabsLayout() {
  const p = usePalette();
  const { credentials } = useData();
  const attention = credentials.filter(c => needsAttention(c)).length;

  return (
    <Tabs screenOptions={{
      header: () => <ChartHeader account />,
      sceneStyle: { backgroundColor: p.paper },
      tabBarStyle: { backgroundColor: p.paper, borderTopColor: p.ink, borderTopWidth: 1.5, minHeight: 60 },
      tabBarActiveTintColor: p.ink,
      tabBarInactiveTintColor: p.inkSoft,
      tabBarLabelStyle: { fontFamily: fonts.bodySemi, fontSize: 13 },
    }}>
      <Tabs.Screen name="index" options={{
        title: 'Credentials',
        tabBarIcon: ({ color }) => (
          <View>
            <TicketIcon color={String(color)} />
            {attention ? (
              <View accessibilityLabel={attention + ' need attention'} style={{ position: 'absolute', top: -5, right: -12, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: p.magenta, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
                <Text style={{ color: p.paper, fontFamily: fonts.bodySemi, fontSize: 11 }}>{attention}</Text>
              </View>
            ) : null}
          </View>
        ),
      }} />
      <Tabs.Screen name="sea-time" options={{ title: 'Sea time', tabBarIcon: ({ color }) => <WheelIcon color={String(color)} /> }} />
      <Tabs.Screen name="summary" options={{ title: 'Summary', tabBarIcon: ({ color }) => <SummaryIcon color={String(color)} /> }} />
    </Tabs>
  );
}

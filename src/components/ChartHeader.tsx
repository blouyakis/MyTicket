import { Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { fonts, usePalette } from '../lib/theme';
import { CompassRose } from './icons';
import { LogOutButton } from './LogOutButton';

/**
 * The chart title block: depth contours, soundings, compass rose, and the latitude scale beneath.
 * With `account`, a Log out button sits at the right, on every tab.
 */
export function ChartHeader({ account }: { account?: boolean } = {}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 760;
  const stripes = Math.ceil(width / 28) + 1;

  return (
    <View>
      <View style={{ backgroundColor: p.water, paddingTop: insets.top, overflow: 'hidden' }}>
        <Svg
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
          width="100%"
          height="100%"
          viewBox="0 0 1000 200"
          preserveAspectRatio="xMidYMid slice"
        >
          <Path
            d="M0,160 C160,130 300,185 470,150 S760,110 1000,140"
            stroke={p.waterDeep}
            strokeWidth={1.4}
            fill="none"
          />
          <Path
            d="M0,115 C190,85 330,140 530,105 S810,60 1000,92"
            stroke={p.waterDeep}
            strokeWidth={1.4}
            strokeDasharray="6 5"
            fill="none"
          />
          <Path
            d="M0,62 C210,35 380,85 570,55 S830,20 1000,42"
            stroke={p.waterDeep}
            strokeWidth={1.4}
            fill="none"
          />
          {wide ? (
            <>
              <SvgText
                x={610}
                y={135}
                fontSize={15}
                fill={p.inkSoft}
                opacity={0.55}
                fontStyle="italic"
              >
                12
              </SvgText>
              <SvgText
                x={880}
                y={160}
                fontSize={15}
                fill={p.inkSoft}
                opacity={0.55}
                fontStyle="italic"
              >
                15
              </SvgText>
            </>
          ) : null}
        </Svg>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: wide ? 20 : 14,
            paddingHorizontal: 16,
            paddingVertical: wide ? 20 : 14,
            width: '100%',
            maxWidth: 980,
            alignSelf: 'center',
          }}
        >
          <CompassRose color={p.magenta} fill={p.water} size={wide ? 84 : 60} />
          <View style={{ flexShrink: 1, flexGrow: 1 }}>
            <Text
              accessibilityRole="header"
              style={{
                fontFamily: fonts.serif,
                fontSize: wide ? 44 : 34,
                lineHeight: wide ? 46 : 36,
                color: p.ink,
              }}
            >
              MyTicket
            </Text>
            <Text
              style={{
                fontFamily: fonts.serifItalic,
                fontSize: wide ? 17 : 15,
                color: p.inkSoft,
                marginTop: 2,
              }}
            >
              Credentials and sea time, in one place
            </Text>
          </View>
          {account ? (
            <View style={{ backgroundColor: p.paper, borderRadius: 4 }}>
              <LogOutButton />
            </View>
          ) : null}
        </View>
      </View>
      <View
        style={{
          height: 8,
          flexDirection: 'row',
          borderTopWidth: 1.5,
          borderBottomWidth: 1.5,
          borderColor: p.ink,
          overflow: 'hidden',
        }}
      >
        {Array.from({ length: stripes }, (_, i) => (
          <View key={i} style={{ width: 28, backgroundColor: i % 2 ? p.paper : p.ink }} />
        ))}
      </View>
    </View>
  );
}

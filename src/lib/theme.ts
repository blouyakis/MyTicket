import { useColorScheme } from 'react-native';

/** The artifact's nautical chart palette by day, and its night chart in dark mode. */
const light = {
  paper: '#FBF5E3',
  land: '#F1E2B4',
  water: '#D4E7EE',
  waterDeep: '#9FC7D6',
  ink: '#1F2D3A',
  inkSoft: '#55626B',
  rule: '#C8BC97',
  card: '#FFFCF3',
  magenta: '#9C2370',
  red: '#A6261C',
  blue: '#1F5F7C',
  scrim: 'rgba(15, 25, 33, 0.5)',
  onInk: '#FBF5E3',
};

const dark: typeof light = {
  paper: '#0F1B24',
  land: '#1D2A2E',
  water: '#122F3C',
  waterDeep: '#24566B',
  ink: '#ECE3C7',
  inkSoft: '#A7AD9F',
  rule: '#36474F',
  card: '#142430',
  magenta: '#E68CC7',
  red: '#F28A7F',
  blue: '#8CC4DB',
  scrim: 'rgba(0, 0, 0, 0.6)',
  onInk: '#0F1B24',
};

export type Palette = typeof light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Font family names, loaded in the root layout. */
export const fonts = {
  serif: 'IMFellEnglish_400Regular',
  serifItalic: 'IMFellEnglish_400Regular_Italic',
  body: 'Barlow_400Regular',
  bodyMedium: 'Barlow_500Medium',
  bodySemi: 'Barlow_600SemiBold',
  bodyItalic: 'Barlow_400Regular_Italic',
};

export function statusColor(p: Palette, key: 'valid' | 'soon' | 'expired' | 'none'): string {
  return { valid: p.blue, soon: p.magenta, expired: p.red, none: p.inkSoft }[key];
}

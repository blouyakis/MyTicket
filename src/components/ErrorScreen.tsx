import type { ErrorBoundaryProps } from 'expo-router';
import { Platform, Pressable, Text, View } from 'react-native';
import { usePalette } from '../lib/theme';

/**
 * Shown in place of a blank page when a screen fails to draw. On the web, Reload loads the page again, which also
 * picks up the newest version of the site; in the app it tries the screen again.
 * Uses only plain components and system fonts, so it still works when something deeper (like font loading) failed.
 */
export function ErrorScreen({ retry }: ErrorBoundaryProps) {
  const p = usePalette();
  const reload = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.reload();
    else retry();
  };
  return (
    <View style={{ flex: 1, backgroundColor: p.paper, justifyContent: 'center', padding: 20 }}>
      <View style={{ maxWidth: 480, width: '100%', alignSelf: 'center', gap: 10 }}>
        <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: '600', color: p.ink }}>
          This page didn’t load
        </Text>
        <Text style={{ fontSize: 16, lineHeight: 22, color: p.ink }}>
          Reload MyTicket to try again. Your saved records are safe.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={reload}
          style={({ pressed }) => ({
            alignSelf: 'flex-start',
            marginTop: 6,
            paddingVertical: 10,
            paddingHorizontal: 18,
            borderRadius: 4,
            backgroundColor: p.ink,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Text style={{ fontSize: 16, fontWeight: '600', color: p.onInk }}>Reload</Text>
        </Pressable>
      </View>
    </View>
  );
}

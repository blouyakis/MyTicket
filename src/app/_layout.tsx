import {
  Barlow_400Regular,
  Barlow_400Regular_Italic,
  Barlow_500Medium,
  Barlow_600SemiBold,
} from '@expo-google-fonts/barlow';
import {
  IMFellEnglish_400Regular,
  IMFellEnglish_400Regular_Italic,
} from '@expo-google-fonts/im-fell-english';
import { useFonts } from 'expo-font';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorScreen } from '../components/ErrorScreen';
import { NewPassword } from '../components/NewPassword';
import { Body, Panel, ToastProvider } from '../components/ui';
import { AuthProvider, DataProvider, useAuth } from '../lib/data';
import { supabaseConfigured } from '../lib/supabase';
import { fonts, usePalette } from '../lib/theme';

/** Any screen that fails to draw shows a Reload button instead of a blank white page. */
export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <ErrorScreen {...props} />;
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    IMFellEnglish_400Regular,
    IMFellEnglish_400Regular_Italic,
    Barlow_400Regular,
    Barlow_400Regular_Italic,
    Barlow_500Medium,
    Barlow_600SemiBold,
  });
  const p = usePalette();
  if (!loaded && !error) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: p.paper,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator color={p.magenta} />
      </View>
    );
  }
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <DataProvider>
          <ToastProvider>
            <StatusBar style="auto" />
            {supabaseConfigured ? <Routes /> : <SetupNeeded />}
          </ToastProvider>
        </DataProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function Routes() {
  const { session, ready, recovering } = useAuth();
  const p = usePalette();
  if (!ready) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: p.paper,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator color={p.magenta} />
      </View>
    );
  }
  if (recovering) return <NewPassword />;
  const sheet = {
    presentation: 'modal' as const,
    headerShown: true,
    headerStyle: { backgroundColor: p.paper },
    headerTintColor: p.ink,
    headerTitleStyle: { fontFamily: fonts.serif, fontSize: 22 },
    contentStyle: { backgroundColor: p.paper },
  };
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: p.paper } }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="credential/[id]" options={{ ...sheet, title: 'Credential' }} />
        <Stack.Screen name="credential/edit" options={{ ...sheet, title: 'Credential' }} />
        <Stack.Screen name="trip/edit" options={{ ...sheet, title: 'Trip' }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  );
}

/** Shown until .env.local has the Supabase settings, so a fresh clone explains itself instead of failing. */
function SetupNeeded() {
  const p = usePalette();
  return (
    <View style={{ flex: 1, backgroundColor: p.paper, justifyContent: 'center', padding: 20 }}>
      <Panel style={{ maxWidth: 560, alignSelf: 'center', gap: 10 }}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 26, color: p.ink }}>
          Connect MyTicket to Supabase
        </Text>
        <Body>
          Copy .env.example to .env.local and fill in your Supabase project URL and publishable key,
          then restart with npx expo start --clear.
        </Body>
        <Body soft>The README explains each step, including the database setup.</Body>
      </Panel>
    </View>
  );
}

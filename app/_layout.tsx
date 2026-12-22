import { AccountGate, useAccount } from '@/src/context/AccountContext';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import 'react-native-reanimated';
import { LaunchScreen } from '@/src/components/LaunchScreen';

import { useAppTheme } from '@/src/theme/appTheme';
import { CalorieProvider } from '@/src/context/CalorieContext';
import { AppDialogProvider } from '@/src/context/AppDialogContext';
import { LanguageProvider } from '@/src/context/LanguageContext';
import { TokenProvider } from '@/src/context/TokenContext';
import { ToastProvider } from '@/src/context/ToastContext';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // Ensure that reloading on `/modal` keeps a back button present.
  initialRouteName: '(tabs)',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [accountLoading, setAccountLoading] = useState(true);
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...FontAwesome.font,
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  return (
    <LanguageProvider>
      {loaded && <AccountGate onLoadingChange={setAccountLoading}><RootLayoutNav /></AccountGate>}
      <LaunchScreen ready={loaded} accountLoading={accountLoading} />
    </LanguageProvider>
  );
}

function RootLayoutNav() {
  return (
      <TokenProvider>
        <CalorieProvider>
          <ThemedStack />
        </CalorieProvider>
      </TokenProvider>
  );
}

function ThemedStack() {
  const { onboarding, nameEditor } = useAccount();
  const theme = useAppTheme();
  const base = theme.isDark ? DarkTheme : DefaultTheme;
  const colors = {
    ...base.colors, primary: theme.primary, background: theme.background,
    card: theme.card, border: theme.cardBorder, text: theme.text,
  };

  return (
    <ThemeProvider value={{ ...base, colors }}>
      <ToastProvider>
        <AppDialogProvider>
          <Stack>
            <Stack.Protected guard={!onboarding}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="kitchen" options={{ headerShown: false }} />
              <Stack.Screen name="daily-nutrition-detail" options={{ headerShown: false }} />
              <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
              <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
            </Stack.Protected>
            <Stack.Protected guard={onboarding}>
              <Stack.Screen name="setup" options={{ headerShown: false, gestureEnabled: false }} />
            </Stack.Protected>
          </Stack>
          {nameEditor}
        </AppDialogProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

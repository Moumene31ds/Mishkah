import React from 'react';
import { DarkTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MishkahProvider } from '@/context/MishkahContext';
import { StandByModal } from '@/components/StandByModal';
import { BiometricGate } from '@/components/BiometricGate';

const MISHKAH_DARK_THEME = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#05070e',
    card: '#070b18',
    primary: '#fde68a',
    text: '#f8fafc',
    border: 'rgba(255, 255, 255, 0.16)',
  },
};

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider value={MISHKAH_DARK_THEME}>
        <MishkahProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#05070e' } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="modals/surah-reader"
              options={{
                presentation: 'modal',
                animation: 'slide_from_bottom',
              }}
            />
          </Stack>
          <StandByModal />
          <BiometricGate />
        </MishkahProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

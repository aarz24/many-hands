import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Notice } from '@/components/Notice';
import { isRtl, language } from '@/i18n';
import { registerOffline } from '@/lib/offline';
import { loadStore, useStore } from '@/lib/store';
import { startSync } from '@/lib/sync';
import { color, startupFonts } from '@/theme';

export default function Layout() {
  const ready = useStore((state) => state.ready);
  const lang = useStore((state) => state.lang);
  const member = useStore((state) => state.session?.member);
  const [fonts, fontError] = useFonts(startupFonts);
  const [waited, setWaited] = useState(false);

  useEffect(() => {
    void loadStore();
    registerOffline();
    const timer = setTimeout(() => setWaited(true), 1500); // on a slow connection, words matter more than the typeface
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const { session } = useStore.getState();
    return session ? startSync(session) : undefined;
  }, [member]);

  const dir = isRtl(lang) ? 'rtl' : 'ltr';
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    Object.assign(document.documentElement, { lang, dir });
    document.title = language(lang).app;
  }, [lang, dir]);

  if (!ready || !(fonts || fontError || waited)) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View {...(Platform.OS === 'web' && { dir })} style={{ flex: 1, direction: dir, backgroundColor: color.ground }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.ground } }} />
        <Notice />
      </View>
    </SafeAreaProvider>
  );
}

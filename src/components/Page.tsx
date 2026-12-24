import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useIsFocused } from 'expo-router';
import { useT } from '@/lib/useT';
import { color } from '@/theme';
import { RoundButton } from './Button';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** A screen: one colour edge to edge, with its content in a readable column. */
export function Page({ fill = color.ground, width = 620, children }: { fill?: string; width?: number; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  // On the web the previous screen stays underneath, to keep its place. Hide it,
  // or screen readers and the Tab key would wander into it.
  const underneath = Platform.OS === 'web' && !focused && ({ visibility: 'hidden' } as object);
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[{ flex: 1, backgroundColor: fill, paddingTop: insets.top, alignItems: 'center' }, underneath]}>
      <View role="main" style={{ flex: 1, width: '100%', maxWidth: width }}>{children}</View>
    </KeyboardAvoidingView>
  );
}

export function BackButton({ tone = color.ink }: { tone?: string }) {
  const t = useT();
  return <RoundButton icon="back" label={t('back')} onPress={goBack} tone={tone} size={52} />;
}

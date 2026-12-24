import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, RoundButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Input } from '@/components/Input';
import { BackButton, goBack, Page } from '@/components/Page';
import { Picture } from '@/components/Photo';
import { QuestionButton } from '@/components/QuestionButton';
import { headroom, Txt } from '@/components/Txt';
import { say } from '@/lib/notice';
import { hasCamera, pickPhoto, type Photo } from '@/lib/photos';
import { canDictate } from '@/lib/speech';
import { useStore } from '@/lib/store';
import { addPost } from '@/lib/sync';
import type { Kind } from '@/lib/types';
import { useDraft } from '@/lib/useDraft';
import { useT } from '@/lib/useT';
import { color, on } from '@/theme';

export default function New() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const kind: Kind = useLocalSearchParams<{ kind: Kind }>().kind === 'offer' ? 'offer' : 'need';
  const session = useStore((state) => state.session);
  const lang = useStore((state) => state.lang);
  const { text, type, listening, speak, question } = useDraft(kind);
  const [photo, setPhoto] = useState<Photo | 'busy' | null>(null);
  if (!session) return <Redirect href="/" />;

  async function pick(camera: boolean) {
    useStore.setState({ draft: { kind, text } });
    try {
      setPhoto(await pickPhoto(camera, () => setPhoto('busy')));
    } catch {
      setPhoto(null);
      say(t('photoFailed'));
    }
    useStore.setState({ draft: null });
  }

  const tone = on[kind];
  return (
    <Page fill={color[kind]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, padding: 10, paddingBottom: Math.max(18, insets.bottom), gap: 6 }}>
        <BackButton tone={tone} />
        <View style={{ flex: 1, paddingHorizontal: 12, gap: 14 }}>
          <Txt size={36} weight="heavy" tone={tone} role="heading">{t(kind === 'need' ? 'needTitle' : 'offerTitle')}</Txt>
          <Input
            size={27}
            weight="bold"
            aria-label={t(kind === 'need' ? 'needTitle' : 'offerTitle')}
            multiline
            autoFocus={width >= 760 || !canDictate}
            value={text}
            onChangeText={type}
            maxLength={500}
            placeholder={t(kind === 'need' ? 'needHint' : 'offerHint')}
            placeholderTextColor={kind === 'need' ? '#6F5C28' : '#CFD7FE'} // solid, or the joins between Hindi letters show
            selectionColor={tone}
            style={{ flex: 1, minHeight: 104, paddingTop: headroom(27, lang), color: tone, textAlignVertical: 'top', ...(Platform.OS === 'web' && { resize: 'none' } as object) }}
          />
          <QuestionButton question={question} fill={color.paper} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {photo ? (
              <View style={{ width: 84, height: 84, borderRadius: 20, overflow: 'hidden', backgroundColor: color.paper, justifyContent: 'center' }}>
                {photo === 'busy' ? <ActivityIndicator color={color.ink} /> : (
                  <>
                    <Picture uri={photo.uri} />
                    <View style={{ position: 'absolute', top: 0, end: 0 }}>
                      <RoundButton icon="close" label={t('removePhoto')} onPress={() => setPhoto(null)} fill={color.ink} tone={color.paper} size={36} />
                    </View>
                  </>
                )}
              </View>
            ) : (
              <>
                {hasCamera && <RoundButton icon="camera" label={t('camera')} onPress={() => void pick(true)} fill={color.paper} size={54} />}
                <RoundButton icon="photo" label={t(hasCamera ? 'gallery' : 'photo')} onPress={() => void pick(false)} fill={color.paper} size={54} />
              </>
            )}
            <Txt size={16} tone={tone} style={{ flex: 1 }}>{t('everyoneReads')}</Txt>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            {canDictate && (
              <Pressable
                role="button"
                aria-label={t(listening ? 'stop' : 'speak')}
                onPress={speak}
                style={({ pressed }) => ({
                  minWidth: 84, height: 84, borderRadius: 42, paddingHorizontal: width < 360 ? 14 : 24, backgroundColor: listening ? color.together : color.paper,
                  flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1,
                })}
              >
                <Icon name={listening ? 'stop' : 'mic'} size={36} tone={color.ink} />
                <Txt size={18} weight="bold">{t(listening ? 'listening' : 'speak')}</Txt>
              </Pressable>
            )}
            <Button
              label={t('post')}
              disabled={!text.trim() || photo === 'busy'}
              disabledText={tone}
              onPress={() => { addPost(kind, text, photo === 'busy' ? null : photo); goBack(); }}
              style={{ flex: 1, minHeight: 84, borderRadius: 42, paddingHorizontal: 14 }}
            />
          </View>
        </View>
      </ScrollView>
    </Page>
  );
}

import { setStringAsync } from 'expo-clipboard';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Button, Quiet } from '@/components/Button';
import { LanguagePicker } from '@/components/LanguagePicker';
import { BackButton, Page } from '@/components/Page';
import { Qr } from '@/components/Qr';
import { Txt } from '@/components/Txt';
import { language } from '@/i18n';
import { showCode } from '@/lib/board';
import { ask, say } from '@/lib/notice';
import { useStore } from '@/lib/store';
import { inviteLink, leaveGroup } from '@/lib/sync';
import { useName } from '@/lib/useName';
import { useT } from '@/lib/useT';
import { color } from '@/theme';

export default function GroupPage() {
  const t = useT();
  const name = useName();
  const group = useStore((state) => state.group);
  const members = useStore((state) => state.members);
  const readAloud = useStore((state) => state.readAloud);
  const [link, setLink] = useState('');
  useEffect(() => { if (group) void inviteLink(group.code).then(setLink); }, [group?.code]);
  if (!group) return <Redirect href="/" />;

  async function leave() {
    if (!(await ask(t('confirmLeave'), t('leave')))) return;
    try {
      await leaveGroup();
      router.replace('/');
    } catch {
      say(t('noServer'));
    }
  }

  return (
    <Page width={560}>
      <ScrollView contentContainerStyle={{ padding: 10, paddingBottom: 48, gap: 26 }}>
        <BackButton />
        <View style={{ paddingHorizontal: 10, gap: 14 }}>
          <Txt size={36} weight="heavy" role="heading">{t('inviteTitle')}</Txt>
          <View style={{ backgroundColor: color.paper, borderRadius: 32, padding: 22, alignItems: 'center', gap: 12 }}>
            <View style={{ height: 232, justifyContent: 'center' }}>{Boolean(link) && <Qr text={link} size={232} label={link} />}</View>
            <Txt size={34} weight="heavy" style={{ letterSpacing: 2, writingDirection: 'ltr' }} selectable>{showCode(group.code)}</Txt>
            <Txt size={17} tone={color.quiet} style={{ textAlign: 'center' }}>{t('inviteBody')}</Txt>
            <Button small label={t('copyLink')} onPress={() => void setStringAsync(link).then(() => say(t('copied')))} />
          </View>
        </View>
        <View style={{ paddingHorizontal: 10, gap: 10 }}>
          <Txt size={22} weight="bold" role="heading">{t('people')}</Txt>
          <View style={{ backgroundColor: color.paper, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 6 }}>
            {Object.values(members).map((member) => (
              <View key={member.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, gap: 12 }}>
                <Txt size={18} weight="bold" style={{ flexShrink: 1 }}>{name(member.id)}</Txt>
                <Txt size={16} tone={color.quiet}>{language(member.lang).name}</Txt>
              </View>
            ))}
          </View>
        </View>
        <View style={{ paddingHorizontal: 10, gap: 10 }}>
          <Txt size={22} weight="bold" role="heading">{t('language')}</Txt>
          <LanguagePicker />
        </View>
        <Pressable
          role="switch"
          aria-checked={readAloud}
          onPress={() => useStore.setState({ readAloud: !readAloud })}
          style={{ marginHorizontal: 10, backgroundColor: color.paper, borderRadius: 24, minHeight: 68, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}
        >
          <Txt size={18} weight="bold" style={{ flex: 1 }}>{t('readAloud')}</Txt>
          <View style={{ width: 60, height: 36, borderRadius: 18, padding: 4, backgroundColor: readAloud ? color.together : color.line, alignItems: readAloud ? 'flex-end' : 'flex-start' }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: color.paper }} />
          </View>
        </Pressable>
        <View style={{ alignItems: 'center' }}><Quiet label={t('leave')} onPress={() => void leave()} /></View>
      </ScrollView>
    </Page>
  );
}

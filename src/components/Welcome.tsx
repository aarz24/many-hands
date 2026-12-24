import { router } from 'expo-router';
import { ClientResponseError } from 'pocketbase';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { language } from '@/i18n';
import { parseInvite, showCode } from '@/lib/board';
import { ask } from '@/lib/notice';
import { useStore } from '@/lib/store';
import { homeServer, joinGroup, leaveGroup, peekGroup, startGroup } from '@/lib/sync';
import { useT } from '@/lib/useT';
import { color, on } from '@/theme';
import { Button, Quiet } from './Button';
import { Field } from './Field';
import { LanguagePicker } from './LanguagePicker';
import { Logo } from './Logo';
import { Page } from './Page';
import { Txt } from './Txt';

export function Welcome({ invite = '' }: { invite?: string }) {
  const t = useT();
  const lang = useStore((state) => state.lang);
  const [code, setCode] = useState(parseInvite(invite).code);
  const [server, setServer] = useState<string>();
  const [starting, setStarting] = useState(false);
  const [group, setGroup] = useState('');
  const [name, setName] = useState('');
  const [found, setFound] = useState('');
  const [problem, setProblem] = useState<'' | 'wrongCode' | 'noServer'>('');
  const [busy, setBusy] = useState(false);

  // Show the group's name as soon as the code is complete, so people know it is the right one.
  useEffect(() => {
    setFound('');
    setProblem('');
    if (code.length !== 8) return;
    let current = true;
    peekGroup(code, server).then((value) => current && setFound(value), (error) => current && setProblem(explain(error)));
    return () => { current = false; };
  }, [code, server]);

  const explain = (error: unknown) => (error instanceof ClientResponseError && error.status === 404 ? 'wrongCode' : 'noServer');

  function typeCode(text: string) {
    const next = parseInvite(text);
    if (next.server && next.server !== homeServer && Platform.OS === 'web') return window.location.assign(text.trim());
    setCode(next.code);
    setServer(next.server);
  }

  async function go() {
    // One group at a time. Moving to another means leaving this one properly.
    const { group: current } = useStore.getState();
    if (current && !(await ask(`${current.name}: ${t('confirmLeave')}`, t('joinThis', { group: found })))) return;
    setBusy(true);
    setProblem('');
    try {
      if (current) await leaveGroup();
      await (starting ? startGroup(group, name) : joinGroup(code, name, server));
      router.replace('/');
    } catch (error) {
      setProblem(explain(error));
      setBusy(false);
    }
  }

  return (
    <Page width={560}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: 48, gap: 22 }}>
        <View style={{ gap: 6 }}>
          <Logo width={148} />
          <Txt size={language(lang).app.length > 11 ? 44 : 54} weight="heavy" role="heading">{language(lang).app}</Txt>
          <Txt size={20}>{t('tagline')}</Txt>
        </View>
        <LanguagePicker />
        <View style={{ gap: 16 }}>
          {starting ? (
            <Field label={t('groupName')} hint={t('groupNameHint')} value={group} onChangeText={setGroup} maxLength={60} autoFocus />
          ) : (
            <Field
              label={t('code')}
              value={showCode(code)}
              onChangeText={typeCode}
              autoCapitalize="characters"
              autoCorrect={false}
              spellCheck={false}
              hint="ABCD-EFGH"
              ltr
              size={28}
              style={{ letterSpacing: 3, minHeight: 68, textAlign: 'center' }}
            />
          )}
          <Field label={t('yourName')} hint={t('yourNameHint')} value={name} onChangeText={setName} maxLength={30} autoComplete="off" />
          {Boolean(problem) && <Txt role="alert" size={16} weight="bold" tone="#B3142E">{t(problem as 'wrongCode' | 'noServer')}</Txt>}
          <Button
            label={starting ? t('start') : found ? t('joinThis', { group: found }) : t('join')}
            onPress={() => void go()}
            busy={busy}
            disabled={starting ? !group.trim() : code.length !== 8 || problem === 'wrongCode'}
            fill={color.offer}
            text={on.offer}
          />
          <View style={{ alignItems: 'center' }}>
            <Quiet label={t(starting ? 'joinTitle' : 'newGroup')} onPress={() => { setStarting(!starting); setProblem(''); }} tone={color.ink} />
          </View>
        </View>
        <Txt size={16} tone={color.quiet} style={{ textAlign: 'center' }}>{t('privacy')}</Txt>
      </ScrollView>
    </Page>
  );
}

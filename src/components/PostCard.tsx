import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { useStore } from '@/lib/store';
import { act, discard, retry } from '@/lib/sync';
import type { Delivery, Post } from '@/lib/types';
import { useHelperLine } from '@/lib/useHelperLine';
import { useMatches } from '@/lib/useMatches';
import { useMessage } from '@/lib/useMessage';
import { useName } from '@/lib/useName';
import { useT } from '@/lib/useT';
import { color, on, other } from '@/theme';
import { Button, Quiet } from './Button';
import { Hand, Icon } from './Icon';
import { ListenButton } from './ListenButton';
import { Match } from './Match';
import { Txt } from './Txt';

export function PostCard({ post }: { post: Post & Delivery }) {
  const t = useT();
  const name = useName();
  const me = useStore((state) => state.session?.member);
  const allReplies = useStore((state) => state.replies);
  const answers = useMemo(() => Object.values(allReplies).filter((reply) => reply.post === post.id).length, [allReplies, post.id]);
  const { text, lang, translating } = useMessage(post);
  const helperLine = useHelperLine(post);
  const [match] = useMatches(post);

  const done = post.status === 'done';
  const look = done ? 'together' : post.kind;
  const tone = on[look];
  const length = text.length;
  const open = () => router.push(`/p/${post.id}`);

  return (
    <View testID="post" style={{ backgroundColor: color[look], borderRadius: 28, overflow: 'hidden' }}>
      <View style={{ padding: 20, paddingTop: 12, gap: done ? 2 : 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Txt size={16} weight="bold" tone={tone}>{name(post.author)}</Txt>
          <Txt size={16} tone={tone} style={{ flex: 1, opacity: 0.8 }} numberOfLines={1}>{done ? t('done') : t(post.kind === 'need' ? 'iNeedHelp' : 'iCanHelp')}</Txt>
          <ListenButton id={post.id} text={text} lang={lang} tone={tone} />
        </View>
        <Pressable role="link" onPress={open}>
          <Txt size={done ? 18 : length < 60 ? 28 : length < 130 ? 23 : 19} weight={done ? 'regular' : 'bold'} tone={tone} lang={lang}>{text}</Txt>
        </Pressable>
        {translating && !post.delivery && <Txt size={15} tone={tone} style={{ opacity: 0.8 }}>{t('translating')}</Txt>}
        {post.delivery === 'waiting' && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="noSignal" size={18} tone={tone} />
            <Txt size={15} tone={tone}>{t('waiting')}</Txt>
          </View>
        )}
        {post.delivery === 'failed' && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 18 }}>
            <Txt size={15} tone={tone}>{t('notSent')}</Txt>
            <Quiet label={t('tryAgain')} onPress={() => retry(post.id)} tone={tone} />
            <Quiet label={t('delete')} onPress={() => discard(post.id)} tone={tone} />
          </View>
        )}
        {post.status === 'open' && post.author !== me && (
          <Button
            label={t(post.kind === 'need' ? 'iCanHelp' : 'yesPlease')}
            onPress={() => { act(post.id, 'help'); open(); }}
            fill={color[other[post.kind]]}
            text={on[other[post.kind]]}
            style={{ alignSelf: 'flex-start', marginTop: 10 }}
          />
        )}
        {answers > 0 && post.status !== 'helping' && (
          <Pressable role="link" onPress={open} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 }}>
            <Icon name="chat" size={20} tone={tone} />
            <Txt size={16} weight="bold" tone={tone}>{answers}</Txt>
          </Pressable>
        )}
      </View>
      {post.status === 'helping' && (
        <Pressable role="link" onPress={open} style={{ backgroundColor: color.together, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 14 }}>
          <Hand size={26} tone={color.ink} />
          <Txt size={17} weight="bold" style={{ flex: 1 }}>{helperLine}</Txt>
          {answers > 0 && <><Icon name="chat" size={20} tone={color.ink} /><Txt size={16} weight="bold">{answers}</Txt></>}
        </Pressable>
      )}
      {match && <Match post={match} />}
    </View>
  );
}

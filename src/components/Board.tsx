import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { language } from '@/i18n';
import { boardPosts } from '@/lib/board';
import { useStore } from '@/lib/store';
import { useT } from '@/lib/useT';
import { color } from '@/theme';
import { BottomBar } from './BottomBar';
import { Button } from './Button';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { Page } from './Page';
import { PostCard } from './PostCard';
import { Txt } from './Txt';

export function Board() {
  const t = useT();
  const { width } = useWindowDimensions();
  const lang = useStore((state) => state.lang);
  const group = useStore((state) => state.group);
  const online = useStore((state) => state.online);
  const posts = useStore((state) => state.posts);
  const outbox = useStore((state) => state.outbox);
  const me = useStore((state) => state.session?.member ?? '');
  const list = useMemo(() => boardPosts(posts, outbox, me), [posts, outbox, me]);

  const columns = width < 760 ? 1 : width < 1180 ? 2 : 3;
  return (
    <Page width={columns * 440 + 40}>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 120, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
          <Logo width={46} />
          <Txt size={18} weight="bold" style={{ flex: 1 }}>{language(lang).app}</Txt>
          <Button small icon="people" label={t('invite')} onPress={() => router.push('/group')} />
        </View>
        <View style={{ gap: 2, marginBottom: 4 }}>
          <Txt size={38} weight="heavy" role="heading">{group?.name}</Txt>
          {Boolean(group?.done) && <Txt size={17} tone={color.quiet}>{t('doneCount', { n: group!.done })}</Txt>}
        </View>
        {!online && (
          <View role="status" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: color.ink, borderRadius: 22, padding: 16 }}>
            <Icon name="noSignal" tone={color.paper} />
            <Txt size={16} tone={color.paper} style={{ flex: 1 }}>{t('offline')}</Txt>
          </View>
        )}
        {list.length ? (
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
            {Array.from({ length: columns }, (_, column) => (
              <View key={column} style={{ flex: 1, gap: 14 }}>
                {list.filter((_, index) => index % columns === column).map((post) => <PostCard key={post.id} post={post} />)}
              </View>
            ))}
          </View>
        ) : (
          <View style={{ paddingVertical: 48, gap: 8, maxWidth: 420 }}>
            <Txt size={26} weight="bold">{t('emptyTitle')}</Txt>
            <Txt size={18} tone={color.quiet}>{t('emptyBody')}</Txt>
          </View>
        )}
      </ScrollView>
      <BottomBar />
    </Page>
  );
}

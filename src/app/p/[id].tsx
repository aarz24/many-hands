import { Redirect, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useMemo, useRef } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Quiet, RoundButton } from '@/components/Button';
import { Hand } from '@/components/Icon';
import { Input } from '@/components/Input';
import { ListenButton } from '@/components/ListenButton';
import { Logo } from '@/components/Logo';
import { Match } from '@/components/Match';
import { BackButton, goBack, Page } from '@/components/Page';
import { Photo } from '@/components/Photo';
import { QuestionButton } from '@/components/QuestionButton';
import { ReplyBubble } from '@/components/ReplyBubble';
import { Txt } from '@/components/Txt';
import { Waiting } from '@/components/Waiting';
import { language } from '@/i18n';
import { boardPosts, postReplies } from '@/lib/board';
import { ask } from '@/lib/notice';
import { canDictate } from '@/lib/speech';
import { useStore } from '@/lib/store';
import { act, addReply, deletePost } from '@/lib/sync';
import type { Delivery, Post } from '@/lib/types';
import { useDraft } from '@/lib/useDraft';
import { useHelperLine } from '@/lib/useHelperLine';
import { useMatches } from '@/lib/useMatches';
import { useMessage } from '@/lib/useMessage';
import { useName } from '@/lib/useName';
import { useT } from '@/lib/useT';
import { PostExtra } from '@/packs';
import { color, on, other } from '@/theme';

export default function PostPage() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useStore((state) => state.session?.member);
  const posts = useStore((state) => state.posts);
  const outbox = useStore((state) => state.outbox);
  const post = useMemo(() => boardPosts(posts, outbox, me ?? '').find((entry) => entry.id === id), [posts, outbox, me, id]);
  if (!me) return <Redirect href="/" />;
  if (!post) {
    return (
      <Page>
        <View style={{ padding: 10 }}><BackButton /></View>
        <Txt size={24} weight="bold" style={{ margin: 22 }}>{t('gone')}</Txt>
      </Page>
    );
  }
  return <Conversation post={post} me={me} />;
}

function Conversation({ post, me }: { post: Post & Delivery; me: string }) {
  const t = useT();
  const name = useName();
  const insets = useSafeAreaInsets();
  const allReplies = useStore((state) => state.replies);
  const outbox = useStore((state) => state.outbox);
  const replies = useMemo(() => postReplies(allReplies, outbox, post.id), [allReplies, outbox, post.id]);
  const message = useMessage(post);
  const helperLine = useHelperLine(post);
  const matches = useMatches(post);
  const draft = useDraft('reply');
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const inSight = useRef(0); // how much of the page fits on the screen
  const talkEnds = useRef(0); // how far down the last reply ends

  const mine = post.author === me;
  const helping = post.helper === me;
  const done = post.status === 'done';
  const look = done ? 'together' : post.kind;
  const tone = on[look];

  // The moment it is finished, show the whole of it.
  const wasDone = useRef(done);
  useEffect(() => {
    if (done && !wasDone.current) scroll.current?.scrollTo({ y: 0, animated: true });
    wasDone.current = done;
  }, [done]);

  function send() {
    if (!draft.text.trim()) return;
    addReply(post.id, draft.text);
    draft.type('');
    setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, talkEnds.current - inSight.current), animated: true }), 50);
  }

  async function remove() {
    if (!(await ask(t('confirmDelete'), t('delete')))) return;
    goBack();
    deletePost(post.id);
  }

  // Once people are talking, the conversation comes first and the rest makes room.
  const talking = replies.length > 0;
  const photoFirst = !talking && !done;
  const extras = !done && (
    <>
      <PostExtra post={post} />
      {matches.slice(0, 3).map((match) => <Match key={match.id} post={match} button style={{ margin: 12, marginBottom: 0, borderRadius: 28 }} />)}
    </>
  );
  return (
    <Page fill={color[look]}>
      <ScrollView
        ref={scroll}
        onLayout={({ nativeEvent }) => { inSight.current = nativeEvent.layout.height; }}
        style={{ backgroundColor: color.ground }}
        contentContainerStyle={{ paddingBottom: 20 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ backgroundColor: color[look], padding: 10, paddingBottom: 22, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <BackButton tone={tone} />
            <ListenButton id={post.id} text={message.text} lang={message.lang} tone={tone} size={52} />
          </View>
          <View style={{ paddingHorizontal: 12, gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Txt size={17} weight="bold" tone={tone}>{name(post.author)}</Txt>
              <Txt size={17} tone={tone} style={{ opacity: 0.8 }}>{t(post.kind === 'need' ? 'iNeedHelp' : 'iCanHelp')}</Txt>
            </View>
            <Txt size={message.text.length < 45 ? 32 : message.text.length < 120 ? 26 : 22} weight="bold" tone={tone} lang={message.lang} role="heading">{message.text}</Txt>
            {message.translating && !post.delivery && <Txt size={16} tone={tone}>{t('translating')}</Txt>}
            {message.toggle && (
              <Quiet
                label={message.toggle.original ? t('showTranslation') : t('showOriginal', { language: language(post.lang).name })}
                onPress={message.toggle.flip}
                tone={tone}
              />
            )}
            {post.delivery === 'waiting' && <Waiting tone={tone} size={16} />}
            {photoFirst && <Photo post={post} tone={tone} show="whole" style={{ marginTop: 6 }} />}
            {post.status === 'open' && !mine && (
              <Button
                label={t(post.kind === 'need' ? 'iCanHelp' : 'yesPlease')}
                onPress={() => act(post.id, 'help')}
                fill={color[other[post.kind]]}
                text={on[other[post.kind]]}
                style={{ marginTop: 8 }}
              />
            )}
          </View>
        </View>

        {post.status === 'helping' && (
          <View style={{ margin: 12, marginBottom: 0, backgroundColor: color.together, borderRadius: 28, padding: 18, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Hand size={34} tone={color.ink} />
              <Txt size={20} weight="bold" style={{ flex: 1 }}>{helperLine}</Txt>
            </View>
            {(mine || helping) && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 20, rowGap: 6 }}>
                <Button small icon="check" label={t('markDone')} onPress={() => act(post.id, 'done')} />
                <Quiet label={t(helping ? 'cannotAfterAll' : 'reopen')} onPress={() => act(post.id, 'reopen')} tone={color.ink} />
              </View>
            )}
          </View>
        )}
        {done && (
          <View style={{ paddingHorizontal: 22, paddingTop: 22, flexDirection: 'row', alignItems: 'center', gap: 18 }}>
            <Logo width={104} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt size={27} weight="heavy">{t('doneTitle')}</Txt>
              <Txt size={18}>{t('doneBody')}</Txt>
              {(mine || helping) && <Quiet label={t('reopen')} onPress={() => act(post.id, 'reopen')} />}
            </View>
          </View>
        )}

        {!talking && extras}
        <View style={{ padding: 12, gap: 10 }} onLayout={({ nativeEvent: { layout } }) => { talkEnds.current = layout.y + layout.height; }}>
          {replies.map((reply) => <ReplyBubble key={reply.id} reply={reply} mine={reply.author === me} />)}
        </View>
        {!photoFirst && <Photo post={post} tone={color.quiet} show="whole" style={{ marginHorizontal: 12, marginTop: 6, marginBottom: 6 }} />}
        {talking && extras}
        {mine && <View style={{ alignItems: 'center' }}><Quiet label={t('delete')} onPress={() => void remove()} /></View>}
      </ScrollView>

      {draft.question && (
        <View style={{ backgroundColor: color.paper, paddingTop: 10, paddingHorizontal: 10 }}>
          <QuestionButton question={draft.question} fill={color.ground} />
        </View>
      )}
      <View style={{ backgroundColor: color.paper, flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, paddingBottom: Math.max(10, insets.bottom) }}>
        {canDictate && (
          <RoundButton
            icon={draft.listening ? 'stop' : 'mic'}
            label={t(draft.listening ? 'stop' : 'speak')}
            onPress={draft.speak}
            fill={draft.listening ? color.together : color.ground}
            size={54}
          />
        )}
        <Input
          aria-label={t('replyHint')}
          multiline
          value={draft.text}
          onChangeText={draft.type}
          onKeyPress={(event) => {
            // Enter sends and Shift+Enter starts a new line. Hindi and other keyboards also
            // use Enter to pick a word, which must not send.
            const { key, shiftKey, isComposing } = event.nativeEvent as unknown as KeyboardEvent;
            if (Platform.OS !== 'web' || key !== 'Enter' || shiftKey || isComposing) return;
            event.preventDefault();
            send();
          }}
          maxLength={500}
          placeholder={t(draft.listening ? 'listening' : 'replyHint')}
          style={{
            flex: 1, minHeight: 54, maxHeight: 140, borderRadius: 27, backgroundColor: color.ground, paddingHorizontal: 20, paddingVertical: 14,
            ...(Platform.OS === 'web' && { fieldSizing: 'content' } as object),
          }}
        />
        <RoundButton icon="send" label={t('send')} onPress={send} disabled={!draft.text.trim()} fill={color.ink} tone={color.paper} size={54} />
      </View>
    </Page>
  );
}

import { router } from 'expo-router';
import { Pressable, type StyleProp, View, type ViewStyle } from 'react-native';
import { act } from '@/lib/sync';
import type { Post } from '@/lib/types';
import { useMessage } from '@/lib/useMessage';
import { useName } from '@/lib/useName';
import { useT } from '@/lib/useT';
import { color, on, other } from '@/theme';
import { Button } from './Button';
import { Icon } from './Icon';
import { Photo } from './Photo';
import { Txt } from './Txt';

/** A neighbour's post that goes with yours, in its own colour: blue under a need, yellow under an offer. */
export function Match({ post, button, style }: { post: Post; button?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useT();
  const name = useName();
  const { text, lang } = useMessage(post);
  const tone = on[post.kind];
  const open = () => router.push(`/p/${post.id}`);

  return (
    <View testID="match" style={[{ backgroundColor: color[post.kind], paddingHorizontal: 20, paddingVertical: 14, gap: 14 }, style]}>
      <Pressable role="link" onPress={open} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt size={16} tone={tone} style={{ opacity: 0.85 }}>{t(post.kind === 'offer' ? 'offersThis' : 'needsThis', { name: name(post.author) })}</Txt>
          <Txt size={19} weight="bold" tone={tone} lang={lang} numberOfLines={button ? undefined : 4}>{text}</Txt>
        </View>
        <Photo post={post} tone={tone} show="small" />
        {!button && <Icon name="next" tone={tone} />}
      </Pressable>
      {button && (
        <Button
          label={t(post.kind === 'offer' ? 'yesPlease' : 'iCanHelp')}
          onPress={() => { act(post.id, 'help'); open(); }}
          fill={color[other[post.kind]]}
          text={on[other[post.kind]]}
          style={{ alignSelf: 'flex-start' }}
        />
      )}
    </View>
  );
}

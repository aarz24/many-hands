import { Image, type StyleProp, useWindowDimensions, View, type ViewStyle } from 'react-native';
import type { Post } from '@/lib/types';
import { usePhoto } from '@/lib/usePhoto';
import { useT } from '@/lib/useT';
import { Icon } from './Icon';

export function Picture({ uri }: { uri: string }) {
  const label = useT()('photo');
  return <Image source={{ uri }} alt={label} aria-label={label} style={{ width: '100%', height: '100%' }} />;
}

/** The photo that came with a post. It is the same in every language. Everywhere but on the post's own page, this is only the middle of it. */
export function Photo({ post, tone, show, style }: { post: Post; tone: string; show: 'small' | 'middle' | 'whole'; style?: StyleProp<ViewStyle> }) {
  const { height } = useWindowDimensions();
  const photo = usePhoto(post);
  if (!post.photo) return null;
  // Not so tall that the button after it is out of sight, but a long screenshot still has to be readable.
  const shape = photo?.shape ?? 4 / 3;
  const frame: ViewStyle = {
    small: { width: 76, height: 57, borderRadius: 14 },
    middle: { width: '100%' as const, height: Math.min(240, Math.round(height * 0.25)), borderRadius: 18 },
    whole: { width: '100%' as const, aspectRatio: shape, maxWidth: Math.max(240, Math.round(height * 0.42 * shape)), borderRadius: 18 },
  }[show];
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: 'rgba(22, 24, 47, 0.14)', alignItems: 'center', justifyContent: 'center' }, frame, style]}>
      {photo ? <Picture uri={photo.uri} /> : <Icon name="photo" size={show === 'small' ? 22 : 34} tone={tone} />}
    </View>
  );
}

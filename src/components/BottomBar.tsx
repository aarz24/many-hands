import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/lib/useT';
import type { Kind } from '@/lib/types';
import { color, on } from '@/theme';
import { Txt } from './Txt';

const HEIGHT = 68;
const OVERLAP = 30;
// Where the two round ends cross: the shared part of two circles.
const R = HEIGHT / 2;
const LENS = 2 * Math.sqrt(R ** 2 - (R - OVERLAP / 2) ** 2);

export function BottomBar() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const labels = { need: t('iNeedHelp'), offer: t('iCanHelp') };
  const size = Math.max(labels.need.length, labels.offer.length) > 12 ? 16 : 18;
  const half = (kind: Kind) => (
    <Pressable
      role="button"
      onPress={() => router.push(`/new/${kind}`)}
      style={({ pressed }) => ({
        flex: 1, height: HEIGHT, borderRadius: R, backgroundColor: color[kind], opacity: pressed ? 0.85 : 1,
        alignItems: 'center', justifyContent: 'center',
        ...(kind === 'need'
          ? { marginEnd: -OVERLAP / 2, paddingStart: 18, paddingEnd: OVERLAP + 8 }
          : { marginStart: -OVERLAP / 2, paddingStart: OVERLAP + 8, paddingEnd: 18 }),
      })}
    >
      <Txt size={size} weight="bold" tone={on[kind]} style={{ textAlign: 'center' }}>{labels[kind]}</Txt>
    </Pressable>
  );
  return (
    <View style={{ position: 'absolute', bottom: 0, start: 0, end: 0, alignItems: 'center', paddingHorizontal: 14, paddingBottom: Math.max(14, insets.bottom), paddingTop: 6, backgroundColor: color.ground, boxShadow: `0 -8px 14px 6px ${color.ground}` }}>
      <View style={{ width: '100%', maxWidth: 560, flexDirection: 'row' }}>
        {half('need')}
        {half('offer')}
        <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={OVERLAP} height={LENS} viewBox={`0 0 ${OVERLAP} ${LENS}`}>
            <Path d={`M${OVERLAP / 2} 0A${R} ${R} 0 0 1 ${OVERLAP / 2} ${LENS}A${R} ${R} 0 0 1 ${OVERLAP / 2} 0Z`} fill={color.together} />
          </Svg>
        </View>
      </View>
    </View>
  );
}

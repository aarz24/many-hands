import { useEffect } from 'react';
import { Platform, Text, type TextProps } from 'react-native';
import { isRtl, type Lang } from '@/i18n';
import { useStore } from '@/lib/store';
import { color, font, loadHindi, type Weight } from '@/theme';

type Props = TextProps & {
  size?: number;
  weight?: Weight;
  tone?: string;
  /** Set when the words may not be in the reader's own language. */
  lang?: Lang;
};

export const lineHeight = (size: number, lang: Lang) =>
  Math.round(size * (lang === 'hi' || lang === 'ar' ? 1.42 : size >= 24 ? 1.16 : 1.4));

/** Hindi vowel signs reach above the line. This much room keeps them from being cut off. */
export const headroom = (size: number, lang: Lang) => (lang === 'hi' ? Math.round(size * 0.14) : 0);

export function Txt({ size = 17, weight = 'regular', tone = color.ink, lang, style, ...rest }: Props) {
  const reader = useStore((state) => state.lang);
  const own = lang ?? reader;
  useEffect(() => { if (own === 'hi') loadHindi(); }, [own]);
  return (
    <Text
      {...(Platform.OS === 'web' && lang && { lang, dir: isRtl(lang) ? 'rtl' : 'ltr' })}
      style={[{ fontFamily: font(weight, own), fontSize: size, lineHeight: lineHeight(size, own), paddingTop: headroom(size, own), color: tone, writingDirection: isRtl(own) ? 'rtl' : 'ltr' }, style]}
      {...rest}
    />
  );
}

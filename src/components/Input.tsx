import { Platform, TextInput, type TextInputProps } from 'react-native';
import { isRtl } from '@/i18n';
import { useStore } from '@/lib/store';
import { color, font, type Weight } from '@/theme';
import { lineHeight } from './Txt';

/** A text box that starts on the right side for right-to-left languages, even while it is empty. */
export function Input({ size = 18, weight = 'regular', ltr, style, ...rest }: TextInputProps & { size?: number; weight?: Weight; ltr?: boolean }) {
  const lang = useStore((state) => state.lang);
  const dir = isRtl(lang) && !ltr ? 'rtl' : 'ltr';
  return (
    <TextInput
      placeholderTextColor={color.quiet}
      {...(Platform.OS === 'web' && { dir })}
      {...rest}
      style={[
        { fontFamily: font(weight, lang), fontSize: size, color: color.ink, writingDirection: dir },
        rest.multiline && { lineHeight: lineHeight(size, lang) },
        Platform.OS === 'web' && ({ outlineStyle: 'none' } as object),
        style,
      ]}
    />
  );
}

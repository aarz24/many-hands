import { Pressable, View } from 'react-native';
import { LANGUAGES } from '@/i18n';
import { useStore } from '@/lib/store';
import { setLang } from '@/lib/sync';
import { useT } from '@/lib/useT';
import { color } from '@/theme';
import { Txt } from './Txt';

export function LanguagePicker() {
  const t = useT();
  const lang = useStore((state) => state.lang);
  return (
    <View role="radiogroup" aria-label={t('language')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {LANGUAGES.map(({ code, name }) => (
        <Pressable
          key={code}
          role="radio"
          aria-checked={code === lang}
          onPress={() => setLang(code)}
          style={{ minHeight: 46, paddingHorizontal: 16, borderRadius: 23, justifyContent: 'center', backgroundColor: code === lang ? color.ink : color.paper }}
        >
          {/* Each language in its own words. No `lang` here, so Hindi's font is not downloaded just to show its name. */}
          <Txt size={16} weight="bold" tone={code === lang ? color.paper : color.ink}>{name}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

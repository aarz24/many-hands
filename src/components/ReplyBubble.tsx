import { View } from 'react-native';
import { language } from '@/i18n';
import { discard, retry } from '@/lib/sync';
import type { Delivery, Reply } from '@/lib/types';
import { useMessage } from '@/lib/useMessage';
import { useName } from '@/lib/useName';
import { useT } from '@/lib/useT';
import { color } from '@/theme';
import { Quiet } from './Button';
import { ListenButton } from './ListenButton';
import { Txt } from './Txt';

export function ReplyBubble({ reply, mine }: { reply: Reply & Delivery; mine: boolean }) {
  const t = useT();
  const name = useName();
  const { text, lang, translating, toggle } = useMessage(reply);
  const tone = mine ? color.paper : color.ink;
  return (
    <View testID="reply" style={{ maxWidth: '88%', alignSelf: mine ? 'flex-end' : 'flex-start', backgroundColor: mine ? color.ink : color.paper, borderRadius: 24, paddingStart: 18, paddingEnd: mine ? 18 : 6, paddingVertical: mine ? 12 : 4 }}>
      {!mine && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Txt size={15} weight="bold" tone={color.quiet}>{name(reply.author)}</Txt>
          <ListenButton id={reply.id} text={text} lang={lang} tone={color.ink} size={44} />
        </View>
      )}
      <View style={{ paddingEnd: mine ? 0 : 12, paddingBottom: mine || toggle ? 0 : 10 }}>
        <Txt size={19} tone={tone} lang={lang}>{text}</Txt>
        {translating && !mine && <Txt size={14} tone={color.quiet}>{t('translating')}</Txt>}
        {toggle && !mine && (
          <Quiet label={toggle.original ? t('showTranslation') : t('showOriginal', { language: language(reply.lang).name })} onPress={toggle.flip} />
        )}
        {reply.delivery === 'waiting' && <Txt size={14} tone={tone} style={{ opacity: 0.8 }}>{t('waiting')}</Txt>}
        {reply.delivery === 'failed' && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, alignItems: 'center' }}>
            <Txt size={14} tone={tone}>{t('notSent')}</Txt>
            <Quiet label={t('tryAgain')} onPress={() => retry(reply.id)} tone={tone} />
            <Quiet label={t('delete')} onPress={() => discard(reply.id)} tone={tone} />
          </View>
        )}
      </View>
    </View>
  );
}

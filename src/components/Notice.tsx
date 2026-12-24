import { View } from 'react-native';
import { useNotice } from '@/lib/notice';
import { useT } from '@/lib/useT';
import { color } from '@/theme';
import { Button } from './Button';
import { Txt } from './Txt';

/** Short messages, and "are you sure?" before anything that can't be undone. */
export function Notice() {
  const t = useT();
  const { message, question } = useNotice();
  if (question) {
    return (
      <View role="dialog" aria-modal style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(22, 24, 47, 0.6)', justifyContent: 'flex-end', alignItems: 'center', padding: 12 }}>
        <View style={{ width: '100%', maxWidth: 480, backgroundColor: color.paper, borderRadius: 28, padding: 22, gap: 12 }}>
          <Txt size={21} weight="bold" style={{ marginBottom: 8 }}>{question.text}</Txt>
          <Button label={question.yes} onPress={() => question.answer(true)} />
          <Button label={t('cancel')} onPress={() => question.answer(false)} fill={color.ground} text={color.ink} />
        </View>
      </View>
    );
  }
  if (!message) return null;
  return (
    <View role="status" pointerEvents="none" style={{ position: 'absolute', bottom: 104, start: 16, end: 16, alignItems: 'center' }}>
      <View style={{ backgroundColor: color.ink, borderRadius: 24, paddingHorizontal: 22, paddingVertical: 12 }}>
        <Txt size={16} tone={color.paper} style={{ textAlign: 'center' }}>{message}</Txt>
      </View>
    </View>
  );
}

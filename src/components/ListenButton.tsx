import type { Lang } from '@/i18n';
import { read, useSpeaking } from '@/lib/speech';
import { useT } from '@/lib/useT';
import { RoundButton } from './Button';

export function ListenButton({ id, text, lang, tone, fill, size }: { id: string; text: string; lang: Lang; tone: string; fill?: string; size?: number }) {
  const t = useT();
  const speaking = useSpeaking((state) => state.id === id);
  return <RoundButton icon={speaking ? 'stop' : 'speaker'} label={t(speaking ? 'stop' : 'listen')} onPress={() => void read(id, text, lang)} tone={tone} fill={fill} size={size} />;
}

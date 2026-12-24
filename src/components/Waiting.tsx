import { View } from 'react-native';
import { useStore } from '@/lib/store';
import { useT } from '@/lib/useT';
import { Icon } from './Icon';
import { Txt } from './Txt';

/** Under anything the server doesn't have yet. Words take a moment, a photo can take a while. */
export function Waiting({ tone, size }: { tone: string; size: number }) {
  const t = useT();
  const online = useStore((state) => state.online);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Icon name={online ? 'send' : 'noSignal'} size={size + 3} tone={tone} />
      <Txt size={size} tone={tone}>{t(online ? 'sending' : 'waiting')}</Txt>
    </View>
  );
}

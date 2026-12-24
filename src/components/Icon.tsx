import Svg, { Path } from 'react-native-svg';
import { isRtl } from '@/i18n';
import { useStore } from '@/lib/store';
import { HAND } from './handPaths';

// [path, filled]
const PATHS = {
  mic: [['M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Z', true], ['M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21']],
  speaker: [['M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z', true], ['M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4']],
  stop: [['M8 7h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z', true]],
  back: [['M14.5 5l-7 7 7 7']],
  next: [['M9.5 5l7 7-7 7']],
  check: [['M5 12.5l4.5 4.5L19 7.5']],
  close: [['M6.5 6.5l11 11M17.5 6.5l-11 11']],
  camera: [['M5 7.5h2.6L9.2 5h5.6l1.6 2.5H19A1.8 1.8 0 0 1 20.8 9.3v8A1.8 1.8 0 0 1 19 19.1H5A1.8 1.8 0 0 1 3.2 17.3v-8A1.8 1.8 0 0 1 5 7.5ZM12 16.3a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z']],
  photo: [['M5 4.8h14A1.8 1.8 0 0 1 20.8 6.6v10.8a1.8 1.8 0 0 1-1.8 1.8H5a1.8 1.8 0 0 1-1.8-1.8V6.6A1.8 1.8 0 0 1 5 4.8ZM3.6 16.5l4.7-4.7 4.2 4.2 2.5-2.5 5 5M15.7 9h.01']],
  question: [['M8.4 8.6a3.7 3.7 0 1 1 5.6 3.2c-1.3.8-2 1.6-2 3.2M12 19h.01']],
  send: [['M12 19.5V5M5.5 11.5L12 5l6.5 6.5']],
  people: [['M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M15.5 4.4a3.5 3.5 0 0 1 0 6.2M18.5 14.2a6.5 6.5 0 0 1 3 5.8']],
  chat: [['M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-7l-4.5 4v-4H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 5Z']],
  noSignal: [['M4 4l16 16M8.6 15.4a5 5 0 0 1 6.8 0M5 11.9a10 10 0 0 1 4.6-2.6M19 11.9a10 10 0 0 0-4.7-2.7M12 19h.01']],
  globe: [['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3.5 12h17M12 3.2c3.4 3.4 3.4 14.2 0 17.6M12 3.2c-3.4 3.4-3.4 14.2 0 17.6']],
} satisfies Record<string, [string, boolean?][]>;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 24, tone }: { name: IconName; size?: number; tone: string }) {
  const flip = useStore((state) => /^(back|next|question)$/.test(name) && isRtl(state.lang));
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={flip && { transform: [{ scaleX: -1 }] }}>
      {(PATHS[name] as [string, boolean?][]).map(([d, filled]) => (
        <Path key={d} d={d} stroke={tone} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill={filled ? tone : 'none'} />
      ))}
    </Svg>
  );
}

export function Hand({ size = 24, tone }: { size?: number; tone: string }) {
  return <Svg width={size} height={size} viewBox="0 0 100 100"><Path d={HAND} fill={tone} /></Svg>;
}

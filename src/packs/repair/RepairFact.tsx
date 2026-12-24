import { View } from 'react-native';
import { Hand } from '@/components/Icon';
import { Txt } from '@/components/Txt';
import { fill } from '@/i18n';
import { useStore } from '@/lib/store';
import type { Post } from '@/lib/types';
import { color } from '@/theme';
import stats from './stats.json';
import words from './words.json';

type Item = keyof typeof words.en.items;
type Barrier = keyof typeof words.en.barriers;
type Stat = { tried: number; fixed: number; barrier?: string };
const STATS: Partial<Record<string, Stat>> = stats.items;

/** When something is broken: how often volunteers manage to fix one, and what gets in the way when they can't. */
export function RepairFact({ post }: { post: Post }) {
  const lang = useStore((state) => state.lang);
  const stat = STATS[post.item];
  if (post.kind !== 'need' || !stat) return null;

  const say = words[lang];
  const inTen = Math.round((stat.fixed / stat.tried) * 10);
  const fact = fill(say.fact, { n: inTen }, lang);
  return (
    <View testID="repair" style={{ marginHorizontal: 12, marginTop: 12, backgroundColor: color.paper, borderRadius: 28, padding: 20, gap: 8 }}>
      <Txt size={16} weight="bold" tone={color.quiet}>{say.items[post.item as Item]}</Txt>
      <Txt size={22} weight="bold">{fact}</Txt>
      <View role="img" aria-label={fact} style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 6 }}>
        {Array.from({ length: 10 }, (_, index) => <Hand key={index} size={29} tone={index < inTen ? color.fixed : color.line} />)}
      </View>
      {stat.barrier && <Txt size={17}>{fill(say.why, { reason: say.barriers[stat.barrier as Barrier] }, lang)}</Txt>}
      <Txt size={14} tone={color.quiet}>
        {fill(say.source, { count: stat.tried, year: stats.year.toLocaleString(lang, { useGrouping: false }) }, lang)}
      </Txt>
    </View>
  );
}

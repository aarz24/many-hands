import { useId } from 'react';
import Svg, { ClipPath, Defs, Path } from 'react-native-svg';
import { color } from '@/theme';
import { LEFT, RIGHT } from './handPaths';

export function Logo({ width }: { width: number }) {
  const id = `hand${useId().replace(/\W/g, '')}`;
  return (
    <Svg width={width} height={(width * 90) / 120} viewBox="0 8 120 90">
      <Defs><ClipPath id={id}><Path d={LEFT} /></ClipPath></Defs>
      <Path d={LEFT} fill={color.need} />
      <Path d={RIGHT} fill={color.offer} />
      <Path d={RIGHT} fill={color.together} clipPath={`url(#${id})`} />
    </Svg>
  );
}

import { create } from 'qrcode';
import { useMemo } from 'react';
import { Platform } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { color } from '@/theme';

/** Always dark on white, because that is what every scanner can read. */
export function Qr({ text, size, label }: { text: string; size: number; label: string }) {
  const { path, box } = useMemo(() => {
    const { modules } = create(text, { errorCorrectionLevel: 'M' });
    let d = '';
    for (let y = 0; y < modules.size; y++) {
      for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) d += `M${x + 2} ${y + 2}h1v1h-1z`;
    }
    return { path: d, box: modules.size + 4 };
  }, [text]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${box} ${box}`} role="img" aria-label={label} style={{ backgroundColor: color.paper }}>
      <Path d={path} fill={color.ink} {...(Platform.OS === 'web' && { shapeRendering: 'crispEdges' })} />
    </Svg>
  );
}

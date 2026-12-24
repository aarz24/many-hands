import { useState, type ComponentProps } from 'react';
import { View } from 'react-native';
import { color } from '@/theme';
import { Input } from './Input';
import { Txt } from './Txt';

export function Field({ label, hint, style, ...rest }: ComponentProps<typeof Input> & { label: string; hint?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt size={16} weight="bold">{label}</Txt>
      <Input
        aria-label={label}
        placeholder={hint}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[{ minHeight: 58, borderRadius: 18, paddingHorizontal: 18, backgroundColor: color.paper, borderWidth: 2, borderColor: focused ? color.ink : color.line }, style]}
        {...rest}
      />
    </View>
  );
}

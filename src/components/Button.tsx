import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { color } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

type Props = {
  label: string;
  onPress: () => void;
  icon?: IconName | ReactNode;
  fill?: string;
  text?: string;
  disabledText?: string;
  small?: boolean;
  disabled?: boolean;
  busy?: boolean;
  /** Set for a button that stays on until it is tapped again. */
  checked?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, icon, fill = color.ink, text: enabledText = color.paper, disabledText = color.ink, small, disabled, busy, checked, style }: Props) {
  const text = disabled ? disabledText : enabledText;
  return (
    <Pressable
      role={checked === undefined ? 'button' : 'checkbox'}
      aria-checked={checked}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [{
        minHeight: small ? 48 : 60,
        paddingHorizontal: small ? 20 : 26,
        paddingVertical: 8,
        borderRadius: 30,
        backgroundColor: disabled ? 'rgba(22, 24, 47, 0.16)' : fill,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        opacity: disabled ? 0.6 : pressed ? 0.75 : 1,
      }, style]}
    >
      {typeof icon === 'string' ? <Icon name={icon as IconName} size={small ? 20 : 24} tone={text} /> : icon}
      {busy ? <ActivityIndicator color={text} /> : <Txt size={small ? 16 : 19} weight="bold" tone={text} style={{ textAlign: 'center', flexShrink: 1 }}>{label}</Txt>}
    </Pressable>
  );
}

/** Words that act like a button, for the quieter choices. */
export function Quiet({ label, onPress, tone = color.quiet }: { label: string; onPress: () => void; tone?: string }) {
  return (
    <Pressable role="button" onPress={onPress} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Txt size={16} weight="bold" tone={tone} style={{ textDecorationLine: 'underline' }}>{label}</Txt>
    </Pressable>
  );
}

export function RoundButton({ icon, label, onPress, tone = color.ink, fill = 'transparent', size = 48, disabled }: {
  icon: IconName; label: string; onPress: () => void; tone?: string; fill?: string; size?: number; disabled?: boolean;
}) {
  return (
    <Pressable
      role="button"
      aria-label={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        width: size, height: size, borderRadius: size / 2, backgroundColor: fill,
        alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : pressed ? 0.6 : 1,
      })}
    >
      <Icon name={icon} size={size * 0.5} tone={tone} />
    </Pressable>
  );
}

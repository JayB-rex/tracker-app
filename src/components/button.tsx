import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
};

export function Button({ title, onPress, variant = 'primary', disabled }: Props) {
  const theme = useTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.base,
        primary ? styles.primary : { borderWidth: 1, borderColor: theme.backgroundSelected },
        (pressed || disabled) && styles.dim,
      ]}>
      <ThemedText
        type="smallBold"
        style={primary ? styles.primaryText : variant === 'danger' ? styles.dangerText : undefined}>
        {title}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: Spacing.three, paddingVertical: Spacing.two + 4, paddingHorizontal: Spacing.three, alignItems: 'center' },
  primary: { backgroundColor: '#3c87f7' },
  primaryText: { color: '#ffffff' },
  dangerText: { color: '#e5484d' },
  dim: { opacity: 0.55 },
});

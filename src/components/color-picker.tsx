import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PALETTE } from '@/constants/colors';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  value: string | null;
  onChange: (color: string | null) => void;
  /** If set, the first swatch means "use my profile colour" and selects null. */
  profileColor?: string;
};

export function ColorPicker({ value, onChange, profileColor }: Props) {
  const theme = useTheme();

  function Swatch({ color, selected, label, onPress }: { color: string; selected: boolean; label: string; onPress: () => void }) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        style={[styles.swatch, { backgroundColor: color }, selected && { borderColor: theme.text, borderWidth: 3 }]}>
        {label === 'My colour' && <ThemedText style={styles.me}>Me</ThemedText>}
      </Pressable>
    );
  }

  return (
    <View style={styles.row}>
      {profileColor && (
        <Swatch color={profileColor} label="My colour" selected={value === null} onPress={() => onChange(null)} />
      )}
      {PALETTE.map((c) => (
        <Swatch key={c} color={c} label={c} selected={value === c} onPress={() => onChange(c)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  swatch: { width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  me: { color: '#ffffff', fontSize: 11, fontWeight: '700', lineHeight: 14 },
});

import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addDays, dateKey, GRID_DAYS, gridStart } from '@/lib/dates';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type Props = {
  year: number;
  month: number; // 0-11
  selected: string; // YYYY-MM-DD
  dayColors: Map<string, string[]>; // colours of events on each day (a few distinct ones)
  onSelect: (key: string) => void;
};

export function MonthGrid({ year, month, selected, dayColors, onSelect }: Props) {
  const theme = useTheme();
  const start = gridStart(year, month);
  const todayKey = dateKey(new Date());
  const cells = Array.from({ length: GRID_DAYS }, (_, i) => addDays(start, i));

  return (
    <View>
      <View style={styles.row}>
        {WEEKDAYS.map((d) => (
          <View key={d} style={styles.cell}>
            <ThemedText type="small" themeColor="textSecondary">
              {d}
            </ThemedText>
          </View>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((date) => {
          const key = dateKey(date);
          const inMonth = date.getMonth() === month;
          const isSelected = key === selected;
          const isToday = key === todayKey;
          const colors = dayColors.get(key) ?? [];
          return (
            <Pressable key={key} style={styles.cell} onPress={() => onSelect(key)} accessibilityLabel={key}>
              <View
                style={[
                  styles.day,
                  isSelected && { backgroundColor: theme.text },
                  !isSelected && isToday && { borderWidth: 1, borderColor: theme.textSecondary },
                ]}>
                <ThemedText
                  type="small"
                  themeColor={inMonth ? 'text' : 'textSecondary'}
                  style={[!inMonth && styles.faded, isSelected && { color: theme.background, fontWeight: '700' }]}>
                  {date.getDate()}
                </ThemedText>
                <View style={styles.dots}>
                  {colors.map((c) => (
                    <View key={c} style={[styles.dot, { backgroundColor: c }]} />
                  ))}
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginBottom: Spacing.one },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 2 },
  day: { width: 42, height: 48, borderRadius: Spacing.three, alignItems: 'center', justifyContent: 'center', gap: 2 },
  dots: { flexDirection: 'row', gap: 2, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  faded: { opacity: 0.45 },
});

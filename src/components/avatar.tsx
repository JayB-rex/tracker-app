import { Image, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { DEFAULT_COLOR } from '@/constants/colors';
import type { Profile } from '@/lib/calendar';

export function Avatar({ profile, size = 36 }: { profile?: Partial<Profile> | null; size?: number }) {
  const color = profile?.color ?? DEFAULT_COLOR;
  const initial = (profile?.display_name?.trim()?.[0] ?? '?').toUpperCase();
  const box = { width: size, height: size, borderRadius: size / 2 };

  if (profile?.avatar_url) {
    return <Image source={{ uri: profile.avatar_url }} style={[box, { backgroundColor: color }]} accessibilityLabel="Profile photo" />;
  }
  return (
    <View style={[styles.fallback, box, { backgroundColor: color }]}>
      <ThemedText style={[styles.initial, { fontSize: size * 0.45, lineHeight: size * 0.6 }]}>{initial}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#ffffff', fontWeight: '700' },
});

import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function Home() {
  const { session } = useAuth();

  return (
    <ThemedView style={styles.screen}>
      <ThemedText type="subtitle">You're logged in</ThemedText>
      <ThemedText themeColor="textSecondary">{session?.user.email}</ThemedText>
      <ThemedText themeColor="textSecondary">The shared calendar will go here.</ThemedText>

      <Pressable onPress={() => supabase.auth.signOut()} style={({ pressed }) => [styles.button, pressed && styles.dim]}>
        <ThemedText style={styles.buttonText}>Log out</ThemedText>
      </Pressable>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.three, padding: Spacing.four },
  button: { backgroundColor: '#3c87f7', borderRadius: Spacing.three, paddingVertical: Spacing.three, paddingHorizontal: Spacing.five },
  buttonText: { color: '#ffffff', fontWeight: '700' },
  dim: { opacity: 0.6 },
});

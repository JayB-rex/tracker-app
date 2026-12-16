import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { CalendarSetup } from '@/components/calendar-setup';
import { CalendarView } from '@/components/calendar-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { fetchCalendars, fetchProfiles, type CalendarInfo, type Profile } from '@/lib/calendar';
import { errorMessage, notify } from '@/lib/notify';
import { supabase } from '@/lib/supabase';

export default function Home() {
  const theme = useTheme();
  const router = useRouter();
  const { session } = useAuth();
  const [calendars, setCalendars] = useState<CalendarInfo[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [me, setMe] = useState<Profile | undefined>();

  const reload = useCallback(async (selectId?: string) => {
    try {
      const list = await fetchCalendars();
      setCalendars(list);
      setActiveId((prev) => selectId ?? (list.some((c) => c.id === prev) ? prev : (list[0]?.id ?? null)));
    } catch (e) {
      notify('Could not load calendars', errorMessage(e));
      setCalendars((prev) => prev ?? []);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // Refresh my avatar whenever this screen is shown (e.g. after editing my profile)
  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      fetchProfiles()
        .then((all) => setMe(all[session.user.id]))
        .catch(() => {});
    }, [session])
  );

  const active = calendars?.find((c) => c.id === activeId);
  const showSetup = calendars !== null && (adding || calendars.length === 0);

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
            <View style={styles.header}>
              <ThemedText type="smallBold">{active && !showSetup ? active.name : 'Calendar'}</ThemedText>
              <View style={styles.headerRight}>
                <Pressable onPress={() => router.push('/profile')} hitSlop={8} accessibilityLabel="Your profile">
                  <Avatar profile={me} size={34} />
                </Pressable>
                <Pressable onPress={() => supabase.auth.signOut()} hitSlop={8}>
                  <ThemedText type="small" themeColor="textSecondary">
                    Log out
                  </ThemedText>
                </Pressable>
              </View>
            </View>

            {calendars && calendars.length > 0 && !showSetup && (
              <View style={styles.chips}>
                {calendars.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => setActiveId(c.id)}
                    style={[styles.chip, { backgroundColor: c.id === activeId ? '#3c87f7' : theme.backgroundElement }]}>
                    <ThemedText type="small" style={c.id === activeId ? styles.chipTextActive : undefined}>
                      {c.name}
                    </ThemedText>
                  </Pressable>
                ))}
                <Pressable onPress={() => setAdding(true)} style={[styles.chip, { backgroundColor: theme.backgroundElement }]}>
                  <ThemedText type="small">+ New / join</ThemedText>
                </Pressable>
              </View>
            )}

            {calendars === null && <ThemedText themeColor="textSecondary">Loading...</ThemedText>}

            {showSetup && (
              <CalendarSetup
                onCancel={calendars && calendars.length > 0 ? () => setAdding(false) : undefined}
                onDone={async (id) => {
                  await reload(id);
                  setAdding(false);
                }}
              />
            )}

            {active && !showSetup && <CalendarView key={active.id} calendar={active} />}
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  safe: { flex: 1 },
  scroll: { alignItems: 'center', padding: Spacing.three, paddingBottom: Spacing.six },
  content: { width: '100%', maxWidth: 560, gap: Spacing.four },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { borderRadius: Spacing.four, paddingVertical: Spacing.one + 2, paddingHorizontal: Spacing.three },
  chipTextActive: { color: '#ffffff', fontWeight: '700' },
});

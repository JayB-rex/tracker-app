import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { createCalendar, joinCalendar } from '@/lib/calendar';
import { errorMessage, notify } from '@/lib/notify';

type Props = { onDone: (calendarId: string) => void; onCancel?: () => void };

export function CalendarSetup({ onDone, onCancel }: Props) {
  const theme = useTheme();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const inputStyle = [
    styles.input,
    { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected },
  ];

  async function create() {
    if (!name.trim()) return notify('Name needed', 'Give your calendar a name.');
    setBusy(true);
    try {
      onDone(await createCalendar(name.trim()));
    } catch (e) {
      notify('Could not create calendar', errorMessage(e));
    }
    setBusy(false);
  }

  async function join() {
    if (!code.trim()) return notify('Code needed', 'Enter the invite code you were given.');
    setBusy(true);
    try {
      onDone(await joinCalendar(code));
    } catch (e) {
      notify('Could not join', errorMessage(e));
    }
    setBusy(false);
  }

  return (
    <View style={styles.wrap}>
      <ThemedText type="subtitle">Set up a calendar</ThemedText>

      <View style={styles.section}>
        <ThemedText type="smallBold">Create a new shared calendar</ThemedText>
        <TextInput
          placeholder="Calendar name (e.g. Family)"
          placeholderTextColor={theme.textSecondary}
          value={name}
          onChangeText={setName}
          style={inputStyle}
        />
        <Button title="Create calendar" onPress={create} disabled={busy} />
      </View>

      <View style={styles.section}>
        <ThemedText type="smallBold">Or join one with an invite code</ThemedText>
        <TextInput
          placeholder="Invite code"
          placeholderTextColor={theme.textSecondary}
          autoCapitalize="none"
          autoCorrect={false}
          value={code}
          onChangeText={setCode}
          style={inputStyle}
        />
        <Button title="Join calendar" onPress={join} disabled={busy} variant="secondary" />
      </View>

      {onCancel && <Button title="Cancel" onPress={onCancel} variant="secondary" />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.four },
  section: { gap: Spacing.two },
  input: { borderWidth: 1, borderRadius: Spacing.three, padding: Spacing.three, fontSize: 16 },
});

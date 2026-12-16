import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, useColorScheme, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, MaxContentWidth, Spacing } from '@/constants/theme';
import { notify } from '@/lib/notify';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function signIn() {
    if (!email || !password) return notify('Missing details', 'Enter your email and password.');
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) notify('Login failed', error.message);
    setBusy(false);
  }

  async function signUp() {
    if (!email || !password) return notify('Missing details', 'Enter your email and password.');
    if (password.length < 6) return notify('Password too short', 'Use at least 6 characters.');
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (error) notify('Sign up failed', error.message);
    else if (!data.session) notify('Check your email', 'We sent a confirmation link. Open it, then log in.');
    setBusy(false);
  }

  const inputStyle = [
    styles.input,
    { color: colors.text, backgroundColor: colors.backgroundElement, borderColor: colors.backgroundSelected },
  ];

  return (
    <ThemedView style={styles.screen}>
      <View style={styles.card}>
        <ThemedText type="subtitle">Welcome</ThemedText>
        <ThemedText themeColor="textSecondary">Log in or create an account to continue.</ThemedText>

        <TextInput
          placeholder="Email"
          placeholderTextColor={colors.textSecondary}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          style={inputStyle}
        />
        <TextInput
          placeholder="Password"
          placeholderTextColor={colors.textSecondary}
          secureTextEntry
          autoCapitalize="none"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={signIn}
          style={inputStyle}
        />

        <Pressable
          onPress={signIn}
          disabled={busy}
          style={({ pressed }) => [styles.primary, (pressed || busy) && styles.dim]}>
          <ThemedText style={styles.primaryText}>{busy ? 'Please wait...' : 'Log in'}</ThemedText>
        </Pressable>
        <Pressable
          onPress={signUp}
          disabled={busy}
          style={({ pressed }) => [styles.secondary, { borderColor: colors.backgroundSelected }, (pressed || busy) && styles.dim]}>
          <ThemedText>Create account</ThemedText>
        </Pressable>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.four },
  card: { width: '100%', maxWidth: Math.min(MaxContentWidth, 420), gap: Spacing.three },
  input: { borderWidth: 1, borderRadius: Spacing.three, paddingVertical: Spacing.three, paddingHorizontal: Spacing.three, fontSize: 16 },
  primary: { backgroundColor: '#3c87f7', borderRadius: Spacing.three, paddingVertical: Spacing.three, alignItems: 'center' },
  primaryText: { color: '#ffffff', fontWeight: '700' },
  secondary: { borderWidth: 1, borderRadius: Spacing.three, paddingVertical: Spacing.three, alignItems: 'center' },
  dim: { opacity: 0.6 },
});

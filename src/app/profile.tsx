import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { ColorPicker } from '@/components/color-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { DEFAULT_COLOR } from '@/constants/colors';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { fetchProfiles, removeAvatarFile, updateProfile, uploadAvatar } from '@/lib/calendar';
import { errorMessage, notify } from '@/lib/notify';

export default function ProfileScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id;

  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(DEFAULT_COLOR);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId) return;
    fetchProfiles()
      .then((all) => {
        const me = all[userId];
        if (me) {
          setName(me.display_name ?? '');
          setColor(me.color ?? DEFAULT_COLOR);
          setAvatarUrl(me.avatar_url);
        }
      })
      .catch((e) => notify('Could not load profile', errorMessage(e)))
      .finally(() => setLoaded(true));
  }, [userId]);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  async function pickPhoto() {
    if (!userId) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      setBusy(true);
      const url = await uploadAvatar(userId, asset.uri, asset.mimeType);
      await updateProfile(userId, { avatar_url: url });
      setAvatarUrl(url);
    } catch (e) {
      notify('Could not update photo', errorMessage(e) + '\n\nPhotos must be JPG, PNG or WebP and under 2 MB.');
    }
    setBusy(false);
  }

  async function removePhoto() {
    if (!userId) return;
    setBusy(true);
    try {
      await updateProfile(userId, { avatar_url: null });
      await removeAvatarFile(userId);
      setAvatarUrl(null);
    } catch (e) {
      notify('Could not remove photo', errorMessage(e));
    }
    setBusy(false);
  }

  async function save() {
    if (!userId) return;
    if (!name.trim()) return notify('Name needed', 'Enter a display name.');
    setBusy(true);
    try {
      await updateProfile(userId, { display_name: name.trim(), color });
      goBack();
    } catch (e) {
      notify('Could not save', errorMessage(e));
    }
    setBusy(false);
  }

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
            <Pressable onPress={goBack} hitSlop={8}>
              <ThemedText type="small" themeColor="textSecondary">
                ‹ Back
              </ThemedText>
            </Pressable>

            <ThemedText type="subtitle">Your profile</ThemedText>

            <View style={styles.photoRow}>
              <Avatar profile={{ display_name: name, color, avatar_url: avatarUrl }} size={88} />
              <View style={styles.photoButtons}>
                <Button title="Change photo" onPress={pickPhoto} disabled={busy || !loaded} variant="secondary" />
                {avatarUrl && <Button title="Remove photo" onPress={removePhoto} disabled={busy} variant="secondary" />}
              </View>
            </View>

            <View style={styles.section}>
              <ThemedText type="smallBold">Display name</ThemedText>
              <TextInput
                value={name}
                onChangeText={setName}
                maxLength={40}
                placeholder="Your name"
                placeholderTextColor={theme.textSecondary}
                style={[
                  styles.input,
                  { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected },
                ]}
              />
            </View>

            <View style={styles.section}>
              <ThemedText type="smallBold">Your colour</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Used for your events, unless you pick a different colour for one.
              </ThemedText>
              <ColorPicker value={color} onChange={(c) => c && setColor(c)} />
            </View>

            <Button title="Save" onPress={save} disabled={busy || !loaded} />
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
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.four },
  photoButtons: { gap: Spacing.two },
  section: { gap: Spacing.two },
  input: { borderWidth: 1, borderRadius: Spacing.three, padding: Spacing.three, fontSize: 16 },
});

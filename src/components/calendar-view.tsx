import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { ColorPicker } from '@/components/color-picker';
import { MonthGrid } from '@/components/month-grid';
import { ThemedText } from '@/components/themed-text';
import { DEFAULT_COLOR } from '@/constants/colors';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  addEvent,
  deleteEvent,
  fetchEvents,
  fetchProfiles,
  subscribeToEvents,
  type CalendarInfo,
  type CalEvent,
  type Profile,
} from '@/lib/calendar';
import { useAuth } from '@/lib/auth';
import { addDays, dateKey, dayLabel, formatTime, GRID_DAYS, gridStart, monthLabel, parseTime } from '@/lib/dates';
import { confirmDialog, errorMessage, notify } from '@/lib/notify';

function timeRange(e: CalEvent) {
  return e.ends_at ? `${formatTime(e.starts_at)} – ${formatTime(e.ends_at)}` : formatTime(e.starts_at);
}

export function CalendarView({ calendar }: { calendar: CalendarInfo }) {
  const theme = useTheme();
  const { session } = useAuth();
  const [today] = useState(() => new Date());
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selected, setSelected] = useState(dateKey(today));
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});

  // New-event form
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [showTime, setShowTime] = useState(false);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [color, setColor] = useState<string | null>(null); // null = my profile colour
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const myColor = (session && profiles[session.user.id]?.color) || DEFAULT_COLOR;
  const start = useMemo(() => gridStart(year, month), [year, month]);
  const latestRequest = useRef(0);

  const colorOf = useCallback(
    (e: CalEvent) => e.color ?? (e.created_by ? profiles[e.created_by]?.color : null) ?? DEFAULT_COLOR,
    [profiles]
  );

  const load = useCallback(async () => {
    const id = ++latestRequest.current;
    fetchProfiles().then(setProfiles).catch(() => {});
    try {
      const data = await fetchEvents(calendar.id, start, addDays(start, GRID_DAYS));
      if (id === latestRequest.current) {
        // ignore out-of-date responses
        setEvents(data);
        setLoadError(null);
      }
    } catch (e) {
      // Show one inline message instead of a pop-up on every month change
      if (id === latestRequest.current) setLoadError(errorMessage(e));
    }
  }, [calendar.id, start]);

  useEffect(() => {
    load();
  }, [load]);

  // Live updates: reload when anyone adds, edits or deletes an event
  useEffect(() => subscribeToEvents(calendar.id, load), [calendar.id, load]);

  // Pick up profile changes (name, colour, photo) when returning from the profile screen
  useFocusEffect(
    useCallback(() => {
      fetchProfiles().then(setProfiles).catch(() => {});
    }, [])
  );

  const dayColors = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const e of events) {
      const key = dateKey(new Date(e.starts_at));
      const list = map.get(key) ?? [];
      const c = colorOf(e);
      if (list.length < 3 && !list.includes(c)) list.push(c);
      map.set(key, list);
    }
    return map;
  }, [events, colorOf]);

  const dayEvents = events.filter((e) => dateKey(new Date(e.starts_at)) === selected);

  function goToMonth(offset: number) {
    const target = new Date(year, month + offset, 1);
    const isThisMonth = target.getFullYear() === today.getFullYear() && target.getMonth() === today.getMonth();
    setYear(target.getFullYear());
    setMonth(target.getMonth());
    setSelected(dateKey(isThisMonth ? today : target));
  }

  async function onAdd() {
    if (!title.trim()) return notify('Title needed', 'What is the event?');
    const [y, m, d] = selected.split('-').map(Number);
    const when = new Date(y, m - 1, d);
    let endsAt: Date | null = null;
    let allDay = true;
    if (showTime) {
      if (!startTime.trim()) return notify('Start time needed', 'Enter a start time like 14:30, or remove the time to make it all day.');
      const start = parseTime(startTime);
      if (!start) return notify('Invalid start time', 'Use 24-hour time like 14:30.');
      when.setHours(start.hours, start.minutes);
      allDay = false;
      if (endTime.trim()) {
        const end = parseTime(endTime);
        if (!end) return notify('Invalid end time', 'Use 24-hour time like 16:00.');
        endsAt = new Date(y, m - 1, d, end.hours, end.minutes);
        if (endsAt <= when) return notify('End time too early', 'The end time must be after the start time.');
      }
    }
    setBusy(true);
    try {
      await addEvent(calendar.id, {
        title: title.trim(),
        notes: notes.trim() || null,
        startsAt: when,
        endsAt,
        allDay,
        color,
      });
      setTitle('');
      setNotes('');
      setStartTime('');
      setEndTime('');
      setShowTime(false);
      setColor(null);
      await load();
    } catch (e) {
      notify('Could not add event', errorMessage(e));
    }
    setBusy(false);
  }

  async function onDelete(event: CalEvent) {
    if (!(await confirmDialog('Delete event?', `"${event.title}" will be removed for everyone.`))) return;
    try {
      await deleteEvent(event.id);
      await load();
    } catch (e) {
      notify('Could not delete', errorMessage(e));
    }
  }

  const inputStyle = [
    styles.input,
    { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected },
  ];

  return (
    <View style={styles.wrap}>
      <View style={styles.monthRow}>
        <Pressable onPress={() => goToMonth(-1)} hitSlop={12} accessibilityLabel="Previous month">
          <ThemedText type="subtitle">‹</ThemedText>
        </Pressable>
        <ThemedText type="smallBold" style={styles.monthTitle}>
          {monthLabel(year, month)}
        </ThemedText>
        <Pressable onPress={() => goToMonth(1)} hitSlop={12} accessibilityLabel="Next month">
          <ThemedText type="subtitle">›</ThemedText>
        </Pressable>
      </View>

      {loadError && (
        <View style={styles.errorBox}>
          <ThemedText type="small" style={styles.errorText}>
            Could not load events: {loadError}
          </ThemedText>
          <Pressable onPress={load} hitSlop={8}>
            <ThemedText type="small" style={styles.link}>
              Try again
            </ThemedText>
          </Pressable>
        </View>
      )}

      <MonthGrid year={year} month={month} selected={selected} dayColors={dayColors} onSelect={setSelected} />

      <View style={styles.section}>
        <ThemedText type="smallBold">{dayLabel(selected)}</ThemedText>
        {dayEvents.length === 0 && <ThemedText themeColor="textSecondary">Nothing planned.</ThemedText>}
        {dayEvents.map((e) => {
          const author = e.created_by ? profiles[e.created_by] : undefined;
          return (
            <View key={e.id} style={[styles.event, { backgroundColor: theme.backgroundElement }]}>
              <View style={[styles.stripe, { backgroundColor: colorOf(e) }]} />
              <Avatar profile={author} size={32} />
              <View style={styles.eventText}>
                <ThemedText type="smallBold">
                  {e.all_day ? 'All day' : timeRange(e)} · {e.title}
                </ThemedText>
                {!!e.notes && <ThemedText type="small">{e.notes}</ThemedText>}
                <ThemedText type="small" themeColor="textSecondary">
                  Added by {author?.display_name || 'someone'}
                </ThemedText>
              </View>
              <Pressable onPress={() => onDelete(e)} hitSlop={8} accessibilityLabel={`Delete ${e.title}`}>
                <ThemedText type="small" style={styles.delete}>
                  Delete
                </ThemedText>
              </Pressable>
            </View>
          );
        })}
      </View>

      <View style={styles.section}>
        <ThemedText type="smallBold">Add to this day</ThemedText>
        <TextInput
          placeholder="Event title"
          placeholderTextColor={theme.textSecondary}
          value={title}
          onChangeText={setTitle}
          maxLength={200}
          style={inputStyle}
        />
        <TextInput
          placeholder="Description (optional)"
          placeholderTextColor={theme.textSecondary}
          value={notes}
          onChangeText={setNotes}
          maxLength={1000}
          multiline
          style={[inputStyle, styles.notes]}
        />

        {showTime ? (
          <View style={styles.section}>
            <View style={styles.timeRow}>
              <View style={styles.timeField}>
                <ThemedText type="small" themeColor="textSecondary">
                  Start
                </ThemedText>
                <TextInput
                  placeholder="14:30"
                  placeholderTextColor={theme.textSecondary}
                  value={startTime}
                  onChangeText={setStartTime}
                  style={inputStyle}
                />
              </View>
              <View style={styles.timeField}>
                <ThemedText type="small" themeColor="textSecondary">
                  End (optional)
                </ThemedText>
                <TextInput
                  placeholder="16:00"
                  placeholderTextColor={theme.textSecondary}
                  value={endTime}
                  onChangeText={setEndTime}
                  style={inputStyle}
                />
              </View>
            </View>
            <Pressable
              onPress={() => {
                setShowTime(false);
                setStartTime('');
                setEndTime('');
              }}
              hitSlop={8}>
              <ThemedText type="small" themeColor="textSecondary">
                Remove times (make it all day)
              </ThemedText>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={() => setShowTime(true)} hitSlop={8}>
            <ThemedText type="small" style={styles.link}>
              + Add start and end time (otherwise it's all day)
            </ThemedText>
          </Pressable>
        )}

        <ThemedText type="small" themeColor="textSecondary">
          Colour
        </ThemedText>
        <ColorPicker value={color} onChange={setColor} profileColor={myColor} />

        <Button title="Add event" onPress={onAdd} disabled={busy} />
      </View>

      <View style={styles.section}>
        <ThemedText type="small" themeColor="textSecondary">
          Invite others with this code:
        </ThemedText>
        <ThemedText type="code" selectable>
          {calendar.invite_code}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.four },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthTitle: { fontSize: 18 },
  section: { gap: Spacing.two },
  event: { flexDirection: 'row', alignItems: 'center', borderRadius: Spacing.three, padding: Spacing.three, gap: Spacing.two + 4, overflow: 'hidden' },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  eventText: { flex: 1, gap: 2 },
  delete: { color: '#e5484d' },
  input: { borderWidth: 1, borderRadius: Spacing.three, padding: Spacing.three, fontSize: 16 },
  notes: { minHeight: 84, textAlignVertical: 'top' },
  timeRow: { flexDirection: 'row', gap: Spacing.three },
  timeField: { flex: 1, gap: Spacing.one },
  link: { color: '#3c87f7' },
  errorBox: { borderWidth: 1, borderColor: '#e5484d', borderRadius: Spacing.three, padding: Spacing.three, gap: Spacing.one },
  errorText: { color: '#e5484d' },
});

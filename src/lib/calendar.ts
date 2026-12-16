import { supabase } from './supabase'

export type CalendarInfo = { id: string; name: string; invite_code: string }

export type CalEvent = {
  id: string
  calendar_id: string
  title: string
  notes: string | null
  starts_at: string
  ends_at: string | null
  all_day: boolean
  color: string | null
  created_by: string | null
}

export type Profile = {
  id: string
  display_name: string | null
  color: string | null
  avatar_url: string | null
}

export async function fetchCalendars(): Promise<CalendarInfo[]> {
  const { data, error } = await supabase
    .from('calendars')
    .select('id, name, invite_code')
    .order('created_at')
  if (error) throw error
  return data ?? []
}

export async function createCalendar(name: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_calendar', { cal_name: name })
  if (error) throw error
  return data as string
}

export async function joinCalendar(code: string): Promise<string> {
  const { data, error } = await supabase.rpc('join_calendar', { code })
  if (error) throw error
  return data as string
}

export async function fetchEvents(calendarId: string, from: Date, to: Date): Promise<CalEvent[]> {
  const { data, error } = await supabase
    .from('events')
    .select('id, calendar_id, title, notes, starts_at, ends_at, all_day, color, created_by')
    .eq('calendar_id', calendarId)
    .gte('starts_at', from.toISOString())
    .lt('starts_at', to.toISOString())
    .order('starts_at')
  if (error) throw error
  return data ?? []
}

export type NewEvent = {
  title: string
  notes: string | null
  startsAt: Date
  endsAt: Date | null
  allDay: boolean
  color: string | null // null = use the creator's profile colour
}

export async function addEvent(calendarId: string, e: NewEvent) {
  const { error } = await supabase.from('events').insert({
    calendar_id: calendarId,
    title: e.title,
    notes: e.notes,
    starts_at: e.startsAt.toISOString(),
    ends_at: e.endsAt ? e.endsAt.toISOString() : null,
    all_day: e.allDay,
    color: e.color,
  })
  if (error) throw error
}

export async function deleteEvent(id: string) {
  const { error } = await supabase.from('events').delete().eq('id', id)
  if (error) throw error
}

/** You and everyone you share a calendar with, keyed by user id. */
export async function fetchProfiles(): Promise<Record<string, Profile>> {
  const { data, error } = await supabase.from('profiles').select('id, display_name, color, avatar_url')
  if (error) throw error
  const out: Record<string, Profile> = {}
  for (const p of data ?? []) out[p.id] = p
  return out
}

export async function updateProfile(
  userId: string,
  patch: Partial<Pick<Profile, 'display_name' | 'color' | 'avatar_url'>>
) {
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId)
  if (error) throw error
}

/** Upload a profile photo and return its public URL. */
export async function uploadAvatar(userId: string, uri: string, mimeType?: string | null): Promise<string> {
  const response = await fetch(uri)
  const body = await response.arrayBuffer()
  const path = `${userId}/avatar`
  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, body, { contentType: mimeType ?? 'image/jpeg', upsert: true })
  if (error) throw error
  const { data } = supabase.storage.from('avatars').getPublicUrl(path)
  return `${data.publicUrl}?v=${Date.now()}` // cache-buster so a new photo shows straight away
}

export async function removeAvatarFile(userId: string) {
  await supabase.storage.from('avatars').remove([`${userId}/avatar`])
}

/** Call onChange whenever an event in this calendar is added, edited or deleted. Returns an unsubscribe function. */
export function subscribeToEvents(calendarId: string, onChange: () => void) {
  const channel = supabase
    .channel(`events:${calendarId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'events', filter: `calendar_id=eq.${calendarId}` },
      () => onChange()
    )
    .subscribe()
  return () => {
    supabase.removeChannel(channel)
  }
}

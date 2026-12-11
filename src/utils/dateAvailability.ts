import { requireSupabase } from '../lib/supabase';

const fullyBookedDates = new Set<string>();
let loaded = false;

export async function loadBookedDates() {
  if (loaded) return;
  const { data, error } = await requireSupabase()
    .from('orders')
    .select('event_date');
  if (error) throw error;
  if (data) {
    for (const row of data) {
      if (row.event_date) fullyBookedDates.add(row.event_date);
    }
    loaded = true;
  }
}

export function checkDateAvailability() {
  return {
    // A date is unavailable once a confirmed event is booked for that day.
    // Extend here if capacity limits are introduced (e.g. max 3 events/day).
    isDateUnavailable: (dateStr: string): boolean => {
      if (!dateStr) return false;
      return fullyBookedDates.has(dateStr);
    }
  };
}

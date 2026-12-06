import { supabase } from '../lib/supabaseClient';

const fullyBookedDates = new Set<string>();
let loaded = false;

async function loadBookedDates() {
  if (loaded) return;
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('event_date');
    if (!error && data) {
      for (const row of data) {
        if (row.event_date) fullyBookedDates.add(row.event_date);
      }
      loaded = true;
    }
  } catch {
    // database unreachable; allow all dates rather than blocking the form
  }
}

export function checkDateAvailability() {
  void loadBookedDates();
  return {
    // A date is unavailable once a confirmed event is booked for that day.
    // Extend here if capacity limits are introduced (e.g. max 3 events/day).
    isDateUnavailable: (dateStr: string): boolean => {
      if (!dateStr) return false;
      return fullyBookedDates.has(dateStr);
    }
  };
}

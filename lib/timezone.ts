// Timezone helpers. All deadlines are stored in UTC. Display/input conversion is
// done with the user's selected time zone (or UTC as the global default).

export const DEFAULT_TIMEZONE = 'UTC'

export function getUserTimeZone(userTimeZone?: string | null): string {
  return userTimeZone || DEFAULT_TIMEZONE
}

// Cache for Intl.DateTimeFormat to improve performance by avoiding expensive repeated instantiations
const dateTimeLocalCache = new Map<string, Intl.DateTimeFormat>()

/**
 * Convert a UTC ISO string to a datetime-local input value in the user's timezone.
 * Returns empty string if no date is provided.
 */
export function utcToDateTimeLocal(utcIso: string | Date | null | undefined, timeZone: string): string {
  if (!utcIso) return ''
  const date = typeof utcIso === 'string' ? new Date(utcIso) : utcIso

  let formatter = dateTimeLocalCache.get(timeZone)
  if (!formatter) {
    // ⚡ Bolt Optimization: Using sv-SE locale outputs YYYY-MM-DD HH:mm natively,
    // avoiding the significant CPU overhead of formatToParts() + manual string concatenation
    formatter = new Intl.DateTimeFormat('sv-SE', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    dateTimeLocalCache.set(timeZone, formatter)
  }

  // Replace space/narrow no-break space with 'T' to match standard HTML datetime-local format
  return formatter.format(date).replace(/[\s\u202F]/, 'T')
}

/**
 * Convert a datetime-local input string (interpreted in the user's timezone) to a UTC ISO string.
 * Returns undefined if the input is empty.
 */
export function dateTimeLocalToUtc(localValue: string, timeZone: string): string | undefined {
  if (!localValue) return undefined
  // Parse the local components
  const [datePart, timePart] = localValue.split('T')
  const [year, month, day] = datePart.split('-').map(Number)
  const [hour, minute] = timePart.split(':').map(Number)

  // Create a date object that represents the same wall-clock time in the target timezone.
  // We use the timezone offset to shift from the target timezone to UTC.
  const offsetMinutes = getTimeZoneOffsetMinutes(year, month, day, hour, minute, timeZone)

  const utcDate = new Date(Date.UTC(year, month - 1, day, hour, minute))
  utcDate.setUTCMinutes(utcDate.getUTCMinutes() - offsetMinutes)
  return utcDate.toISOString()
}

// Cache for Intl.DateTimeFormat to improve performance by avoiding expensive repeated instantiations
const timeZoneOffsetCache = new Map<string, Intl.DateTimeFormat>()

/**
 * Get the offset in minutes from the target timezone to UTC for a given local date/time.
 * Positive means the timezone is ahead of UTC.
 */
function getTimeZoneOffsetMinutes(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string
): number {
  // Build an ISO-like string without timezone info and let Intl tell us the offset.
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute))

  // Use Intl.DateTimeFormat to get the offset string for the target timezone.
  let formatter = timeZoneOffsetCache.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'longOffset',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hour12: false,
    })
    timeZoneOffsetCache.set(timeZone, formatter)
  }

  const parts = formatter.formatToParts(date)
  const offsetPart = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT'

  if (offsetPart === 'GMT') return 0

  // Parse offset like "GMT-05:00" or "GMT+09:30"
  const match = offsetPart.match(/GMT([+-])(\d{2}):?(\d{2})?/)
  if (!match) return 0

  const sign = match[1] === '+' ? 1 : -1
  const offsetHours = Number(match[2])
  const offsetMinutes = Number(match[3] || '0')
  return sign * (offsetHours * 60 + offsetMinutes)
}

// Cache for Intl.DateTimeFormat to improve performance by avoiding expensive repeated instantiations
const deadlineFormatCache = new Map<string, Intl.DateTimeFormat>()

/**
 * Format a UTC deadline for display in the user's timezone.
 */
export function formatDeadline(utcIso: string | Date, timeZone: string): string {
  const date = typeof utcIso === 'string' ? new Date(utcIso) : utcIso

  let formatter = deadlineFormatCache.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    deadlineFormatCache.set(timeZone, formatter)
  }

  return formatter.format(date)
}

/**
 * Returns true if the deadline (UTC) has passed relative to now.
 */
export function isDeadlineOverdue(utcIso: string | Date): boolean {
  return new Date(utcIso).getTime() < Date.now()
}

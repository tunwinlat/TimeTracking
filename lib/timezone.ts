// Timezone helpers. All deadlines are stored in UTC. Display/input conversion is
// done with the user's selected time zone (or UTC as the global default).

export const DEFAULT_TIMEZONE = 'UTC'

export function getUserTimeZone(userTimeZone?: string | null): string {
  return userTimeZone || DEFAULT_TIMEZONE
}

/**
 * Convert a UTC ISO string to a datetime-local input value in the user's timezone.
 * Returns empty string if no date is provided.
 */
// Cache formatters for performance
const dateTimeLocalCache = new Map<string, Intl.DateTimeFormat>()
function getCachedDateTimeLocal(timeZone: string): Intl.DateTimeFormat {
  let formatter = dateTimeLocalCache.get(timeZone)
  if (!formatter) {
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
  return formatter
}

export function utcToDateTimeLocal(utcIso: string | Date | null | undefined, timeZone: string): string {
  if (!utcIso) return ''
  const date = typeof utcIso === 'string' ? new Date(utcIso) : utcIso
  return getCachedDateTimeLocal(timeZone).format(date).replace(/[\s\u202F]/, 'T')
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

/**
 * Get the offset in minutes from the target timezone to UTC for a given local date/time.
 * Positive means the timezone is ahead of UTC.
 */
const offsetFormatterCache = new Map<string, Intl.DateTimeFormat>()
function getCachedOffsetFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = offsetFormatterCache.get(timeZone)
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
    offsetFormatterCache.set(timeZone, formatter)
  }
  return formatter
}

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
  const parts = getCachedOffsetFormatter(timeZone).formatToParts(date)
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

/**
 * Format a UTC deadline for display in the user's timezone.
 */
const deadlineFormatterCache = new Map<string, Intl.DateTimeFormat>()
function getCachedDeadlineFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = deadlineFormatterCache.get(timeZone)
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
    deadlineFormatterCache.set(timeZone, formatter)
  }
  return formatter
}

export function formatDeadline(utcIso: string | Date, timeZone: string): string {
  const date = typeof utcIso === 'string' ? new Date(utcIso) : utcIso
  return getCachedDeadlineFormatter(timeZone).format(date)
}

/**
 * Returns true if the deadline (UTC) has passed relative to now.
 */
export function isDeadlineOverdue(utcIso: string | Date): boolean {
  return new Date(utcIso).getTime() < Date.now()
}

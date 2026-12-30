/**
 * Calendar days as whole numbers.
 *
 * A calendar day is the count of days since 1 Jan 1970, with no time or time zone attached.
 * Counting this way keeps "days until" exact across daylight-saving changes, where
 * subtracting two local Date objects can be an hour out.
 */

const MS_PER_DAY = 86_400_000;

const dayFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/**
 * @param {number} year
 * @param {number} month - 1 to 12
 * @param {number} date - 1 to 31
 * @returns {number}
 */
export function toCalendarDay(year, month, date) {
  return Date.UTC(year, month - 1, date) / MS_PER_DAY;
}

/**
 * Today in the student's own time zone.
 * @param {Date} [now]
 * @returns {number}
 */
export function getToday(now = new Date()) {
  return toCalendarDay(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/**
 * Formats a calendar day as "9 Jan", with a non-breaking space so it never splits over two lines.
 * @param {number} day
 * @returns {string}
 */
export function formatCalendarDay(day) {
  return dayFormatter.format(new Date(day * MS_PER_DAY)).replace(' ', '\u00a0');
}

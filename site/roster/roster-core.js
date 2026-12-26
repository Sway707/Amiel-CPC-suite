// Plain data helpers for the Sunday Media Roster builder.
// No browser APIs live here, so the same code runs in the page and in tests.

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const ROLES = [
  { id: 'lead', label: 'Media Lead', color: '#4f4b43', soft: '#ece7dc' },
  { id: 'livestream', label: 'Livestream', color: '#b9512f', soft: '#f8e3d9' },
  { id: 'sound', label: 'Sound', color: '#2f6f5a', soft: '#deeee7' },
  { id: 'slides', label: 'Slides', color: '#8b6214', soft: '#f6ebd2' },
  { id: 'camera', label: 'Camera', color: '#3c5f84', soft: '#e2ebf4' },
  { id: 'lighting', label: 'Lighting', color: '#6f4c88', soft: '#eee4f4' },
  { id: 'photography', label: 'Photography', color: '#277270', soft: '#dcefee' },
];

export const CUSTOM_ROLE = '__custom';
export const CUSTOM_ROLE_META = { id: 'custom', label: 'Other', color: '#5d665f', soft: '#e9ece8' };
export const SAMPLE_MARK = 'sample-roster';
export const MONTH_KEY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const pad2 = (value) => String(value).padStart(2, '0');

/** Local calendar month as YYYY-MM (never UTC, so the month never slips by a day). */
export function toMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export function isMonthKey(value) {
  return typeof value === 'string' && MONTH_KEY_PATTERN.test(value);
}

export function isIsoDate(value) {
  return typeof value === 'string' && ISO_DATE_PATTERN.test(value);
}

export function parseMonthKey(monthKey) {
  if (!isMonthKey(monthKey)) throw new Error('Month must look like YYYY-MM');
  const [year, month] = monthKey.split('-').map(Number);
  return { year, month };
}

export function shiftMonth(monthKey, delta) {
  const { year, month } = parseMonthKey(monthKey);
  const shifted = new Date(year, month - 1 + delta, 1);
  return toMonthKey(shifted);
}

export function monthLabel(monthKey) {
  const { year, month } = parseMonthKey(monthKey);
  return `${MONTHS[month - 1]} ${year}`;
}

export function monthName(monthKey) {
  const { month } = parseMonthKey(monthKey);
  return MONTHS[month - 1];
}

/** All Sundays in a month, as local YYYY-MM-DD strings, in date order. */
export function getSundays(monthKey) {
  const { year, month } = parseMonthKey(monthKey);
  const lastDay = new Date(year, month, 0).getDate();
  const sundays = [];
  for (let day = 1; day <= lastDay; day += 1) {
    const date = new Date(year, month - 1, day, 12);
    if (date.getDay() === 0) sundays.push(`${year}-${pad2(month)}-${pad2(day)}`);
  }
  return sundays;
}

/** Parse YYYY-MM-DD at local noon, avoiding daylight-saving edge cases. */
export function parseIsoDate(iso) {
  if (!isIsoDate(iso)) throw new Error('Date must look like YYYY-MM-DD');
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function formatSundayLong(iso) {
  const date = parseIsoDate(iso);
  return `Sunday ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export function formatSundayFull(iso) {
  return `${formatSundayLong(iso)} ${parseIsoDate(iso).getFullYear()}`;
}

export function formatSundayShort(iso) {
  const date = parseIsoDate(iso);
  return `Sun ${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
}

export function formatDayMonth(iso) {
  const date = parseIsoDate(iso);
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export function formatMonthDay(iso) {
  const date = parseIsoDate(iso);
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
}

export function dayNumber(iso) {
  return pad2(parseIsoDate(iso).getDate());
}

export function shortMonth(iso) {
  return MONTHS_SHORT[parseIsoDate(iso).getMonth()];
}

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function roleMeta(role) {
  const key = String(role || '').trim().toLowerCase();
  return ROLES.find((item) => item.label.toLowerCase() === key || item.id === key) || CUSTOM_ROLE_META;
}

export function roleSortIndex(role) {
  const key = String(role || '').trim().toLowerCase();
  const index = ROLES.findIndex((item) => item.label.toLowerCase() === key || item.id === key);
  return index === -1 ? ROLES.length : index;
}

export function compareShifts(a, b) {
  const byRole = roleSortIndex(a.role) - roleSortIndex(b.role);
  if (byRole !== 0) return byRole;
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
}

export function datesForMemberInMonth(member, monthKey) {
  return (member?.dates || []).filter((date) => isIsoDate(date) && date.slice(0, 7) === monthKey).sort();
}

export function membersForMonth(members, monthKey) {
  return (members || []).filter((member) => datesForMemberInMonth(member, monthKey).length > 0);
}

/**
 * Save a member's dates for one month without touching the dates they serve in other months.
 */
export function mergeMemberDates(existingDates, monthKey, selectedDates) {
  const others = (existingDates || []).filter((date) => isIsoDate(date) && date.slice(0, 7) !== monthKey);
  const fresh = (selectedDates || []).filter((date) => isIsoDate(date) && date.slice(0, 7) === monthKey);
  return [...new Set([...others, ...fresh])].sort();
}

/** Sunday cards for a month, each with its shifts sorted by role, then name. */
export function assignmentsForMonth(members, monthKey) {
  const sundays = getSundays(monthKey);
  return sundays.map((date) => {
    const shifts = [];
    for (const member of members || []) {
      if (datesForMemberInMonth(member, monthKey).includes(date)) {
        shifts.push({ memberId: member.id, name: member.name, role: member.role });
      }
    }
    shifts.sort(compareShifts);
    return { date, shifts };
  });
}

export function rosterStats(members, monthKey) {
  const sundays = getSundays(monthKey);
  const people = membersForMonth(members, monthKey);
  const assignments = assignmentsForMonth(members, monthKey);
  const roleCounts = new Map();

  for (const sunday of assignments) {
    for (const shift of sunday.shifts) {
      const meta = roleMeta(shift.role);
      const key = meta.id;
      if (!roleCounts.has(key)) roleCounts.set(key, { ...meta, count: 0 });
      roleCounts.get(key).count += 1;
    }
  }

  return {
    sundays: sundays.length,
    people: people.length,
    assignments: assignments.reduce((total, sunday) => total + sunday.shifts.length, 0),
    emptySundays: assignments.filter((sunday) => sunday.shifts.length === 0).length,
    roleCounts: [...roleCounts.values()].sort((a, b) => roleSortIndex(a.label) - roleSortIndex(b.label)),
  };
}

/** A friendly starter roster so a first visit is never a blank page. */
export function createSampleMembers(monthKey) {
  const sundays = getSundays(monthKey);
  if (!sundays.length) return [];
  const at = (index) => sundays[Math.min(index, sundays.length - 1)];
  const lastDate = sundays[sundays.length - 1];
  const hasFifthSunday = sundays.length > 4;
  const rows = [
    ['Maria Thomas', 'Livestream', [at(0), at(2), ...(hasFifthSunday ? [lastDate] : [])]],
    ['Joel Mathew', 'Sound', [at(0), at(1), ...(hasFifthSunday ? [lastDate] : [])]],
    ['Grace Philip', 'Slides', sundays],
    ['Aaron Kurian', 'Camera', [at(1), at(3)]],
    ['Rachel John', 'Photography', [at(0), at(2)]],
    ['Priya Nair', 'Lighting', [at(1), at(2)]],
    ['Daniel George', 'Media Lead', [at(3), lastDate]],
  ];
  return rows.map(([name, role, dates], index) => ({
    id: `${SAMPLE_MARK}-${monthKey}-${index + 1}`,
    name,
    role,
    dates: [...new Set(dates)].sort(),
    createdAt: index + 1,
  }));
}

export function isSampleRoster(members) {
  return Boolean(members?.length) && members.every((member) => String(member.id).startsWith(`${SAMPLE_MARK}-`));
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** One row per assignment, in Sunday and role order, ready for a spreadsheet. */
export function buildCsv(members, monthKey) {
  const rows = [['Sunday', 'Date', 'Member', 'Role']];
  for (const sunday of assignmentsForMonth(members, monthKey)) {
    for (const shift of sunday.shifts) {
      rows.push([formatSundayFull(sunday.date), sunday.date, shift.name, shift.role]);
    }
  }
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

export function csvFilename(monthKey) {
  return `sunday-media-roster-${monthKey}.csv`;
}

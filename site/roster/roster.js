import {
  ROLES, CUSTOM_ROLE, SAMPLE_MARK,
  toMonthKey, isMonthKey, isIsoDate, parseMonthKey, shiftMonth, monthLabel, monthName,
  getSundays, formatSundayLong, formatSundayShort, formatDayMonth, formatMonthDay,
  dayNumber, shortMonth, initials, roleMeta, membersForMonth, datesForMemberInMonth,
  mergeMemberDates, assignmentsForMonth, rosterStats, createSampleMembers, isSampleRoster,
  buildCsv, csvFilename,
} from './roster-core.js';

const STORAGE_KEY = 'sunday-media-roster-v1';
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const $ = (id) => document.getElementById(id);
const els = {
  csvBtn: $('csvBtn'), printBtn: $('printBtn'), resetBtn: $('resetBtn'),
  thisMonthBtn: $('thisMonthBtn'), prevMonthBtn: $('prevMonthBtn'), nextMonthBtn: $('nextMonthBtn'),
  monthName: $('monthName'), monthYear: $('monthYear'), monthSub: $('monthSub'),
  sampleBanner: $('sampleBanner'), startFreshBtn: $('startFreshBtn'),
  printTitle: $('printTitle'), printSub: $('printSub'),
  builder: $('builder'), formTitle: $('formTitle'), builderNote: $('builderNote'),
  memberForm: $('memberForm'), memberId: $('memberId'), memberName: $('memberName'), memberRole: $('memberRole'),
  customRoleField: $('customRoleField'), customRole: $('customRole'),
  nameError: $('nameError'), roleError: $('roleError'), customRoleError: $('customRoleError'),
  dateError: $('dateError'), formError: $('formError'), dateChoices: $('dateChoices'), dateHint: $('dateHint'),
  datesField: document.querySelector('.dates-field'), selectAllDates: $('selectAllDates'), clearDates: $('clearDates'),
  submitLabel: $('submitLabel'), cancelEditBtn: $('cancelEditBtn'), privacyText: $('privacyText'),
  rosterMonth: $('rosterMonth'), statPeople: $('statPeople'), statAssignments: $('statAssignments'), statEmpty: $('statEmpty'),
  coverage: $('coverage'), sundayGrid: $('sundayGrid'),
  teamMonth: $('teamMonth'), teamGrid: $('teamGrid'), teamEmpty: $('teamEmpty'),
  toast: $('toast'), toastMsg: $('toastMsg'), toastAction: $('toastAction'),
};

const state = { members: [], month: toMonthKey(new Date()), editingId: null, sample: false };
let selectedDates = new Set();
let toastTimer = null;
let toastUndo = null;

/* ---------- small helpers ---------- */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'ic');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

function makeId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function isoLocal(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function todayIso() {
  return isoLocal(new Date());
}

function nextSundayIso() {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  date.setDate(date.getDate() + ((7 - date.getDay()) % 7));
  return isoLocal(date);
}

function cleanText(value, max) {
  return String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
}

function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

function snapshot() {
  return {
    members: state.members.map((member) => ({ ...member, dates: [...member.dates] })),
    sample: state.sample,
  };
}

function listDatesShort(dates) {
  const labels = [...dates].sort().map(formatMonthDay);
  if (labels.length <= 1) return labels[0] || '';
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}

/* ---------- saving in this browser ---------- */
function cleanStoredMembers(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const cleaned = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const name = cleanText(raw.name, 48);
    const role = cleanText(raw.role, 28);
    if (!name || !role) continue;
    const dates = [...new Set((Array.isArray(raw.dates) ? raw.dates : []).filter(isIsoDate))].sort();
    if (!dates.length) continue;
    let id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 90) : makeId();
    if (seen.has(id)) id = makeId();
    seen.add(id);
    cleaned.push({
      id, name, role, dates,
      createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : cleaned.length + 1,
    });
  }
  return cleaned;
}

function loadInitialState() {
  const currentMonth = toMonthKey(new Date());
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.members)) {
        const members = cleanStoredMembers(parsed.members);
        return {
          members,
          month: isMonthKey(parsed.month) ? parsed.month : currentMonth,
          sample: Boolean(parsed.sample) && isSampleRoster(members),
          hadSave: true,
        };
      }
    }
  } catch {
    // A blocked or broken storage must not stop the roster from working.
  }
  const members = cleanStoredMembers(createSampleMembers(currentMonth));
  return { members, month: currentMonth, sample: isSampleRoster(members), hadSave: false };
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1, month: state.month, members: state.members, sample: state.sample,
    }));
    return true;
  } catch {
    els.privacyText.textContent = 'This browser blocked saving. Export a CSV before you close the page.';
    return false;
  }
}

/* ---------- toast ---------- */
function hideToast() {
  window.clearTimeout(toastTimer);
  els.toast.hidden = true;
  els.toastAction.hidden = true;
  toastUndo = null;
}

function showToast(message, actionLabel, onAction) {
  window.clearTimeout(toastTimer);
  els.toastMsg.textContent = message;
  if (actionLabel && onAction) {
    els.toastAction.textContent = actionLabel;
    els.toastAction.hidden = false;
    toastUndo = onAction;
    toastTimer = window.setTimeout(hideToast, 7000);
  } else {
    els.toastAction.hidden = true;
    toastUndo = null;
    toastTimer = window.setTimeout(hideToast, 4200);
  }
  els.toast.hidden = false;
}

/* ---------- month and date controls ---------- */
function renderMonth() {
  const currentMonth = toMonthKey(new Date());
  const sundays = getSundays(state.month);
  els.monthName.textContent = monthName(state.month);
  els.monthYear.textContent = String(parseMonthKey(state.month).year);
  els.monthSub.textContent = `${sundays.length} Sundays to plan`;
  els.rosterMonth.textContent = monthName(state.month);
  els.teamMonth.textContent = monthName(state.month);
  els.dateHint.textContent = `in ${monthName(state.month)}`;
  els.printTitle.textContent = monthLabel(state.month);
  els.thisMonthBtn.hidden = state.month === currentMonth;
}

function renderDateChoices() {
  els.dateChoices.replaceChildren();
  for (const iso of getSundays(state.month)) {
    const label = el('label', 'date-choice');
    const input = el('input');
    input.type = 'checkbox';
    input.value = iso;
    input.checked = selectedDates.has(iso);
    input.setAttribute('aria-label', formatSundayLong(iso));
    const face = el('span');
    face.append(el('b', '', dayNumber(iso)), el('small', '', shortMonth(iso)));
    label.append(input, face);
    els.dateChoices.append(label);
  }
}

function setMonth(monthKey) {
  if (!isMonthKey(monthKey) || monthKey === state.month) return;
  resetFormUI();
  state.month = monthKey;
  selectedDates = new Set();
  persist();
  hideToast();
  renderAll();
}

/* ---------- form errors and edit mode ---------- */
function clearFieldError(input, errorEl) {
  input?.removeAttribute('aria-invalid');
  if (errorEl) {
    errorEl.hidden = true;
    errorEl.textContent = '';
  }
}

function clearErrors() {
  clearFieldError(els.memberName, els.nameError);
  clearFieldError(els.memberRole, els.roleError);
  clearFieldError(els.customRole, els.customRoleError);
  els.dateError.hidden = true;
  els.dateError.textContent = '';
  els.datesField.classList.remove('has-error');
  els.dateChoices.querySelectorAll('input').forEach((input) => input.removeAttribute('aria-invalid'));
  els.formError.hidden = true;
  els.formError.textContent = '';
}

function setFormError(message) {
  els.formError.textContent = message;
  els.formError.hidden = false;
}

function scrollBuilderIntoView(block = 'nearest') {
  els.builder.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block });
}

function resetFormUI() {
  state.editingId = null;
  els.memberForm.reset();
  els.memberId.value = '';
  els.customRoleField.hidden = true;
  els.customRole.value = '';
  els.formTitle.textContent = 'Add a team member';
  els.builderNote.textContent = 'Enter their name, choose a role, then tick the Sundays they can serve.';
  els.submitLabel.textContent = 'Add to roster';
  els.cancelEditBtn.hidden = true;
  els.builder.classList.remove('is-editing');
  selectedDates = new Set();
  clearErrors();
  renderDateChoices();
}

function startAddForDate(date) {
  if (state.editingId) resetFormUI();
  selectedDates = new Set([date]);
  clearErrors();
  renderDateChoices();
  scrollBuilderIntoView('nearest');
  els.memberName.focus({ preventScroll: true });
  els.builder.classList.remove('is-target');
  void els.builder.offsetWidth;
  els.builder.classList.add('is-target');
  window.setTimeout(() => els.builder.classList.remove('is-target'), 750);
}

function startEdit(memberId) {
  const member = state.members.find((item) => item.id === memberId);
  if (!member) return;
  resetFormUI();
  state.editingId = member.id;
  els.memberId.value = member.id;
  els.memberName.value = member.name;

  const meta = roleMeta(member.role);
  if (meta.id === 'custom') {
    els.memberRole.value = CUSTOM_ROLE;
    els.customRoleField.hidden = false;
    els.customRole.value = member.role;
  } else {
    els.memberRole.value = meta.label;
    els.customRoleField.hidden = true;
    els.customRole.value = '';
  }

  selectedDates = new Set(datesForMemberInMonth(member, state.month));
  renderDateChoices();
  els.formTitle.textContent = 'Edit team member';
  els.builderNote.textContent = `Update ${member.name}'s role or the Sundays they serve in ${monthName(state.month)}.`;
  els.submitLabel.textContent = 'Save changes';
  els.cancelEditBtn.hidden = false;
  els.builder.classList.add('is-editing');
  clearErrors();
  scrollBuilderIntoView('start');
  els.memberName.focus({ preventScroll: true });
}

function cancelEdit() {
  resetFormUI();
  els.memberName.focus({ preventScroll: true });
}

function readForm() {
  clearErrors();
  const name = cleanText(els.memberName.value, 48);
  let firstInvalid = null;

  if (!name) {
    els.memberName.setAttribute('aria-invalid', 'true');
    els.nameError.hidden = false;
    firstInvalid = els.memberName;
  }

  const roleValue = els.memberRole.value;
  let role = '';
  if (!roleValue) {
    els.memberRole.setAttribute('aria-invalid', 'true');
    els.roleError.hidden = false;
    firstInvalid ||= els.memberRole;
  } else if (roleValue === CUSTOM_ROLE) {
    const typed = cleanText(els.customRole.value, 28);
    if (!typed) {
      els.customRole.setAttribute('aria-invalid', 'true');
      els.customRoleError.hidden = false;
      firstInvalid ||= els.customRole;
    } else {
      const known = roleMeta(typed);
      role = known.id === 'custom' ? typed : known.label;
    }
  } else {
    const known = roleMeta(roleValue);
    role = known.id === 'custom' ? roleValue : known.label;
  }

  const dates = [...els.dateChoices.querySelectorAll('input:checked')].map((input) => input.value).sort();
  if (!dates.length) {
    els.datesField.classList.add('has-error');
    els.dateError.textContent = 'Pick at least one Sunday.';
    els.dateError.hidden = false;
    els.dateChoices.querySelectorAll('input').forEach((input) => input.setAttribute('aria-invalid', 'true'));
    firstInvalid ||= els.dateChoices.querySelector('input');
  }

  if (firstInvalid) {
    setFormError('Please check the highlighted fields.');
    firstInvalid.focus();
    return null;
  }

  const duplicate = state.members.find((member) => (
    member.id !== state.editingId
    && member.name.toLocaleLowerCase() === name.toLocaleLowerCase()
    && member.role.toLocaleLowerCase() === role.toLocaleLowerCase()
  ));
  if (duplicate) {
    const clashes = dates.filter((date) => duplicate.dates.includes(date));
    if (clashes.length) {
      setFormError(`${duplicate.name} is already listed as ${duplicate.role} on ${listDatesShort(clashes)}. Edit their existing card to change those Sundays.`);
      els.memberName.focus();
      return null;
    }
  }

  return { name, role, dates, editingId: state.editingId };
}

function handleSubmit(event) {
  event.preventDefault();
  const data = readForm();
  if (!data) return;

  if (data.editingId) {
    const existing = state.members.find((member) => member.id === data.editingId);
    if (!existing) {
      resetFormUI();
      renderAll();
      showToast('That team member was already removed.');
      return;
    }
    const updated = {
      ...existing,
      name: data.name,
      role: data.role,
      dates: mergeMemberDates(existing.dates, state.month, data.dates),
    };
    state.members = state.members.map((member) => (member.id === updated.id ? updated : member));
    state.sample = false;
    persist();
    resetFormUI();
    renderAll();
    showToast(`${data.name}'s schedule updated.`);
    return;
  }

  const member = {
    id: makeId(),
    name: data.name,
    role: data.role,
    dates: [...data.dates].sort(),
    createdAt: Date.now(),
  };
  state.members = [...state.members, member];
  state.sample = false;
  persist();
  resetFormUI();
  renderAll();
  showToast(`${data.name} added to ${plural(data.dates.length, 'Sunday', 'Sundays')}.`);
  els.memberName.focus();
}

/* ---------- roster rendering ---------- */
function createSundayCard(sunday, nextIso) {
  const { date, shifts } = sunday;
  const isNext = date === nextIso;
  const card = el('article', `sunday-card${isNext ? ' is-next' : ''}`);
  card.dataset.date = date;

  const top = el('div', 'sun-top');
  const dateBlock = el('div', 'date-block');
  dateBlock.setAttribute('aria-hidden', 'true');
  dateBlock.append(el('span', 'dow', 'Sun'), el('span', 'day', dayNumber(date)), el('span', 'mon', shortMonth(date)));

  const title = el('div', 'sun-title');
  const heading = el('h3', '', formatDayMonth(date));
  heading.id = `sunday-${date}`;
  card.setAttribute('aria-labelledby', heading.id);
  title.append(heading);
  if (isNext) {
    heading.append(' ');
    title.append(el('span', 'next-tag', date === todayIso() ? 'This Sunday' : 'Next Sunday'));
  }
  title.append(el('span', 'sr-only', shifts.length ? `${plural(shifts.length, 'person', 'people')} serving` : 'No one assigned yet'));

  const count = el('div', 'sun-count');
  count.setAttribute('aria-hidden', 'true');
  count.append(el('strong', '', String(shifts.length)), el('span', '', shifts.length ? 'serving' : 'open'));
  top.append(dateBlock, title, count);

  const list = el('ul', 'shift-list');
  if (!shifts.length) {
    const empty = el('div', 'empty-day');
    const emptyIcon = el('span', 'empty-day-icon');
    emptyIcon.append(icon('plus'));
    empty.append(emptyIcon, el('strong', '', 'No one yet'), el('span', '', 'This Sunday is open. Add someone to cover it.'));
    list.append(empty);
  } else {
    for (const shift of shifts) {
      const meta = roleMeta(shift.role);
      const item = el('li', 'shift');
      item.style.setProperty('--c', meta.color);
      const pip = el('span', 'shift-pip');
      pip.setAttribute('aria-hidden', 'true');
      const text = el('div', 'shift-text');
      text.append(el('span', 'shift-name', shift.name), el('span', 'shift-role', shift.role));
      const remove = el('button', 'shift-remove');
      remove.type = 'button';
      remove.dataset.removeMember = shift.memberId;
      remove.dataset.removeDate = date;
      remove.setAttribute('aria-label', `Remove ${shift.name} from ${formatSundayLong(date)}`);
      remove.title = 'Remove from this Sunday';
      remove.append(icon('close'));
      item.append(pip, text, remove);
      list.append(item);
    }
  }

  const add = el('button', 'add-day');
  add.type = 'button';
  add.dataset.addDate = date;
  add.setAttribute('aria-label', `Add someone to ${formatSundayLong(date)}`);
  add.append(icon('plus'), el('span', '', 'Add someone'));

  card.append(top, list, add);
  return card;
}

function renderRoster() {
  const assignments = assignmentsForMonth(state.members, state.month);
  const nextIso = nextSundayIso();
  els.sundayGrid.replaceChildren(...assignments.map((sunday) => createSundayCard(sunday, nextIso)));
}

function renderCoverage(stats) {
  els.coverage.replaceChildren(...stats.roleCounts.map((role) => {
    const chip = el('span', 'cover-chip');
    chip.style.setProperty('--c', role.color);
    chip.setAttribute('aria-label', `${role.label}: ${plural(role.count, 'assignment', 'assignments')}`);
    const dot = el('i');
    dot.setAttribute('aria-hidden', 'true');
    chip.append(dot, el('span', '', role.label), el('strong', '', String(role.count)));
    return chip;
  }));
}

/* ---------- team rendering ---------- */
function createMemberCard(member) {
  const meta = roleMeta(member.role);
  const monthDates = datesForMemberInMonth(member, state.month);
  const card = el('article', 'member-card');
  card.style.setProperty('--role', meta.color);
  card.style.setProperty('--role-soft', meta.soft);

  const main = el('div', 'member-main');
  const avatar = el('span', 'avatar', initials(member.name));
  avatar.setAttribute('aria-hidden', 'true');
  const text = el('div', 'member-text');
  const heading = el('h3', '', member.name);
  const roleLine = el('span', 'member-role');
  const roleDot = el('i');
  roleDot.setAttribute('aria-hidden', 'true');
  roleLine.append(roleDot, el('span', '', member.role));
  text.append(heading, roleLine);
  main.append(avatar, text);

  const serving = el('div', 'member-serving');
  serving.append(el('span', 'serving-label', `Serving · ${plural(monthDates.length, 'Sunday', 'Sundays')}`));
  const chips = el('div', 'date-chips');
  for (const date of monthDates) chips.append(el('span', 'date-chip', formatSundayShort(date)));
  serving.append(chips);

  const actions = el('div', 'member-actions');
  const edit = el('button', 'member-action');
  edit.type = 'button';
  edit.dataset.action = 'edit';
  edit.dataset.id = member.id;
  edit.setAttribute('aria-label', `Edit ${member.name}`);
  edit.append(icon('pencil'), el('span', '', 'Edit'));

  const remove = el('button', 'member-action danger');
  remove.type = 'button';
  remove.dataset.action = 'remove';
  remove.dataset.id = member.id;
  remove.setAttribute('aria-label', `Remove ${member.name} from the roster`);
  remove.append(icon('trash'), el('span', '', 'Remove'));

  actions.append(edit, remove);
  card.append(main, serving, actions);
  return card;
}

function renderTeam() {
  const members = membersForMonth(state.members, state.month)
    .slice()
    .sort((a, b) => (a.createdAt - b.createdAt) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  els.teamGrid.replaceChildren(...members.map(createMemberCard));
  els.teamEmpty.hidden = members.length > 0;
}

/* ---------- summary and actions ---------- */
function updateButtons(stats) {
  const hasAnyMembers = state.members.length > 0;
  const hasMonthMembers = membersForMonth(state.members, state.month).length > 0;
  els.resetBtn.disabled = !hasAnyMembers;
  els.csvBtn.disabled = stats.assignments === 0;
  els.printBtn.disabled = !hasMonthMembers;
}

function renderAll() {
  renderMonth();
  renderDateChoices();
  renderRoster();
  renderTeam();
  const stats = rosterStats(state.members, state.month);
  els.statPeople.textContent = String(stats.people);
  els.statAssignments.textContent = String(stats.assignments);
  els.statEmpty.textContent = String(stats.emptySundays);
  els.statEmpty.parentElement.classList.toggle('is-alert', stats.emptySundays > 0);
  els.printSub.textContent = `${plural(stats.sundays, 'Sunday', 'Sundays')} · ${plural(stats.people, 'person', 'people')} · ${plural(stats.assignments, 'assignment', 'assignments')}`;
  renderCoverage(stats);
  updateButtons(stats);
  els.sampleBanner.hidden = !state.sample;
}

function removeShift(memberId, date) {
  const member = state.members.find((item) => item.id === memberId);
  if (!member || !member.dates.includes(date)) return;
  const before = snapshot();
  const wasEditing = state.editingId === memberId;
  const remaining = member.dates.filter((item) => item !== date);
  const removedCompletely = remaining.length === 0;

  if (wasEditing) resetFormUI();
  state.members = removedCompletely
    ? state.members.filter((item) => item.id !== memberId)
    : state.members.map((item) => (item.id === memberId ? { ...item, dates: remaining } : item));
  state.sample = false;
  persist();
  renderAll();

  const message = removedCompletely
    ? `${member.name} removed from the roster.`
    : `${member.name} removed from ${formatDayMonth(date)}.`;
  showToast(message, 'Undo', () => {
    state.members = before.members;
    state.sample = before.sample;
    persist();
    renderAll();
    showToast('Change undone.');
  });
}

function removeMember(memberId) {
  const member = state.members.find((item) => item.id === memberId);
  if (!member) return;
  const before = snapshot();
  if (state.editingId === memberId) resetFormUI();
  state.members = state.members.filter((item) => item.id !== memberId);
  state.sample = false;
  persist();
  renderAll();
  showToast(`${member.name} removed from the roster.`, 'Undo', () => {
    state.members = before.members;
    state.sample = before.sample;
    persist();
    renderAll();
    showToast('Change undone.');
  });
}

function clearRoster(message) {
  if (!state.members.length) return;
  const before = snapshot();
  resetFormUI();
  hideToast();
  state.members = [];
  state.sample = false;
  persist();
  renderAll();
  showToast(message, 'Undo', () => {
    state.members = before.members;
    state.sample = before.sample;
    persist();
    renderAll();
    showToast('Change undone.');
  });
}

function exportCsv() {
  const stats = rosterStats(state.members, state.month);
  if (!stats.assignments) return;
  const blob = new Blob([buildCsv(state.members, state.month)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = csvFilename(state.month);
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast(`CSV exported for ${monthLabel(state.month)}.`);
}

/* ---------- events ---------- */
function bindEvents() {
  els.prevMonthBtn.addEventListener('click', () => setMonth(shiftMonth(state.month, -1)));
  els.nextMonthBtn.addEventListener('click', () => setMonth(shiftMonth(state.month, 1)));
  els.thisMonthBtn.addEventListener('click', () => setMonth(toMonthKey(new Date())));

  els.memberRole.addEventListener('change', () => {
    const custom = els.memberRole.value === CUSTOM_ROLE;
    els.customRoleField.hidden = !custom;
    clearFieldError(els.memberRole, els.roleError);
    els.formError.hidden = true;
    if (custom) {
      clearFieldError(els.customRole, els.customRoleError);
      els.customRole.focus();
    } else {
      clearFieldError(els.customRole, els.customRoleError);
    }
  });

  els.customRoleField.addEventListener('input', () => {
    clearFieldError(els.customRole, els.customRoleError);
    els.formError.hidden = true;
  });

  els.memberName.addEventListener('input', () => {
    clearFieldError(els.memberName, els.nameError);
    els.formError.hidden = true;
  });

  els.dateChoices.addEventListener('change', (event) => {
    const input = event.target.closest('input[type=checkbox]');
    if (!input) return;
    if (input.checked) selectedDates.add(input.value);
    else selectedDates.delete(input.value);
    els.datesField.classList.remove('has-error');
    els.dateError.hidden = true;
    els.dateChoices.querySelectorAll('input').forEach((item) => item.removeAttribute('aria-invalid'));
    els.formError.hidden = true;
  });

  els.selectAllDates.addEventListener('click', () => {
    selectedDates = new Set(getSundays(state.month));
    els.dateChoices.querySelectorAll('input').forEach((input) => { input.checked = true; });
    els.datesField.classList.remove('has-error');
    els.dateError.hidden = true;
    els.dateChoices.querySelectorAll('input').forEach((item) => item.removeAttribute('aria-invalid'));
    els.formError.hidden = true;
  });

  els.clearDates.addEventListener('click', () => {
    selectedDates = new Set();
    els.dateChoices.querySelectorAll('input').forEach((input) => { input.checked = false; });
    els.formError.hidden = true;
  });

  els.memberForm.addEventListener('submit', handleSubmit);
  els.cancelEditBtn.addEventListener('click', cancelEdit);

  els.sundayGrid.addEventListener('click', (event) => {
    const remove = event.target.closest('[data-remove-member]');
    if (remove) {
      removeShift(remove.dataset.removeMember, remove.dataset.removeDate);
      return;
    }
    const add = event.target.closest('[data-add-date]');
    if (add) startAddForDate(add.dataset.addDate);
  });

  els.teamGrid.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    if (button.dataset.action === 'edit') startEdit(button.dataset.id);
    if (button.dataset.action === 'remove') removeMember(button.dataset.id);
  });

  els.startFreshBtn.addEventListener('click', () => clearRoster('Sample roster cleared. Start adding your team.'));
  els.resetBtn.addEventListener('click', () => clearRoster('Roster cleared.'));
  els.csvBtn.addEventListener('click', exportCsv);
  els.printBtn.addEventListener('click', () => window.print());

  els.toastAction.addEventListener('click', () => {
    const action = toastUndo;
    hideToast();
    if (action) action();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.editingId) cancelEdit();
  });
}

function init() {
  for (const role of ROLES) {
    const option = el('option', '', role.label);
    option.value = role.label;
    els.memberRole.append(option);
  }
  const other = el('option', '', 'Other role…');
  other.value = CUSTOM_ROLE;
  els.memberRole.append(other);

  const loaded = loadInitialState();
  state.members = loaded.members;
  state.month = loaded.month;
  state.sample = loaded.sample;
  resetFormUI();
  bindEvents();
  renderAll();
  if (!loaded.hadSave) persist();
}

init();

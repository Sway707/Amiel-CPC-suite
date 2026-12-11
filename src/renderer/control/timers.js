// Timers: countdowns (e.g. "service starts in 5:00"), count-down to a clock time, and stopwatches.
// Timer definitions are saved; whether a timer is running is kept for this session only.
import { formatClock } from '../../shared/render.js';

export const TIMER_TYPES = { countdown: 'Countdown (minutes)', until: 'Count down to a time', up: 'Stopwatch (count up)' };

export class Timers {
  constructor(api, onChange) {
    this.api = api;
    this.onChange = onChange;
    this.list = [];
    this.run = new Map(); // id -> { running, end, start, remaining(ms), elapsed(ms) }
  }

  async load() { this.list = await this.api.timers.list(); return this.list; }
  get(id) { return this.list.find((t) => t.id === id); }

  async save(t) {
    const saved = await this.api.timers.save(t);
    const i = this.list.findIndex((x) => x.id === saved.id);
    if (i >= 0) this.list[i] = saved; else this.list.push(saved);
    this.run.delete(saved.id);
    this.onChange();
    return saved;
  }

  async remove(id) { await this.api.timers.delete(id); this.list = this.list.filter((t) => t.id !== id); this.run.delete(id); this.onChange(); }

  /** End time today (or tomorrow if already past) for an "until" timer. */
  static untilEnd(hhmm, now = new Date()) {
    const [h, m] = String(hhmm || '10:00').split(':').map((x) => parseInt(x, 10) || 0);
    const d = new Date(now); d.setHours(h, m, 0, 0);
    if (d.getTime() < now.getTime() - 6 * 3600e3) d.setDate(d.getDate() + 1);
    return d.getTime();
  }

  state(id) {
    const t = this.get(id);
    if (!t) return null;
    let r = this.run.get(id);
    if (!r) {
      r = { running: false, remaining: (t.minutes ?? 5) * 60e3, elapsed: 0 };
      this.run.set(id, r);
    }
    return r;
  }

  isRunning(id) { const t = this.get(id); return t?.type === 'until' ? true : !!this.state(id)?.running; }

  start(id) {
    const t = this.get(id), r = this.state(id);
    if (!t || r.running) return;
    if (t.type === 'up') r.start = Date.now() - r.elapsed;
    else r.end = Date.now() + r.remaining;
    r.running = true;
    this.onChange();
  }

  pause(id) {
    const t = this.get(id), r = this.state(id);
    if (!t || !r.running) return;
    if (t.type === 'up') r.elapsed = Date.now() - r.start;
    else r.remaining = r.end - Date.now();
    r.running = false;
    this.onChange();
  }

  toggle(id) { if (this.state(id)?.running) this.pause(id); else this.start(id); }

  reset(id) { this.run.delete(id); this.onChange(); }

  /** What the outputs need: {end} counting down, {start} counting up, or {text} when paused. */
  resolve(id, now = Date.now()) {
    const t = this.get(id);
    if (!t) return null;
    if (t.type === 'until') return { end: Timers.untilEnd(t.until) };
    const r = this.state(id);
    if (t.type === 'up') return r.running ? { start: r.start } : { text: formatClock(r.elapsed / 1000) };
    return r.running ? { end: r.end } : { text: formatClock(r.remaining / 1000) };
  }

  /** Text for the operator UI right now. */
  display(id, now = Date.now()) {
    const v = this.resolve(id, now);
    if (!v) return '';
    if (v.text != null) return v.text;
    if (v.end) return formatClock((v.end - now) / 1000);
    return formatClock((now - v.start) / 1000);
  }
}

// Audio: background music with a playlist, short sound effects that can overlap, and a metronome.
// Plays through this computer's sound output (or the device picked in the Audio tab).

export const AUDIO_EXT = /\.(mp3|wav|m4a|aac|ogg|oga|flac|opus)$/i;
export const VIDEO_EXT = /\.(mp4|webm|mov|m4v|mkv)$/i;
export const IMAGE_EXT = /\.(png|jpe?g|webp|gif|bmp|svg)$/i;
export function mediaKind(name) { return AUDIO_EXT.test(name) ? 'audio' : VIDEO_EXT.test(name) ? 'video' : IMAGE_EXT.test(name) ? 'image' : 'other'; }
/** Show the original file name, not the unique prefix added on import. */
export function mediaTitle(name) { return String(name).replace(/^[a-z0-9]{6,12}-/, '').replace(/\.[^.]+$/, '').replace(/_/g, ' '); }

const EFFECT_MAX_SECONDS = 30;

export class AudioEngine {
  constructor(onChange) {
    this.onChange = onChange || (() => {});
    this.base = '';
    this.volume = 0.8;
    this.loop = false;
    this.sinkId = '';
    this.playlist = [];
    this.index = -1;
    this.music = null;
    this.effects = new Set();
    this.fadeMs = 1500;
    this.metro = { on: false, bpm: 80, beats: 4, beat: 0, ctx: null, timer: null, next: 0 };
    this._tick = setInterval(() => { if (this.music && !this.music.paused) this.onChange(); }, 500);
  }

  url(name) { return this.base + encodeURIComponent(name); }

  get nowPlaying() {
    const a = this.music;
    if (!a) return null;
    return { name: this.playlist[this.index], time: a.currentTime || 0, duration: isFinite(a.duration) ? a.duration : 0, playing: !a.paused };
  }

  async _apply(el) {
    el.volume = this.volume;
    if (this.sinkId && el.setSinkId) { try { await el.setSinkId(this.sinkId); } catch { /* device gone */ } }
  }

  /** Play a file: clips under 30 s are effects that layer over the music; longer files replace the music. */
  async play(name, { playlist, asMusic = false } = {}) {
    const el = new Audio(this.url(name));
    el.crossOrigin = 'anonymous';
    await this._apply(el);
    await new Promise((res) => { el.addEventListener('loadedmetadata', res, { once: true }); el.addEventListener('error', res, { once: true }); setTimeout(res, 1500); });
    if (isFinite(el.duration) && el.duration > 0 && el.duration < EFFECT_MAX_SECONDS && !asMusic) {
      this.effects.add(el);
      el.addEventListener('ended', () => { this.effects.delete(el); this.onChange(); });
      el.play().catch(() => {});
      this.onChange();
      return 'effect';
    }
    if (playlist) this.playlist = playlist.slice();
    if (!this.playlist.includes(name)) this.playlist = [name];
    this.index = this.playlist.indexOf(name);
    this._stopMusic(0);
    this.music = el;
    el.loop = this.loop && this.playlist.length === 1;
    el.addEventListener('ended', () => this.nextTrack(true));
    el.play().catch(() => {});
    this.onChange();
    return 'music';
  }

  pause() { if (this.music) { if (this.music.paused) this.music.play().catch(() => {}); else this.music.pause(); this.onChange(); } }

  nextTrack(auto = false) {
    if (!this.playlist.length) return;
    let i = this.index + 1;
    if (i >= this.playlist.length) { if (!this.loop && auto) { this._stopMusic(0); this.onChange(); return; } i = 0; }
    this.play(this.playlist[i], { playlist: this.playlist, asMusic: true });
  }

  prevTrack() { if (this.playlist.length) this.play(this.playlist[(this.index - 1 + this.playlist.length) % this.playlist.length], { playlist: this.playlist, asMusic: true }); }

  seek(sec) { if (this.music) { this.music.currentTime = Math.max(0, sec); this.onChange(); } }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.music) this.music.volume = this.volume;
    this.effects.forEach((e) => (e.volume = this.volume));
    this.onChange();
  }

  setLoop(on) { this.loop = !!on; if (this.music) this.music.loop = this.loop && this.playlist.length === 1; this.onChange(); }

  async setSink(id) {
    this.sinkId = id || '';
    for (const el of [this.music, ...this.effects]) if (el) await this._apply(el);
    this.onChange();
  }

  _stopMusic(fadeMs = this.fadeMs) {
    const el = this.music;
    this.music = null;
    if (!el) return;
    if (!fadeMs || el.paused) { el.pause(); el.src = ''; return; }
    const v0 = el.volume, t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / fadeMs);
      el.volume = v0 * (1 - k);
      if (k < 1) requestAnimationFrame(step); else { el.pause(); el.src = ''; }
    };
    requestAnimationFrame(step);
  }

  /** "Clear audio": fade out music, stop effects and the metronome. */
  stopAll(fade = true) {
    this._stopMusic(fade ? this.fadeMs : 0);
    this.effects.forEach((e) => { e.pause(); e.src = ''; });
    this.effects.clear();
    this.metronome(false);
    this.onChange();
  }

  get active() { return !!(this.music && !this.music.paused) || this.effects.size > 0 || this.metro.on; }

  // ---- metronome (Web Audio, sample-accurate scheduling) ----
  metronome(on, opts = {}) {
    const m = this.metro;
    Object.assign(m, { bpm: Math.max(20, Math.min(300, opts.bpm ?? m.bpm)), beats: Math.max(1, Math.min(12, opts.beats ?? m.beats)) });
    if (on === m.on && !opts.restart) { this.onChange(); return; }
    clearInterval(m.timer); m.timer = null;
    m.on = !!on;
    if (m.on) {
      m.ctx ||= new AudioContext();
      m.ctx.resume();
      m.beat = 0;
      m.next = m.ctx.currentTime + 0.06;
      const schedule = () => {
        while (m.next < m.ctx.currentTime + 0.12) {
          const osc = m.ctx.createOscillator(), g = m.ctx.createGain();
          osc.frequency.value = m.beat % m.beats === 0 ? 1600 : 1000;
          g.gain.setValueAtTime(this.volume, m.next);
          g.gain.exponentialRampToValueAtTime(0.001, m.next + 0.05);
          osc.connect(g).connect(m.ctx.destination);
          osc.start(m.next); osc.stop(m.next + 0.06);
          m.next += 60 / m.bpm;
          m.beat++;
        }
      };
      schedule();
      m.timer = setInterval(schedule, 25);
    }
    this.onChange();
  }

  /** Tap tempo: call on each tap; returns the BPM once two or more taps are close together. */
  tap() {
    const now = performance.now();
    this._taps = (this._taps || []).filter((t) => now - t < 2500);
    this._taps.push(now);
    if (this._taps.length < 2) return null;
    const gaps = this._taps.slice(1).map((t, i) => t - this._taps[i]);
    const bpm = Math.round(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length));
    return Math.max(20, Math.min(300, bpm));
  }
}

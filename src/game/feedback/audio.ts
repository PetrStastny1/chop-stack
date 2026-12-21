// Synthesised Web Audio: no sound files. Chops by texture, a bright ping for perfect, a buzz for wrong food,
// a whoosh per flip, a thunk when the knife sticks, a bell and bubbles when the dish is served, coins.
import type { Texture } from '../../content/food.ts'

export class Sound {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noise: AudioBuffer | null = null
  private music: { gain: GainNode; timer: number } | null = null
  enabled = true
  musicOn = true
  private portalMute = false
  private adMute = false

  /** Must run inside a user gesture (iOS). */
  unlock(): void {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!Ctx) return
      this.ctx = new Ctx()
      this.master = this.ctx.createGain()
      this.master.connect(this.ctx.destination)
      const length = this.ctx.sampleRate * 0.5
      this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate)
      const data = this.noise.getChannelData(0)
      let seed = 1
      for (let i = 0; i < length; i++) {
        seed = (seed * 16807) % 2147483647
        data[i] = (seed / 2147483647) * 2 - 1
      }
      this.apply()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    if (this.musicOn) this.startMusic()
  }

  setPortalMute(muted: boolean): void {
    this.portalMute = muted
    this.apply()
  }

  setAdMute(muted: boolean): void {
    this.adMute = muted
    this.apply()
  }

  setEnabled(sound: boolean, music: boolean): void {
    this.enabled = sound
    this.musicOn = music
    this.apply()
    if (music) this.startMusic()
    else this.stopMusic()
  }

  private apply(): void {
    if (!this.master || !this.ctx) return
    const silent = this.portalMute || this.adMute
    this.master.gain.setTargetAtTime(silent ? 0 : 0.8, this.ctx.currentTime, 0.02)
  }

  private get live(): AudioContext | null {
    return this.ctx && this.enabled ? this.ctx : null
  }

  private tone(freq: number, at: number, length: number, type: OscillatorType, volume: number, slideTo?: number): void {
    const ctx = this.live
    if (!ctx || !this.master) return
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, at)
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + length)
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(volume, at + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, at + length)
    o.connect(g).connect(this.master)
    o.start(at)
    o.stop(at + length + 0.02)
  }

  private burst(at: number, length: number, filter: BiquadFilterType, freq: number, volume: number, q = 1): void {
    const ctx = this.live
    if (!ctx || !this.master || !this.noise) return
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = filter
    f.frequency.value = freq
    f.Q.value = q
    const g = ctx.createGain()
    g.gain.setValueAtTime(volume, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + length)
    src.connect(f).connect(g).connect(this.master)
    src.start(at, Math.random() * 0.3)
    src.stop(at + length + 0.02)
  }

  flip(): void {
    const ctx = this.live
    if (!ctx) return
    this.burst(ctx.currentTime, 0.16, 'bandpass', 1800, 0.18, 0.8)
  }

  chop(texture: Texture, perfect: boolean, streak: number): void {
    const ctx = this.live
    if (!ctx) return
    const at = ctx.currentTime
    const f = { crisp: 3200, soft: 1300, meat: 700, bread: 2200, juicy: 1800 }[texture]
    this.burst(at, texture === 'crisp' ? 0.07 : 0.12, 'bandpass', f, 0.55, 1.4)
    if (texture === 'juicy') this.burst(at + 0.03, 0.18, 'lowpass', 900, 0.25)
    this.tone(180, at, 0.08, 'triangle', 0.25, 90)
    if (perfect) {
      const steps = [0, 2, 4, 5, 7, 9, 11, 12]
      const n = 880 * Math.pow(2, steps[Math.min(streak, steps.length - 1)] / 12)
      this.tone(n, at + 0.02, 0.22, 'sine', 0.22)
      this.tone(n * 2, at + 0.02, 0.12, 'sine', 0.06)
    }
  }

  wrong(): void {
    const ctx = this.live
    if (!ctx) return
    const at = ctx.currentTime
    this.tone(160, at, 0.28, 'sawtooth', 0.12, 110)
    this.tone(150, at + 0.12, 0.26, 'square', 0.06, 100)
  }

  stick(): void {
    const ctx = this.live
    if (!ctx) return
    const at = ctx.currentTime
    this.tone(120, at, 0.1, 'sine', 0.4, 60)
    this.burst(at, 0.05, 'lowpass', 600, 0.25)
  }

  clank(): void {
    const ctx = this.live
    if (!ctx) return
    const at = ctx.currentTime
    this.tone(1240, at, 0.3, 'triangle', 0.18)
    this.tone(1780, at, 0.22, 'sine', 0.1)
  }

  tick(): void {
    const ctx = this.live
    if (!ctx) return
    this.tone(1320, ctx.currentTime, 0.12, 'sine', 0.18)
    this.tone(1760, ctx.currentTime + 0.06, 0.14, 'sine', 0.14)
  }

  serve(stars: number): void {
    const ctx = this.live
    if (!ctx) return
    const at = ctx.currentTime
    this.burst(at, 0.4, 'lowpass', 500, 0.35)
    for (let i = 0; i < 5; i++) this.tone(300 + Math.random() * 200, at + 0.05 + i * 0.06, 0.06, 'sine', 0.08, 600)
    const notes = [659, 784, 988, 1319]
    for (let i = 0; i < Math.max(1, stars) + 1; i++) this.tone(notes[i], at + 0.35 + i * 0.12, 0.35, 'triangle', 0.2)
  }

  coin(i = 0): void {
    const ctx = this.live
    if (!ctx) return
    const at = ctx.currentTime + i * 0.035
    this.tone(1568, at, 0.08, 'square', 0.05)
    this.tone(2093, at + 0.04, 0.12, 'square', 0.05)
  }

  ruined(): void {
    const ctx = this.live
    if (!ctx) return
    const at = ctx.currentTime
    for (let i = 0; i < 3; i++) this.tone(392 - i * 60, at + i * 0.18, 0.3, 'triangle', 0.18)
  }

  click(): void {
    const ctx = this.live
    if (!ctx) return
    this.tone(660, ctx.currentTime, 0.05, 'sine', 0.12)
  }

  /** A light kitchen shuffle: plucked bass and marimba-like chords, quiet under the effects. */
  private startMusic(): void {
    const ctx = this.ctx
    if (!ctx || !this.master || this.music || !this.musicOn) return
    const gain = ctx.createGain()
    gain.gain.value = 0.11
    gain.connect(this.master)
    const chords = [
      [261.6, 329.6, 392.0],
      [220.0, 261.6, 329.6],
      [174.6, 220.0, 261.6],
      [196.0, 246.9, 293.7],
    ]
    let beat = 0
    const play = () => {
      if (!this.ctx || !this.music) return
      const at = this.ctx.currentTime + 0.05
      const chord = chords[Math.floor(beat / 8) % chords.length]
      const note = (f: number, t: number, len: number, vol: number, type: OscillatorType) => {
        const o = ctx.createOscillator()
        const g = ctx.createGain()
        o.type = type
        o.frequency.value = f
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
        g.gain.exponentialRampToValueAtTime(0.0001, t + len)
        o.connect(g).connect(gain)
        o.start(t)
        o.stop(t + len + 0.02)
      }
      if (beat % 2 === 0) note(chord[0] / 2, at, 0.25, 0.5, 'triangle')
      if (beat % 4 === 1 || beat % 4 === 3) for (const f of chord) note(f * 2, at, 0.18, 0.12, 'sine')
      if (beat % 8 === 6) note(chord[2] * 2, at, 0.2, 0.15, 'sine')
      beat++
    }
    this.music = { gain, timer: window.setInterval(play, 220) }
  }

  private stopMusic(): void {
    if (!this.music) return
    clearInterval(this.music.timer)
    this.music.gain.disconnect()
    this.music = null
  }
}

import type { Tone } from './shift.ts';

// 사용자의 첫 입력 이후에만 소리 재생. 외부 음원이나 자동 재생 권한은 필요 없다.
export class ShopSound {
  private ctx?: AudioContext;
  private last = -1;
  muted = false;
  unlock() {
    if (this.muted || !window.AudioContext) return;
    this.ctx ??= new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
  }
  private note(hz: number, delay: number, volume: number, duration: number) {
    const c = this.ctx;
    if (!c || this.muted || c.state !== 'running') return;
    const o = c.createOscillator(),
      g = c.createGain(),
      start = c.currentTime + delay;
    o.type = 'sine';
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    o.connect(g).connect(c.destination);
    o.start(start);
    o.stop(start + duration);
  }
  play = (type: Tone) => {
    if (!this.ctx || this.ctx.currentTime - this.last < 0.15) return;
    this.last = this.ctx.currentTime;
    const tones = { bell: [660, 880], coin: [988, 1319], clean: [784, 988, 1175], notice: [523, 659, 784] };
    tones[type].forEach((f, i) => this.note(f, i * 0.072, 0.04, 0.22));
  };
  music(t: number) {
    if (t % 2) return;
    const melody =
      t < 420
        ? [523, 0, 659, 784, 0, 659, 587, 0, 440, 523, 0, 659, 587, 0, 392, 0]
        : [392, 493, 587, 0, 659, 0, 587, 0, 349, 440, 523, 0, 493, 0, 440, 0];
    const k = (t / 2) % melody.length;
    if (melody[k]) this.note(melody[k] / 2, 0, 0.017, 0.43);
    if (k % 4 === 0) this.note([131, 165, 110, 98][k / 4], 0, 0.018, 0.6);
  }
  close() {
    void this.ctx?.close();
    this.ctx = undefined;
  }
}

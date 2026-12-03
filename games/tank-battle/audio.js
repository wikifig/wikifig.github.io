// Short arcade cues are synthesized after the player's first interaction.
const cues = {
  start: [
    [330, 0.08],
    [495, 0.08],
    [660, 0.16],
  ],
  fire: [[185, 0.07, 60]],
  impact: [[92, 0.045, 48]],
  hit: [[290, 0.08, 135]],
  blast: [[105, 0.17, 28]],
  hurt: [
    [220, 0.13, 80],
    [120, 0.17, 45],
  ],
  alarm: [
    [400, 0.12],
    [280, 0.15],
  ],
  clear: [
    [392, 0.1],
    [494, 0.1],
    [587, 0.1],
    [784, 0.24],
  ],
  lose: [
    [294, 0.15],
    [220, 0.15],
    [147, 0.25],
  ],
  shield: [
    [400, 0.08],
    [600, 0.11],
  ],
  rapid: [
    [530, 0.06],
    [710, 0.09],
  ],
  repair: [
    [370, 0.09],
    [555, 0.12],
  ],
};
export class ArcadeAudio {
  constructor(enabled) {
    this.enabled = enabled;
    this.context = null;
  }
  async unlock() {
    if (!this.enabled) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      this.context ??= new Audio();
      this.output ??= this.context.createGain();
      if (!this.connected) {
        this.output.connect(this.context.destination);
        this.connected = true;
      }
      this.output.gain.value = 1;
      if (this.context.state === 'suspended') await this.context.resume();
    } catch {
      /* Gameplay remains available when audio is unavailable. */
    }
  }
  setEnabled(value) {
    this.enabled = value;
    if (this.output) this.output.gain.value = value ? 1 : 0;
  }
  play(id) {
    const ctx = this.context;
    if (!this.enabled || !ctx || ctx.state !== 'running' || !cues[id]) return;
    let at = ctx.currentTime + 0.005;
    for (const [hz, duration, end] of cues[id]) {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.type = ['blast', 'hurt', 'impact'].includes(id) ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(hz, at);
      osc.frequency.exponentialRampToValueAtTime(end || hz, at + duration);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(id === 'fire' ? 0.024 : 0.042, at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
      osc.connect(gain);
      gain.connect(this.output);
      osc.start(at);
      osc.stop(at + duration + 0.005);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      at += duration + 0.018;
    }
  }
}

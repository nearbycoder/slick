export const sampleRate = 24000;
export const sounds = ["Jump","Land","Spring","Stomp","Hit","Fall","Checkpoint","Finish","Click",
  "Note C","Note D","Note E","Note F","Note G","Note A","Note B","High C","Clover Run","Windmill Heights"];

export function renderClip(oil, id) {
  oil.call(6, id);
  const pcm = new Int16Array(oil.read(43));
  for (let i = 0; i < pcm.length; i++) {
    const sample = oil.low[800000 + i*2];
    if (sample > 32767 || sample < -32768) throw new Error("Audio clipping in sound " + id);
    pcm[i] = sample;
  }
  return pcm;
}

export function waveFile(pcm) {
  const wav = new ArrayBuffer(44 + pcm.byteLength);
  const view = new DataView(wav);
  const str = (p, s) => [...s].forEach((c, i) => view.setUint8(p+i, c.charCodeAt(0)));
  const u16 = (p, v) => view.setUint16(p, v, true);
  const u32 = (p, v) => view.setUint32(p, v, true);
  str(0, "RIFF"); u32(4, 36 + pcm.byteLength); str(8, "WAVEfmt ");
  u32(16, 16); u16(20, 1); u16(22, 1); u32(24, sampleRate);
  u32(28, sampleRate * 2); u16(32, 2); u16(34, 16); str(36, "data"); u32(40, pcm.byteLength);
  new Int16Array(wav, 44).set(pcm);
  return new Uint8Array(wav);
}

// Decode on demand and keep playback handles separate from generated PCM.
// The first user gesture unlocks Web Audio on desktop and mobile.
export class Mixer {
  muted = false;
  music = true;
  clips = new Map();
  buffers = new Map();
  offsets = new Map();
  constructor(oil) {
    this.oil = oil;
  }
  pcm(id) {
    if (!this.clips.has(id)) this.clips.set(id, renderClip(this.oil, id));
    return this.clips.get(id);
  }
  unlock() {
    if (this.muted || !window.AudioContext) return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.output = this.ctx.createGain();
      this.output.gain.value = .72;
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -7;
      compressor.knee.value = 7;
      compressor.ratio.value = 6;
      this.output.connect(compressor).connect(this.ctx.destination);
    }
    if (this.ctx.state !== "running") this.ctx.resume().catch(() => {});
  }
  buffer(id) {
    if (!this.buffers.has(id)) {
      const pcm = this.pcm(id);
      const buffer = this.ctx.createBuffer(1,pcm.length,sampleRate);
      const out = buffer.getChannelData(0);
      for (let i=0;i<pcm.length;i++) out[i] = pcm[i] / 32768;
      this.buffers.set(id, buffer);
    }
    return this.buffers.get(id);
  }
  source(id, loop, level) {
    if (!this.ctx || this.muted) return null;
    const source = this.ctx.createBufferSource();
    source.buffer = typeof id==="number" ? this.buffer(id) : id;
    source.loop = loop;
    const gain = this.ctx.createGain();
    gain.gain.value = level;
    source.connect(gain).connect(this.output);
    return {source, gain};
  }
  play(id) {
    this.source(id,false,.9)?.source.start();
  }
  preview(id) {
    this.stopPreview();
    this.unlock();
    this.previewing = this.source(id, false, .86);
    this.previewing?.source.start();
  }
  stopPreview() {
    this.previewing?.source.stop();
    this.previewing = null;
  }
  soundtrack(id) {
    const target = this.ctx && this.music && !this.muted ? id : null;
    if (target === this.track?.id) return;
    if (this.track) {
      const {source, gain, start, id: old} = this.track;
      const t = this.ctx.currentTime;
      this.offsets.set(old,(t - start) % source.buffer.duration);
      gain.gain.setTargetAtTime(0,t,.026);
      source.stop(t + .15);
      this.track = null;
    }
    if (target) {
      const {source,gain} = this.source(target,true,0);
      const offset = this.offsets.get(target) || 0;
      const now = this.ctx.currentTime;
      gain.gain.setTargetAtTime(.49,now,.12);
      source.start(now,offset);
      this.track = {source, gain, id: target, start: now - offset};
    }
  }
  toggle() {
    this.muted = !this.muted;
    this.unlock();
    if (this.ctx) this.output.gain.setTargetAtTime(this.muted ? 0 : .72,this.ctx.currentTime,.018);
    if (this.muted) this.stopPreview();
  }
}

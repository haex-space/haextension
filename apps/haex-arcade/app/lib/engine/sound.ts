/** Plays the sound of the frames one after the other (research R-4). */
import type { SoundSettings } from "../settings";

/** Start this far ahead, so a late drawing does not leave a gap. */
const LEAD_S = 0.05;
/** More queued than this is delay the person would hear; such sound is dropped. */
const MAX_QUEUED_S = 0.2;

export function createSound(context: AudioContext, settings: SoundSettings) {
  const gain = context.createGain();
  gain.connect(context.destination);
  const queued = new Set<AudioBufferSourceNode>();
  let end = 0;

  const apply = ({ volume, muted }: SoundSettings) => (gain.gain.value = muted ? 0 : volume);
  apply(settings);

  return {
    set: apply,
    /** Queues the 16-bit stereo samples of one frame. */
    push(samples: Int16Array, rate: number) {
      const length = samples.length / 2;
      if (!length || end - context.currentTime > MAX_QUEUED_S) return;
      const buffer = context.createBuffer(2, length, rate);
      for (const channel of [0, 1]) {
        const data = buffer.getChannelData(channel);
        for (let i = 0; i < length; i++) data[i] = samples[i * 2 + channel]! / 32768;
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      source.onended = () => queued.delete(source);
      queued.add(source);
      if (end < context.currentTime) end = context.currentTime + LEAD_S;
      source.start(end);
      end += buffer.duration;
    },
    /** Drops what is queued, for a pause. */
    silence() {
      for (const source of queued) source.stop();
      queued.clear();
      end = 0;
    },
    close() {
      this.silence();
      gain.disconnect();
    },
  };
}

export type Sound = ReturnType<typeof createSound>;

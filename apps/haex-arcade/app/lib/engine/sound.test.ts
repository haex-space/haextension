import { describe, expect, it, vi } from "vitest";
import { createSound } from "./sound";

function fakeContext() {
  const sources: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  const gain = { gain: { value: -1 }, connect: () => {}, disconnect: () => {} };
  const context = {
    currentTime: 1,
    destination: {},
    createGain: () => gain,
    createBuffer: (_: number, length: number, rate: number) => {
      const channels = [new Float32Array(length), new Float32Array(length)];
      return { duration: length / rate, getChannelData: (i: number) => channels[i]! };
    },
    createBufferSource: () => {
      const source = { start: vi.fn(), stop: vi.fn(), connect: () => {} };
      sources.push(source);
      return source;
    },
  };
  return { context: context as unknown as AudioContext, sources, gain };
}

const tenth = () => new Int16Array(200);

describe("createSound", () => {
  it("queues the frames one after the other and drops what would be late", () => {
    const { context, sources } = fakeContext();
    const sound = createSound(context, { volume: 1, muted: false });
    for (let i = 0; i < 4; i++) sound.push(tenth(), 1000);
    expect(sources.map((source) => source.start.mock.calls[0]![0])).toEqual([1.05, expect.closeTo(1.15)]);
    sound.silence();
    expect(sources.every((source) => source.stop.mock.calls.length === 1)).toBe(true);
  });

  it("applies volume and mute", () => {
    const { context, gain } = fakeContext();
    const sound = createSound(context, { volume: 0.5, muted: false });
    expect(gain.gain.value).toBe(0.5);
    sound.set({ volume: 0.5, muted: true });
    expect(gain.gain.value).toBe(0);
  });
});

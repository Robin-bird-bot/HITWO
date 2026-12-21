/**
 * A pretend Web Audio for tests (75-phone-memory-for-real.md, section 9): an
 * `AudioContext` whose nodes do nothing, sources that end when the test says,
 * and files whose length is set by name. `fetch` answers with bytes that say
 * how many seconds a file is; decoding makes a buffer that long at the
 * context's rate, in stereo.
 */
import { vi } from 'vitest';

class Param {
  value = 1;
  setValueAtTime() {}
  linearRampToValueAtTime() {}
  cancelScheduledValues() {}
  setTargetAtTime() {}
}

class Node {
  gain = new Param();
  pan = new Param();
  frequency = new Param();
  type = '';
  connect<T>(n: T): T {
    return n;
  }
  disconnect() {}
  start() {}
}

export class FakeSource extends Node {
  buffer: FakeBuffer | null = null;
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  playbackRate = new Param();
  detune = new Param();
  onended: (() => void) | null = null;
  stopped = false;
  stop() {
    this.stopped = true;
  }
  /** The sound reached its end (or its fade did). */
  end() {
    this.onended?.();
  }
}

export class FakeBuffer {
  readonly length: number;
  readonly numberOfChannels: number;
  readonly sampleRate: number;
  constructor(length: number, numberOfChannels: number, sampleRate: number) {
    this.length = length;
    this.numberOfChannels = numberOfChannels;
    this.sampleRate = sampleRate;
  }
  get duration(): number {
    return this.length / this.sampleRate;
  }
}

export interface FakeAudio {
  /** Every context made, with the options it was asked for. */
  made: (AudioContextOptions | undefined)[];
  /** Every buffer source made, in order. */
  sources: FakeSource[];
  /** Decodes so far, by file name. */
  decodes: string[];
  /** The latest context. */
  context(): FakeContext;
}

export class FakeContext {
  currentTime = 0;
  state = 'running';
  destination = new Node();
  sampleRate: number;
  private readonly fake: FakeAudio;
  constructor(fake: FakeAudio, options?: AudioContextOptions) {
    this.fake = fake;
    this.sampleRate = options?.sampleRate ?? 48000;
  }
  createGain() {
    return new Node();
  }
  createStereoPanner() {
    return new Node();
  }
  createBiquadFilter() {
    return new Node();
  }
  createOscillator() {
    return new Node();
  }
  createBufferSource() {
    const s = new FakeSource();
    this.fake.sources.push(s);
    return s;
  }
  decodeAudioData(bytes: ArrayBuffer): Promise<FakeBuffer> {
    const view = new DataView(bytes);
    const seconds = view.getFloat64(0);
    const name = new TextDecoder().decode(new Uint8Array(bytes, 8));
    this.fake.decodes.push(name);
    return Promise.resolve(
      new FakeBuffer(Math.round(seconds * this.sampleRate), 2, this.sampleRate),
    );
  }
  resume() {
    return Promise.resolve();
  }
  suspend() {
    return Promise.resolve();
  }
}

/** The bytes a fake file answers with: its length in seconds, then its name. */
function fileBytes(seconds: number, name: string): ArrayBuffer {
  const text = new TextEncoder().encode(name);
  const out = new ArrayBuffer(8 + text.length);
  new DataView(out).setFloat64(0, seconds);
  new Uint8Array(out, 8).set(text);
  return out;
}

/**
 * Puts the pretend Web Audio in place: `AudioContext` (refusing `sampleRate`
 * when `refuseRate`), `fetch` answering JSON for the manifests and bytes for
 * a file (its seconds from `seconds(name)`), and the window and document bits
 * the engine reaches for.
 */
export function installFakeAudio(opts: {
  manifest?: unknown;
  musicManifest?: unknown;
  seconds: (file: string) => number;
  refuseRate?: boolean;
}): FakeAudio {
  const fake: FakeAudio = {
    made: [],
    sources: [],
    decodes: [],
    context: () => contexts[contexts.length - 1]!,
  };
  const contexts: FakeContext[] = [];
  class Ctx extends FakeContext {
    constructor(options?: AudioContextOptions) {
      if (options?.sampleRate !== undefined && opts.refuseRate) {
        fake.made.push(options);
        throw new DOMException('Not supported', 'NotSupportedError');
      }
      super(fake, options);
      fake.made.push(options);
      contexts.push(this);
    }
  }
  vi.stubGlobal('AudioContext', Ctx);
  // The window's timers are the test's (fake ones too, once installed).
  vi.stubGlobal('window', {
    addEventListener() {},
    removeEventListener() {},
    location: { search: '' },
    get setTimeout() {
      return globalThis.setTimeout;
    },
    get clearTimeout() {
      return globalThis.clearTimeout;
    },
  });
  vi.stubGlobal('document', {
    hidden: false,
    addEventListener() {},
    removeEventListener() {},
  });
  vi.stubGlobal('fetch', (url: string) => {
    const json = (body: unknown) =>
      Promise.resolve({ ok: body !== undefined, json: () => Promise.resolve(body) });
    if (url.endsWith('music/manifest.json')) return json(opts.musicManifest);
    if (url.endsWith('audio/manifest.json')) return json(opts.manifest);
    const name = url.replace(/^.*\//, '').replace(/\.\w+$/, '');
    return Promise.resolve({
      ok: true,
      headers: { get: () => 'audio/ogg' },
      arrayBuffer: () => Promise.resolve(fileBytes(opts.seconds(name), name)),
    });
  });
  return fake;
}

/** Lets every pending promise (fetches, decodes) settle. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

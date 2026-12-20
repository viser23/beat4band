import workletUrl from './capture-worklet.ts?worker&url';

export type SamplesHandler = (samples: Float32Array) => void;
/** Called once the sample rate is known, before any samples are delivered. */
export type HandlerFactory = (sampleRate: number) => SamplesHandler;

export interface CaptureDiagnostics {
  source: 'mic' | 'file';
  sampleRate: number;
  baseLatency?: number;
  /** Effective microphone track settings, as reported by the browser. */
  track?: Pick<MediaTrackSettings, 'echoCancellation' | 'noiseSuppression' | 'autoGainControl' | 'channelCount' | 'sampleRate'> & {
    label: string;
  };
  fileName?: string;
  durationSeconds?: number;
}

export interface CaptureSession {
  readonly sampleRate: number;
  readonly diagnostics: CaptureDiagnostics;
  stop(): Promise<void>;
}

export class CaptureError extends Error {
  constructor(
    readonly code: 'insecure' | 'unsupported' | 'permission-denied' | 'no-device' | 'busy' | 'decode' | 'unknown',
    message: string,
  ) {
    super(message);
  }
}

/** Checks secure context and required APIs; returns an error to show, or null. */
export function checkSupport(): CaptureError | null {
  if (!window.isSecureContext) {
    return new CaptureError(
      'insecure',
      "Il microfono richiede HTTPS (o localhost). Apri l'app da un indirizzo https://.",
    );
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return new CaptureError('unsupported', 'Questo browser non consente di accedere al microfono.');
  }
  if (typeof AudioWorkletNode === 'undefined') {
    return new CaptureError('unsupported', 'Questo browser non supporta AudioWorklet. Usa Chrome aggiornato.');
  }
  return null;
}

async function createGraph(ctx: AudioContext, onSamples: SamplesHandler): Promise<AudioWorkletNode> {
  await ctx.audioWorklet.addModule(workletUrl);
  const node = new AudioWorkletNode(ctx, 'capture-processor', {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    channelCount: 1,
    channelCountMode: 'explicit',
    channelInterpretation: 'speakers',
  });
  node.port.onmessage = (event: MessageEvent<Float32Array>) => onSamples(event.data);
  // Keep the node pulled by the graph without making it audible.
  const mute = ctx.createGain();
  mute.gain.value = 0;
  node.connect(mute).connect(ctx.destination);
  return node;
}

function mapMediaError(err: unknown): CaptureError {
  const name = err instanceof DOMException ? err.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return new CaptureError(
        'permission-denied',
        "Permesso al microfono negato. Riabilitalo dalle impostazioni del sito (icona a sinistra dell'indirizzo → Autorizzazioni → Microfono) e riprova.",
      );
    case 'NotFoundError':
    case 'OverconstrainedError':
      return new CaptureError('no-device', 'Nessun microfono disponibile.');
    case 'NotReadableError':
    case 'AbortError':
      return new CaptureError('busy', "Il microfono è usato da un'altra app. Chiudila e riprova.");
    default:
      return new CaptureError('unknown', `Errore audio: ${err instanceof Error ? err.message : String(err)}`);
  }
}

/** Must be called from a user gesture (click), so the AudioContext can start. */
export async function startMicrophone(createHandler: HandlerFactory): Promise<CaptureSession> {
  const unsupported = checkSupport();
  if (unsupported) throw unsupported;
  // Created synchronously within the gesture to avoid autoplay suspension.
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 1,
      },
      video: false,
    });
  } catch (err) {
    await ctx.close();
    throw mapMediaError(err);
  }
  try {
    const node = await createGraph(ctx, createHandler(ctx.sampleRate));
    const source = ctx.createMediaStreamSource(stream);
    source.connect(node);
    await ctx.resume();
    const track = stream.getAudioTracks()[0];
    const s = track?.getSettings() ?? {};
    return {
      sampleRate: ctx.sampleRate,
      diagnostics: {
        source: 'mic',
        sampleRate: ctx.sampleRate,
        baseLatency: ctx.baseLatency,
        track: {
          label: track?.label ?? '',
          echoCancellation: s.echoCancellation,
          noiseSuppression: s.noiseSuppression,
          autoGainControl: s.autoGainControl,
          channelCount: s.channelCount,
          sampleRate: s.sampleRate,
        },
      },
      async stop() {
        node.port.onmessage = null;
        stream.getTracks().forEach((t) => t.stop());
        await ctx.close();
      },
    };
  } catch (err) {
    stream.getTracks().forEach((t) => t.stop());
    await ctx.close();
    throw err instanceof CaptureError ? err : mapMediaError(err);
  }
}

/** Plays a local audio file through the same analysis chain (and the speakers). */
export async function startFile(file: File, createHandler: HandlerFactory, onEnded: () => void): Promise<CaptureSession> {
  if (typeof AudioWorkletNode === 'undefined') throw checkSupport() ?? new CaptureError('unsupported', 'AudioWorklet non disponibile.');
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  let buffer: AudioBuffer;
  try {
    buffer = await ctx.decodeAudioData(await file.arrayBuffer());
  } catch {
    await ctx.close();
    throw new CaptureError('decode', `Impossibile leggere il file "${file.name}". Prova un WAV, MP3 o M4A.`);
  }
  const node = await createGraph(ctx, createHandler(ctx.sampleRate));
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(node);
  source.connect(ctx.destination);
  let stopped = false;
  source.onended = () => {
    if (!stopped) onEnded();
  };
  source.start();
  await ctx.resume();
  return {
    sampleRate: ctx.sampleRate,
    diagnostics: { source: 'file', sampleRate: ctx.sampleRate, baseLatency: ctx.baseLatency, fileName: file.name, durationSeconds: buffer.duration },
    async stop() {
      stopped = true;
      node.port.onmessage = null;
      try {
        source.stop();
      } catch {
        /* already stopped */
      }
      await ctx.close();
    },
  };
}

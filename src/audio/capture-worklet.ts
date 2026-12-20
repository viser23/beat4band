// AudioWorklet processor: collects mono render quanta (128 samples) into
// larger blocks and posts them to the main thread. No DSP happens here.
// Loaded via `?worker&url`, so it is bundled as a standalone script.

// AudioWorkletGlobalScope is not part of TypeScript's DOM lib.
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}

const BLOCK_SIZE = 2048;

class CaptureProcessor extends AudioWorkletProcessor {
  private block = new Float32Array(BLOCK_SIZE);
  private filled = 0;

  process(inputs: Float32Array[][]): boolean {
    const channels = inputs[0];
    if (!channels || channels.length === 0) return true;
    const frames = channels[0].length;
    for (let i = 0; i < frames; i++) {
      let s = 0;
      for (let c = 0; c < channels.length; c++) s += channels[c][i];
      this.block[this.filled++] = s / channels.length;
      if (this.filled === BLOCK_SIZE) {
        this.port.postMessage(this.block, [this.block.buffer]);
        this.block = new Float32Array(BLOCK_SIZE);
        this.filled = 0;
      }
    }
    return true;
  }
}

registerProcessor('capture-processor', CaptureProcessor);

// Module marker: keeps the ambient declarations above out of the global scope.
export {};

// Loads the single-threaded FFmpeg engine from this site. It does not need
// SharedArrayBuffer, so it also works when a browser does not offer it.
import type { FFmpeg } from '@ffmpeg/ffmpeg';

interface Manifest {
  version: string;
  size: number;
  parts: string[];
}

async function downloadEngine(signal: AbortSignal, onProgress: (fraction: number) => void) {
  const manifestResponse = await fetch('/ffmpeg/manifest.json', { signal, cache: 'no-cache' });
  if (!manifestResponse.ok) throw new Error(`Engine download failed (HTTP ${manifestResponse.status}).`);
  const manifest: Manifest = await manifestResponse.json();
  const folder = `${location.origin}/ffmpeg/${manifest.version}`;
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let received = 0;

  for (const part of manifest.parts) {
    const response = await fetch(`${folder}/${part}`, { signal });
    if (!response.ok || !response.body) throw new Error(`Engine download failed (HTTP ${response.status}).`);
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value as Uint8Array<ArrayBuffer>);
      received += value.length;
      onProgress(received / manifest.size);
    }
  }
  if (received !== manifest.size) throw new Error('Engine download was incomplete. Please try again.');

  return {
    coreURL: `${folder}/ffmpeg-core.js`,
    wasmURL: URL.createObjectURL(new Blob(chunks, { type: 'application/wasm' })),
  };
}

export async function loadEngine(
  engine: FFmpeg,
  signal: AbortSignal,
  onProgress: (fraction: number) => void,
): Promise<void> {
  const urls = await downloadEngine(signal, onProgress);
  try {
    await engine.load(urls, { signal });
  } finally {
    URL.revokeObjectURL(urls.wasmURL);
  }
}

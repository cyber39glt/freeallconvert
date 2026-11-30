import { FFFSType, FFmpeg } from '@ffmpeg/ffmpeg';
import { $, downloadLink, el, errorMessage, progress, setBusy, setupDropzone, status } from '../lib/dom.ts';
import { loadEngine } from '../lib/ffmpeg.ts';
import { renderSelected, setOutputSize } from '../lib/queue.ts';
import { baseName, extensionOf, ffmpegArgs, formatBytes, type MediaJob } from '../lib/files.ts';

const LARGE_FILE = 500 * 1024 * 1024;
const MAX_FILE = 2 * 1024 * 1024 * 1024; // WebAssembly memory cannot go much further.
const VIDEO_EXTENSIONS = ['mp4', 'm4v', 'mov', 'webm', 'mkv', 'avi', 'ogv', 'mpg', 'mpeg', '3gp', 'flv', 'wmv', 'ts'];
const DOWNLOADING = 'Downloading the converter (about 31 MB)';

export default function init(root: HTMLElement): void {
  const job = root.dataset.job as MediaJob;
  let file: File | null = null;
  let engine: FFmpeg | null = null;
  let resultUrl = '';
  let abort: AbortController | null = null;

  const convert = $<HTMLButtonElement>(root, '[data-convert]');
  const cancel = $<HTMLButtonElement>(root, '[data-cancel]');
  const clear = $<HTMLButtonElement>(root, '[data-clear]');
  const selected = $(root, '[data-selected]');
  const result = $(root, '[data-result]');

  const unsupported = typeof WebAssembly !== 'object' || typeof Worker !== 'function';
  $(root, '[data-unsupported]').hidden = !unsupported;
  $(root, '[data-compat]').hidden = unsupported || typeof SharedArrayBuffer !== 'undefined';

  const value = (selector: string) => root.querySelector<HTMLSelectElement>(selector)?.value ?? '';

  function resetResult(): void {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultUrl = '';
    result.replaceChildren();
  }

  function render(): void {
    renderSelected(selected, file);
    convert.disabled = !file || unsupported;
    clear.hidden = !file;
  }

  /** Shuts the engine down. The next conversion starts a fresh one. */
  function discardEngine(): void {
    engine?.terminate();
    engine = null;
  }

  setupDropzone(root, ([next]) => {
    if (!next) return;
    if (!next.type.startsWith('video/') && !VIDEO_EXTENSIONS.includes(extensionOf(next.name))) {
      status(root, 'Please choose a video file, such as MP4, MOV or WebM.', 'error');
      return;
    }
    if (next.size >= MAX_FILE) {
      status(root, 'This file is 2 GB or larger, which is too large to convert inside a browser.', 'error');
      return;
    }
    resetResult();
    file = next;
    status(root, next.size > LARGE_FILE ? 'This is a large file. It may be slow or run out of memory, especially on phones.' : '');
    render();
  });

  clear.addEventListener('click', () => {
    resetResult();
    file = null;
    status(root, '');
    render();
  });
  root.querySelectorAll('select').forEach((select) => select.addEventListener('change', resetResult));

  cancel.addEventListener('click', () => {
    abort?.abort();
    discardEngine();
  });

  convert.addEventListener('click', async () => {
    if (!file) return;
    const source = file;
    const controller = new AbortController();
    abort = controller;
    resetResult();
    status(root, '');
    setBusy(root, true);
    cancel.hidden = false;
    cancel.disabled = false;

    const logs: string[] = [];
    let loading = false;

    try {
      if (!engine) {
        loading = true;
        const created = new FFmpeg();
        engine = created;
        progress(root, 0, DOWNLOADING);
        await loadEngine(created, controller.signal, (fraction) =>
          progress(root, fraction, fraction < 1 ? DOWNLOADING : 'Starting the converter'),
        );
        loading = false;
      }
      controller.signal.throwIfAborted();
      const active = engine!;
      const onLog = ({ message }: { message: string }) => {
        logs.push(message);
        if (logs.length > 200) logs.shift();
      };
      const onProgress = ({ progress: fraction }: { progress: number }) => {
        // FFmpeg sometimes reports odd values for files with unusual timestamps.
        if (fraction >= 0 && fraction <= 1) progress(root, fraction, 'Converting');
      };
      active.on('log', onLog);
      active.on('progress', onProgress);
      progress(root, 0, 'Converting');

      const input = `source.${extensionOf(source.name) || 'bin'}`;
      const output = `output.${job}`;
      let data: Uint8Array;
      try {
        await active.createDir('/input');
        // Mounting reads the file in place instead of copying it into memory.
        await active.mount(FFFSType.WORKERFS, { blobs: [{ name: input, data: source }] }, '/input');
        const code = await active.exec(
          ffmpegArgs(job, `/input/${input}`, output, {
            bitrate: value('[data-bitrate]'),
            crf: value('[data-crf]'),
            maxHeight: value('[data-max-height]'),
          }),
        );
        if (code !== 0) {
          const log = logs.join('\n');
          if (job === 'mp3' && /does not contain any stream/i.test(log)) {
            throw new Error('This video has no audio track, so there is nothing to extract.');
          }
          if (job === 'mp4' && /matches no streams/i.test(log)) {
            throw new Error('This file has no video track.');
          }
          throw new Error('The file could not be converted. It may be damaged or use an unsupported codec.');
        }
        data = (await active.readFile(output)) as Uint8Array;
        await active.deleteFile(output);
        await active.unmount('/input');
        await active.deleteDir('/input');
      } finally {
        active.off('log', onLog);
        active.off('progress', onProgress);
      }

      const type = job === 'mp3' ? 'audio/mpeg' : 'video/mp4';
      const blob = new Blob([data as Uint8Array<ArrayBuffer>], { type });
      const suffix = job === 'mp4' && extensionOf(source.name) === 'mp4' ? '-converted' : '';
      const name = `${baseName(source.name)}${suffix}.${job}`;
      resultUrl = URL.createObjectURL(blob);
      const preview = el(job === 'mp3' ? 'audio' : 'video', { src: resultUrl, controls: true, className: 'w-full rounded-lg' });
      const link = downloadLink(resultUrl, name, `Download ${job.toUpperCase()} (${formatBytes(blob.size)})`);
      link.className = 'btn-primary';
      result.append(preview, link);
      setOutputSize(root, blob.size);
      status(root, 'Done! Preview the result, then download it.', 'success');
    } catch (error) {
      // A failed run can leave the engine in a bad state, so start over next time.
      discardEngine();
      if (controller.signal.aborted) {
        status(root, 'Conversion cancelled.');
      } else {
        console.error(error, logs.slice(-20).join('\n'));
        if (loading) {
          status(root, `The converter could not start. Check your connection, then try a current version of Chrome, Edge, Firefox or Safari. Strict privacy or lockdown modes can block it. (${errorMessage(error)})`, 'error');
        } else if (/memory/i.test(errorMessage(error))) {
          status(root, 'The browser ran out of memory. Try a smaller file or a lower resolution.', 'error');
        } else {
          status(root, errorMessage(error), 'error');
        }
      }
    } finally {
      abort = null;
      cancel.hidden = true;
      progress(root, null);
      setBusy(root, false);
    }
  });

  render();
}

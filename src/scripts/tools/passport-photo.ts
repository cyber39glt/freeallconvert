import { decodeImage } from '../lib/canvas.ts';
import { drawRegion, jpegEncoder } from '../lib/canvas-fit.ts';
import { $, downloadLink, el, errorMessage, nextFrame, progress, setBusy, setupDropzone, status } from '../lib/dom.ts';
import { baseName, formatBytes, imageTypeOf } from '../lib/files.ts';
import { renderSelected, setOutputSize } from '../lib/queue.ts';
import { cropRect, fitImage, PASSPORT_PRESETS, PRINT_DPI, setJpegDpi, targetBytes, type PassportPreset } from '../lib/targets.ts';

export default function init(root: HTMLElement): void {
  let file: File | null = null;
  let image: ImageBitmap | null = null;
  let resultUrl = '';
  let loadId = 0;

  const preset = $<HTMLSelectElement>(root, '[data-preset]');
  const target = $<HTMLSelectElement>(root, '[data-target]');
  const zoom = $<HTMLInputElement>(root, '[data-zoom]');
  const panX = $<HTMLInputElement>(root, '[data-pan-x]');
  const panY = $<HTMLInputElement>(root, '[data-pan-y]');
  const convert = $<HTMLButtonElement>(root, '[data-convert]');
  const clear = $<HTMLButtonElement>(root, '[data-clear]');
  const selected = $(root, '[data-selected]');
  const editor = $(root, '[data-editor]');
  const preview = $<HTMLCanvasElement>(root, '[data-crop-preview]');
  const sizeNote = $(root, '[data-size-note]');
  const result = $(root, '[data-result]');

  const size = () => PASSPORT_PRESETS[preset.value as PassportPreset];
  const region = () => {
    const { width, height } = size();
    return cropRect(image!.width, image!.height, width, height, Number(zoom.value) / 100, Number(panX.value) / 100, Number(panY.value) / 100);
  };

  function resetResult(): void {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultUrl = '';
    result.replaceChildren();
  }

  function draw(): void {
    if (!image) return;
    const { width, height } = size();
    const crop = region();
    drawRegion(preview, image, crop, width, height);
    // Fewer source pixels than output pixels means the photo is being enlarged.
    sizeNote.textContent =
      crop.width < width - 1
        ? `Output: ${width}×${height} px. This crop has too few pixels, so the photo may look soft. Zoom out or use a larger photo.`
        : `Output: ${width}×${height} px at ${PRINT_DPI} DPI.`;
  }

  function render(): void {
    renderSelected(selected, file);
    editor.hidden = !image;
    convert.disabled = !image;
    clear.hidden = !file;
  }

  function unload(): void {
    loadId += 1;
    image?.close();
    image = null;
    file = null;
    resetResult();
  }

  setupDropzone(root, async ([next]) => {
    if (!next || !['image/jpeg', 'image/png'].includes(imageTypeOf(next) ?? '')) {
      status(root, 'Please choose a JPG or PNG photo.', 'error');
      return;
    }
    unload();
    const mine = loadId;
    status(root, '');
    render();
    try {
      const decoded = await decodeImage(next);
      if (mine !== loadId) return decoded.close();
      image = decoded;
      file = next;
      zoom.value = '100';
      panX.value = panY.value = '50';
      render();
      draw();
    } catch (error) {
      status(root, errorMessage(error), 'error');
    }
  });

  clear.addEventListener('click', () => {
    unload();
    status(root, '');
    render();
  });
  for (const control of [preset, target, zoom, panX, panY]) {
    control.addEventListener('input', () => {
      resetResult();
      status(root, '');
      draw();
    });
  }

  // Dragging the preview moves the crop. The sliders do the same from a keyboard.
  let drag: { x: number; y: number } | null = null;
  preview.addEventListener('pointerdown', (event) => {
    if (zoom.disabled) return;
    drag = { x: event.clientX, y: event.clientY };
    preview.setPointerCapture(event.pointerId);
  });
  preview.addEventListener('pointermove', (event) => {
    if (!drag || !image) return;
    const crop = region();
    const box = preview.getBoundingClientRect();
    const move = (slider: HTMLInputElement, pixels: number, shown: number, cropped: number, whole: number) => {
      const spare = whole - cropped;
      if (spare > 0.5) slider.value = String(Math.min(100, Math.max(0, Number(slider.value) - ((pixels * cropped) / shown / spare) * 100)));
    };
    move(panX, event.clientX - drag.x, box.width, crop.width, image.width);
    move(panY, event.clientY - drag.y, box.height, crop.height, image.height);
    drag = { x: event.clientX, y: event.clientY };
    panX.dispatchEvent(new Event('input', { bubbles: true }));
  });
  for (const type of ['pointerup', 'pointercancel']) preview.addEventListener(type, () => (drag = null));

  convert.addEventListener('click', async () => {
    if (!file || !image) return;
    const source = file;
    const { width, height } = size();
    const kb = Number(target.value); // 0 means no limit.
    resetResult();
    status(root, '');
    setBusy(root, true);
    progress(root, 0.4, 'Creating the photo');
    await nextFrame();
    const encoder = jpegEncoder(image, region());
    try {
      const best = kb
        ? await fitImage(encoder.encode, { width, height, maxBytes: targetBytes(kb), fixedSize: true })
        : { data: await encoder.encode(width, height, 0.95), quality: 0.95, fits: true };
      if (!best.fits) throw new Error(`This photo cannot fit in ${kb}KB at ${width}×${height} pixels. Choose a larger file size.`);
      const bytes = setJpegDpi(new Uint8Array(await best.data.arrayBuffer()), PRINT_DPI);
      const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' });
      resultUrl = URL.createObjectURL(blob);
      const link = downloadLink(resultUrl, `${baseName(source.name)}-${preset.value}.jpg`, `Download JPG (${formatBytes(blob.size)})`);
      link.className = 'btn-primary';
      result.append(el('img', { src: resultUrl, alt: 'Finished passport photo', className: 'w-40 rounded-md border border-line' }), link);
      setOutputSize(root, blob.size);
      const low = kb && best.quality < 0.4 ? ' The quality had to be lowered a lot, so check the photo closely.' : '';
      status(root, `Done: ${width}×${height} px${kb ? `, at or under ${kb}KB` : ''}. Check your authority's photo rules before using it.${low}`, 'success');
    } catch (error) {
      status(root, errorMessage(error), 'error');
    } finally {
      encoder.release();
      progress(root, null);
      setBusy(root, false);
    }
  });

  render();
}

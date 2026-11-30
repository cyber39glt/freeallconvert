import JSZip from 'jszip';
import { uniqueName } from './files.ts';

export async function makeZip(
  files: { name: string; blob: Blob }[],
  onProgress?: (fraction: number) => void,
): Promise<Blob> {
  const zip = new JSZip();
  const used = new Set<string>();
  for (const file of files) zip.file(uniqueName(file.name, used), file.blob);
  // The files are already compressed, so storing them as they are is much faster.
  return zip.generateAsync({ type: 'blob', compression: 'STORE' }, (meta) => onProgress?.(meta.percent / 100));
}

// A reorderable file list, used by both PDF builders.
import { button } from './dom.ts';
import { moveItem } from './files.ts';
import { queueRow } from './queue.ts';

export function createOrderedList(list: HTMLElement, onChange: (files: File[]) => void) {
  let files: File[] = [];
  const previews = new Map<File, string>(); // Thumbnails for image files.

  function previewFor(file: File): string | undefined {
    if (!file.type.startsWith('image/')) return undefined;
    if (!previews.has(file)) previews.set(file, URL.createObjectURL(file));
    return previews.get(file);
  }

  function set(next: File[]): void {
    files = next;
    for (const [file, url] of previews) {
      if (!files.includes(file)) {
        URL.revokeObjectURL(url);
        previews.delete(file);
      }
    }
    list.replaceChildren(
      ...files.map((file, index) => {
        const up = button('↑', () => set(moveItem(files, index, index - 1)));
        up.ariaLabel = `Move ${file.name} up`;
        up.disabled = index === 0;
        const down = button('↓', () => set(moveItem(files, index, index + 1)));
        down.ariaLabel = `Move ${file.name} down`;
        down.disabled = index === files.length - 1;
        const remove = button('Remove', () => set(files.filter((_, i) => i !== index)));
        remove.ariaLabel = `Remove ${file.name}`;
        return queueRow({
          name: file.name,
          size: file.size,
          note: `#${index + 1}`,
          preview: previewFor(file),
          actions: [up, down, remove],
        });
      }),
    );
    onChange(files);
  }

  return { get: () => files, set };
}

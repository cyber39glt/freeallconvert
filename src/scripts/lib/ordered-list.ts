// A reorderable file list, used by both PDF builders.
import { button, el } from './dom.ts';
import { formatBytes, moveItem } from './files.ts';

export function createOrderedList(list: HTMLElement, onChange: (files: File[]) => void) {
  let files: File[] = [];

  function set(next: File[]): void {
    files = next;
    list.replaceChildren(
      ...files.map((file, index) => {
        const up = button('↑', () => set(moveItem(files, index, index - 1)));
        up.ariaLabel = `Move ${file.name} up`;
        up.disabled = index === 0;
        const down = button('↓', () => set(moveItem(files, index, index + 1)));
        down.ariaLabel = `Move ${file.name} down`;
        down.disabled = index === files.length - 1;
        const remove = button('Remove', () => set(files.filter((_, i) => i !== index)));
        return el(
          'li',
          { className: 'file-row' },
          el(
            'div',
            { className: 'min-w-0' },
            el('p', { className: 'file-name', textContent: `${index + 1}. ${file.name}` }),
            el('p', { className: 'file-detail', textContent: formatBytes(file.size) }),
          ),
          el('div', { className: 'row-actions' }, up, down, remove),
        );
      }),
    );
    onChange(files);
  }

  return { get: () => files, set };
}

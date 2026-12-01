import { $, downloadLink, errorMessage, nextFrame, progress, setBusy, setupDropzone, status } from '../lib/dom.ts';
import { encryptPdf, passwordProblem } from '../lib/encrypt.ts';
import { baseName, formatBytes, isPdf } from '../lib/files.ts';
import { openPdf } from '../lib/pdfjs.ts';
import { renderSelected, setOutputSize } from '../lib/queue.ts';

/** True if the file cannot be opened without a password. Other problems are left to qpdf. */
async function hasOpenPassword(file: File): Promise<boolean> {
  const task = await openPdf(file);
  try {
    await task.promise;
    return false;
  } catch (error) {
    return (error as Error).name === 'PasswordException';
  } finally {
    await task.destroy();
  }
}

/**
 * Opens the new file again before offering it: it must refuse to open without a
 * password and must open with the one that was typed.
 */
async function verify(bytes: Uint8Array<ArrayBuffer>, password: string): Promise<number> {
  const file = new File([bytes], 'check.pdf', { type: 'application/pdf' });
  const locked = await openPdf(file);
  try {
    await locked.promise;
    throw new Error('The safety check failed: the new file opened without a password.');
  } catch (error) {
    if ((error as Error).name !== 'PasswordException') throw error;
  } finally {
    await locked.destroy();
  }
  const opened = await openPdf(file, password);
  try {
    return (await opened.promise).numPages;
  } catch {
    throw new Error('The safety check failed: the new file did not open with your password.');
  } finally {
    await opened.destroy();
  }
}

export default function init(root: HTMLElement): void {
  let file: File | null = null;
  let resultUrl = '';

  const convert = $<HTMLButtonElement>(root, '[data-convert]');
  const clear = $<HTMLButtonElement>(root, '[data-clear]');
  const selected = $(root, '[data-selected]');
  const password = $<HTMLInputElement>(root, '[data-password]');
  const confirmation = $<HTMLInputElement>(root, '[data-confirm]');
  const reveal = $<HTMLInputElement>(root, '[data-reveal]');
  const hint = $(root, '[data-password-hint]');
  const result = $(root, '[data-result]');

  function resetResult(): void {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultUrl = '';
    result.replaceChildren();
  }

  function render(): void {
    renderSelected(selected, file);
    clear.hidden = !file;
    const problem = passwordProblem(password.value, confirmation.value);
    // Say nothing until the visitor has typed in the second box.
    hint.textContent = !password.value
      ? ''
      : problem && (confirmation.value || password.value.length < 6)
        ? problem
        : problem
          ? 'Type the password again to confirm it.'
          : password.value.length < 12
            ? 'Passwords match. A longer password of 12 or more characters is much harder to guess.'
            : 'Passwords match.';
    convert.disabled = !file || problem !== null;
  }

  password.disabled = confirmation.disabled = reveal.disabled = false;
  for (const input of [password, confirmation]) {
    input.addEventListener('input', () => {
      resetResult();
      status(root, '');
      render();
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !convert.disabled) convert.click();
    });
  }
  reveal.addEventListener('change', () => {
    password.type = confirmation.type = reveal.checked ? 'text' : 'password';
  });

  setupDropzone(root, ([chosen]) => {
    if (!chosen || !isPdf(chosen)) {
      status(root, 'Please choose a PDF file.', 'error');
      return;
    }
    resetResult();
    file = chosen;
    status(root, '');
    render();
  });
  clear.addEventListener('click', () => {
    resetResult();
    file = null;
    password.value = confirmation.value = '';
    status(root, '');
    render();
  });

  convert.addEventListener('click', async () => {
    if (!file || passwordProblem(password.value, confirmation.value)) return;
    const source = file;
    const secret = password.value;
    resetResult();
    status(root, '');
    setBusy(root, true);
    progress(root, 0.3, 'Encrypting on your device');
    try {
      await nextFrame();
      if (await hasOpenPassword(source)) {
        throw new Error('This PDF is already password protected. Remove the old password first.');
      }
      const bytes = await encryptPdf(new Uint8Array(await source.arrayBuffer()), secret);
      progress(root, 0.75, 'Checking the protected file');
      const pages = await verify(bytes, secret);
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const name = `${baseName(source.name)}-protected.pdf`;
      resultUrl = URL.createObjectURL(blob);
      const link = downloadLink(resultUrl, name, `Download protected PDF (${formatBytes(blob.size)})`);
      link.className = 'btn-primary';
      result.append(link);
      setOutputSize(root, blob.size);
      // The password is not needed any more, so it is cleared from the page.
      password.value = confirmation.value = '';
      password.type = confirmation.type = 'password';
      reveal.checked = false;
      status(root, `Done. The ${pages}-page PDF is encrypted with AES-256. Keep your password safe: it cannot be recovered.`, 'success');
    } catch (error) {
      status(root, errorMessage(error), 'error');
    } finally {
      progress(root, null);
      setBusy(root, false);
      hint.textContent = password.value ? hint.textContent : '';
      convert.disabled = !file || passwordProblem(password.value, confirmation.value) !== null;
    }
  });

  render();
}

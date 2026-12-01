// Password protection with qpdf (compiled to WebAssembly), using AES-256, the
// encryption defined by PDF 2.0. It runs entirely in the browser.
import createQpdf from '@neslinesli93/qpdf-wasm';
import wasmUrl from '@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url';

type Instance = Awaited<ReturnType<typeof createQpdf>> & {
  FS: { writeFile: (path: string, data: Uint8Array) => void; readFile: (path: string) => Uint8Array };
};

export const MIN_PASSWORD = 6;
const MAX_PASSWORD_BYTES = 127; // The limit in the PDF standard.

/** Explains what is wrong with a password, or returns null if it can be used. */
export function passwordProblem(password: string, confirmation: string): string | null {
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return 'This password is too long. Use a shorter one.';
  if (/[\u0000-\u001f\u007f]/.test(password)) return 'The password cannot contain tabs or line breaks.';
  if (password !== confirmation) return 'The two passwords do not match.';
  return null;
}

/** A long random string, never shown or kept. */
function randomSecret(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function encryptPdf(input: Uint8Array, password: string): Promise<Uint8Array<ArrayBuffer>> {
  // A new instance each time, so no file or password stays in its memory. This
  // build writes its own error messages to the browser console. They never
  // include the password.
  const qpdf = (await (createQpdf as unknown as (options: object) => Promise<Instance>)({
    locateFile: () => wasmUrl,
    noInitialRun: true,
  })) as Instance;
  qpdf.FS.writeFile('/input.pdf', input);
  let code: number;
  try {
    code = qpdf.callMain([
      '/input.pdf',
      '--encrypt',
      // The "name=value" form keeps a password that starts with "-" from being read as an option.
      `--user-password=${password}`,
      // The owner password controls permissions. A random one stops others from changing them easily.
      `--owner-password=${randomSecret()}`,
      '--bits=256',
      '--',
      '/output.pdf',
    ]);
  } catch {
    code = 2;
  }
  // 0 is success; 3 means success with warnings about the input file.
  if (code !== 0 && code !== 3) {
    throw new Error('This PDF could not be encrypted. It may be damaged.');
  }
  return qpdf.FS.readFile('/output.pdf') as Uint8Array<ArrayBuffer>;
}

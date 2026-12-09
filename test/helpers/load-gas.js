import vm from 'node:vm';
import { readFileSync } from 'node:fs';

// Apps Script files are plain global scripts; load them into one context, with optional fake globals.
export function loadGas(files, globals = {}) {
  const context = vm.createContext({ console, ...globals });
  for (const file of files) {
    const code = readFileSync(new URL(`../../apps-script/${file}`, import.meta.url), 'utf8');
    vm.runInContext(code, context, { filename: file });
  }
  return context;
}

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Scan source, not installed third-party dependencies or generated build output.
const ignored = new Set(['node_modules', '.git', 'dist', 'build', '.gradle', '.venv', '.vercel', '.vite']);
export function scan(root = '.') {
  const violations = [];
  let files = 0;
  function visit(path) {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const file = join(path, entry.name);
      if (entry.isDirectory()) {
        if (!ignored.has(entry.name)) visit(file);
      } else if (entry.isFile()) {
        files++;
        if (/(?:\.[cm]?tsx?$|^tsconfig(?:\..*)?\.json$)/i.test(entry.name) ||
            (file.endsWith('.svelte') && /<script[^>]+lang\s*=\s*['"]?ts/i.test(readFileSync(file, 'utf8')))) {
          violations.push(file);
        }
      }
    }
  }
  visit(root);
  return { files, violations, scannedAt: Date.now() };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { files, violations } = scan();
  if (violations.length) {
    console.error('TypeScript artifacts:', ...violations);
    process.exitCode = 1;
  } else console.log(`${files} source files scanned • 0.0% TypeScript`);
}

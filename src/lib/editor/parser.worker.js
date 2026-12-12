import { analyze } from './analyze.js';
self.onmessage = ({ data: { version, raw, pending } }) => {
  const start=performance.now();
  const result = analyze(raw, pending);
  self.postMessage({ version, result, elapsed:performance.now()-start });
};

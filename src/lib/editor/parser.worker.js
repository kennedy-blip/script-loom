import { analyze } from './analyze.js';
self.onmessage = ({ data: { version, raw, pending } }) => {
  const result = analyze(raw, pending);
  self.postMessage({ version, result });
};

// Named exports also allow Capacitor 6's CommonJS CLI to read this config
// via require(esm) on Node 22 LTS, without a second config or TS loader.
export const appId = 'com.scriptloom.app';
export const appName = 'ScriptLoom';
export const webDir = 'dist';
export const backgroundColor = '#0c0e12';
export const android = { allowMixedContent:false, webContentsDebuggingEnabled:false };

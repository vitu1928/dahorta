import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const configuredApiUrl = process.env.API_URL?.trim();
const runningOnVercel = process.env.VERCEL === '1';

if (runningOnVercel && !configuredApiUrl) {
  throw new Error('API_URL must be set in Vercel to the Railway API URL ending in /api/v1.');
}

let apiUrl = '/api/v1';
if (configuredApiUrl) {
  let parsedApiUrl;
  try {
    parsedApiUrl = new URL(configuredApiUrl);
  } catch {
    throw new Error('API_URL must be an absolute HTTP(S) URL ending in /api/v1.');
  }

  if (!['http:', 'https:'].includes(parsedApiUrl.protocol)
    || parsedApiUrl.pathname.replace(/\/+$/, '') !== '/api/v1'
    || (runningOnVercel && parsedApiUrl.protocol !== 'https:')) {
    throw new Error('API_URL must be an HTTPS Railway URL ending in /api/v1 on Vercel.');
  }

  apiUrl = configuredApiUrl.replace(/\/+$/, '');
}

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const outputDirectory = path.resolve(scriptDirectory, '../dist/dahorta-angular/browser');
await mkdir(outputDirectory, { recursive: true });
await writeFile(
  path.join(outputDirectory, 'runtime-config.js'),
  `window.__dahortaRuntimeConfig = ${JSON.stringify({ apiUrl })};\n`,
  'utf8'
);

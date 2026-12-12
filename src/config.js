// Loads config.json (same shape KeshavSoft's own scaffolds use: DataPath + SchemaPath)
// and turns the relative paths into absolute ones, so the app works from any cwd.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadAppConfig(overrides = {}) {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
  const abs = (p) => (path.isAbsolute(p) ? p : path.join(ROOT, p));
  return {
    DataPath: abs(overrides.DataPath ?? raw.DataPath),
    SchemaPath: abs(overrides.SchemaPath ?? raw.SchemaPath),
  };
}

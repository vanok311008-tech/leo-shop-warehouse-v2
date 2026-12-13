import fs from 'node:fs';
import { parseLegacySettings } from '../../application/legacySettings.js';
import { hasStoredSettings, updateSettings } from '../repositories/settings.js';

// Settings used to live in a JSON file: move them into the database once, the stored row marks it as done
export async function importLegacySettings(file) {
  if (!fs.existsSync(file) || (await hasStoredSettings())) return;
  await updateSettings(parseLegacySettings(fs.readFileSync(file, 'utf8')));
  console.log(`Warehouse settings imported from ${file}`);
}

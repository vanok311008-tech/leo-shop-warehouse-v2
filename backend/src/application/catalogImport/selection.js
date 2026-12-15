import { CATALOG_SIZE } from './config.js';
import { toCategory } from './mapping.js';

// Color and size variants share item_group_id; some other repeats share only a title or a photo
function duplicateKeys(row, photoHash) {
  const title = row.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const photo = photoHash(row);
  return [
    `title:${title}`,
    row.item_group_id && `group:${row.item_group_id}`,
    photo && `photo:${photo}`,
  ].filter(Boolean);
}

export function selectProducts(rows, { photoHash, limit = CATALOG_SIZE }) {
  const preferred = [...rows].sort(
    (a, b) =>
      (b.availability === 'in stock') - (a.availability === 'in stock') ||
      a.id.includes('/') - b.id.includes('/'),
  );

  const seen = new Set();
  const byCategory = new Map();
  for (const row of preferred) {
    const keys = duplicateKeys(row, photoHash);
    const isDuplicate = keys.some((key) => seen.has(key));
    keys.forEach((key) => seen.add(key));
    if (isDuplicate) continue;

    const { id } = toCategory(row.product_type);
    if (!byCategory.has(id)) byCategory.set(id, []);
    byCategory.get(id).push(row);
  }

  const queues = [...byCategory.values()];
  const selected = [];
  while (selected.length < limit && queues.some((queue) => queue.length)) {
    for (const queue of queues) {
      if (queue.length && selected.length < limit) selected.push(queue.shift());
    }
  }
  return selected;
}

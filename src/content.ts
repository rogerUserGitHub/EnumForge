import json from './generated/content.json';
import type { Content } from './schema';

/** Built content (see scripts/build-content.ts). */
export const content = json as unknown as Content;
export const serviceIds = new Set(content.services.map((s) => s.id));

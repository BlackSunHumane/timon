/**
 * The Apps catalogue: the reviewed entries of `catalog/`, validated once at
 * load. Imported rather than read from disk so that the compiler ships the
 * files next to this module and the release inventory signs them with it.
 *
 * Adding a publisher (docs/MCP-APPS.md §5): its JSON file in `catalog/`, then
 * `node scripts/gen-mcp-apps-index.mjs`, which writes `catalog-index.ts` —
 * `catalog.test.ts` refuses a file left out.
 */
import { CATALOG_FILES } from './catalog-index.js';
import { appEntrySchema, type AppEntry } from './schema.js';

function load(raw: readonly unknown[]): readonly AppEntry[] {
  const seen = new Set<string>();
  const out: AppEntry[] = [];
  for (const item of raw) {
    const entry = appEntrySchema.parse(item);
    if (seen.has(entry.slug)) throw new Error(`mcp-apps: duplicate slug ${entry.slug}`);
    seen.add(entry.slug);
    out.push(Object.freeze(entry));
  }
  return Object.freeze(out.sort((a, b) => a.name.localeCompare(b.name)));
}

export const APP_CATALOG: readonly AppEntry[] = load(CATALOG_FILES);

export function appEntry(slug: string): AppEntry | undefined {
  return APP_CATALOG.find((entry) => entry.slug === slug);
}

/** The MCP server id an app is connected under: `app-<slug>`. */
export function appServerId(slug: string): string {
  return `app-${slug}`;
}

// Puts the catalog's tables in place for a test. Import it before anything that lists the catalog.
import { readFileSync } from 'node:fs';
import { fill } from '../src/catalog.ts';
import { readCatalog } from '../src/load.ts';
export const read = async (address: string): Promise<unknown> => JSON.parse(readFileSync(new URL(`../catalog/${address}`, import.meta.url), 'utf8'));
fill(await readCatalog(read, (table, row) => { throw new Error(`A row of ${table} can't be used: ${JSON.stringify(row).slice(0, 200)}`); }));

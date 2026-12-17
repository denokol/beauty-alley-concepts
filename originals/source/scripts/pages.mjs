// GitHub Pages serves static directories; give each concept its own entry page.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const preview = new URL('../../preview/', import.meta.url);
const index = await readFile(new URL('index.html', preview), 'utf8');
const nested = index.replace(/(src|href)="\.\//g, '$1="../');

for (const route of ['blush', 'bold']) {
  const folder = new URL(`${route}/`, preview);
  await mkdir(folder, { recursive: true });
  await writeFile(new URL('index.html', folder), nested);
}

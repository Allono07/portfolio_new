import { mkdir, readFile, writeFile } from 'node:fs/promises';

const csvPath = new URL('../greetings.csv', import.meta.url);
const outputPath = new URL('../dist/_redirects', import.meta.url);

function parseCsvLine(line) {
  const fields = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"' && quoted && line[i + 1] === '"') {
      field += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      fields.push(field.trim());
      field = '';
    } else {
      field += char;
    }
  }
  fields.push(field.trim());
  return fields;
}

function slugify(name) {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const source = await readFile(csvPath, 'utf8');
const rows = source.split(/\r?\n/).filter(Boolean).map(parseCsvLine);
const headers = rows.shift()?.map(header => header.toLowerCase());
const nameIndex = headers?.indexOf('name');

if (nameIndex === undefined || nameIndex < 0) {
  throw new Error('greetings.csv must contain a Name column');
}

const seen = new Set();
const redirects = [];
for (const row of rows) {
  const name = row[nameIndex]?.trim();
  if (!name) continue;

  const slug = slugify(name);
  if (!slug) throw new Error(`Could not create a URL slug for: ${name}`);
  if (seen.has(slug)) throw new Error(`Duplicate greeting route: /${slug}`);
  seen.add(slug);

  if (slug === 'nikita') {
    redirects.push('https://nikita.allenthomson.com/* /index.html 200');
  } else {
    redirects.push(`https://allenthomson.com/newyear=${slug} /index.html 200`);
  }
}

await mkdir(new URL('../dist', import.meta.url), { recursive: true });
await writeFile(outputPath, [
  '# Generated greeting subdomains from greetings.csv; sent is ignored.',
  ...redirects,
  '/* /index.html 200',
  '',
].join('\n'));

console.log(`Generated ${redirects.length} greeting route(s) in dist/_redirects`);

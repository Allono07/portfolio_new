import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { buildWishMetadata } from '../src/pages/NewYearWish/wishMetadata.js';

const csvPath = new URL('../greetings.csv', import.meta.url);
const distIndexPath = new URL('../dist/index.html', import.meta.url);
const greetingsDirUrl = new URL('../dist/greetings/', import.meta.url);
const outputPath = new URL('../dist/_redirects', import.meta.url);
const WISH_YEAR = '2027';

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

function titleSlugify(slug) {
  return slug.replace(/\b[a-z]/g, (char) => char.toUpperCase());
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildGreetingHtml(templateHtml, { name, romantic }) {
  const { title, description, themeColor } = buildWishMetadata({
    name,
    year: WISH_YEAR,
    romantic,
  });

  const safeTitle = escapeHtml(title);
  const safeDescription = escapeHtml(description);
  const safeThemeColor = escapeHtml(themeColor);

  const socialMeta = [
    `    <meta property="og:type" content="website" />`,
    `    <meta property="og:site_name" content="Happy New Year ${WISH_YEAR} — From Allen" />`,
    `    <meta property="og:title" content="${safeTitle}" />`,
    `    <meta property="og:description" content="${safeDescription}" />`,
    `    <meta name="twitter:card" content="summary" />`,
    `    <meta name="twitter:title" content="${safeTitle}" />`,
    `    <meta name="twitter:description" content="${safeDescription}" />`,
  ].join('\n');

  return templateHtml
    .replace(/<link[^>]*portrait-bg3\.webp[^>]*>\s*/i, '')
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${safeDescription}" />`)
    .replace(/<meta\s+name="theme-color"\s+content="[^"]*"\s*\/?>/i, `<meta name="theme-color" content="${safeThemeColor}" />`)
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>\n${socialMeta}`);
}

const source = await readFile(csvPath, 'utf8');
const templateHtml = await readFile(distIndexPath, 'utf8');
const rows = source.split(/\r?\n/).filter(Boolean).map(parseCsvLine);
const headers = rows.shift()?.map((header) => header.toLowerCase());
const nameIndex = headers?.indexOf('name');

if (nameIndex === undefined || nameIndex < 0) {
  throw new Error('greetings.csv must contain a Name column');
}

await mkdir(greetingsDirUrl, { recursive: true });

const seen = new Set();
const hostRedirects = [];
const pathRedirects = [];
const seenPaths = new Set();
let generatedCount = 0;

const addPathRedirect = (pathSegment, targetFile) => {
  if (!pathSegment || seenPaths.has(pathSegment)) return;
  seenPaths.add(pathSegment);
  pathRedirects.push(`/newyear=${pathSegment} /greetings/${targetFile} 200`);
};

for (const row of rows) {
  const name = row[nameIndex]?.trim();
  if (!name) continue;

  const slug = slugify(name);
  if (!slug) throw new Error(`Could not create a URL slug for: ${name}`);
  if (seen.has(slug)) throw new Error(`Duplicate greeting route: /${slug}`);
  seen.add(slug);

  const romantic = slug === 'nikita';
  const html = buildGreetingHtml(templateHtml, { name, romantic });
  const fileName = `${slug}.html`;
  await writeFile(new URL(fileName, greetingsDirUrl), html);
  generatedCount += 1;

  if (romantic) {
    hostRedirects.push(
      'https://nikita.allenthomson.com/ /greetings/nikita.html 200!',
      'https://nikita.allenthomson.com/* /greetings/nikita.html 200'
    );
  } else {
    addPathRedirect(slug, fileName);
    addPathRedirect(titleSlugify(slug), fileName);
    addPathRedirect(slug.toUpperCase(), fileName);
    const trimmed = name.replace(/\s+/g, ' ');
    addPathRedirect(encodeURIComponent(trimmed), fileName);
    addPathRedirect(encodeURIComponent(trimmed.toLowerCase()), fileName);
  }
}

// Fallback greeting metadata for any unlisted /newyear=<name> URL
const fallbackHtml = buildGreetingHtml(templateHtml, { name: 'Friend', romantic: false });
await writeFile(new URL('friend.html', greetingsDirUrl), fallbackHtml);
generatedCount += 1;

await mkdir(new URL('../dist', import.meta.url), { recursive: true });
await writeFile(
  outputPath,
  [
    '# Generated greeting pages & redirects from greetings.csv; sent is ignored.',
    ...hostRedirects,
    ...pathRedirects,
    '/newyear=* /greetings/friend.html 200',
    '/* /index.html 200',
    '',
  ].join('\n')
);

console.log(`Generated ${generatedCount} greeting page(s) and ${pathRedirects.length} path redirect(s) in dist/`);

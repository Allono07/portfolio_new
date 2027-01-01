function upsertMeta(selector, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    Object.entries(attrs).forEach(([key, value]) => {
      if (key !== 'content') el.setAttribute(key, value);
    });
    document.head.appendChild(el);
  }
  el.setAttribute('content', attrs.content);
}

export function buildWishMetadata({ name, year, romantic = false }) {
  const safeName = (name || 'Friend').trim() || 'Friend';
  const title = `Hey ${safeName}, Happy New Year ${year} — From Allen`;
  const description = romantic
    ? `Hey ${safeName}, Happy New Year ${year} from Allen. A little New Year note made with love, just for you.`
    : `Hey ${safeName}, Happy New Year ${year} from Allen. Wishing you bright beginnings and a wonderful year ahead.`;
  const themeColor = romantic ? '#fff8f9' : '#091322';
  return { title, description, themeColor };
}

export function applyWishMetadata(options) {
  if (typeof document === 'undefined') return;
  const { title, description, themeColor } = buildWishMetadata(options);
  document.title = title;
  upsertMeta('meta[name="description"]', { name: 'description', content: description });
  upsertMeta('meta[name="theme-color"]', { name: 'theme-color', content: themeColor });
  upsertMeta('meta[property="og:title"]', { property: 'og:title', content: title });
  upsertMeta('meta[property="og:description"]', { property: 'og:description', content: description });
  upsertMeta('meta[property="og:type"]', { property: 'og:type', content: 'website' });
  upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card', content: 'summary' });
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: title });
  upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: description });
}

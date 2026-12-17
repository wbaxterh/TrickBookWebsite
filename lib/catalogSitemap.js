import { spotDetailHref } from './eventSpot';

const API = (process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.thetrickbook.com/api').replace(
  /\/+$/,
  '',
);
const paths = { riders: '/riders', shops: '/shops', films: '/media/couch', spots: '/spots' };

export const escapeXml = (value) =>
  String(value).replace(
    /[<>&'"]/g,
    (character) =>
      ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[character],
  );

export function sendXml(res, tag, entries, cache = 'public, s-maxage=3600') {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', cache);
  res.end(
    `<?xml version="1.0" encoding="UTF-8"?>\n<${tag} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</${tag}>`,
  );
  return { props: {} };
}

function detailPath(catalog, row) {
  if (catalog === 'spots') {
    return /^[a-f0-9]{24}$/i.test(row._id) && row.name ? spotDetailHref(row) : null;
  }
  const slug = row.slug;
  if (typeof slug !== 'string' || !slug.trim() || /^\.{1,2}$|[/\\]/.test(slug)) return null;
  return `${paths[catalog]}/${encodeURIComponent(slug)}`;
}

export async function catalogEntries(catalog) {
  const urls = new Map();
  if (catalog !== 'films') urls.set(paths[catalog], null);
  let after = '';
  const signal = AbortSignal.timeout(15000);
  do {
    const response = await fetch(`${API}/sitemap/${catalog}${after ? `?after=${after}` : ''}`, {
      signal,
    });
    if (!response.ok) throw new Error(`API returned ${response.status}`);
    const { items, nextCursor } = await response.json();
    if (
      !Array.isArray(items) ||
      (nextCursor !== null && (!/^[a-f0-9]{24}$/.test(nextCursor) || nextCursor <= after))
    ) {
      throw new Error('Invalid sitemap page');
    }
    for (const row of items) {
      const path = detailPath(catalog, row);
      if (path) urls.set(path, row.updatedAt);
    }
    if (urls.size > 50000) throw new Error('Split this catalog before publishing');
    after = nextCursor;
  } while (after);
  return Array.from(urls, ([path, date]) => {
    const time = Date.parse(date);
    const lastmod = Number.isFinite(time)
      ? `<lastmod>${new Date(time).toISOString()}</lastmod>`
      : '';
    return `<url><loc>https://thetrickbook.com${escapeXml(path)}</loc>${lastmod}</url>`;
  });
}

export const catalogSitemap =
  (catalog) =>
  async ({ res }) => {
    try {
      const entries = await catalogEntries(catalog);
      return sendXml(
        res,
        'urlset',
        entries,
        catalog === 'spots' ? 'no-store' : 'public, s-maxage=300',
      );
    } catch (error) {
      console.error(`Sitemap unavailable (${catalog}):`, error.message);
      res.statusCode = 503;
      res.setHeader('Cache-Control', 'no-store');
      res.end('Sitemap temporarily unavailable');
      return { props: {} };
    }
  };

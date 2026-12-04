import type { APIRoute } from 'astro';
import { TOOLS } from '../data/tools';

export const GET: APIRoute = ({ site }) => {
  const paths = ['/', ...TOOLS.map((tool) => `/${tool.slug}`), '/about', '/contact', '/privacy', '/terms', '/disclaimer'];
  const urls = paths.map((path) => `  <url><loc>${new URL(path, site).href}</loc></url>`);
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};

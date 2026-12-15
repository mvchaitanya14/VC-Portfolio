import fs from 'node:fs';
import path from 'node:path';
import type { HtmlTagDescriptor, Plugin } from 'vite';

interface Options {
  dataDir: string;
}

const DATA_FILE = 'portfolio.json';
const SCHEMA_FILE = 'portfolio.schema.json';
const UPDATE_EVENT = 'portfolio:update';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Bridges the shared /data folder into the frontend build so nothing is hard-coded:
 *  - index.html <title>, meta description, Open Graph tags and JSON-LD come from portfolio.json
 *  - the build emits a static snapshot (portfolio.json + resume/assets) as an offline fallback
 *  - in dev, editing portfolio.json pushes a custom HMR event and the app refetches in place
 */
export function portfolioData({ dataDir }: Options): Plugin {
  const dataPath = path.join(dataDir, DATA_FILE);

  const readData = (): Record<string, any> => {
    const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
    delete raw.$schema;
    return raw;
  };

  /** Files next to portfolio.json that the site may link to (resume, avatar, images...). */
  const assetFiles = () =>
    fs
      .readdirSync(dataDir, { withFileTypes: true })
      .filter((e) => e.isFile() && e.name !== SCHEMA_FILE && e.name !== DATA_FILE && !e.name.startsWith('.'))
      .map((e) => e.name);

  return {
    name: 'portfolio-data',

    transformIndexHtml(html) {
      const data = readData();
      const { meta = {}, profile = {}, theme = {} } = data;
      const title = escapeHtml(meta.siteTitle ?? profile.name ?? 'Portfolio');
      const tags: HtmlTagDescriptor[] = [
        { tag: 'meta', attrs: { name: 'description', content: meta.description ?? '' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'keywords', content: (meta.keywords ?? []).join(', ') }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'author', content: profile.name ?? '' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'theme-color', content: theme.accent ?? '#7c5cff' }, injectTo: 'head' },
        { tag: 'meta', attrs: { property: 'og:type', content: 'website' }, injectTo: 'head' },
        { tag: 'meta', attrs: { property: 'og:title', content: meta.siteTitle ?? '' }, injectTo: 'head' },
        { tag: 'meta', attrs: { property: 'og:description', content: meta.description ?? '' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' },
      ];
      if (meta.siteUrl) tags.push({ tag: 'link', attrs: { rel: 'canonical', href: meta.siteUrl }, injectTo: 'head' });
      if (meta.ogImage) tags.push({ tag: 'meta', attrs: { property: 'og:image', content: meta.ogImage }, injectTo: 'head' });

      const sameAs = (profile.socials ?? [])
        .map((s: { url: string }) => s.url)
        .filter((u: string) => u && u.startsWith('http'));
      const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: profile.name,
        jobTitle: profile.headline,
        email: profile.email ? `mailto:${profile.email}` : undefined,
        url: meta.siteUrl || undefined,
        sameAs,
      };
      tags.push({
        tag: 'script',
        attrs: { type: 'application/ld+json' },
        children: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        injectTo: 'head',
      });

      const initials = escapeHtml(profile.initials ?? '');
      return {
        html: html.replace('<title></title>', `<title>${title}</title>`).replace('%PORTFOLIO_INITIALS%', initials).replace('%PORTFOLIO_THEME%', escapeHtml(theme.defaultMode ?? 'dark')),
        tags,
      };
    },

    configureServer(server) {
      server.watcher.add(dataDir);
      server.watcher.on('change', (file) => {
        if (path.resolve(file) === path.resolve(dataPath)) {
          server.ws.send({ type: 'custom', event: UPDATE_EVENT, data: { at: Date.now() } });
        }
      });

      server.middlewares.use((req, res, next) => {
        const url = decodeURIComponent((req.url ?? '').split('?')[0] ?? '');
        const name = url.replace(/^\//, '');
        if (name === DATA_FILE) {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(readData()));
          return;
        }
        if (name && !name.includes('/') && assetFiles().includes(name)) {
          fs.createReadStream(path.join(dataDir, name)).pipe(res);
          return;
        }
        next();
      });
    },

    generateBundle() {
      this.emitFile({ type: 'asset', fileName: DATA_FILE, source: JSON.stringify(readData()) });
      for (const name of assetFiles()) {
        this.emitFile({ type: 'asset', fileName: name, source: fs.readFileSync(path.join(dataDir, name)) });
      }
    },
  };
}

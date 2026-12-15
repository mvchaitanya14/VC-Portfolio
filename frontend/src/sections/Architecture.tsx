import { useCallback, useEffect, useRef, useState } from 'react';
import { useInView } from '../hooks/useInView';
import { probe, type ProbeResult } from '../api/client';
import { Icon } from '../components/Icon';
import { SectionHeading } from '../components/SectionHeading';
import { usePortfolio, useSection } from '../context/PortfolioContext';
import { cx } from '../lib/utils';
import type { Endpoint } from '../types/portfolio';
import './Architecture.css';

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Minimal JSON syntax highlighter: escape first, then wrap tokens. */
function highlightJson(value: unknown): string {
  const json = escapeHtml(typeof value === 'string' ? value : JSON.stringify(value, null, 2));
  return json.replace(
    /("(\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(\.\d+)?([eE][+-]?\d+)?)/g,
    (m) => {
      let cls = 'j-num';
      if (m.startsWith('"')) cls = m.endsWith(':') ? 'j-key' : 'j-str';
      else if (m === 'true' || m === 'false') cls = 'j-bool';
      else if (m === 'null') cls = 'j-null';
      return `<span class="${cls}">${m}</span>`;
    },
  );
}

const formatUptime = (s: number) => {
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [d && `${d}d`, (d || h) && `${h}h`, `${m}m`, `${sec}s`].filter(Boolean).join(' ');
};

interface Stats {
  startedAt: string;
  uptimeSeconds: number;
  apiRequestsServed: number;
  notModifiedResponses: number;
  averageResponseMillis: number;
  dataVersion: string;
  dataRevision: number;
  runtime: string;
}

function LiveStats() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const [stats, setStats] = useState<Stats | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!inView) return;
    let alive = true;
    const load = () => probe('/api/stats').then((r) => alive && r.ok && setStats(r.body as Stats)).catch(() => {});
    load();
    const poll = setInterval(load, 10000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      alive = false;
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [inView]);

  const uptime = stats ? Math.floor((now - new Date(stats.startedAt).getTime()) / 1000) : 0;
  const items = stats
    ? [
        { label: 'Uptime', value: formatUptime(Math.max(uptime, stats.uptimeSeconds)) },
        { label: 'API requests served', value: stats.apiRequestsServed.toLocaleString() },
        { label: '304 Not Modified', value: stats.notModifiedResponses.toLocaleString() },
        { label: 'Avg server time', value: `${stats.averageResponseMillis} ms` },
        { label: 'Data version', value: `${stats.dataVersion.slice(0, 8)} · r${stats.dataRevision}` },
      ]
    : [];

  return (
    <div className="live-stats" ref={ref}>
      <div className="live-stats__head">
        <span className="pulse-dot" /> Live from the server
        {stats && <span className="live-stats__runtime">{stats.runtime}</span>}
      </div>
      <div className="live-stats__grid">
        {stats
          ? items.map((it) => (
              <div key={it.label} className="live-stats__item">
                <span className="live-stats__value">{it.value}</span>
                <span className="live-stats__label">{it.label}</span>
              </div>
            ))
          : Array.from({ length: 5 }, (_, i) => <div key={i} className="live-stats__item skeleton" />)}
      </div>
    </div>
  );
}

function ApiConsole({ endpoints, live }: { endpoints: Endpoint[]; live: boolean }) {
  const { data } = usePortfolio();
  const [selected, setSelected] = useState(0);
  const [result, setResult] = useState<ProbeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const endpoint = endpoints[selected];

  const send = useCallback(async () => {
    if (!endpoint) return;
    setLoading(true);
    try {
      if (live) {
        setResult(await probe(endpoint.path));
      } else {
        // Static mode: replay /api/portfolio/<section> from the bundled snapshot.
        const match = endpoint.path.match(/^\/api\/portfolio\/?([\w-]*)$/);
        const body = match ? (match[1] ? (data as unknown as Record<string, unknown>)[match[1]] : data) : undefined;
        await new Promise((r) => setTimeout(r, 250));
        setResult(
          body !== undefined
            ? { status: 200, ok: true, clientMs: 0, body, serverTime: 'static snapshot' }
            : { status: 503, ok: false, clientMs: 0, body: { title: 'API offline', detail: 'This copy of the site is running without its backend.' } },
        );
      }
    } catch (e) {
      setResult({ status: 0, ok: false, clientMs: 0, body: { error: (e as Error).message } });
    } finally {
      setLoading(false);
    }
  }, [endpoint, live, data]);

  // Fire the first request when the console scrolls into view.
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (inView) send();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, selected]);

  if (!endpoint) return null;
  return (
    <div className="console" ref={ref}>
      <div className="console__side" role="tablist" aria-label="Endpoints">
        {endpoints.map((ep, i) => (
          <button key={ep.path} role="tab" aria-selected={i === selected} className={cx('console__ep', i === selected && 'is-active')} onClick={() => setSelected(i)}>
            <span className="console__method">{ep.method}</span>
            <span className="console__path">{ep.path}</span>
            {ep.description && <span className="console__desc">{ep.description}</span>}
          </button>
        ))}
      </div>
      <div className="console__main">
        <div className="console__bar">
          <span className="console__method">{endpoint.method}</span>
          <code className="console__url">{endpoint.path}</code>
          <button className="btn btn--primary btn--sm" onClick={send} disabled={loading}>
              <Icon name={loading ? 'refresh' : 'play'} size={14} />
              Send
          </button>
        </div>
        <div className="console__meta">
          {result ? (
            <>
              <span className={cx('console__status', result.ok ? 'is-ok' : 'is-err')}>{result.status || 'ERR'}</span>
              {live && <span>round-trip <b>{result.clientMs.toFixed(0)} ms</b></span>}
              {result.serverTime && <span>server <b>{result.serverTime}</b></span>}
              {result.etag && <span>etag <b>{result.etag.slice(0, 14)}…</b></span>}
            </>
          ) : (
            <span>Waiting for first request…</span>
          )}
        </div>
        <pre className="console__body" dangerouslySetInnerHTML={{ __html: result ? highlightJson(result.body) : '' }} />
      </div>
    </div>
  );
}

export default function Architecture() {
  const { data, source } = usePortfolio();
  const section = useSection('architecture')!;
  const arch = data.architecture ?? {};
  const live = source === 'api';

  return (
    <section id="architecture" className="section">
      <div className="container">
        <SectionHeading section={section} />
        {arch.intro && <p className="arch__intro">{arch.intro}</p>}

        {!!arch.flow?.length && (
          <ol className="flow">
            {arch.flow.map((step, i) => (
              <li key={step.title} className="flow__step card">
                <h3>
                  <span className="flow__num">{i + 1}</span>
                  {step.title}
                </h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        )}

        {!live && (
          <div className="arch__offline">
            <Icon name="info" size={18} />
            <span>The backend isn't reachable from this copy of the site, so it's running on the static snapshot bundled at build time. The console below replays data from that snapshot.</span>
          </div>
        )}

        {live && <LiveStats />}

        {!!arch.endpoints?.length && (
          <ApiConsole endpoints={arch.endpoints} live={live} />
        )}
      </div>
    </section>
  );
}

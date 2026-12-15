import { useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { SectionHeading } from '../components/SectionHeading';
import { usePortfolio, useSection } from '../context/PortfolioContext';
import { formatDuration, formatYearMonth, monthsBetween, toMonthIndex, totalMonths } from '../lib/date';
import { cx, isUsableUrl } from '../lib/utils';
import type { Education, Experience as Exp, Role } from '../types/portfolio';
import './Experience.css';

type Stop =
  | { kind: 'work'; key: string; sortKey: number; item: Exp; roles: Role[] }
  | { kind: 'education'; key: string; sortKey: number; item: Education };

const PREVIEW = 3;

function Highlights({ items }: { items: string[] }) {
  const [open, setOpen] = useState(false);
  const extra = items.length - PREVIEW;
  const shown = open ? items : items.slice(0, PREVIEW);
  return (
    <>
      <ul className="stop__highlights">
        {shown.map((h, i) => <li key={i}>{h}</li>)}
      </ul>
      {extra > 0 && (
        <button className="stop__more" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? 'Show less' : `Show ${extra} more`}
        </button>
      )}
    </>
  );
}

function WorkDetail({ item, roles, locale }: { item: Exp; roles: Role[]; locale: string }) {
  return (
    <>
      <header className="stop__head">
        <div>
          <h3 className="stop__org">
            {isUsableUrl(item.url) ? <a href={item.url} target="_blank" rel="noopener noreferrer">{item.company}</a> : item.company}
          </h3>
          <p className="stop__loc">
            {item.location && <><Icon name="map-pin" size={13} /> {item.location} · </>}
            {formatYearMonth(roles[roles.length - 1]!.start, locale)} — {formatYearMonth(roles[0]!.end, locale)}
          </p>
        </div>
        <span className="stop__tenure">{formatDuration(totalMonths(roles))}</span>
      </header>
      <div className={cx('roles', roles.length > 1 && 'roles--multi')}>
        {roles.map((r) => (
          <div className="role" key={r.title + r.start}>
            <div className="role__head">
              <h4>{r.title}</h4>
              <span>
                {formatYearMonth(r.start, locale)} – {formatYearMonth(r.end, locale)} · {formatDuration(monthsBetween(r.start, r.end))}
              </span>
            </div>
            {!!r.highlights?.length && <Highlights items={r.highlights} />}
            {!!r.tech?.length && (
              <ul className="chips">
                {r.tech.map((t) => <li key={t} className="chip">{t}</li>)}
              </ul>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

function EducationDetail({ item, locale }: { item: Education; locale: string }) {
  return (
    <>
      <header className="stop__head">
        <div>
          <h3 className="stop__org">{item.institution}</h3>
          <p className="stop__loc">
            {item.location && <><Icon name="map-pin" size={13} /> {item.location} · </>}
            {formatYearMonth(item.start, locale)} — {formatYearMonth(item.end, locale)}
          </p>
        </div>
        {item.grade && <span className="stop__tenure">{item.grade}</span>}
      </header>
      <h4 className="stop__degree">
        {item.degree}
        {item.field && <> · <span>{item.field}</span></>}
      </h4>
      {!!item.highlights?.length && <Highlights items={item.highlights} />}
    </>
  );
}

const stopTitle = (s: Stop) => (s.kind === 'work' ? s.item.company : s.item.institution);
const stopSubtitle = (s: Stop) => (s.kind === 'work' ? s.roles[0]!.title : s.item.degree);
const stopYears = (s: Stop) => {
  const start = s.kind === 'work' ? s.roles[s.roles.length - 1]!.start : s.item.start;
  const end = s.kind === 'work' ? s.roles[0]!.end : s.item.end;
  return `${start.slice(0, 4)} – ${end ? end.slice(0, 4) : 'Now'}`;
};

/**
 * Master–detail journey: a timeline rail lists every stop (newest first) and one panel shows
 * the selected stop. The whole career reads at a glance and the section stays one screen tall.
 */
export default function ExperienceSection() {
  const { data } = usePortfolio();
  const section = useSection('experience')!;
  const locale = data.meta.locale ?? 'en-US';
  const [filter, setFilter] = useState<'all' | 'work' | 'education'>('all');
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const stops = useMemo<Stop[]>(() => {
    const work: Stop[] = data.experience.map((e) => {
      const roles = [...e.roles].sort((a, b) => toMonthIndex(b.start) - toMonthIndex(a.start));
      return { kind: 'work', key: e.id, item: e, roles, sortKey: toMonthIndex(roles[0]!.end ?? '9999-12') };
    });
    const edu: Stop[] = (data.education ?? []).map((e) => ({ kind: 'education', key: e.id, item: e, sortKey: toMonthIndex(e.end ?? '9999-12') }));
    return [...work, ...edu].sort((a, b) => b.sortKey - a.sortKey);
  }, [data.experience, data.education]);

  const visible = stops.filter((s) => filter === 'all' || s.kind === filter);
  const activeIndex = Math.max(0, visible.findIndex((s) => s.key === activeKey));
  const active = visible[activeIndex];
  const allRoles = data.experience.flatMap((e) => e.roles);
  const hasEducation = (data.education?.length ?? 0) > 0;

  const select = (index: number, focus = false) => {
    const target = visible[(index + visible.length) % visible.length];
    if (!target) return;
    setActiveKey(target.key);
    if (focus) tabRefs.current[(index + visible.length) % visible.length]?.focus();
  };

  // Roving keyboard navigation per the WAI-ARIA tabs pattern.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const keys: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (e.key in keys) {
      e.preventDefault();
      select(activeIndex + keys[e.key]!, true);
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      select(e.key === 'Home' ? 0 : visible.length - 1, true);
    }
  };

  return (
    <section id="experience" className="section">
      <div className="container">
        <SectionHeading section={section}>
          <div className="journey__summary">
            <span><strong>{formatDuration(totalMonths(allRoles))}</strong> of professional experience</span>
            <span><strong>{data.experience.length}</strong> organisations</span>
            <span><strong>{allRoles.length}</strong> roles</span>
          </div>
        </SectionHeading>

        {hasEducation && (
          <div className="segmented" role="radiogroup" aria-label="Filter journey">
            {(['all', 'work', 'education'] as const).map((f) => (
              <button
                key={f}
                role="radio"
                aria-checked={filter === f}
                className={cx('segmented__btn', filter === f && 'is-active')}
                onClick={() => {
                  setFilter(f);
                  setActiveKey(null);
                }}
              >
                {f === 'all' ? 'Everything' : f === 'work' ? 'Work' : 'Education'}
              </button>
            ))}
          </div>
        )}

        <div className="journey">
          <div className="journey__rail" role="tablist" aria-orientation="vertical" aria-label="Journey stops" onKeyDown={onKeyDown}>
            <div className="journey__spine" aria-hidden />
            {visible.map((s, i) => (
              <button
                key={s.key}
                ref={(el) => (tabRefs.current[i] = el)}
                role="tab"
                id={`journey-tab-${s.key}`}
                aria-selected={i === activeIndex}
                aria-controls="journey-panel"
                tabIndex={i === activeIndex ? 0 : -1}
                className={cx('rail-stop', i === activeIndex && 'is-active', `rail-stop--${s.kind}`)}
                onClick={() => select(i)}
              >
                <span className="rail-stop__node">
                  <Icon name={s.kind === 'work' ? 'briefcase' : 'graduation'} size={14} />
                </span>
                <span className="rail-stop__text">
                  <span className="rail-stop__title">{stopTitle(s)}</span>
                  <span className="rail-stop__sub">{stopSubtitle(s)}</span>
                </span>
                <span className="rail-stop__years">{stopYears(s)}</span>
              </button>
            ))}
          </div>

          <div className="journey__panel card" id="journey-panel" role="tabpanel" aria-labelledby={active ? `journey-tab-${active.key}` : undefined}>
            {active && (
              <div key={active.key} className="journey__detail">
                  {active.kind === 'work' ? (
                    <WorkDetail item={active.item} roles={active.roles} locale={locale} />
                  ) : (
                    <EducationDetail item={active.item} locale={locale} />
                  )}
              </div>
            )}
            {visible.length > 1 && (
              <footer className="journey__nav">
                <button className="icon-btn icon-btn--sm" onClick={() => select(activeIndex - 1)} aria-label="Previous stop">
                  <Icon name="arrow-up" size={15} />
                </button>
                <span className="journey__count">
                  {activeIndex + 1} / {visible.length}
                </span>
                <button className="icon-btn icon-btn--sm" onClick={() => select(activeIndex + 1)} aria-label="Next stop">
                  <Icon name="arrow-down" size={15} />
                </button>
              </footer>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

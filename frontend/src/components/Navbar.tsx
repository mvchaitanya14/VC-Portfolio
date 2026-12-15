import { useEffect, useState } from 'react';
import { resumeHref } from '../api/client';
import { usePortfolio } from '../context/PortfolioContext';
import { useActiveSection } from '../hooks/useActiveSection';
import { cx, initialsOf } from '../lib/utils';
import { Icon } from './Icon';
import { ThemeToggle } from './ThemeToggle';
import './Navbar.css';

export function Navbar() {
  const { data, sections, source } = usePortfolio();
  const active = useActiveSection(sections.map((s) => s.id));
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const resume = resumeHref(data, source);
  const { profile } = data;

  // Transparent at the top of the page, solid once the page scrolls under it.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close the mobile menu on Escape or when the viewport grows past the breakpoint.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const mq = window.matchMedia('(min-width: 961px)');
    const onResize = () => mq.matches && setOpen(false);
    window.addEventListener('keydown', onKey);
    mq.addEventListener('change', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      mq.removeEventListener('change', onResize);
    };
  }, [open]);

  return (
    <header className={cx('nav', (scrolled || open) && 'nav--solid')}>
      <nav className="nav__inner container" aria-label="Primary">
        <a href="#top" className="nav__logo" aria-label="Back to top">
          <span className="nav__logo-mark">{profile.initials || initialsOf(profile.name)}</span>
          <span className="nav__logo-text">{profile.shortName || profile.name}</span>
        </a>

        <ul id="nav-links" className={cx('nav__links', open && 'is-open')}>
          {sections.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className={cx('nav__link', active === s.id && 'is-active')}
                aria-current={active === s.id ? 'true' : undefined}
                onClick={() => setOpen(false)}
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="nav__actions">
          <ThemeToggle />
          {resume && (
            <a className="btn btn--outline btn--sm nav__resume" href={resume} target="_blank" rel="noopener noreferrer">
              <Icon name="file" size={15} />
              {data.resume?.label ?? 'Resume'}
            </a>
          )}
          <button className="icon-btn nav__menu" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open} aria-controls="nav-links">
            <Icon name={open ? 'close' : 'menu'} size={18} />
          </button>
        </div>
      </nav>
    </header>
  );
}

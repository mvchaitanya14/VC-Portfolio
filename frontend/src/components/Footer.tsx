import { usePortfolio } from '../context/PortfolioContext';
import { isUsableUrl } from '../lib/utils';
import { Icon } from './Icon';
import './Footer.css';

export function Footer() {
  const { data } = usePortfolio();
  const socials = (data.profile.socials ?? []).filter((s) => isUsableUrl(s.url));

  return (
    <footer className="footer">
      <div className="container footer__inner">
        <p className="footer__text">
          © {new Date().getFullYear()} {data.footer?.text ?? data.profile.name}
          {data.footer?.showBuiltWith && <span className="footer__meta"> · Built with React and Django</span>}
        </p>
        <div className="footer__socials">
          {socials.map((s) => (
            <a key={s.platform} href={s.url} target={s.url.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer" aria-label={s.platform} className="icon-btn icon-btn--sm">
              <Icon name={s.icon ?? 'link'} size={16} />
            </a>
          ))}
          <a href="#top" className="icon-btn icon-btn--sm" aria-label="Back to top">
            <Icon name="arrow-up" size={16} />
          </a>
        </div>
      </div>
    </footer>
  );
}

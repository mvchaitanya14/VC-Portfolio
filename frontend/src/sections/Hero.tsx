import { resumeHref } from '../api/client';
import { Icon } from '../components/Icon';
import { splitLastWord } from '../components/SectionHeading';
import { usePortfolio } from '../context/PortfolioContext';
import { isUsableUrl } from '../lib/utils';
import './Hero.css';

export function Hero() {
  const { data, sections, source } = usePortfolio();
  const { profile } = data;
  const resume = resumeHref(data, source);
  const primary = sections.find((s) => s.id === 'projects') ?? sections[0];
  const hasContact = sections.some((s) => s.id === 'contact');
  const socials = (profile.socials ?? []).filter((s) => isUsableUrl(s.url));
  const [lead, last] = splitLastWord(profile.name);

  return (
    <section className="hero" id="top">
      <div className="container hero__inner">
        <div className="hero__text">
          {profile.availability?.open && (
            <p className="hero__status">
              <span className="hero__dot" aria-hidden />
              {profile.availability.text}
            </p>
          )}
          <h1 className="hero__name">
            {lead}
            <span className="gradient-text">{last}</span>
          </h1>
          <p className="hero__headline">{profile.headline}</p>
          {profile.tagline && <p className="hero__tagline">{profile.tagline}</p>}

          <div className="hero__actions">
            {primary && (
              <a className="btn btn--primary" href={`#${primary.id}`}>
                View {primary.label.toLowerCase()}
              </a>
            )}
            {resume && (
              <a className="btn btn--outline" href={resume} target="_blank" rel="noopener noreferrer">
                <Icon name="download" size={16} /> {data.resume?.label ?? 'Resume'}
              </a>
            )}
            {hasContact && (
              <a className="btn btn--outline" href="#contact">
                Contact me
              </a>
            )}
          </div>

          {socials.length > 0 && (
            <ul className="hero__socials">
              {socials.map((s) => (
                <li key={s.platform}>
                  <a href={s.url} className="icon-btn" aria-label={s.platform} target={s.url.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer">
                    <Icon name={s.icon ?? 'link'} size={18} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        {isUsableUrl(profile.avatar) && <img className="hero__avatar" src={profile.avatar} alt={profile.name} width={220} height={220} />}
      </div>
    </section>
  );
}

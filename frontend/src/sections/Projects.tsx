import { Icon } from '../components/Icon';
import { SectionHeading } from '../components/SectionHeading';
import { usePortfolio, useSection } from '../context/PortfolioContext';
import { formatYearMonth } from '../lib/date';
import { isUsableUrl } from '../lib/utils';
import './Projects.css';

export default function Projects() {
  const { data } = usePortfolio();
  const section = useSection('projects')!;
  const locale = data.meta.locale ?? 'en-US';
  // Featured first, then newest.
  const projects = [...data.projects].sort(
    (a, b) => Number(!!b.featured) - Number(!!a.featured) || (b.date ?? '').localeCompare(a.date ?? ''),
  );

  return (
    <section id="projects" className="section">
      <div className="container">
        <SectionHeading section={section} />
        <div className="projects__grid">
          {projects.map((p) => (
            <article key={p.id} className="project card">
              {isUsableUrl(p.image) && <img className="project__image" src={p.image} alt="" loading="lazy" />}
              <div className="project__body">
                <p className="project__meta">
                  {[p.category, p.date && formatYearMonth(p.date, locale)].filter(Boolean).join(' · ')}
                </p>
                <h3 className="project__title">{p.title}</h3>
                <p className="project__summary">{p.summary}</p>
                {!!p.description?.length && (
                  <ul className="project__points">
                    {p.description.map((d, i) => <li key={i}>{d}</li>)}
                  </ul>
                )}
                <ul className="chips">
                  {p.tech.map((t) => <li key={t} className="chip">{t}</li>)}
                </ul>
                {!!p.links?.length && (
                  <div className="project__links">
                    {p.links.map((l) => (
                      <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">
                        <Icon name={l.icon ?? 'external'} size={15} /> {l.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

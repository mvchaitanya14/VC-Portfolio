import { Icon } from '../components/Icon';
import { SectionHeading } from '../components/SectionHeading';
import { usePortfolio, useSection } from '../context/PortfolioContext';
import './About.css';

export default function About() {
  const { data } = usePortfolio();
  const section = useSection('about')!;
  const { about } = data;

  return (
    <section id="about" className="section">
      <div className="container">
        <SectionHeading section={section} />
        <div className="about__grid">
          <div className="about__text">
            {about.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>

          {!!about.stats?.length && (
            <dl className="about__stats">
              {about.stats.map((s) => (
                <div key={s.label} className="stat">
                  <dt>{s.label}</dt>
                  <dd>
                    {s.prefix}
                    {s.value}
                    {s.suffix}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {!!about.highlights?.length && (
          <div className="about__highlights">
            {about.highlights.map((h) => (
              <div key={h.title} className="highlight card">
                <h3>
                  <Icon name={h.icon ?? 'dot'} size={18} />
                  {h.title}
                </h3>
                <p>{h.text}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

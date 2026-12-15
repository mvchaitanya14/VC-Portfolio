import { SectionHeading } from '../components/SectionHeading';
import { SkillIcon } from '../components/SkillIcon';
import { usePortfolio, useSection } from '../context/PortfolioContext';
import './Skills.css';

export default function Skills() {
  const { data } = usePortfolio();
  const section = useSection('skills')!;

  return (
    <section id="skills" className="section">
      <div className="container">
        <SectionHeading section={section} />
        <div className="skills__grid">
          {data.skills.categories.map((cat) => (
            <div key={cat.id} className="skill-group card">
              <h3>{cat.name}</h3>
              <ul>
                {cat.items.map((item) => (
                  <li key={item.name} className="skill">
                    <SkillIcon skill={item} size={20} />
                    {item.name}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

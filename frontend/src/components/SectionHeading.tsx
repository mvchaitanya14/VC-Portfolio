import type { SectionConfig } from '../types/portfolio';
import './SectionHeading.css';

/** Splits off the last word of a title so it can carry the accent gradient. */
export function splitLastWord(text: string): [string, string] {
  const i = text.trimEnd().lastIndexOf(' ');
  return i === -1 ? ['', text] : [text.slice(0, i + 1), text.slice(i + 1)];
}

export function SectionHeading({ section, children }: { section: SectionConfig; children?: React.ReactNode }) {
  return (
    <header className="section-heading">
      {section.eyebrow && <p className="section-heading__eyebrow">{section.eyebrow}</p>}
      <h2 className="section-heading__title">
        <span className="gradient-text">{section.title}</span>
      </h2>
      {section.subtitle && <p className="section-heading__subtitle">{section.subtitle}</p>}
      {children}
    </header>
  );
}

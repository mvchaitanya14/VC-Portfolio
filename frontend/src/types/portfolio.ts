/** Mirrors data/portfolio.schema.json. The schema is the contract; these types keep the UI honest. */

export type YearMonth = string; // "YYYY-MM"
export type SectionId = 'about' | 'experience' | 'skills' | 'projects' | 'architecture' | 'contact';
export type ThemeMode = 'dark' | 'light' | 'system';

export interface IconCard {
  icon?: string;
  title: string;
  text: string;
}

export interface SectionConfig {
  id: SectionId;
  label: string;
  enabled?: boolean;
  /** Shown in local dev only; hidden on the deployed site. */
  localOnly?: boolean;
  eyebrow?: string;
  title: string;
  subtitle?: string;
}

export interface Social {
  platform: string;
  icon?: string;
  url: string;
}

export interface Profile {
  name: string;
  shortName?: string;
  initials?: string;
  greeting?: string;
  headline: string;
  roles?: string[];
  tagline?: string;
  location?: string;
  avatar?: string;
  email: string;
  phone?: string;
  availability?: { open?: boolean; text?: string };
  socials?: Social[];
}

export interface Role {
  title: string;
  start: YearMonth;
  end?: YearMonth | null;
  highlights?: string[];
  tech?: string[];
}

export interface Experience {
  id: string;
  company: string;
  location?: string;
  url?: string;
  logo?: string;
  roles: Role[];
}

export interface Education {
  id: string;
  institution: string;
  location?: string;
  degree: string;
  field?: string;
  grade?: string;
  start: YearMonth;
  end?: YearMonth | null;
  highlights?: string[];
}

export interface SkillItem {
  name: string;
  icon?: string;
  invertOnDark?: boolean;
}

export interface SkillCategory {
  id: string;
  name: string;
  items: SkillItem[];
}

export interface ProjectLink {
  label: string;
  url: string;
  icon?: string;
}

export interface Project {
  id: string;
  title: string;
  date?: YearMonth;
  category?: string;
  featured?: boolean;
  summary: string;
  description?: string[];
  tech: string[];
  image?: string;
  links?: ProjectLink[];
}

export interface Endpoint {
  method: 'GET';
  path: string;
  description?: string;
}

export interface Portfolio {
  meta: { siteTitle: string; description: string; keywords?: string[]; siteUrl?: string; locale?: string; ogImage?: string };
  theme?: { defaultMode?: ThemeMode; accent?: string; accentSecondary?: string };
  sections: SectionConfig[];
  profile: Profile;
  resume?: { file?: string; downloadName?: string; label?: string; url?: string };
  about: { paragraphs: string[]; highlights?: IconCard[]; stats?: { value: number; prefix?: string; suffix?: string; label: string }[] };
  experience: Experience[];
  education?: Education[];
  skills: { iconUrlTemplate?: string; categories: SkillCategory[] };
  projects: Project[];
  architecture?: { intro?: string; flow?: IconCard[]; endpoints?: Endpoint[] };
  contact: { heading?: string; text?: string; formEnabled?: boolean; successMessage?: string; subjects?: string[] };
  footer?: { text?: string; showBuiltWith?: boolean };
}

export type DataSource = 'api' | 'static';

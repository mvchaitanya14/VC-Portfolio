import { useState } from 'react';
import { usePortfolio } from '../context/PortfolioContext';
import { cx, hash, initialsOf, resolveIcon } from '../lib/utils';
import type { SkillItem } from '../types/portfolio';

/** Logo from the data's icon template/URL; if it's missing or fails to load, a tinted monogram instead. */
export function SkillIcon({ skill, size = 40 }: { skill: SkillItem; size?: number }) {
  const { data } = usePortfolio();
  const src = resolveIcon(skill.icon, data.skills.iconUrlTemplate);
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const hue = hash(skill.name) % 360;
    return (
      <span
        className="skill-monogram"
        style={{ width: size, height: size, fontSize: size * 0.36, ['--hue' as string]: hue }}
        aria-hidden
      >
        {initialsOf(skill.name)}
      </span>
    );
  }
  return (
    <img
      className={cx('skill-img', skill.invertOnDark && 'skill-img--invert')}
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}

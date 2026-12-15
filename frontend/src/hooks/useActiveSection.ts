import { useEffect, useState } from 'react';

/** Which section is under the middle band of the viewport — drives the nav indicator. */
export function useActiveSection(ids: string[]) {
  const [active, setActive] = useState<string>('');
  const key = ids.join('|');

  useEffect(() => {
    const visible = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0);
        const best = [...visible.entries()].sort((a, b) => b[1] - a[1])[0];
        setActive(best && best[1] > 0 ? best[0] : '');
      },
      { rootMargin: '-40% 0px -45% 0px', threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    // Sections are lazy, so observe whatever exists now and pick up late arrivals.
    const observeAll = () => ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el && !visible.has(id)) {
        visible.set(id, 0);
        observer.observe(el);
      }
    });
    observeAll();
    const mo = new MutationObserver(observeAll);
    mo.observe(document.getElementById('main') ?? document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      mo.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return active;
}

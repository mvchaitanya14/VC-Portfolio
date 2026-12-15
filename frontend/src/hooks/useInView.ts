import { useEffect, useState, type RefObject } from 'react';

/** True while the element is on screen (or forever after first sight with `once`). */
export function useInView(ref: RefObject<Element>, { once = false }: { once?: boolean } = {}) {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      const visible = !!entry?.isIntersecting;
      setInView((prev) => (once && prev ? prev : visible));
      if (visible && once) observer.disconnect();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, once]);

  return inView;
}

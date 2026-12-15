export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

/** Small deterministic string hash (FNV-1a) — gives each icon-less skill a stable badge colour. */
export function hash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export const initialsOf = (name: string) =>
  name
    .split(/[\s/.-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

/** Resolves a skill icon: full URL / path as-is, short id through the template, empty → null (monogram). */
export function resolveIcon(icon: string | undefined, template: string | undefined): string | null {
  if (!icon) return null;
  if (/^(https?:)?\/\//.test(icon) || icon.startsWith('/') || icon.startsWith('data:')) return icon;
  if (!template) return null;
  return template.replace('{icon}', icon);
}

export const isUsableUrl = (url?: string) => !!url && url.trim().length > 0;

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

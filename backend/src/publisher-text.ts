import { decodeHTML } from 'entities';

// OCW descriptions are Markdown. Keep labels and prose; never interpret publisher HTML.
export function courseText(value: string): string {
  return decodeHTML(value)
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/(^|\s)#{1,6}\s+/g, '$1')
    .replace(/[*_`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Public RSS content is stored as text only. React renders it without interpreting HTML.
export function articleText(html: string): { text: string; truncated: boolean } {
  const text = decodeHTML(
    html
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<(script|style|iframe)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/<(?:br|hr)\b[^>]*\/?\s*>/gi, '\n\n')
      .replace(/<\/(?:p|div|h[1-6]|li|blockquote|pre|tr)>/gi, '\n\n')
      .replace(/<[^>]*>/g, ' '),
  )
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { text: text.slice(0, 100000), truncated: text.length > 100000 };
}

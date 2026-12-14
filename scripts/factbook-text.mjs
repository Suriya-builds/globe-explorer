/**
 * Text helpers for scripts/make-encyclopedia.mjs: turn The World Factbook's small
 * HTML fragments into tidy plain text. Kept apart so the tests can import them.
 */
// ---------- Text cleaning ----------
const NAMED = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”',
  ndash: '–', mdash: '—', deg: '°', hellip: '…', middot: '·', times: '×', frac12: '½', frac14: '¼', frac34: '¾',
  eacute: 'é', Eacute: 'É', egrave: 'è', Egrave: 'È', ecirc: 'ê', Ecirc: 'Ê', euml: 'ë', aacute: 'á', Aacute: 'Á',
  agrave: 'à', Agrave: 'À', acirc: 'â', Acirc: 'Â', atilde: 'ã', Atilde: 'Ã', auml: 'ä', Auml: 'Ä', aring: 'å', Aring: 'Å',
  aelig: 'æ', AElig: 'Æ', ccedil: 'ç', Ccedil: 'Ç', iacute: 'í', Iacute: 'Í', igrave: 'ì', icirc: 'î', iuml: 'ï',
  oacute: 'ó', Oacute: 'Ó', ograve: 'ò', ocirc: 'ô', Ocirc: 'Ô', otilde: 'õ', ouml: 'ö', Ouml: 'Ö', oslash: 'ø',
  Oslash: 'Ø', uacute: 'ú', Uacute: 'Ú', ugrave: 'ù', ucirc: 'û', uuml: 'ü', Uuml: 'Ü', ntilde: 'ñ', Ntilde: 'Ñ',
  scaron: 'š', Scaron: 'Š', zcaron: 'ž', Zcaron: 'Ž', yacute: 'ý', Yacute: 'Ý', szlig: 'ß', thorn: 'þ', eth: 'ð',
};

export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, name) => {
    if (name[0] === '#') {
      const cp = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(cp) && cp > 0 && cp < 0x110000 ? String.fromCodePoint(cp) : '';
    }
    return NAMED[name] ?? m;
  });
}

/** HTML fragment -> plain text with paragraphs separated by blank lines. */
export function toText(html) {
  if (typeof html !== 'string') return '';
  const s = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]*>/g, '');
  return properNames(decodeEntities(s))
    .replace(/ +([),.;])/g, '$1')
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** "President Droupadi MURMU" -> "President Droupadi Murmu". Only caps words right after a capitalised word. */
export function properNames(text) {
  return text.replace(/(?<=(?:^|[\s(])(?:\p{Lu}\p{Ll}[\p{L}'’.-]*|\p{Lu}\.|de|da|do|dos|das|del|di|el|al|van|von|der|den|bin|ibn|la|le|du)\s)\p{Lu}[\p{Lu}'’-]+(?:\s\p{Lu}[\p{Lu}'’-]+)*(?![\p{L}])/gu, (caps) =>
    caps
      .split(' ')
      .map((w) => (/^[IVX]+$/.test(w) ? w : w.toLowerCase().replace(/(^|[-'’])(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase())))
      .join(' '),
  );
}

/** Capitalises the first letter of every line. */
export const capFirst = (text) => text.replace(/^[a-z]/, (c) => c.toUpperCase());

export const capLines = (text) => text.replace(/(^|\n)([a-z])/g, (m, a, b) => a + b.toUpperCase());

/** Cuts long text at a sentence end near the limit. */
export function clip(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '));
  return (end > max * 0.5 ? cut.slice(0, end + 1) : cut.trimEnd()) + ' …';
}


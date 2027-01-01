/** 🇮🇳 is two "regional indicator" letters; turn them back into "IN". Null if it isn't a flag emoji. */
export function emojiToCode(emoji) {
  const letters = [...(emoji ?? '')].map((ch) => ch.codePointAt(0) - 0x1f1e6);
  if (letters.length !== 2 || letters.some((n) => n < 0 || n > 25)) return null;
  return String.fromCharCode(...letters.map((n) => n + 65));
}

const MALAY_WORDS = /\b(yang|dan|untuk|dengan|kepada|daripada|ini|pelajar|sisa|jualan|setiap|boleh|kos|secara|tidak|mereka|bagi)\b/gi;

/** Rough guess at whether user or AI text is written in Malay, to offer translation the other way. */
export function looksMalay(text: string) {
  return (text.match(MALAY_WORDS)?.length ?? 0) >= 3;
}

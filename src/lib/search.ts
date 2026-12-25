/** Writes weights one way, so "200 g", "200gm" and "200 grams" all find a 200 g pack. */
const plain = (text: string) => text.toLowerCase().replace(/(\d)\s*(?:grams?|gms?|g)\b/g, "$1g");

/** True when every word of the search appears somewhere in the texts. */
export function matchesSearch(query: string, texts: (string | null | undefined)[]) {
  const haystack = plain(texts.filter(Boolean).join(" "));
  return plain(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

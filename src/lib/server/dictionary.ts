import "server-only";
import words from "an-array-of-english-words";
import common10 from "wordlist-english/english-words-10.json";
import common20 from "wordlist-english/english-words-20.json";
import common35 from "wordlist-english/english-words-35.json";
import american10 from "wordlist-english/american-words-10.json";
import american20 from "wordlist-english/american-words-20.json";
import british10 from "wordlist-english/british-words-10.json";
import british20 from "wordlist-english/british-words-20.json";
import type { Dictionary } from "@/lib/game/engine";

/**
 * Server-side English dictionary.
 *
 *  - Validation: ~275k words (an-array-of-english-words, MIT) plus SCOWL
 *    common words incl. US/UK spellings (wordlist-english, MIT). Generous on
 *    purpose: any real English word should count.
 *  - Examples shown after a round come ONLY from the SCOWL "common" tiers
 *    (sizes 10–35), most familiar first, so hints are words people know.
 *
 * Bundled with the server: instant, works offline, cannot be tampered with.
 */
let wordSet: Set<string> | null = null;
let tiers: string[][] | null = null;

const clean = (list: string[]) => list.filter((w) => /^[a-z]+$/.test(w));

function load() {
  if (wordSet) return;
  const t10 = clean([...common10, ...american10, ...british10]);
  const t20 = clean([...common20, ...american20, ...british20]);
  const t35 = clean(common35 as string[]);
  wordSet = new Set([...(words as string[]), ...t10, ...t20, ...t35]);
  tiers = [t10, t20, t35];
}

export const dictionary: Dictionary = {
  isWord(word) {
    load();
    return wordSet!.has(word.toLowerCase());
  },
  examples(first, last, limit) {
    load();
    const f = first.toLowerCase();
    const l = last.toLowerCase();
    const out: string[] = [];
    for (const tier of tiers!) {
      const matches = tier
        .filter((w) => w.length >= 2 && w.length <= 8 && w[0] === f && w[w.length - 1] === l && !out.includes(w))
        .sort((a, b) => a.length - b.length || a.localeCompare(b));
      // Spread across word lengths so hints feel varied (BAT, BOAT, BRIGHT…).
      const byLen = new Map<number, string[]>();
      for (const w of matches) byLen.set(w.length, [...(byLen.get(w.length) ?? []), w]);
      let added = true;
      for (let i = 0; added && out.length < limit; i++) {
        added = false;
        for (const group of byLen.values()) {
          if (group[i] && out.length < limit) {
            out.push(group[i]);
            added = true;
          }
        }
      }
      if (out.length >= limit) break;
    }
    return out;
  },
};

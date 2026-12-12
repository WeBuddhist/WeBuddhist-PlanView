/**
 * Tibetan Unicode -> THL Simplified Phonetics, syllable by syllable.
 *
 * The scheme English-language dharma books use (Trashi, Tendzin, Chöpel,
 * Püntsok). Tone is not marked; aspiration is kept only for kh. Rules are
 * applied per syllable - there is no word segmentation - plus the two
 * cross-syllable habits people notice most: the nasal before an a-chung prefix
 * (mkha' 'gro -> khan dro) and ba/bo said wa/wo after another syllable
 * (zla ba -> da wa).
 *
 * Sanskrit stacks (mantras) are read letter by letter with their marks:
 * oM ma Ni pad+me hU~M -> om ma ni padme hung.
 *
 * Ported line by line from WeBuddhist-app
 * `lib/features/reader/domain/transliteration/tibetan_phonetics.dart`
 * (develop @ 77d4f88) so the website and the app give the same reading.
 */
import {
  analyze,
  isNativeStack,
  rootIndex,
  type EwtsSyllable,
} from "./ewts/ewtsConverter.ts";
import { superscripts } from "./ewts/ewtsTables.ts";

type Rendered = {
  text: string;
  /** Ends in a vowel, so a following a-chung prefix can nasalise it. */
  open: boolean;
};

/**
 * Roots that take a nasal from a preceding a-chung prefix: 'g 'j 'd 'b 'dz and
 * their stacks.
 */
const NASALISING_ROOTS = new Set(["g", "j", "d", "b", "dz"]);

const UMLAUT_SUFFIXES = new Set(["d", "s", "n", "l"]);

const UMLAUT = new Map([
  ["a", "e"],
  ["o", "ö"],
  ["u", "ü"],
]);

/**
 * Suffix letters as said: g -> k, b -> p; d s ' and the second suffix are
 * silent (they only colour the vowel).
 */
const CODA = new Map([
  ["g", "k"],
  ["ng", "ng"],
  ["d", ""],
  ["n", "n"],
  ["b", "p"],
  ["m", "m"],
  ["'", ""],
  ["r", "r"],
  ["l", "l"],
  ["s", ""],
  ["N", "n"],
  ["T", "t"],
  ["-n", "n"],
  ["-t", "t"],
]);

/** Vowel + a-chung particle: pa'i -> pe, mo'i -> mö, bu'i -> bü. */
const PARTICLE = new Map([
  ["ai", "e"],
  ["oi", "ö"],
  ["ui", "ü"],
  ["ei", "e"],
  ["ii", "i"],
]);

const VOWEL_SIGN = new Map([
  ["A", "a"],
  ["i", "i"],
  ["I", "i"],
  ["-i", "i"],
  ["-I", "i"],
  ["u", "u"],
  ["U", "u"],
  ["e", "e"],
  ["o", "o"],
  ["ai", "ai"],
  ["au", "au"],
]);

const SANSKRIT_LETTER = new Map([
  ["T", "t"],
  ["Th", "t"],
  ["D", "d"],
  ["D+h", "dh"],
  ["N", "n"],
  ["Sh", "sh"],
  ["k+Sh", "ksh"],
  ["g+h", "gh"],
  ["d+h", "dh"],
  ["b+h", "bh"],
  ["dz+h", "dzh"],
  ["R", "r"],
  ["W", "w"],
  ["Y", "y"],
  ["a", ""],
  ["'", ""],
]);

const vowelOf = (vowels: readonly string[]): string =>
  vowels.length === 0
    ? "a"
    : vowels.map((vowel) => VOWEL_SIGN.get(vowel) ?? vowel).join("");

const finalsOf = (finals: readonly string[]): string =>
  finals
    .map((final) => {
      switch (final) {
        case "M":
          return "m";
        case "~M":
        case "~M`":
          return "ng";
        case "H":
          return "h";
        default:
          return "";
      }
    })
    .join("");

/** Sanskrit stacks, letter by letter: k+Sh -> ksh, d+h -> dh. */
const sanskrit = (letters: readonly string[]): string =>
  letters
    .map((letter) => SANSKRIT_LETTER.get(letter) ?? letter)
    .join("")
    .replaceAll("+", "");

/**
 * Onset of a native stack: superscript dropped, subjoined letters merged the
 * way they are said.
 */
const onset = (
  letters: readonly string[],
  prefix: string | null,
  vowel: string,
  initial: boolean,
  closed: boolean,
): string => {
  if (letters.length === 0) return "";
  let rest = letters;
  let superscript = false;
  if (
    rest.length > 1 &&
    (superscripts.get(rest[0])?.has(rest.slice(1).join("+")) ?? false) &&
    (rest[0] === "r" || rest[0] === "l" || rest[0] === "s")
  ) {
    if (rest[0] === "l" && rest.length === 2 && rest[1] === "h") return "lh";
    rest = rest.slice(1);
    superscript = true;
  }
  const root = rest[0];
  const sub = rest.length > 1 ? rest[1] : null;
  switch (root) {
    case "k":
      if (sub === "y") return "ky";
      if (sub === "r") return "tr";
      return sub === "l" ? "l" : "k";
    case "kh":
      if (sub === "y") return "khy";
      return sub === "r" ? "tr" : "kh";
    case "g":
      if (sub === "y") return "gy";
      if (sub === "r") return "dr";
      return sub === "l" ? "l" : "g";
    case "c":
    case "ch":
      return "ch";
    case "t":
    case "th":
      return sub === "r" ? "tr" : "t";
    case "d":
      return sub === "r" ? "dr" : "d";
    case "p":
    case "ph":
      if (sub === "y") return "ch";
      return sub === "r" ? "tr" : "p";
    case "b":
      if (sub === "y") return prefix === "d" ? "y" : "j";
      if (sub === "r") return "dr";
      if (sub === "l") return "l";
      // dbang -> wang, dbu -> u
      if (prefix === "d" && !superscript) return vowel === "u" ? "" : "w";
      // zla ba -> da wa: a bare open ba/bo after another syllable
      if (
        !initial &&
        !superscript &&
        prefix === null &&
        !closed &&
        (vowel === "a" || vowel === "o")
      ) {
        return "w";
      }
      return "b";
    case "m":
      return sub === "y" ? "ny" : "m";
    case "ts":
    case "tsh":
      return "ts";
    case "z":
      return sub === "l" ? "d" : "z";
    case "r":
      return sub === "l" ? "l" : "r";
    case "s":
      return sub === "l" ? "l" : "s";
    case "h":
      return sub === "r" ? "hr" : "h";
    case "'":
    case "a":
      return "";
    default:
      // ng ny j n w zh y l sh dz: said as written; Sanskrit capitals
      // (N, T, Sh...) lowered
      return SANSKRIT_LETTER.get(root) ?? root;
  }
};

const renderSyllable = (syllable: EwtsSyllable, initial: boolean): Rendered => {
  const stacks = syllable.stacks;
  const root = rootIndex(syllable);
  const rootStack = stacks[root];
  const prefixLetter =
    root > 0 && stacks[0].prefix && stacks[0].letters.length > 0
      ? stacks[0].letters[0]
      : null;

  // Suffixes first: they colour the vowel and tell whether the syllable is
  // closed, which the onset rule for b needs.
  let vowel = vowelOf(rootStack.vowels);
  let coda = "";
  let tail = "";
  for (let i = root + 1; i < stacks.length; i++) {
    const stack = stacks[i];
    if (stack.suff2 || stack.letters.length === 0) continue;
    const letter = stack.letters[0];
    if (stack.suffix) {
      if (UMLAUT_SUFFIXES.has(letter)) vowel = UMLAUT.get(vowel) ?? vowel;
      coda = CODA.get(letter) ?? "";
      continue;
    }
    if (
      letter === "'" &&
      stack.letters.length === 1 &&
      stack.vowels.length > 0
    ) {
      // pa'i -> pe, mo'i -> mö, de'o -> deo
      const joined = vowel + vowelOf(stack.vowels);
      vowel = PARTICLE.get(joined) ?? joined;
      continue;
    }
    // Sanskrit: pad+me -> padme
    const stackVowel = vowelOf(stack.vowels);
    tail += isNativeStack(stack)
      ? onset(stack.letters, null, stackVowel, false, true)
      : sanskrit(stack.letters);
    tail += stackVowel;
    tail += finalsOf(stack.finals);
  }

  const closed =
    coda.length > 0 || rootStack.finals.length > 0 || tail.length > 0;
  const text =
    (isNativeStack(rootStack)
      ? onset(rootStack.letters, prefixLetter, vowel, initial, closed)
      : sanskrit(rootStack.letters)) +
    vowel +
    finalsOf(rootStack.finals) +
    coda +
    tail;
  return { text, open: !closed };
};

/**
 * The phonetics of `text`, with Tibetan punctuation left as the Wylie signs
 * the parse gives it (`@#/ /gya gar ke du/`); what the reader shows for those
 * is decided afterwards, by `applyMarks`.
 */
export const transcribe = (text: string): string => {
  const out: string[] = [];
  // Index in `out` of the previous syllable, for the cross-syllable rules.
  let previousSyllable: number | null = null;
  let previousOpen = false;
  let initial = true;
  for (const unit of analyze(text)) {
    const syllable = unit.syllable;
    if (!syllable) {
      const other = (unit.other as string).replaceAll("_", " ");
      out.push(other);
      // Punctuation other than the tsheg starts a new word and ends the
      // phrase: no nasal carries across a shad.
      if (other.trim().length > 0) {
        initial = true;
        previousSyllable = null;
      }
      continue;
    }
    const rendered = renderSyllable(syllable, initial);
    // mkha' 'gro -> khan dro: an a-chung prefix before a voiced root
    // nasalises the open syllable before it (not before 'ph, 'kh, 'ch...).
    const first = syllable.stacks[0];
    const rootLetters = syllable.stacks[rootIndex(syllable)].letters;
    if (
      previousSyllable !== null &&
      previousOpen &&
      first.prefix &&
      first.letters[0] === "'" &&
      rootLetters.length > 0 &&
      NASALISING_ROOTS.has(rootLetters[0])
    ) {
      out[previousSyllable] = `${out[previousSyllable]}n`;
    }
    previousSyllable = out.length;
    previousOpen = rendered.open;
    initial = false;
    out.push(rendered.text);
  }
  return out.join("");
};

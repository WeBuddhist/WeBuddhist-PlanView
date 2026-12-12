/**
 * Tibetan Unicode read as Extended Wylie (EWTS): the Wylie spelling, and the
 * structural parse behind it that the phonetics engine works from.
 *
 * Ported line by line from WeBuddhist-app
 * `lib/features/reader/domain/transliteration/ewts/ewts_converter.dart`
 * (develop @ 77d4f88), itself a port of pyewts
 * (github.com/Webuddhist-tech/pyewts), the Python port of BDRC's
 * ewts-converter. Apache License 2.0. Copyright (C) 2010 Roger Espel Llima;
 * (c) 2011-2017 Buddhist Digital Resource Center.
 *
 * Where pyewts and BDRC's jsewts disagree this follows jsewts, because the
 * conversion corpus in `../fixtures/ewts_test_cases.txt` was written against
 * it. Only the Unicode -> Wylie half is here: the reader never converts Wylie
 * to Unicode.
 */
import {
  ambiguousKey,
  prefixes,
  suff2 as suff2Table,
  suffixes,
  tibCaret,
  tibFinalClass,
  tibFinalWylie,
  tibOther,
  tibStacks,
  tibSubjoined,
  tibTop,
  tibVowel,
  tibVowelLong,
} from "./ewtsTables.ts";

/** One consonant stack of a syllable, as the Wylie rules see it. */
export type EwtsStack = {
  /** Wylie letters top-down, e.g. `[s, k, y]`; `[a]` for a bare a-chen. */
  letters: readonly string[];
  /** Wylie vowel signs, e.g. `[o]`; empty means the inherent a. */
  vowels: readonly string[];
  /** Wylie final signs: `M`, `~M`, `H`, ... */
  finals: readonly string[];
  caret: boolean;
  /**
   * Roles assigned by the Wylie rules: a silent prefix letter, a suffix, or a
   * second suffix. A stack with none of them carries the vowel.
   */
  prefix: boolean;
  suffix: boolean;
  suff2: boolean;
};

/** One tsheg-bar: the stacks between two tshegs. */
export type EwtsSyllable = {
  stacks: readonly EwtsStack[];
};

/**
 * A syllable, or a run of text between syllables (tsheg -> " ", shad -> "/",
 * digits, or any non-Tibetan character as is).
 */
export type EwtsUnit =
  | { syllable: EwtsSyllable; other?: undefined }
  | { syllable?: undefined; other: string };

export const consonantString = (stack: EwtsStack): string =>
  stack.letters.join("+");

/**
 * A stack Tibetan writes without "+": single letters and the native
 * combinations. Anything else is Sanskrit or a typo.
 */
export const isNativeStack = (stack: EwtsStack): boolean =>
  stack.letters.length === 1 || tibStacks.has(consonantString(stack));

/** Index of the stack that carries the vowel. */
export const rootIndex = (syllable: EwtsSyllable): number => {
  const index = syllable.stacks.findIndex(
    (stack) => !stack.prefix && !stack.suffix && !stack.suff2,
  );
  return index < 0 ? 0 : index;
};

type WorkingStack = {
  top: string | undefined;
  stack: string[];
  caret: boolean;
  vowels: string[];
  finals: string[];
  finalsFound: Map<string, string>;
  visarga: boolean;
  consStr: string;
  singleCons: string | null;
  prefix: boolean;
  suffix: boolean;
  suff2: boolean;
  dot: boolean;
  tokensUsed: number;
  warns: string[];
};

type TsekbarAnalysis = {
  stacks: WorkingStack[];
  tokensUsed: number;
  warns: string[];
};

const BYTE_ORDER_MARK = "\ufeff";
const ZERO_WIDTH_SPACE = "\u200b";

const isPrefix = (prefix: string, after: string): boolean =>
  prefixes.get(prefix)?.has(after) ?? false;

const isSecondSuffix = (suffix: string, before: string | null): boolean =>
  before !== null && (suff2Table.get(suffix)?.has(before) ?? false);

/**
 * The deprecated pre-composed Sanskrit vowels, taken apart. I and U are
 * handled as vowel signs; pyewts also expands them here, jsewts does not.
 */
const expandPrecomposedVowels = (input: string): string =>
  input
    .replaceAll("\u0f76", "\u0fb2\u0f80")
    .replaceAll("\u0f77", "\u0fb2\u0f71\u0f80")
    .replaceAll("\u0f78", "\u0fb3\u0f80")
    .replaceAll("\u0f79", "\u0fb3\u0f71\u0f80")
    .replaceAll("\u0f81", "\u0f71\u0f80");

const toWylieOneStack = (str: string, start: number): WorkingStack => {
  let i = start;
  const n = str.length;
  let firstFinal: string | null = null;
  let firstVowel: string | null = null;
  const st: WorkingStack = {
    top: undefined,
    stack: [],
    caret: false,
    vowels: [],
    finals: [],
    finalsFound: new Map(),
    visarga: false,
    consStr: "",
    singleCons: null,
    prefix: false,
    suffix: false,
    suff2: false,
    dot: false,
    tokensUsed: 0,
    warns: [],
  };

  let t = str[i];
  i++;
  st.top = tibTop.get(t);
  if (st.top !== undefined) st.stack.push(st.top);

  while (i < n) {
    t = str[i];
    const sub = tibSubjoined.get(t);
    if (sub !== undefined) {
      i++;
      st.stack.push(sub);
      if (st.finals.length > 0) {
        st.warns.push(
          `Subjoined sign "${sub}" found after final sign "${firstFinal}".`,
        );
      } else if (st.vowels.length > 0) {
        st.warns.push(
          `Subjoined sign "${sub}" found after vowel sign "${firstVowel}".`,
        );
      }
      continue;
    }
    const vowel = tibVowel.get(t);
    if (vowel !== undefined) {
      i++;
      st.vowels.push(vowel);
      firstVowel ??= vowel;
      if (st.finals.length > 0) {
        st.warns.push(
          `Vowel sign "${vowel}" found after final sign "${firstFinal}".`,
        );
      }
      continue;
    }
    const final = tibFinalWylie.get(t);
    if (final !== undefined) {
      i++;
      const finalClass = tibFinalClass.get(t) as string;
      if (final === "^") {
        st.caret = true;
      } else {
        if (final === "H") st.visarga = true;
        st.finals.push(final);
        firstFinal ??= final;
        if (st.finalsFound.has(finalClass)) {
          st.warns.push(
            `Final sign "${final}" should not combine with found after final sign "${firstFinal}".`,
          );
        } else {
          st.finalsFound.set(finalClass, final);
        }
      }
      continue;
    }
    break;
  }

  // a-chen carries only its vowel: the syllable om is "oM"
  if (st.top === "a" && st.stack.length === 1 && st.vowels.length > 0) {
    st.stack.shift();
  }
  // a-chung mark + i/u/-i = long vowel
  if (st.vowels.length > 1 && st.vowels[0] === "A") {
    const long = tibVowelLong.get(st.vowels[1]);
    if (long !== undefined) st.vowels.splice(0, 2, long);
  }
  // caret on a lone ph/b: f/v
  if (st.caret && st.stack.length === 1 && st.top !== undefined) {
    const letter = tibCaret.get(st.top);
    if (letter !== undefined) {
      st.top = letter;
      st.stack[0] = letter;
      st.caret = false;
    }
  }
  st.consStr = st.stack.join("+");
  if (
    st.stack.length === 1 &&
    st.stack[0] !== "a" &&
    !st.caret &&
    st.vowels.length === 0 &&
    st.finals.length === 0
  ) {
    st.singleCons = st.consStr;
  }
  st.tokensUsed = i - start;
  return st;
};

const analyzeTsekbar = (str: string, start: number): TsekbarAnalysis => {
  let i = start;
  const n = str.length;
  const warns: string[] = [];
  const stacks: WorkingStack[] = [];

  for (;;) {
    const st = toWylieOneStack(str, i);
    stacks.push(st);
    warns.push(...st.warns);
    i += st.tokensUsed;
    if (st.visarga) break;
    if (i >= n || !tibTop.has(str[i])) break;
  }

  const last = stacks.length - 1;
  const first = stacks[0];
  if (stacks.length > 1 && first.singleCons !== null) {
    const next = stacks[1].consStr.replaceAll("+w", "");
    if (isPrefix(first.singleCons, next)) first.prefix = true;
  }
  const lastCons = stacks[last].singleCons;
  if (stacks.length > 1 && lastCons !== null && suffixes.has(lastCons)) {
    stacks[last].suffix = true;
  }
  if (stacks.length > 2 && lastCons !== null) {
    const beforeLast = stacks[last - 1].singleCons;
    if (
      beforeLast !== null &&
      suffixes.has(beforeLast) &&
      isSecondSuffix(lastCons, beforeLast)
    ) {
      stacks[last].suff2 = true;
      stacks[last - 1].suffix = true;
    }
  }
  // "dag", not "dga": a two-letter syllable is root + suffix
  if (stacks.length === 2 && first.prefix && stacks[1].suffix) {
    first.prefix = false;
  }
  // three bare letters that read as prefix + suffix + second suffix
  if (
    stacks.length === 3 &&
    first.prefix &&
    stacks[1].suffix &&
    stacks[2].suff2
  ) {
    const letters = stacks.map((stack) => stack.singleCons).join("");
    let root = ambiguousKey.get(letters);
    if (root === undefined) {
      warns.push(
        `Ambiguous syllable found: root consonant not known for "${letters}".`,
      );
      root = 1;
    }
    stacks[root].prefix = false;
    stacks[root].suffix = false;
    stacks[root + 1].suff2 = false;
  }
  if (
    first.prefix &&
    tibStacks.has(`${first.singleCons}+${stacks[1].consStr}`)
  ) {
    first.dot = true;
  }

  return { stacks, tokensUsed: i - start, warns };
};

const putStackTogether = (st: WorkingStack): string => {
  let out = tibStacks.has(st.consStr) ? st.stack.join("") : st.consStr;
  if (st.caret) out += "^";
  if (st.vowels.length > 0) {
    out += st.vowels.join("+");
  } else if (
    !st.prefix &&
    !st.suffix &&
    !st.suff2 &&
    (st.consStr.length === 0 || !st.consStr.endsWith("a"))
  ) {
    out += "a";
  }
  out += st.finals.join("");
  if (st.dot) out += ".";
  return out;
};

const toPublicStack = (st: WorkingStack): EwtsStack => ({
  letters: [...st.stack],
  vowels: [...st.vowels],
  finals: [...st.finals],
  caret: st.caret,
  prefix: st.prefix,
  suffix: st.suffix,
  suff2: st.suff2,
});

/**
 * Splits Tibetan Unicode into syllables (with each stack's letters, vowels,
 * finals and the prefix / suffix role the Wylie rules assign) and the text
 * between them, already in Wylie form.
 */
export const analyze = (input: string): EwtsUnit[] => {
  const str = expandPrecomposedVowels(input);
  const units: EwtsUnit[] = [];
  let i = 0;
  const n = str.length;
  while (i < n) {
    const t = str[i];
    if (tibTop.has(t)) {
      const analysis = analyzeTsekbar(str, i);
      units.push({ syllable: { stacks: analysis.stacks.map(toPublicStack) } });
      i += analysis.tokensUsed;
      continue;
    }
    if (t === BYTE_ORDER_MARK || t === ZERO_WIDTH_SPACE) {
      i++;
      continue;
    }
    units.push({ other: tibOther.get(t) ?? t });
    i++;
  }
  return units;
};

const inTibetanBlock = (t: string): boolean => {
  const code = t.charCodeAt(0);
  return code >= 0x0f00 && code <= 0x0fff;
};

const formatHex = (t: string): string =>
  `\\u${t.charCodeAt(0).toString(16).padStart(4, "0")}`;

/**
 * Spaces between two Tibetan runs in non-escaping mode become `_`. Returns the
 * text to append and how many characters it stands for.
 */
const handleSpaces = (
  str: string,
  start: number,
): { text: string; used: number } => {
  let i = start;
  let found = 0;
  while (i < str.length && str[i] === " ") {
    i++;
    found++;
  }
  if (found === 0 || i === str.length) return { text: "", used: 0 };
  const t = str[i];
  if (!tibTop.has(t) && !tibOther.has(t)) return { text: "", used: 0 };
  return { text: "_".repeat(found), used: found };
};

const followedByNonTibetan = (str: string, start: number): boolean => {
  let i = start;
  while (i < str.length && str[i] === " ") i++;
  if (i === str.length) return false;
  const t = str[i];
  return !tibTop.has(t) && !tibOther.has(t) && t !== "\r" && t !== "\n";
};

type ToWylieOptions = {
  /** Collects a message for every doubtful spelling met on the way. */
  warns?: string[];
  /**
   * With escaping (the default), text that is not Tibetan is wrapped in
   * `[...]` and a literal space between Tibetan runs is written `_`, as EWTS
   * requires; without it, both pass through.
   */
  escape?: boolean;
};

/**
 * Converts Tibetan Unicode to Wylie.
 *
 * The reader shows phonetics, never Wylie; this exists because it writes out
 * the same parse `analyze` returns, which is what lets BDRC's conversion corpus
 * check that parse.
 */
export const toWylie = (
  input: string,
  options: ToWylieOptions = {},
): string => {
  const { warns, escape = true } = options;
  const str = expandPrecomposedVowels(input);
  let out = "";
  let line = 1;
  let i = 0;
  const n = str.length;
  const warn = (message: string) => warns?.push(`line ${line}: ${message}`);
  const writeSpaces = () => {
    if (escape) return;
    const spaces = handleSpaces(str, i);
    out += spaces.text;
    i += spaces.used;
  };

  while (i < n) {
    const t = str[i];

    if (tibTop.has(t)) {
      const analysis = analyzeTsekbar(str, i);
      out += analysis.stacks.map(putStackTogether).join("");
      i += analysis.tokensUsed;
      analysis.warns.forEach(warn);
      writeSpaces();
      continue;
    }

    // punctuation. Spaces: in escaping mode they stay part of a coming
    // [escaped block] when non-Tibetan follows.
    const other = tibOther.get(t);
    if (
      other !== undefined &&
      (t !== " " || (escape && !followedByNonTibetan(str, i)))
    ) {
      out += other;
      i++;
      writeSpaces();
      continue;
    }

    if (t === "\r" || t === "\n") {
      line++;
      i++;
      out += t;
      if (t === "\r" && i < n && str[i] === "\n") {
        i++;
        out += "\n";
      }
      continue;
    }

    if (t === BYTE_ORDER_MARK || t === ZERO_WIDTH_SPACE) {
      i++;
      continue;
    }

    if (!escape) {
      out += t;
      i++;
      continue;
    }

    // other characters in the Tibetan block: \u0fxx
    if (inTibetanBlock(t)) {
      const code = formatHex(t);
      out += code;
      i++;
      if (tibSubjoined.has(t) || tibVowel.has(t) || tibFinalWylie.has(t)) {
        warn(`Tibetan sign ${code} needs a top symbol to attach to.`);
      }
      continue;
    }

    // anything else goes in [comments], closed at line ends
    out += "[";
    let u = t;
    while (
      !tibTop.has(u) &&
      (!tibOther.has(u) || u === " ") &&
      u !== "\r" &&
      u !== "\n"
    ) {
      if (u === "[" || u === "]") {
        out += `\\${u}`;
      } else if (inTibetanBlock(u)) {
        out += formatHex(u);
      } else {
        out += u;
      }
      i++;
      if (i >= n) break;
      u = str[i];
    }
    out += "]";
  }
  return out;
};

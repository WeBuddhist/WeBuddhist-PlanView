/**
 * Lookup tables for reading Tibetan Unicode as Extended Wylie (EWTS).
 *
 * Generated code point for code point from WeBuddhist-app
 * `lib/features/reader/domain/transliteration/ewts/ewts_tables.dart`
 * (develop @ 77d4f88), which transcribes pyewts
 * (github.com/Webuddhist-tech/pyewts), the Python port of BDRC's
 * ewts-converter. Apache License 2.0. Copyright (C) 2010 Roger Espel Llima;
 * (c) 2011-2017 Buddhist Digital Resource Center.
 *
 * Only the Unicode -> Wylie tables are here; the reader never converts Wylie
 * back to Unicode. Keys are written as escapes because several of them are
 * combining marks or pre-composed letters that look identical on screen.
 */

/**
 * Superscript → letters or stacks it may sit above.
 */
export const superscripts: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  [
    "r",
    new Set([
      "k",
      "g",
      "ng",
      "j",
      "ny",
      "t",
      "d",
      "n",
      "b",
      "m",
      "ts",
      "dz",
      "k+y",
      "g+y",
      "m+y",
      "b+w",
      "ts+w",
      "g+w",
    ]),
  ],
  ["l", new Set(["k", "g", "ng", "c", "j", "t", "d", "p", "b", "h"])],
  [
    "s",
    new Set([
      "k",
      "g",
      "ng",
      "ny",
      "t",
      "d",
      "n",
      "p",
      "b",
      "m",
      "ts",
      "k+y",
      "g+y",
      "p+y",
      "b+y",
      "m+y",
      "k+r",
      "g+r",
      "p+r",
      "b+r",
      "m+r",
      "n+r",
    ]),
  ],
  [
    "y",
    new Set([
      "k",
      "kh",
      "g",
      "p",
      "ph",
      "b",
      "m",
      "r+k",
      "r+g",
      "r+m",
      "s+k",
      "s+g",
      "s+p",
      "s+b",
      "s+m",
    ]),
  ],
]);

/**
 * Prefix → roots (letters or stacks) it may precede.
 */
export const prefixes: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ["g", new Set(["c", "ny", "t", "d", "n", "ts", "zh", "z", "y", "sh", "s"])],
  [
    "d",
    new Set([
      "k",
      "g",
      "ng",
      "p",
      "b",
      "m",
      "k+y",
      "g+y",
      "p+y",
      "b+y",
      "m+y",
      "k+r",
      "g+r",
      "p+r",
      "b+r",
    ]),
  ],
  [
    "b",
    new Set([
      "k",
      "g",
      "c",
      "t",
      "d",
      "ts",
      "zh",
      "z",
      "sh",
      "s",
      "r",
      "l",
      "k+y",
      "g+y",
      "k+r",
      "g+r",
      "r+l",
      "s+l",
      "r+k",
      "r+g",
      "r+ng",
      "r+j",
      "r+ny",
      "r+t",
      "r+d",
      "r+n",
      "r+ts",
      "r+dz",
      "s+k",
      "s+g",
      "s+ng",
      "s+ny",
      "s+t",
      "s+d",
      "s+n",
      "s+ts",
      "r+k+y",
      "r+g+y",
      "s+k+y",
      "s+g+y",
      "s+k+r",
      "s+g+r",
      "l+d",
      "l+t",
      "k+l",
      "s+r",
      "z+l",
      "s+w",
    ]),
  ],
  [
    "m",
    new Set([
      "kh",
      "g",
      "ng",
      "ch",
      "j",
      "ny",
      "th",
      "d",
      "n",
      "tsh",
      "dz",
      "kh+y",
      "g+y",
      "kh+r",
      "g+r",
    ]),
  ],
  [
    "'",
    new Set([
      "kh",
      "g",
      "ch",
      "j",
      "th",
      "d",
      "ph",
      "b",
      "tsh",
      "dz",
      "kh+y",
      "g+y",
      "ph+y",
      "b+y",
      "kh+r",
      "g+r",
      "d+r",
      "ph+r",
      "b+r",
    ]),
  ],
]);

/**
 * Suffix letters; a few Sanskrit letters are included because they often
 * occur in suffix position in Sanskrit words.
 */
export const suffixes: ReadonlySet<string> = new Set([
  "'",
  "g",
  "ng",
  "d",
  "n",
  "b",
  "m",
  "r",
  "l",
  "s",
  "N",
  "T",
  "-n",
  "-t",
]);

/**
 * Second suffix → suffixes it may follow.
 */
export const suff2: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ["s", new Set(["g", "ng", "b", "m"])],
  ["d", new Set(["n", "r", "l"])],
]);

/**
 * Root letter index for very ambiguous three-stack syllables.
 */
export const ambiguousKey: ReadonlyMap<string, number> = new Map([
  ["dgs", 1],
  ["dms", 1],
  ["dngs", 0],
  ["'gs", 1],
  ["'bs", 1],
  ["mngs", 0],
  ["mgs", 0],
  ["bgs", 0],
  ["dbs", 1],
]);

/**
 * Top letters.
 */
export const tibTop: ReadonlyMap<string, string> = new Map([
  ["\u0f40", "k"], // ཀ
  ["\u0f41", "kh"], // ཁ
  ["\u0f42", "g"], // ག
  ["\u0f43", "g+h"], // གྷ
  ["\u0f44", "ng"], // ང
  ["\u0f45", "c"], // ཅ
  ["\u0f46", "ch"], // ཆ
  ["\u0f47", "j"], // ཇ
  ["\u0f49", "ny"], // ཉ
  ["\u0f4a", "T"], // ཊ
  ["\u0f4b", "Th"], // ཋ
  ["\u0f4c", "D"], // ཌ
  ["\u0f4d", "D+h"], // ཌྷ
  ["\u0f4e", "N"], // ཎ
  ["\u0f4f", "t"], // ཏ
  ["\u0f50", "th"], // ཐ
  ["\u0f51", "d"], // ད
  ["\u0f52", "d+h"], // དྷ
  ["\u0f53", "n"], // ན
  ["\u0f54", "p"], // པ
  ["\u0f55", "ph"], // ཕ
  ["\u0f56", "b"], // བ
  ["\u0f57", "b+h"], // བྷ
  ["\u0f58", "m"], // མ
  ["\u0f59", "ts"], // ཙ
  ["\u0f5a", "tsh"], // ཚ
  ["\u0f5b", "dz"], // ཛ
  ["\u0f5c", "dz+h"], // ཛྷ
  ["\u0f5d", "w"], // ཝ
  ["\u0f5e", "zh"], // ཞ
  ["\u0f5f", "z"], // ཟ
  ["\u0f60", "'"], // འ
  ["\u0f61", "y"], // ཡ
  ["\u0f62", "r"], // ར
  ["\u0f63", "l"], // ལ
  ["\u0f64", "sh"], // ཤ
  ["\u0f65", "Sh"], // ཥ
  ["\u0f66", "s"], // ས
  ["\u0f67", "h"], // ཧ
  ["\u0f68", "a"], // ཨ
  ["\u0f69", "k+Sh"], // ཀྵ
  ["\u0f6a", "R"], // ཪ
]);

/**
 * Subjoined letters.
 */
export const tibSubjoined: ReadonlyMap<string, string> = new Map([
  ["\u0f90", "k"], // ྐ
  ["\u0f91", "kh"], // ྑ
  ["\u0f92", "g"], // ྒ
  ["\u0f93", "g+h"], // ྒྷ
  ["\u0f94", "ng"], // ྔ
  ["\u0f95", "c"], // ྕ
  ["\u0f96", "ch"], // ྖ
  ["\u0f97", "j"], // ྗ
  ["\u0f99", "ny"], // ྙ
  ["\u0f9a", "T"], // ྚ
  ["\u0f9b", "Th"], // ྛ
  ["\u0f9c", "D"], // ྜ
  ["\u0f9d", "D+h"], // ྜྷ
  ["\u0f9e", "N"], // ྞ
  ["\u0f9f", "t"], // ྟ
  ["\u0fa0", "th"], // ྠ
  ["\u0fa1", "d"], // ྡ
  ["\u0fa2", "d+h"], // ྡྷ
  ["\u0fa3", "n"], // ྣ
  ["\u0fa4", "p"], // ྤ
  ["\u0fa5", "ph"], // ྥ
  ["\u0fa6", "b"], // ྦ
  ["\u0fa7", "b+h"], // ྦྷ
  ["\u0fa8", "m"], // ྨ
  ["\u0fa9", "ts"], // ྩ
  ["\u0faa", "tsh"], // ྪ
  ["\u0fab", "dz"], // ྫ
  ["\u0fac", "dz+h"], // ྫྷ
  ["\u0fad", "w"], // ྭ
  ["\u0fae", "zh"], // ྮ
  ["\u0faf", "z"], // ྯ
  ["\u0fb0", "'"], // ྰ
  ["\u0fb1", "y"], // ྱ
  ["\u0fb2", "r"], // ྲ
  ["\u0fb3", "l"], // ླ
  ["\u0fb4", "sh"], // ྴ
  ["\u0fb5", "Sh"], // ྵ
  ["\u0fb6", "s"], // ྶ
  ["\u0fb7", "h"], // ྷ
  ["\u0fb8", "a"], // ྸ
  ["\u0fb9", "k+Sh"], // ྐྵ
  ["\u0fba", "W"], // ྺ
  ["\u0fbb", "Y"], // ྻ
  ["\u0fbc", "R"], // ྼ
]);

/**
 * Vowel signs. A-chen is a top letter, not a vowel sign; the pre-composed
 * Sanskrit vowels other than I/U are expanded by `toWylie` first.
 */
export const tibVowel: ReadonlyMap<string, string> = new Map([
  ["\u0f71", "A"], // ཱ
  ["\u0f72", "i"], // ི
  ["\u0f73", "I"], // ཱི
  ["\u0f74", "u"], // ུ
  ["\u0f75", "U"], // ཱུ
  ["\u0f7a", "e"], // ེ
  ["\u0f7b", "ai"], // ཻ
  ["\u0f7c", "o"], // ོ
  ["\u0f7d", "au"], // ཽ
  ["\u0f80", "-i"], // ྀ
]);

/**
 * Long (Sanskrit) vowels: what a vowel becomes after the a-chung mark.
 */
export const tibVowelLong: ReadonlyMap<string, string> = new Map([
  ["i", "I"],
  ["u", "U"],
  ["-i", "-I"],
]);

/**
 * Final signs → Wylie.
 */
export const tibFinalWylie: ReadonlyMap<string, string> = new Map([
  ["\u0f7e", "M"], // ཾ
  ["\u0f82", "~M`"], // ྂ
  ["\u0f83", "~M"], // ྃ
  ["\u0f37", "X"], // ༷
  ["\u0f35", "~X"], // ༵
  ["\u0f39", "^"], // ༹
  ["\u0f7f", "H"], // ཿ
  ["\u0f84", "?"], // ྄
  ["\u0f85", "&"], // ྅
]);

/**
 * Final signs → class.
 */
export const tibFinalClass: ReadonlyMap<string, string> = new Map([
  ["\u0f7e", "M"], // ཾ
  ["\u0f82", "M"], // ྂ
  ["\u0f83", "M"], // ྃ
  ["\u0f37", "X"], // ༷
  ["\u0f35", "X"], // ༵
  ["\u0f39", "^"], // ༹
  ["\u0f7f", "H"], // ཿ
  ["\u0f84", "?"], // ྄
  ["\u0f85", "&"], // ྅
]);

/**
 * Letters changed by a following caret (tsa-phru).
 */
export const tibCaret: ReadonlyMap<string, string> = new Map([
  ["ph", "f"],
  ["b", "v"],
]);

/**
 * Other stand-alone characters → Wylie.
 */
export const tibOther: ReadonlyMap<string, string> = new Map([
  [" ", "_"],
  ["\u0f04", "@"], // ༄
  ["\u0f05", "#"], // ༅
  ["\u0f06", "$"], // ༆
  ["\u0f07", "%"], // ༇
  ["\u0f08", "!"], // ༈
  ["\u0f0b", " "], // ་
  ["\u0f0c", "*"], // ༌
  ["\u0f0d", "/"], // །
  ["\u0f0e", "//"], // ༎
  ["\u0f0f", ";"], // ༏
  ["\u0f11", "|"], // ༑
  ["\u0f14", ":"], // ༔
  ["\u0f20", "0"], // ༠
  ["\u0f21", "1"], // ༡
  ["\u0f22", "2"], // ༢
  ["\u0f23", "3"], // ༣
  ["\u0f24", "4"], // ༤
  ["\u0f25", "5"], // ༥
  ["\u0f26", "6"], // ༦
  ["\u0f27", "7"], // ༧
  ["\u0f28", "8"], // ༨
  ["\u0f29", "9"], // ༩
  ["\u0f34", "="], // ༴
  ["\u0f3a", "<"], // ༺
  ["\u0f3b", ">"], // ༻
  ["\u0f3c", "("], // ༼
  ["\u0f3d", ")"], // ༽
]);

/**
 * Stacked consonants written without "+" between them.
 */
export const tibStacks: ReadonlySet<string> = new Set([
  "b+l",
  "b+r",
  "b+y",
  "c+w",
  "d+r",
  "d+r+w",
  "d+w",
  "dz+r",
  "g+l",
  "g+r",
  "g+r+w",
  "g+w",
  "g+y",
  "h+r",
  "h+w",
  "k+l",
  "k+r",
  "k+w",
  "k+y",
  "kh+r",
  "kh+w",
  "kh+y",
  "l+b",
  "l+c",
  "l+d",
  "l+g",
  "l+h",
  "l+j",
  "l+k",
  "l+ng",
  "l+p",
  "l+t",
  "l+w",
  "m+r",
  "m+y",
  "n+r",
  "ny+w",
  "p+r",
  "p+y",
  "ph+r",
  "ph+y",
  "ph+y+w",
  "r+b",
  "r+d",
  "r+dz",
  "r+g",
  "r+g+w",
  "r+g+y",
  "r+j",
  "r+k",
  "r+k+y",
  "r+l",
  "r+m",
  "r+m+y",
  "r+n",
  "r+ng",
  "r+ny",
  "r+t",
  "r+ts",
  "r+ts+w",
  "r+w",
  "s+b",
  "s+b+r",
  "s+b+y",
  "s+d",
  "s+g",
  "s+g+r",
  "s+g+y",
  "s+k",
  "s+k+r",
  "s+k+y",
  "s+l",
  "s+m",
  "s+m+r",
  "s+m+y",
  "s+n",
  "s+n+r",
  "s+ng",
  "s+ny",
  "s+p",
  "s+p+r",
  "s+p+y",
  "s+r",
  "s+t",
  "s+ts",
  "s+w",
  "sh+r",
  "sh+w",
  "t+r",
  "t+w",
  "th+r",
  "ts+w",
  "tsh+w",
  "z+l",
  "z+w",
  "zh+w",
]);

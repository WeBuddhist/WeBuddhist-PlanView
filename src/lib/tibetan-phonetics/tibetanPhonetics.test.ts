import { describe, test, expect } from "vitest";
import { transcribe } from "./tibetanPhonetics.ts";

describe("transcribe - names with known THL renderings", () => {
  test("prefixes and superscripts are silent, suffixes colour the vowel", () => {
    expect(transcribe("བཀྲ་ཤིས")).toBe("tra shi"); // Trashi
    expect(transcribe("བསྟན་འཛིན")).toBe("ten dzin"); // Tendzin
    expect(transcribe("རྡོ་རྗེ")).toBe("do je"); // Dorje
    expect(transcribe("ཆོས་འཕེལ")).toBe("chö pel"); // Chöpel
    expect(transcribe("དཔལ་ལྡན")).toBe("pel den"); // Pelden
    expect(transcribe("ཕུན་ཚོགས")).toBe("pün tsok"); // Püntsok
    expect(transcribe("མཁས་གྲུབ")).toBe("khe drup"); // Khedrup
    expect(transcribe("དགེ་ལུགས")).toBe("ge luk"); // Geluk
    expect(transcribe("བཀའ་བརྒྱུད")).toBe("ka gyü"); // Kagyü
  });

  test("db -> w, dby -> y, zl -> d, py/by -> ch/j, my -> ny", () => {
    expect(transcribe("དབང་ཕྱུག")).toBe("wang chuk"); // Wangchuk
    expect(transcribe("དབྱངས་ཅན")).toBe("yang chen"); // Yangchen
    expect(transcribe("དབུ་མ")).toBe("u ma"); // Uma
    expect(transcribe("ཟླ་བ")).toBe("da wa"); // Dawa
    expect(transcribe("བྱང་ཆུབ")).toBe("jang chup"); // Jangchup
    expect(transcribe("སྤྱོད་པ")).toBe("chö pa"); // Chöpa
    expect(transcribe("དམྱལ་བ")).toBe("nyel wa"); // Nyelwa
  });

  test("stacks: sakya, nyingma, drukpa, lhasa, tsongkhapa, rinpoche", () => {
    expect(transcribe("ས་སྐྱ")).toBe("sa kya");
    expect(transcribe("རྙིང་མ")).toBe("nying ma");
    expect(transcribe("འབྲུག་པ")).toBe("druk pa");
    expect(transcribe("ལྷ་ས")).toBe("lha sa");
    expect(transcribe("ཙོང་ཁ་པ")).toBe("tsong kha pa");
    expect(transcribe("རིན་པོ་ཆེ")).toBe("rin po che");
    expect(transcribe("གཡང")).toBe("yang");
  });

  test("nasal before an a-chung prefix", () => {
    expect(transcribe("མཁའ་འགྲོ")).toBe("khan dro"); // Khandro
    expect(transcribe("དགེ་འདུན")).toBe("gen dün"); // Gendün
    expect(transcribe("རྒྱ་གར")).toBe("gya gar"); // no a-chung, no nasal
  });

  test("the nasal never crosses a shad", () => {
    expect(transcribe("འདྲ་མ། །འཇིག་རྟེན")).toBe("dra ma/ /jik ten");
  });

  test("particles and a-chung roots", () => {
    expect(transcribe("དཔའི")).toBe("pe");
    expect(transcribe("བའི")).toBe("be");
    expect(transcribe("འོད")).toBe("ö");
    expect(transcribe("དེའོ")).toBe("deo");
  });

  test("Sanskrit mantra", () => {
    expect(transcribe("ཨོཾ་མ་ཎི་པདྨེ་ཧཱུྃ")).toBe("om ma ni padme hung");
    expect(transcribe("ཨཱཿ")).toBe("ah");
  });
});

describe("transcribe - text", () => {
  test("the opening verse of Exhorting the Protectors of Tibet", () => {
    expect(transcribe("༄༅། །བོད་སྐྱོང་ལྷ་སྲུང་གི་འཕྲིན་བསྐུལ།")).toBe(
      "@#/ /bö kyong lha sung gi trin kül/",
    );
  });

  test("second verse", () => {
    expect(transcribe("ཀྱེ་མ་རྨད་བསོད་ནམས་མཐུ་དང་སྨོན་ལམ་གྱིས།")).toBe(
      "kye ma me sö nam tu dang mön lam gyi/",
    );
  });

  test("digits and non-Tibetan text pass through", () => {
    expect(transcribe("བདེ་བ་ཅན་༡༩")).toBe("de wa chen 19");
    expect(transcribe("abc")).toBe("abc");
    expect(transcribe("")).toBe("");
  });
});

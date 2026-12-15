/**
 * Integridade: toda referência citada pelas calculadoras precisa existir na
 * base de conhecimento (mesmo link, com a âncora do artigo).
 */
import { describe, expect, it } from "vitest";
import trechos from "@/data/base/trechos.json";
import { REF } from "./base";

const links = new Set((trechos as { link: string }[]).map((t) => t.link));

describe("referências das calculadoras", () => {
  it.each(Object.entries(REF))("%s aponta para um artigo da base", (_, ref) => {
    expect(links.has(ref.link)).toBe(true);
  });
});

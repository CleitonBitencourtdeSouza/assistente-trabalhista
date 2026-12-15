/**
 * Converte o HTML das leis do Planalto em texto limpo.
 *
 * Regra importante: o Planalto mostra texto REVOGADO ou com redação antiga
 * riscado (<strike>, <s>, <del>). Esse texto é removido, para que o chat
 * nunca cite uma regra que não vale mais.
 *
 * Usamos o cheerio (parse5), que interpreta HTML malformado exatamente como
 * um navegador.
 */
import * as cheerio from "cheerio";

export function decodificarPlanalto(bytes: Buffer): string {
  // A maioria das páginas do Planalto usa windows-1252; algumas, UTF-8.
  const utf8 = bytes.toString("utf8");
  if (!utf8.includes("�")) return utf8;
  return new TextDecoder("windows-1252").decode(bytes);
}

const BLOCOS = "p, div, br, tr, li, h1, h2, h3, h4, h5, h6, table, blockquote";
const FIM_DE_PARAGRAFO = " ";

/** Devolve o texto com UM parágrafo do HTML por linha. */
export function htmlParaTexto(html: string): { texto: string; ancoras: Set<string> } {
  const $ = cheerio.load(html);
  $("script, style, head").remove();

  // Âncoras antes de remover o riscado: a âncora do artigo às vezes fica
  // dentro de um <strike> vazio, mas o texto ao lado está vigente.
  const ancoras = new Set<string>();
  $("a[name]").each((_, a) => {
    const nome = $(a).attr("name");
    if (nome) ancoras.add(nome.toLowerCase());
  });

  $("strike, s, del").remove();

  // Marca o fim de cada bloco; as quebras de linha do código-fonte viram espaço.
  $(BLOCOS).each((_, el) => {
    $(el).append(FIM_DE_PARAGRAFO);
  });

  const texto = $("body")
    .text()
    .replace(/ /g, " ")
    .replace(/\s+/g, (m) => (m.includes(FIM_DE_PARAGRAFO) ? FIM_DE_PARAGRAFO : " "))
    .split(FIM_DE_PARAGRAFO)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .join("\n");

  return { texto, ancoras };
}

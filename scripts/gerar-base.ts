/**
 * Gera a base de conhecimento do chat (src/data/base/trechos.json) a partir
 * das fontes oficiais baixadas em fontes/brutos/.
 *
 * Cada "trecho" é um pedaço pequeno de um documento oficial com metadados:
 * documento, artigo (ou página), link e data em que foi baixado.
 *
 * Uso: npm run fontes:base
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { decodificarPlanalto, htmlParaTexto } from "./lib/planalto";
import { pdfParaPaginas } from "./lib/pdf";
import type { Trecho } from "../src/lib/rag/tipos";

type Fonte = {
  id: string;
  nome: string;
  nivel: number;
  tipo: "html" | "pdf";
  url: string;
  somenteArtigos?: string[];
};

const RAIZ = path.resolve(import.meta.dirname, "..");
const TAMANHO_MAXIMO = 1800; // caracteres por trecho

// "Art. 7º", "Art. 484-A.", "Art. 3º-A.", "Art 2o", "Art. 10." ...
// A letra só conta se vier COLADA ao número ("484-A"): em "Art. 142 - O
// empregado..." o "O" é o começo da frase, não o artigo 142-O.
const INICIO_ARTIGO = /^Art\.?\s*(\d+(?:\.\d+)?)\s*(?:º|°|o(?=[\s.\-]|$))?(?:-?([A-Z])(?![A-Za-zÀ-ú]))?/;

// Texto de Medida Provisória que perdeu a validade (ex.: MP 808/2017). O
// Planalto não risca esse texto; só o marca com "(Vigência encerrada)".
const VIGENCIA_ENCERRADA = /Vig[êe]ncia encerrada/i;

// Notas editoriais do Planalto que só poluem o texto para a busca.
const NOTAS = /\s*\((?:Redação dada|Incluíd[oa]|Acrescid[oa]|Renumerad[oa]|Vide|Produção de efeito|Vigência|Regulamento|Promulgação)[^()]*\)?/g;

// Onde o corpo principal termina (ex.: a CF tem um "Art. 7º" também no ADCT).
const FIM_DO_CORPO = /^ATO DAS DISPOSIÇÕES CONSTITUCIONAIS TRANSITÓRIAS/i;

function dividirEmPartes(texto: string): string[] {
  if (texto.length <= TAMANHO_MAXIMO) return [texto];
  const partes: string[] = [];
  let atual = "";
  for (const linha of texto.split("\n")) {
    if (atual && atual.length + linha.length > TAMANHO_MAXIMO) {
      partes.push(atual);
      atual = "";
    }
    atual += (atual ? "\n" : "") + linha;
  }
  if (atual) partes.push(atual);
  return partes;
}

function trechosDeLei(fonte: Fonte, html: string, baixadoEm: string): Trecho[] {
  const { texto, ancoras } = htmlParaTexto(html);

  type Artigo = { numero: string; letra?: string; linhas: string[]; caducado: boolean };
  const artigos: Artigo[] = [];
  for (const linha of texto.split("\n")) {
    if (artigos.length && FIM_DO_CORPO.test(linha)) break;
    const m = linha.match(INICIO_ARTIGO);
    if (m) {
      // Se o próprio caput é de MP caducada, o artigo inteiro é dessa versão.
      artigos.push({
        numero: m[1].replace(".", ""),
        letra: m[2],
        linhas: [],
        caducado: VIGENCIA_ENCERRADA.test(linha),
      });
    }
    if (!artigos.length || VIGENCIA_ENCERRADA.test(linha)) continue;
    const limpa = linha.replace(NOTAS, "").trim();
    if (limpa) artigos[artigos.length - 1].linhas.push(limpa);
  }

  const trechos: Trecho[] = [];
  const vistos = new Map<string, string[]>(); // ancora -> textos já usados
  for (const art of artigos) {
    if (art.caducado || art.linhas.length === 0) continue;
    if (fonte.somenteArtigos && !fonte.somenteArtigos.includes(art.numero)) continue;
    const rotulo = `Art. ${art.numero}${Number(art.numero) < 10 ? "º" : ""}${art.letra ? "-" + art.letra : ""}`;
    const ancora = `art${art.numero}${art.letra ? art.letra.toLowerCase() : ""}`;
    const corpo = art.linhas.join("\n");

    const anteriores = vistos.get(ancora) ?? [];
    if (anteriores.includes(corpo)) continue; // versão repetida, idêntica
    if (fonte.somenteArtigos && anteriores.length) continue;
    vistos.set(ancora, [...anteriores, corpo]);
    const versao = anteriores.length ? `v${anteriores.length + 1}:` : "";

    const link = ancoras.has(ancora) ? `${fonte.url}#${ancora}` : fonte.url;
    const partes = dividirEmPartes(corpo);
    partes.forEach((parte, i) => {
      trechos.push({
        id: `${fonte.id}:${ancora}:${versao}${i + 1}`,
        fonteId: fonte.id,
        documento: fonte.nome,
        nivel: fonte.nivel,
        local:
          (partes.length > 1 ? `${rotulo} (parte ${i + 1}/${partes.length})` : rotulo) +
          (versao ? " [outra redação exibida no Planalto: confira a vigência no link]" : ""),
        texto: parte,
        link,
        baixadoEm,
      });
    });
  }
  return trechos;
}

async function trechosDePdf(fonte: Fonte, caminho: string, baixadoEm: string): Promise<Trecho[]> {
  const paginas = await pdfParaPaginas(caminho);
  const linkBase = fonte.url.replace(/\/@@download\/file$/, "");
  const trechos: Trecho[] = [];
  paginas.forEach((pagina, i) => {
    const limpa = pagina.replace(/[ \t]+/g, " ").trim();
    if (limpa.length < 80) return; // capa, páginas em branco
    dividirEmPartes(limpa.replace(/\. /g, ".\n")).forEach((parte, j) => {
      trechos.push({
        id: `${fonte.id}:p${i + 1}:${j + 1}`,
        fonteId: fonte.id,
        documento: fonte.nome,
        nivel: fonte.nivel,
        local: `página ${i + 1}`,
        texto: parte.replace(/\n/g, " "),
        link: `${linkBase}#page=${i + 1}`,
        baixadoEm,
      });
    });
  });
  return trechos;
}

async function main() {
  const fontes: Fonte[] = JSON.parse(await readFile(path.join(RAIZ, "fontes", "fontes.json"), "utf8"));
  const downloads = JSON.parse(await readFile(path.join(RAIZ, "fontes", "downloads.json"), "utf8"));

  const todos: Trecho[] = [];
  for (const fonte of fontes) {
    const baixadoEm: string = downloads[fonte.id]?.baixadoEm;
    const caminho = path.join(RAIZ, "fontes", "brutos", `${fonte.id}.${fonte.tipo}`);
    const transcricao = path.join(RAIZ, "fontes", "transcricoes", `${fonte.id}.json`);
    let trechos: Trecho[];

    if (existsSync(transcricao)) {
      const t = JSON.parse(await readFile(transcricao, "utf8"));
      trechos = t.trechos.map((x: { artigo: string; texto: string }, i: number) => ({
        id: `${fonte.id}:t${i + 1}`,
        fonteId: fonte.id,
        documento: fonte.nome,
        nivel: fonte.nivel,
        local: x.artigo,
        texto: x.texto,
        link: fonte.url.replace(/\/@@download\/file$/, ""),
        baixadoEm,
        observacao: t.observacao,
      }));
    } else if (fonte.tipo === "pdf") {
      trechos = await trechosDePdf(fonte, caminho, baixadoEm);
    } else {
      trechos = trechosDeLei(fonte, decodificarPlanalto(await readFile(caminho)), baixadoEm);
    }

    console.log(`${fonte.id.padEnd(10)} ${String(trechos.length).padStart(5)} trechos`);
    if (trechos.length === 0) throw new Error(`Nenhum trecho extraído de ${fonte.id}`);
    todos.push(...trechos);
  }

  const destino = path.join(RAIZ, "src", "data", "base");
  await mkdir(destino, { recursive: true });
  await writeFile(path.join(destino, "trechos.json"), JSON.stringify(todos));
  console.log(`Total: ${todos.length} trechos`);
}

main();

/**
 * Busca nos documentos oficiais (o "R" do RAG).
 *
 * Usamos BM25, um algoritmo clássico de busca por palavras-chave, rodando em
 * memória sobre src/data/base/trechos.json. Por que não embeddings/pgvector?
 *  - custo zero e nada para configurar (nem banco, nem cota extra de IA);
 *  - a base é pequena (~2.500 trechos) e cabe na memória;
 *  - perguntas trabalhistas usam termos exatos ("aviso prévio", "art. 130"),
 *    onde busca por palavra-chave funciona muito bem.
 */
import trechosJson from "@/data/base/trechos.json";
import type { Trecho } from "./tipos";

const STOPWORDS = new Set(
  ("a o as os um uma uns umas de da do das dos em na no nas nos por pela pelo pelas pelos para pra com sem " +
    "e ou que se ao aos à às é ser sao são foi como mais menos muito qual quais quando onde quem cujo " +
    "este esta isto esse essa isso aquele aquela meu minha seu sua seus suas nosso nossa ele ela eles elas " +
    "eu voce você tem ter tenho há ha sobre entre ate até já ja nao não sim pode posso devo deve preciso " +
    "lei art artigo paragrafo inciso caput")
    .split(/\s+/)
    .map(normalizar),
);

// Sinônimos simples: o que o usuário fala -> como a lei escreve.
const SINONIMOS: Record<string, string[]> = {
  "13": ["decimo", "terceiro", "gratificacao", "natal"],
  "13o": ["decimo", "terceiro", "gratificacao", "natal"],
  decimo: ["gratificacao", "natal"],
  domestica: ["domestico"],
  empregada: ["empregado"],
  demissao: ["rescisao", "dispensa", "despedida"],
  demitido: ["despedido", "dispensa", "rescisao"],
  mandado: ["despedido", "dispensa"],
  rescisao: ["cessacao", "extincao"],
  vender: ["abono", "pecuniario"],
  vendida: ["abono", "pecuniario"],
  extra: ["extraordinario", "suplementar"],
  extras: ["extraordinario", "suplementar"],
  dsr: ["repouso", "semanal", "remunerado"],
  folga: ["repouso", "descanso"],
  estagiario: ["estagio"],
  diarista: ["domestico", "continua", "semana", "dias"],
  vezes: ["dias"],
  pagar: ["pagamento"],
  prazo: ["ate", "contados", "termino"],
  rescisorias: ["termino", "contrato", "quitacao"],
  verbas: ["parcelas"],
  inss: ["contribuicao", "previdencia", "salario-de-contribuicao"],
  irrf: ["imposto", "renda", "fonte"],
  ir: ["imposto", "renda"],
  carteira: ["ctps"],
  gravida: ["gestante"],
  gestante: ["gravidez", "maternidade"],
  aviso: ["previo"],
  demitida: ["dispensa", "estabilidade", "confirmacao"],
  emprego: ["empregaticio", "empregado"],
  vinculo: ["empregaticio"],
  "6x1": ["repouso", "semanal", "dois", "dias", "duracao"],
  "5x2": ["repouso", "semanal", "dois", "dias", "duracao"],
  escala: ["repouso", "semanal", "duracao"],
  jornada: ["duracao", "trabalho", "normal"],
  "40": ["quarenta"],
  "42": ["quarenta", "duas"],
  "44": ["quarenta", "quatro"],
  divisor: ["salario-hora"],
  avulso: ["avulsos"],
  falta: ["ausencia", "fracao", "quinze", "dias", "trabalho"],
  faltou: ["falta", "ausencia", "fracao", "quinze", "dias", "trabalho"],
};

export function normalizar(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/º|°/g, "o");
}

/**
 * Radical da palavra: corta nos 6 primeiros caracteres (técnica simples e
 * eficaz para o português). Assim "estagiário"/"estágio" viram "estagi" e
 * "emprego"/"empregado"/"empregatício" viram "empreg". Números e siglas com
 * hífen ficam inteiros.
 */
function radical(t: string): string {
  if (/\d|-/.test(t)) return t;
  const singular = t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t;
  return singular.slice(0, 6);
}

// As chaves passam pelo mesmo radical das palavras da consulta (antes, chaves
// com mais de 6 letras, como "demissao", nunca eram encontradas).
let sinonimosPorRadical: Map<string, string[]> | null = null;
function sinonimosDe(t: string): string[] {
  if (!sinonimosPorRadical) {
    sinonimosPorRadical = new Map();
    for (const [chave, lista] of Object.entries(SINONIMOS)) {
      const r = radical(normalizar(chave));
      sinonimosPorRadical.set(r, [...new Set([...(sinonimosPorRadical.get(r) ?? []), ...lista])]);
    }
  }
  return sinonimosPorRadical.get(t) ?? [];
}

export function tokenizar(texto: string): string[] {
  return (normalizar(texto).match(/[a-z0-9]+(?:-[a-z0-9]+)?/g) ?? [])
    .filter((t) => !STOPWORDS.has(t) && (t.length > 1 || /\d/.test(t)))
    .map(radical);
}

type Indice = {
  trechos: Trecho[];
  freqs: Map<string, number>[];
  tamanhos: number[];
  mediaTamanho: number;
  df: Map<string, number>;
};

let indice: Indice | null = null;

function obterIndice(): Indice {
  if (indice) return indice;
  const trechos = trechosJson as Trecho[];
  const df = new Map<string, number>();
  const freqs: Map<string, number>[] = [];
  const tamanhos: number[] = [];
  for (const t of trechos) {
    // O nome do documento e o local também são pesquisáveis.
    const tokens = tokenizar(`${t.documento} ${t.local} ${t.texto}`);
    const f = new Map<string, number>();
    for (const tok of tokens) f.set(tok, (f.get(tok) ?? 0) + 1);
    for (const tok of f.keys()) df.set(tok, (df.get(tok) ?? 0) + 1);
    freqs.push(f);
    tamanhos.push(tokens.length);
  }
  const mediaTamanho = tamanhos.reduce((a, b) => a + b, 0) / tamanhos.length;
  indice = { trechos, freqs, tamanhos, mediaTamanho, df };
  return indice;
}

/** Identifica pedidos diretos como "art. 130 da CLT" ou "artigo 17 da LC 150". */
function artigoCitado(consulta: string): { numero: string; letra?: string } | null {
  const m = normalizar(consulta).match(/\bart(?:igo)?\.?\s*(\d+)\s*o?(?:-?\s*([a-z])\b)?/);
  return m ? { numero: m[1], letra: m[2] } : null;
}

const FILTRO_DOCUMENTO: Record<string, RegExp> = {
  clt: /^clt$/,
  domestico: /^lc150$/,
  constituicao: /^(cf88|ec141)$/,
  fgts: /^l8036$/,
  inss: /^(l8212|pimpsmf13)$/,
  irrf: /^(l7713|l9250|l11482|l15270)$/,
  "13": /^(l4090|l4749|d10854)$/,
  esocial: /^mos$/,
  jornada: /^(cf88|ec141|d13173|pmte2041|pmte2141)$/,
  mte: /^(pmte2041|pmte2141)$/,
};

// Como o usuário costuma citar cada documento (palavra inteira, para "130" não virar "13").
const DOCUMENTO_CITADO: Record<string, RegExp> = {
  clt: /\bclt\b|consolidacao/,
  domestico: /\blc\s*150\b|complementar 150/,
  constituicao: /constituicao|\bcf\b/,
  fgts: /\bfgts\b|8\.?036/,
  inss: /8\.?212/,
  irrf: /imposto de renda|\birrf\b/,
  "13": /\b13o?\b|decimo terceiro|4\.?090|4\.?749/,
  esocial: /esocial|\bmos\b/,
  jornada: /emenda|\bec\s*141\b|13\.?173/,
  mte: /portaria|\bmte\b|2\.?041|2\.?141|2\.?184/,
};

export type OpcoesBusca = { limite?: number; documento?: keyof typeof FILTRO_DOCUMENTO };

export function buscar(consulta: string, opcoes: OpcoesBusca = {}): (Trecho & { pontuacao: number })[] {
  const { trechos, freqs, tamanhos, mediaTamanho, df } = obterIndice();
  const limite = opcoes.limite ?? 6;
  const filtro = opcoes.documento ? FILTRO_DOCUMENTO[opcoes.documento] : null;

  const base = tokenizar(consulta);
  const termos = new Map<string, number>(); // termo -> peso
  for (const t of base) termos.set(t, 1);
  for (const t of base) {
    for (const s of sinonimosDe(t)) if (!termos.has(radical(s))) termos.set(radical(s), 0.6);
  }
  if (termos.size === 0) return [];

  const k1 = 1.2;
  const b = 0.75;
  const N = trechos.length;
  const art = artigoCitado(consulta);
  const consultaNorm = normalizar(consulta);
  const docsCitados = Object.entries(DOCUMENTO_CITADO)
    .filter(([, padrao]) => padrao.test(consultaNorm))
    .map(([chave]) => FILTRO_DOCUMENTO[chave]);

  const resultados: (Trecho & { pontuacao: number })[] = [];
  trechos.forEach((t, i) => {
    if (filtro && !filtro.test(t.fonteId)) return;
    let score = 0;
    for (const [termo, peso] of termos) {
      const f = freqs[i].get(termo);
      if (!f) continue;
      const n = df.get(termo) ?? 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      score += peso * idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * tamanhos[i]) / mediaTamanho)));
    }
    if (art) {
      const local = normalizar(t.local);
      const alvo = `art. ${art.numero}${art.numero.length === 1 ? "o" : ""}${art.letra ? "-" + art.letra : ""}`;
      if (local.startsWith(alvo) && (local.length === alvo.length || /[\s(\[]/.test(local[alvo.length]))) {
        const docOk = docsCitados.length === 0 || docsCitados.some((re) => re.test(t.fonteId));
        score += docOk ? 25 : 5;
      }
    }
    if (score > 0) resultados.push({ ...t, pontuacao: score });
  });

  return resultados.sort((a, b) => b.pontuacao - a.pontuacao).slice(0, limite);
}

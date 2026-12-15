/**
 * Peças comuns a todas as calculadoras: arredondamento, datas, formato do
 * resultado e referências às fontes oficiais.
 *
 * Regra de ouro (cláusula pétrea 3): a IA nunca faz conta. Ela só chama estas
 * funções, que são determinísticas e cobertas por testes.
 */

// ---------- dinheiro ----------

/** Arredonda para centavos (meio para cima), evitando erros de ponto flutuante. */
export function arred(valor: number): number {
  const sinal = valor < 0 ? -1 : 1;
  return (sinal * Math.round(Math.abs(valor) * 100 + 1e-7)) / 100;
}

export function brl(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function pct(aliquota: number): string {
  return `${(aliquota * 100).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%`;
}

// ---------- datas (sempre AAAA-MM-DD, sem fuso horário) ----------

export type Data = string;

export function parseData(d: Data): { ano: number; mes: number; dia: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) throw new Error(`Data inválida (use AAAA-MM-DD): ${d}`);
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mes < 1 || mes > 12 || dia < 1 || dia > diasNoMes(ano, mes)) throw new Error(`Data inexistente: ${d}`);
  return { ano, mes, dia };
}

export function diasNoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

function paraUTC(d: Data): number {
  const { ano, mes, dia } = parseData(d);
  return Date.UTC(ano, mes - 1, dia);
}

function deUTC(ms: number): Data {
  return new Date(ms).toISOString().slice(0, 10);
}

export function somarDias(d: Data, dias: number): Data {
  return deUTC(paraUTC(d) + dias * 86_400_000);
}

/** Soma meses mantendo o dia (limitado ao último dia do mês de destino). */
export function somarMeses(d: Data, meses: number): Data {
  const { ano, mes, dia } = parseData(d);
  const total = ano * 12 + (mes - 1) + meses;
  const novoAno = Math.floor(total / 12);
  const novoMes = (total % 12) + 1;
  const novoDia = Math.min(dia, diasNoMes(novoAno, novoMes));
  return `${novoAno}-${String(novoMes).padStart(2, "0")}-${String(novoDia).padStart(2, "0")}`;
}

/** Dias corridos de a até b, contando os dois extremos. */
export function diasEntre(a: Data, b: Data): number {
  return Math.round((paraUTC(b) - paraUTC(a)) / 86_400_000) + 1;
}

export function formatarData(d: Data): string {
  const { ano, mes, dia } = parseData(d);
  return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${ano}`;
}

/** Anos completos de serviço entre a admissão e a data. */
export function anosCompletos(admissao: Data, data: Data): number {
  let anos = 0;
  while (somarMeses(admissao, 12 * (anos + 1)) <= somarDias(data, 1)) anos++;
  return anos;
}

// ---------- referências às fontes ----------

export type Ref = { documento: string; local: string; link: string };

const P = "https://www.planalto.gov.br/ccivil_03";
const URL = {
  cf: `${P}/constituicao/constituicao.htm`,
  clt: `${P}/decreto-lei/del5452.htm`,
  lc150: `${P}/leis/lcp/lcp150.htm`,
  l4090: `${P}/leis/l4090.htm`,
  l4749: `${P}/leis/l4749.htm`,
  l8036: `${P}/leis/l8036consol.htm`,
  l8212: `${P}/leis/l8212cons.htm`,
  l605: `${P}/leis/l0605.htm`,
  l7713: `${P}/leis/l7713.htm`,
  l12506: `${P}/_ato2011-2014/2011/lei/l12506.htm`,
  l15270: `${P}/_ato2023-2026/2025/lei/l15270.htm`,
  d10854: `${P}/_ato2019-2022/2021/decreto/d10854.htm`,
};

const ref = (documento: string, local: string, link: string): Ref => ({ documento, local, link });

export const REF = {
  CF_7_XVII: ref("Constituição Federal", "Art. 7º, XVII (férias + 1/3)", `${URL.cf}#art7`),
  CF_7_VIII: ref("Constituição Federal", "Art. 7º, VIII (13º salário)", `${URL.cf}#art7`),
  CF_7_XVI: ref("Constituição Federal", "Art. 7º, XVI (hora extra de no mínimo 50%)", `${URL.cf}#art7`),
  CLT_59: ref("CLT", "Art. 59, § 1º (adicional de hora extra)", `${URL.clt}#art59`),
  CLT_130: ref("CLT", "Art. 130 (dias de férias conforme as faltas)", `${URL.clt}#art130`),
  CLT_131: ref("CLT", "Art. 131 (ausências que não contam como falta para férias)", `${URL.clt}#art131`),
  CLT_473: ref("CLT", "Art. 473 (faltas permitidas sem prejuízo do salário)", `${URL.clt}#art473`),
  CLT_142: ref("CLT", "Art. 142 (remuneração e médias nas férias)", `${URL.clt}#art142`),
  CLT_143: ref("CLT", "Art. 143 (abono pecuniário de 1/3)", `${URL.clt}#art143`),
  CLT_146: ref("CLT", "Art. 146 (férias na rescisão; 1/12 por mês ou fração > 14 dias)", `${URL.clt}#art146`),
  CLT_147: ref("CLT", "Art. 147 (férias proporcionais com menos de 12 meses)", `${URL.clt}#art147`),
  CLT_452A: ref("CLT", "Art. 452-A, § 6º e § 8º (trabalho intermitente)", `${URL.clt}#art452a`),
  CLT_484A: ref("CLT", "Art. 484-A (extinção por acordo)", `${URL.clt}#art484a`),
  CLT_487: ref("CLT", "Art. 487 (aviso prévio)", `${URL.clt}#art487`),
  LC150_3: ref("LC 150/2015", "Art. 3º, § 3º (férias no tempo parcial)", `${URL.lc150}#art3`),
  LC150_17: ref("LC 150/2015", "Art. 17 (férias do doméstico)", `${URL.lc150}#art17`),
  LC150_19: ref("LC 150/2015", "Art. 19 (aplicação subsidiária da CLT)", `${URL.lc150}#art19`),
  LC150_22: ref("LC 150/2015", "Art. 22 (3,2% de indenização compensatória)", `${URL.lc150}#art22`),
  LC150_34: ref("LC 150/2015", "Art. 34 (Simples Doméstico)", `${URL.lc150}#art34`),
  L4090_1: ref("Lei 4.090/1962", "Art. 1º, §§ 1º e 2º (1/12 por mês; fração ≥ 15 dias)", `${URL.l4090}#art1`),
  L4749_2: ref("Lei 4.749/1965", "Art. 2º (adiantamento do 13º)", `${URL.l4749}#art2`),
  D10854_76: ref("Decreto 10.854/2021", "Art. 76 (13º: 1/12 por mês; fração ≥ 15 dias)", `${URL.d10854}#art76`),
  D10854_77: ref("Decreto 10.854/2021", "Art. 77 (13º com salário variável)", `${URL.d10854}#art77`),
  D10854_78: ref("Decreto 10.854/2021", "Art. 78 (adiantamento do 13º; § 4º admitidos no ano)", `${URL.d10854}#art78`),
  D10854_82: ref("Decreto 10.854/2021", "Art. 82 (13º na extinção, salvo justa causa)", `${URL.d10854}#art82`),
  L8036_15: ref("Lei 8.036/1990", "Art. 15 (FGTS 8%; § 6º exclusões; § 7º aprendiz 2%)", `${URL.l8036}#art15`),
  L8036_18: ref("Lei 8.036/1990", "Art. 18, § 1º (multa de 40%)", `${URL.l8036}#art18`),
  L8212_28_9: ref("Lei 8.212/1991", "Art. 28, § 9º (parcelas sem INSS: \"d\" férias indenizadas; \"e\", 6 abono de férias)", `${URL.l8212}#art28`),
  L8212_28_7: ref("Lei 8.212/1991", "Art. 28, § 7º (13º integra o salário de contribuição)", `${URL.l8212}#art28`),
  L7713_6_V: ref("Lei 7.713/1988", "Art. 6º, V (isenção de IR sobre aviso prévio e indenização por despedida)", `${URL.l7713}#art6`),
  L15270_13: ref("Lei 9.250/1995 (red. Lei 15.270/2025)", "Art. 3º-A, § 3º (redução também no 13º)", URL.l15270),
  L605_6: ref("Lei 605/1949", "Art. 6º (falta injustificada na semana tira a remuneração do repouso)", `${URL.l605}#art6`),
  L605_7: ref("Lei 605/1949", "Art. 7º (remuneração do repouso semanal, com horas extras habituais)", `${URL.l605}#art7`),
  L12506_1: ref("Lei 12.506/2011", "Art. 1º (aviso prévio: 30 dias + 3 por ano, até 90)", URL.l12506),
} as const;

// ---------- formato do resultado ----------

export type Passo = {
  descricao: string;
  /** A conta, por extenso, ex.: "R$ 3.000,00 ÷ 30 × 30". */
  conta?: string;
  valor?: number;
  fontes?: Ref[];
};

export type Verba = {
  nome: string;
  valor: number;
  tipo: "provento" | "desconto" | "informativo";
};

export type Resultado = {
  titulo: string;
  competencia?: string;
  verbas: Verba[];
  totalProventos: number;
  totalDescontos: number;
  liquido: number;
  memoria: Passo[];
  /** Hipóteses e limites do cálculo, para o usuário conferir. */
  avisos: string[];
  fontes: Ref[];
  avisoLegal: string;
};

export const AVISO_LEGAL =
  "Ferramenta educativa. Confira com um contador ou advogado antes de pagar ou assinar.";

/** Monta o Resultado: soma proventos/descontos e junta as fontes sem repetir. */
export function montarResultado(r: {
  titulo: string;
  competencia?: string;
  verbas: Verba[];
  memoria: Passo[];
  avisos?: string[];
  fontesExtras?: Ref[];
}): Resultado {
  // Mantemos verbas zeradas (ex.: "IRRF R$ 0,00"): mostrar o zero é mais transparente.
  const verbas = r.verbas;
  const totalProventos = arred(verbas.filter((v) => v.tipo === "provento").reduce((s, v) => s + v.valor, 0));
  const totalDescontos = arred(verbas.filter((v) => v.tipo === "desconto").reduce((s, v) => s + v.valor, 0));
  const todas = [...r.memoria.flatMap((p) => p.fontes ?? []), ...(r.fontesExtras ?? [])];
  const fontes = todas.filter(
    (f, i) => todas.findIndex((g) => g.documento === f.documento && g.local === f.local) === i,
  );
  return {
    titulo: r.titulo,
    competencia: r.competencia,
    verbas,
    totalProventos,
    totalDescontos,
    liquido: arred(totalProventos - totalDescontos),
    memoria: r.memoria,
    avisos: r.avisos ?? [],
    fontes,
    avisoLegal: AVISO_LEGAL,
  };
}

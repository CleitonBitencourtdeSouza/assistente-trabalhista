/**
 * Tabelas versionadas (salário mínimo, INSS, IRRF).
 *
 * Cada tabela tem vigência (início/fim, no formato AAAA-MM), fonte oficial e
 * data de conferência. Se pedirem uma competência sem tabela cadastrada,
 * lançamos TabelaNaoCadastradaError e NADA é calculado (cláusula pétrea 4).
 */
import salarioMinimoJson from "@/data/tabelas/salario-minimo.json";
import inssJson from "@/data/tabelas/inss.json";
import irrfJson from "@/data/tabelas/irrf.json";

export type FonteTabela = { documento: string; local: string; link: string };

type Vigencia = { inicio: string; fim: string | null; conferidoEm: string; observacao?: string };

export type TabelaSalarioMinimo = Vigencia & {
  mensal: number;
  diario: number;
  horario: number;
  fonte: FonteTabela;
};

export type TabelaInss = Vigencia & {
  faixas: { ate: number; aliquota: number }[];
  teto: number;
  fonte: FonteTabela;
};

export type TabelaIrrf = Vigencia & {
  faixas: { ate: number | null; aliquota: number; deduzir: number }[];
  deducaoPorDependente: number;
  descontoSimplificado: number;
  redutor: {
    isencaoAte: number;
    reducaoMaximaAteIsencao: number;
    transicaoAte: number;
    constante: number;
    fator: number;
  } | null;
  fontes: FonteTabela[];
};

export class TabelaNaoCadastradaError extends Error {
  constructor(
    public readonly tabela: string,
    public readonly competencia: string,
    public readonly disponiveis: string[],
  ) {
    super(
      `Não há tabela de ${tabela} cadastrada para a competência ${formatarCompetencia(competencia)}. ` +
        `Competências cadastradas: ${disponiveis.join("; ")}. ` +
        `Por segurança, o cálculo não foi feito.`,
    );
    this.name = "TabelaNaoCadastradaError";
  }
}

const COMPETENCIA = /^\d{4}-(0[1-9]|1[0-2])$/;

export function formatarCompetencia(c: string): string {
  const [ano, mes] = c.split("-");
  return `${mes}/${ano}`;
}

/** "2026-03-15" ou "2026-03" -> "2026-03" */
export function competenciaDe(data: string): string {
  const c = data.slice(0, 7);
  if (!COMPETENCIA.test(c)) throw new Error(`Competência inválida: ${data}`);
  return c;
}

function buscar<T extends Vigencia>(nome: string, tabelas: T[], competencia: string): T {
  const c = competenciaDe(competencia);
  // Comparação de texto funciona porque o formato é AAAA-MM.
  const achada = tabelas.find((t) => t.inicio <= c && (t.fim === null || c <= t.fim));
  if (!achada) {
    throw new TabelaNaoCadastradaError(
      nome,
      c,
      tabelas.map((t) => `${formatarCompetencia(t.inicio)} a ${t.fim ? formatarCompetencia(t.fim) : "atual"}`),
    );
  }
  return achada;
}

export const tabelaSalarioMinimo = (competencia: string) =>
  buscar("salário mínimo", salarioMinimoJson as TabelaSalarioMinimo[], competencia);

export const tabelaInss = (competencia: string) =>
  buscar("INSS", inssJson as TabelaInss[], competencia);

export const tabelaIrrf = (competencia: string) =>
  buscar("IRRF", irrfJson as TabelaIrrf[], competencia);

/** Lista as vigências cadastradas, para o chat informar ao usuário. */
export function vigenciasCadastradas() {
  const lista = (ts: Vigencia[]) =>
    ts.map((t) => `${formatarCompetencia(t.inicio)} a ${t.fim ? formatarCompetencia(t.fim) : "atual"}`);
  return {
    salarioMinimo: lista(salarioMinimoJson as Vigencia[]),
    inss: lista(inssJson as Vigencia[]),
    irrf: lista(irrfJson as Vigencia[]),
  };
}

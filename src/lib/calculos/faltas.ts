/**
 * Análise de faltas: o que acontece com o 13º e com as férias quando o
 * empregado falta. Regras fixas, decididas pelo código (a IA não faz contas).
 *
 * - 13º: o mês só conta como 1/12 se houver 15 dias ou mais de trabalho
 *   (Lei 4.090/1962, art. 1º, § 2º; Decreto 10.854/2021, art. 76).
 * - Férias: as faltas injustificadas são somadas no período aquisitivo
 *   (12 meses) e reduzem os dias de férias (CLT art. 130).
 */
import { z } from "zod";
import { AVISO_LEGAL, diasNoMes, REF, type Ref } from "./base";
import { diasDeFeriasPorFaltas } from "./ferias";

export const entradaFaltasSchema = z.object({
  competencia: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "use AAAA-MM")
    .describe("Mês em que aconteceram as faltas, no formato AAAA-MM"),
  faltasNoMes: z.number().int().min(0).max(31).describe("Faltas sem justificativa nesse mês"),
  faltasNoPeriodoAquisitivo: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Total de faltas sem justificativa no período aquisitivo de férias (12 meses), se souber. Se vazio, considera só as do mês."),
});

export type EntradaFaltas = z.input<typeof entradaFaltasSchema>;

export type AnaliseFaltas = {
  titulo: string;
  decimoTerceiro: {
    diasNoMes: number;
    diasSemFalta: number;
    mesConta: boolean;
    conclusao: string;
    fontes: Ref[];
  };
  ferias: {
    faltasConsideradas: number;
    diasDeFerias: number;
    perdeDireito: boolean;
    conclusao: string;
    fontes: Ref[];
  };
  avisos: string[];
  avisoLegal: string;
};

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function analisarFaltas(entrada: EntradaFaltas): AnaliseFaltas {
  const e = entradaFaltasSchema.parse(entrada);
  const [ano, mes] = e.competencia.split("-").map(Number);
  const nomeMes = `${MESES[mes - 1]}/${ano}`;
  const totalMes = diasNoMes(ano, mes);
  if (e.faltasNoMes > totalMes) {
    throw new Error(`${nomeMes} tem ${totalMes} dias: não dá para ter ${e.faltasNoMes} faltas nesse mês.`);
  }

  // 13º: dias do mês sem falta. 15 ou mais -> o mês conta como 1/12.
  const diasSemFalta = totalMes - e.faltasNoMes;
  const mesConta = diasSemFalta >= 15;
  const conclusao13 = mesConta
    ? `${nomeMes} tem ${totalMes} dias; com ${e.faltasNoMes} falta(s), sobram ${diasSemFalta} dias, que é 15 ou mais: o mês CONTA como 1/12 do 13º.`
    : `${nomeMes} tem ${totalMes} dias; com ${e.faltasNoMes} falta(s), sobram ${diasSemFalta} dias, menos de 15: o mês NÃO conta, e o empregado perde 1/12 do 13º referente a ${nomeMes}.`;

  // Férias: faltas somadas no período aquisitivo.
  const faltasConsideradas = Math.max(e.faltasNoMes, e.faltasNoPeriodoAquisitivo ?? 0);
  const diasDeFerias = diasDeFeriasPorFaltas(faltasConsideradas);
  const perdeDireito = diasDeFerias === 0;
  const base = e.faltasNoPeriodoAquisitivo === undefined ? "Considerando só essas faltas no período aquisitivo" : `Com ${faltasConsideradas} falta(s) no período aquisitivo`;
  const conclusaoFerias = perdeDireito
    ? `${base}: mais de 32 faltas, o empregado PERDE o direito às férias desse período aquisitivo.`
    : diasDeFerias === 30
      ? `${base}: até 5 faltas, as férias continuam de 30 dias.`
      : `${base}: o empregado NÃO perde as férias, mas elas caem de 30 para ${diasDeFerias} dias.`;

  const avisos = [
    "Vale para faltas SEM justificativa. Ausências previstas em lei (ex.: atestado médico, casamento, falecimento na família, doação de sangue) não contam como falta (CLT arts. 131 e 473).",
    "As faltas de férias são somadas nos 12 meses do período aquisitivo: se houver outras faltas nesse período, o número de dias de férias pode ser menor.",
    "Para o 13º, considerei os dias do mês menos as faltas. A empresa pode descontar também o repouso semanal das semanas com falta (Lei 605/1949, art. 6º), o que pode reduzir os dias de trabalho do mês.",
    "Confirme a situação com a contabilidade ou o setor de pessoal da empresa antes de qualquer desconto ou pagamento.",
  ];

  return {
    titulo: `Efeito de ${e.faltasNoMes} falta(s) em ${nomeMes}`,
    decimoTerceiro: { diasNoMes: totalMes, diasSemFalta, mesConta, conclusao: conclusao13, fontes: [REF.L4090_1, REF.D10854_76] },
    ferias: { faltasConsideradas, diasDeFerias, perdeDireito, conclusao: conclusaoFerias, fontes: [REF.CLT_130, REF.CLT_131] },
    avisos,
    avisoLegal: AVISO_LEGAL,
  };
}

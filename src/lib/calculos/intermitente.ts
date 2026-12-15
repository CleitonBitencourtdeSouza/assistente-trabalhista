/**
 * Trabalho intermitente: pagamento ao fim de cada período de convocação
 * (CLT art. 452-A, § 6º): remuneração, DSR, férias proporcionais + 1/3 e 13º proporcional.
 */
import { z } from "zod";
import { competenciaDe, tabelaSalarioMinimo } from "@/lib/tabelas";
import { arred, brl, montarResultado, REF, type Passo, type Resultado, type Verba } from "./base";
import { calcularFgts, calcularInss, calcularIrrf } from "./tributos";

export const entradaIntermitenteSchema = z.object({
  valorHora: z.number().positive(),
  horasTrabalhadas: z.number().positive().describe("Horas trabalhadas na convocação"),
  diasTrabalhados: z.number().int().positive().describe("Dias trabalhados na convocação"),
  diasDescanso: z.number().int().min(0).describe("Domingos/feriados de descanso dentro do período da convocação"),
  dataPagamento: z.string().describe("Data do pagamento, AAAA-MM-DD"),
  dependentes: z.number().int().min(0).default(0),
});
export type EntradaIntermitente = z.input<typeof entradaIntermitenteSchema>;

export function calcularIntermitente(entrada: EntradaIntermitente): Resultado {
  const e = entradaIntermitenteSchema.parse(entrada);
  const competencia = competenciaDe(e.dataPagamento);
  const sm = tabelaSalarioMinimo(competencia);
  if (e.valorHora < sm.horario) {
    throw new Error(
      `O valor da hora (${brl(e.valorHora)}) não pode ser menor que o salário mínimo horário de ${brl(sm.horario)} (CLT art. 452-A; ${sm.fonte.documento}).`,
    );
  }
  const memoria: Passo[] = [
    { descricao: `Valor da hora ${brl(e.valorHora)} ≥ salário mínimo horário ${brl(sm.horario)}`, fontes: [REF.CLT_452A, sm.fonte] },
  ];

  const remuneracao = arred(e.valorHora * e.horasTrabalhadas);
  memoria.push({ descricao: "Remuneração das horas", conta: `${brl(e.valorHora)} × ${e.horasTrabalhadas}h`, valor: remuneracao, fontes: [REF.CLT_452A] });
  const dsr = arred((remuneracao / e.diasTrabalhados) * e.diasDescanso);
  memoria.push({
    descricao: "Repouso semanal remunerado do período",
    conta: `${brl(remuneracao)} ÷ ${e.diasTrabalhados} dias × ${e.diasDescanso} descanso(s)`,
    valor: dsr,
    fontes: [REF.CLT_452A, REF.L605_7],
  });
  const base = arred(remuneracao + dsr);
  const ferias = arred(base / 12);
  const terco = arred(ferias / 3);
  const decimo = arred(base / 12);
  memoria.push({ descricao: "Férias proporcionais (1/12)", conta: `${brl(base)} ÷ 12`, valor: ferias, fontes: [REF.CLT_452A] });
  memoria.push({ descricao: "1/3 sobre as férias", conta: `${brl(ferias)} ÷ 3`, valor: terco, fontes: [REF.CF_7_XVII] });
  memoria.push({ descricao: "13º proporcional (1/12)", conta: `${brl(base)} ÷ 12`, valor: decimo, fontes: [REF.CLT_452A] });

  const baseMensal = arred(base + ferias + terco);
  const inss = calcularInss(baseMensal, competencia, "INSS (remuneração + DSR + férias + 1/3)");
  const inss13 = calcularInss(decimo, competencia, "INSS sobre 13º");
  const irrf = calcularIrrf({ rendimento: baseMensal, inss: inss.valor, dependentes: e.dependentes, competencia });
  const irrf13 = calcularIrrf({ rendimento: decimo, inss: inss13.valor, dependentes: e.dependentes, competencia, rotulo: "IRRF sobre 13º" });
  const fgts = calcularFgts(arred(baseMensal + decimo), false);
  memoria.push(...inss.passos, ...inss13.passos, ...irrf.passos, ...irrf13.passos, fgts.passo);

  const verbas: Verba[] = [
    { nome: `Remuneração (${e.horasTrabalhadas}h)`, valor: remuneracao, tipo: "provento" },
    { nome: "DSR", valor: dsr, tipo: "provento" },
    { nome: "Férias proporcionais", valor: ferias, tipo: "provento" },
    { nome: "1/3 de férias", valor: terco, tipo: "provento" },
    { nome: "13º proporcional", valor: decimo, tipo: "provento" },
    { nome: "INSS", valor: arred(inss.valor + inss13.valor), tipo: "desconto" },
    { nome: "IRRF", valor: arred(irrf.valor + irrf13.valor), tipo: "desconto" },
    { nome: "FGTS (depósito do empregador)", valor: fgts.valor, tipo: "informativo" },
  ];

  return montarResultado({
    titulo: "Intermitente: pagamento da convocação",
    competencia,
    verbas,
    memoria,
    avisos: [
      "Se houver mais de uma convocação no mesmo mês, o INSS e o IRRF incidem sobre o total do mês (CLT art. 452-A, § 8º).",
      "Adicionais legais (noturno, insalubridade etc.) também entram no pagamento (art. 452-A, § 6º, V). Informe-os, se houver.",
    ],
  });
}

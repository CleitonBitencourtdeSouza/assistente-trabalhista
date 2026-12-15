/**
 * Horas extras + reflexo no DSR, com os descontos do mês.
 */
import { z } from "zod";
import { competenciaDe } from "@/lib/tabelas";
import { arred, brl, montarResultado, pct, REF, type Passo, type Resultado, type Verba } from "./base";
import { calcularFgts, calcularInss, calcularIrrf } from "./tributos";

export const entradaHorasExtrasSchema = z.object({
  salarioMensal: z.number().positive().optional().describe("Salário mensal (mensalista)"),
  valorHora: z.number().positive().optional().describe("Valor da hora (horista); se vazio, salário ÷ divisor"),
  divisor: z.number().positive().default(220).describe("Divisor de horas do mês: 220 para 44h/semana, 200 para 40h, 180 para 36h"),
  horasExtras: z
    .array(
      z.object({
        quantidade: z.number().positive(),
        adicional: z.number().min(0.5).describe("Adicional: 0.5 = 50%, 1 = 100%. Mínimo 50% (CF art. 7º XVI)"),
      }),
    )
    .min(1),
  diasUteis: z.number().int().positive().describe("Dias úteis do mês (inclui sábados, se não compensados)"),
  domingosEFeriados: z.number().int().min(0).describe("Domingos e feriados do mês"),
  competencia: z.string().describe("Mês, AAAA-MM"),
  dependentes: z.number().int().min(0).default(0),
  aprendiz: z.boolean().default(false),
});
export type EntradaHorasExtras = z.input<typeof entradaHorasExtrasSchema>;

export function calcularHorasExtras(entrada: EntradaHorasExtras): Resultado {
  const e = entradaHorasExtrasSchema.parse(entrada);
  if (!e.salarioMensal && !e.valorHora) throw new Error("Informe o salário mensal ou o valor da hora.");
  const competencia = competenciaDe(e.competencia);
  const memoria: Passo[] = [];

  const valorHora = e.valorHora ?? arred(e.salarioMensal! / e.divisor);
  if (!e.valorHora) {
    memoria.push({ descricao: "Valor da hora normal", conta: `${brl(e.salarioMensal!)} ÷ ${e.divisor}`, valor: valorHora });
  }

  let totalHe = 0;
  const verbas: Verba[] = [];
  if (e.salarioMensal) verbas.push({ nome: "Salário do mês", valor: e.salarioMensal, tipo: "provento" });
  for (const he of e.horasExtras) {
    const valor = arred(valorHora * (1 + he.adicional) * he.quantidade);
    totalHe = arred(totalHe + valor);
    memoria.push({
      descricao: `${he.quantidade} hora(s) extra(s) a ${pct(he.adicional)}`,
      conta: `${brl(valorHora)} × ${(1 + he.adicional).toLocaleString("pt-BR")} × ${he.quantidade}`,
      valor,
      fontes: [REF.CF_7_XVI, REF.CLT_59],
    });
    verbas.push({ nome: `Horas extras ${pct(he.adicional)} (${he.quantidade}h)`, valor, tipo: "provento" });
  }

  const dsr = arred((totalHe / e.diasUteis) * e.domingosEFeriados);
  memoria.push({
    descricao: "Reflexo das horas extras no descanso semanal remunerado (DSR)",
    conta: `${brl(totalHe)} ÷ ${e.diasUteis} dias úteis × ${e.domingosEFeriados} domingos/feriados`,
    valor: dsr,
    fontes: [REF.L605_7],
  });
  verbas.push({ nome: "DSR sobre horas extras", valor: dsr, tipo: "provento" });

  const bruto = arred((e.salarioMensal ?? 0) + totalHe + dsr);
  const inss = calcularInss(bruto, competencia);
  memoria.push(...inss.passos);
  const irrf = calcularIrrf({ rendimento: bruto, inss: inss.valor, dependentes: e.dependentes, competencia });
  memoria.push(...irrf.passos);
  const fgts = calcularFgts(bruto, e.aprendiz);
  memoria.push(fgts.passo);
  verbas.push(
    { nome: "INSS", valor: inss.valor, tipo: "desconto" },
    { nome: "IRRF", valor: irrf.valor, tipo: "desconto" },
    { nome: "FGTS (depósito do empregador)", valor: fgts.valor, tipo: "informativo" },
  );

  const avisos = [
    "A fórmula do DSR (horas extras ÷ dias úteis × domingos e feriados) é a usada na prática para aplicar a Lei 605/1949, art. 7º. A lei não traz essa conta pronta.",
    "Convenção ou acordo coletivo pode prever adicional maior que 50% e outro divisor. Confira o documento da sua categoria.",
  ];
  if (!e.salarioMensal) avisos.push("Como não foi informado salário mensal, INSS e IRRF foram calculados só sobre horas extras + DSR. Na folha, eles incidem sobre o total do mês.");

  return montarResultado({ titulo: "Horas extras e DSR", competencia, verbas, memoria, avisos });
}

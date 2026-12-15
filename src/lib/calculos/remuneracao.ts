/**
 * Tipos de vínculo e de salário, e a remuneração mensal que serve de base
 * para férias, 13º e rescisão.
 */
import { z } from "zod";
import { arred, brl, REF, type Passo } from "./base";

export const VINCULOS = ["clt", "domestico", "aprendiz", "temporario", "intermitente"] as const;
export type Vinculo = (typeof VINCULOS)[number];

export const NOME_VINCULO: Record<Vinculo, string> = {
  clt: "CLT comum",
  domestico: "empregado(a) doméstico(a) (LC 150/2015)",
  aprendiz: "aprendiz",
  temporario: "trabalhador temporário (Lei 6.019/1974)",
  intermitente: "intermitente (CLT, art. 452-A)",
};

export const formaSalarioSchema = z.discriminatedUnion("tipo", [
  z.object({
    tipo: z.literal("mensal"),
    valor: z.number().positive().describe("Salário mensal fixo em reais"),
  }),
  z.object({
    tipo: z.literal("hora"),
    valorHora: z.number().positive().describe("Valor da hora em reais"),
    horasMensais: z
      .number()
      .positive()
      .describe("Horas por mês. Jornada fixa: ex. 220 (44h/semana). Jornada variável: média do período (CLT art. 142 § 1º)"),
  }),
  z.object({
    tipo: z.literal("dia"),
    valorDia: z.number().positive().describe("Valor da diária em reais"),
  }),
]);
export type FormaSalario = z.infer<typeof formaSalarioSchema>;

/**
 * Remuneração mensal = salário (convertido para o mês) + média das variáveis
 * (horas extras, adicional noturno, comissões...), conforme CLT art. 142.
 */
export function remuneracaoMensal(forma: FormaSalario, mediaVariaveis = 0): { valor: number; passos: Passo[] } {
  const passos: Passo[] = [];
  let salario: number;
  switch (forma.tipo) {
    case "mensal":
      salario = forma.valor;
      passos.push({ descricao: "Salário mensal", valor: salario });
      break;
    case "hora":
      salario = arred(forma.valorHora * forma.horasMensais);
      passos.push({
        descricao: "Salário mensal do horista",
        conta: `${brl(forma.valorHora)} × ${forma.horasMensais} horas`,
        valor: salario,
        fontes: [REF.CLT_142],
      });
      break;
    case "dia":
      salario = arred(forma.valorDia * 30);
      passos.push({
        descricao: "Salário mensal equivalente do diarista (30 dias)",
        conta: `${brl(forma.valorDia)} × 30`,
        valor: salario,
      });
      break;
  }
  const valor = arred(salario + mediaVariaveis);
  if (mediaVariaveis > 0) {
    passos.push({
      descricao: "Remuneração-base = salário + média das parcelas variáveis",
      conta: `${brl(salario)} + ${brl(mediaVariaveis)}`,
      valor,
      fontes: [REF.CLT_142],
    });
  }
  return { valor, passos };
}

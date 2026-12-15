/**
 * Calculadora de férias (gozo): férias, 1/3, abono pecuniário e descontos.
 */
import { z } from "zod";
import { competenciaDe } from "@/lib/tabelas";
import {
  arred,
  brl,
  formatarData,
  montarResultado,
  REF,
  type Passo,
  type Resultado,
  type Verba,
} from "./base";
import { formaSalarioSchema, NOME_VINCULO, remuneracaoMensal, VINCULOS } from "./remuneracao";
import { calcularFgts, calcularInss, calcularIrrf } from "./tributos";

export const entradaFeriasSchema = z.object({
  vinculo: z.enum(VINCULOS),
  salario: formaSalarioSchema,
  mediaVariaveis: z.number().min(0).default(0).describe("Média mensal de horas extras, adicional noturno, comissões etc. no período aquisitivo"),
  faltasInjustificadas: z.number().int().min(0).default(0).describe("Faltas sem justificativa no período aquisitivo"),
  horasSemanaisTempoParcial: z
    .number()
    .positive()
    .max(25)
    .optional()
    .describe("Só para doméstico em tempo parcial (até 25h/semana, LC 150 art. 3º)"),
  diasAbono: z.number().int().min(0).default(0).describe("Dias de férias vendidos (abono pecuniário), no máximo 1/3"),
  diasGozo: z.number().int().positive().optional().describe("Dias de descanso agora; se vazio, usa todos os dias restantes"),
  dependentes: z.number().int().min(0).default(0),
  pensaoAlimenticia: z.number().min(0).default(0),
  dataInicio: z.string().describe("Data de início das férias, AAAA-MM-DD (define a tabela usada)"),
});
export type EntradaFerias = z.input<typeof entradaFeriasSchema>;

/** CLT art. 130: dias de férias conforme as faltas injustificadas. */
export function diasDeFeriasPorFaltas(faltas: number): number {
  if (faltas <= 5) return 30;
  if (faltas <= 14) return 24;
  if (faltas <= 23) return 18;
  if (faltas <= 32) return 12;
  return 0;
}

/** LC 150 art. 3º § 3º: férias do doméstico em tempo parcial. */
export function diasDeFeriasTempoParcialDomestico(horasSemanais: number): number {
  if (horasSemanais > 22) return 18;
  if (horasSemanais > 20) return 16;
  if (horasSemanais > 15) return 14;
  if (horasSemanais > 10) return 12;
  if (horasSemanais > 5) return 10;
  return 8;
}

/** Quantos dias de férias o trabalhador tem direito, com a regra aplicada. */
export function diasDeDireito(
  vinculo: string,
  faltas: number,
  horasSemanaisTempoParcial?: number,
): { dias: number; passo: Passo } {
  if (vinculo === "domestico" && horasSemanaisTempoParcial) {
    const dias = diasDeFeriasTempoParcialDomestico(horasSemanaisTempoParcial);
    return {
      dias,
      passo: {
        descricao: `Doméstico em tempo parcial (${horasSemanaisTempoParcial}h/semana): ${dias} dias de férias`,
        valor: dias,
        fontes: [REF.LC150_3],
      },
    };
  }
  const dias = diasDeFeriasPorFaltas(faltas);
  const fontes = vinculo === "domestico" ? [REF.LC150_17, REF.LC150_19, REF.CLT_130] : [REF.CLT_130];
  return {
    dias,
    passo: {
      descricao: `${faltas} falta(s) injustificada(s) no período aquisitivo → ${dias} dias de férias`,
      valor: dias,
      fontes,
    },
  };
}

export function calcularFerias(entrada: EntradaFerias): Resultado {
  const e = entradaFeriasSchema.parse(entrada);
  if (e.vinculo === "intermitente") {
    throw new Error(
      "No contrato intermitente as férias proporcionais + 1/3 são pagas a cada convocação (CLT art. 452-A, § 6º). Use a calculadora do intermitente.",
    );
  }

  const competencia = competenciaDe(e.dataInicio);
  const memoria: Passo[] = [];
  const avisos: string[] = [];

  memoria.push({ descricao: `Vínculo: ${NOME_VINCULO[e.vinculo]}` });
  const rem = remuneracaoMensal(e.salario, e.mediaVariaveis);
  memoria.push(...rem.passos);

  const direito = diasDeDireito(e.vinculo, e.faltasInjustificadas, e.horasSemanaisTempoParcial);
  memoria.push(direito.passo);

  if (direito.dias === 0) {
    avisos.push("Com mais de 32 faltas injustificadas no período aquisitivo, não há direito a férias (CLT art. 130).");
    return montarResultado({ titulo: "Férias", competencia, verbas: [], memoria, avisos });
  }

  const maxAbono = Math.floor(direito.dias / 3);
  if (e.diasAbono > maxAbono) {
    throw new Error(`O abono pecuniário é de no máximo 1/3 das férias: ${maxAbono} dias (CLT art. 143).`);
  }
  const diasGozo = e.diasGozo ?? direito.dias - e.diasAbono;
  if (diasGozo + e.diasAbono > direito.dias) {
    throw new Error(`Dias de gozo (${diasGozo}) + abono (${e.diasAbono}) passam do direito (${direito.dias} dias).`);
  }

  const valorDia = rem.valor / 30;
  const ferias = arred(valorDia * diasGozo);
  const terco = arred(ferias / 3);
  memoria.push({
    descricao: `Férias: ${diasGozo} dias de descanso`,
    conta: `${brl(rem.valor)} ÷ 30 × ${diasGozo}`,
    valor: ferias,
    fontes: [REF.CLT_142],
  });
  memoria.push({ descricao: "1/3 constitucional sobre as férias", conta: `${brl(ferias)} ÷ 3`, valor: terco, fontes: [REF.CF_7_XVII] });

  let abono = 0;
  let tercoAbono = 0;
  if (e.diasAbono > 0) {
    abono = arred(valorDia * e.diasAbono);
    tercoAbono = arred(abono / 3);
    const fonteAbono = e.vinculo === "domestico" ? REF.LC150_17 : REF.CLT_143;
    memoria.push({ descricao: `Abono pecuniário: ${e.diasAbono} dias vendidos`, conta: `${brl(rem.valor)} ÷ 30 × ${e.diasAbono}`, valor: abono, fontes: [fonteAbono] });
    memoria.push({ descricao: "1/3 sobre o abono", conta: `${brl(abono)} ÷ 3`, valor: tercoAbono, fontes: [REF.CF_7_XVII] });
    memoria.push({ descricao: "Abono e seu 1/3 não entram na base do INSS nem do FGTS", fontes: [REF.L8212_28_9, REF.L8036_15] });
    avisos.push(
      "O abono pecuniário e seu 1/3 foram tratados como não tributáveis pelo IRRF. Esse entendimento é da Receita Federal, mas a norma específica não está na base de fontes deste chat; confirme com um contador.",
    );
  }

  const baseTributos = arred(ferias + terco);
  const inss = calcularInss(baseTributos, competencia, "INSS sobre férias + 1/3");
  memoria.push(...inss.passos);
  const irrf = calcularIrrf({
    rendimento: baseTributos,
    inss: inss.valor,
    dependentes: e.dependentes,
    pensaoAlimenticia: e.pensaoAlimenticia,
    competencia,
    rotulo: "IRRF sobre férias",
  });
  memoria.push(...irrf.passos);
  const fgts = calcularFgts(baseTributos, e.vinculo === "aprendiz");
  memoria.push(fgts.passo);

  avisos.push(
    `Na folha real, o INSS é calculado sobre TUDO o que o trabalhador recebe no mês (salário + férias). Aqui calculamos o INSS só sobre férias + 1/3, como no recibo de férias. Se as férias passarem de um mês para o outro, os valores se dividem entre as competências.`,
    `O IRRF das férias foi calculado separado do salário do mês, com a tabela da competência ${competencia.slice(5)}/${competencia.slice(0, 4)} (início em ${formatarData(e.dataInicio)}).`,
  );
  if (e.vinculo === "domestico") {
    memoria.push({
      descricao: "Doméstico: além do FGTS de 8%, o empregador recolhe 3,2% de indenização compensatória no Simples Doméstico",
      fontes: [REF.LC150_22, REF.LC150_34],
    });
  }

  const verbas: Verba[] = [
    { nome: `Férias (${diasGozo} dias)`, valor: ferias, tipo: "provento" },
    { nome: "1/3 de férias", valor: terco, tipo: "provento" },
    ...(abono ? [
      { nome: `Abono pecuniário (${e.diasAbono} dias)`, valor: abono, tipo: "provento" as const },
      { nome: "1/3 do abono", valor: tercoAbono, tipo: "provento" as const },
    ] : []),
    { nome: "INSS", valor: inss.valor, tipo: "desconto" },
    { nome: "IRRF", valor: irrf.valor, tipo: "desconto" },
    ...(e.pensaoAlimenticia ? [{ nome: "Pensão alimentícia (informada)", valor: e.pensaoAlimenticia, tipo: "desconto" as const }] : []),
    { nome: "FGTS (depósito do empregador)", valor: fgts.valor, tipo: "informativo" },
  ];

  return montarResultado({ titulo: "Férias", competencia, verbas, memoria, avisos });
}

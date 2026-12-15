/**
 * Calculadora de rescisão: sem justa causa, pedido de demissão, justa causa,
 * acordo (CLT art. 484-A) e término de contrato por prazo determinado.
 */
import { z } from "zod";
import { competenciaDe } from "@/lib/tabelas";
import {
  anosCompletos,
  arred,
  brl,
  diasEntre,
  diasNoMes,
  formatarData,
  montarResultado,
  parseData,
  REF,
  somarDias,
  somarMeses,
  type Data,
  type Passo,
  type Resultado,
  type Verba,
} from "./base";
import { avosDecimoTerceiro } from "./decimo-terceiro";
import { diasDeDireito } from "./ferias";
import { formaSalarioSchema, NOME_VINCULO, remuneracaoMensal, VINCULOS } from "./remuneracao";
import { aliquotaFgts, calcularInss, calcularIrrf } from "./tributos";

export const TIPOS_RESCISAO = ["sem_justa_causa", "pedido_demissao", "justa_causa", "acordo", "termino_contrato"] as const;
export type TipoRescisao = (typeof TIPOS_RESCISAO)[number];

const NOME_TIPO: Record<TipoRescisao, string> = {
  sem_justa_causa: "dispensa sem justa causa",
  pedido_demissao: "pedido de demissão",
  justa_causa: "dispensa por justa causa",
  acordo: "acordo entre as partes (CLT art. 484-A)",
  termino_contrato: "término do contrato por prazo determinado",
};

export const entradaRescisaoSchema = z.object({
  vinculo: z.enum(VINCULOS),
  tipo: z.enum(TIPOS_RESCISAO),
  salario: formaSalarioSchema,
  mediaVariaveis: z.number().min(0).default(0).describe("Média mensal de horas extras habituais e outras variáveis"),
  admissao: z.string().describe("Data de admissão, AAAA-MM-DD"),
  desligamento: z.string().describe("Último dia de trabalho, AAAA-MM-DD"),
  aviso: z
    .enum(["indenizado", "trabalhado", "nao_cumprido", "dispensado"])
    .default("indenizado")
    .describe("Sem justa causa/acordo: indenizado ou trabalhado. Pedido de demissão: trabalhado, nao_cumprido (empregado não cumpriu) ou dispensado"),
  diasFeriasVencidas: z.number().int().min(0).max(60).default(0).describe("Dias de férias vencidas e não gozadas (ex.: 30)"),
  faltasPeriodoAtual: z.number().int().min(0).default(0).describe("Faltas injustificadas no período aquisitivo em curso"),
  horasSemanaisTempoParcial: z.number().positive().max(25).optional(),
  adiantamento13Pago: z.number().min(0).default(0).describe("1ª parcela do 13º já paga no ano"),
  saldoFgts: z
    .number()
    .min(0)
    .optional()
    .describe("Saldo do FGTS para fins rescisórios (extrato da Caixa), para calcular a multa"),
  dependentes: z.number().int().min(0).default(0),
});
export type EntradaRescisao = z.input<typeof entradaRescisaoSchema>;

/** Avos de férias: 1/12 por mês de serviço ou fração superior a 14 dias (CLT art. 146). */
export function avosFerias(inicio: Data, fim: Data): number {
  let avos = 0;
  let cursor = inicio;
  while (avos < 12 && somarDias(somarMeses(cursor, 1), -1) <= fim) {
    avos++;
    cursor = somarMeses(cursor, 1);
  }
  if (avos < 12 && cursor <= fim && diasEntre(cursor, fim) > 14) avos++;
  return avos;
}

/** Dias de aviso prévio: 30 + 3 por ano completo, até 90 (Lei 12.506/2011). */
export function diasAvisoPrevio(admissao: Data, desligamento: Data): number {
  return Math.min(30 + 3 * anosCompletos(admissao, desligamento), 90);
}

function diasSaldoSalario(desligamento: Data): number {
  const { ano, mes, dia } = parseData(desligamento);
  // Mês comercial de 30 dias: quem trabalhou o mês inteiro recebe 30 dias.
  return dia === diasNoMes(ano, mes) ? 30 : Math.min(dia, 30);
}

export function calcularRescisao(entrada: EntradaRescisao): Resultado {
  const e = entradaRescisaoSchema.parse(entrada);
  if (e.desligamento < e.admissao) throw new Error("A data de desligamento é anterior à admissão.");
  if (e.vinculo === "intermitente") {
    throw new Error("Rescisão de intermitente tem regras próprias (verbas pagas a cada convocação). Não calculamos esse caso ainda.");
  }

  const competencia = competenciaDe(e.desligamento);
  const { ano } = parseData(e.desligamento);
  const domestico = e.vinculo === "domestico";
  const memoria: Passo[] = [];
  const avisos: string[] = [];
  const verbas: Verba[] = [];

  memoria.push({ descricao: `Vínculo: ${NOME_VINCULO[e.vinculo]}. Motivo: ${NOME_TIPO[e.tipo]}.` });
  memoria.push({ descricao: `Admissão ${formatarData(e.admissao)}; desligamento ${formatarData(e.desligamento)}` });

  const salarioBase = remuneracaoMensal(e.salario, 0);
  const rem = remuneracaoMensal(e.salario, e.mediaVariaveis);
  memoria.push(...rem.passos);

  // ---- Saldo de salário ----
  const diasSaldo = diasSaldoSalario(e.desligamento);
  const saldo = arred((salarioBase.valor / 30) * diasSaldo);
  memoria.push({ descricao: `Saldo de salário: ${diasSaldo} dia(s) trabalhados no mês`, conta: `${brl(salarioBase.valor)} ÷ 30 × ${diasSaldo}`, valor: saldo });
  verbas.push({ nome: `Saldo de salário (${diasSaldo} dias)`, valor: saldo, tipo: "provento" });

  // ---- Aviso prévio ----
  let avisoIndenizado = 0;
  let fimProjetado = e.desligamento;
  const temAvisoDoEmpregador = e.tipo === "sem_justa_causa" || e.tipo === "acordo";
  if (temAvisoDoEmpregador) {
    const anos = anosCompletos(e.admissao, e.desligamento);
    const diasAviso = diasAvisoPrevio(e.admissao, e.desligamento);
    memoria.push({
      descricao: `Aviso prévio: 30 dias + 3 × ${anos} ano(s) completo(s) = ${diasAviso} dias`,
      valor: diasAviso,
      fontes: [REF.L12506_1, REF.CLT_487],
    });
    if (e.aviso === "indenizado") {
      const cheio = arred((rem.valor / 30) * diasAviso);
      avisoIndenizado = e.tipo === "acordo" ? arred(cheio / 2) : cheio;
      memoria.push({
        descricao: e.tipo === "acordo" ? "Aviso prévio indenizado pela metade (acordo)" : "Aviso prévio indenizado (inclui média de horas extras habituais)",
        conta: `${brl(rem.valor)} ÷ 30 × ${diasAviso}` + (e.tipo === "acordo" ? " ÷ 2" : ""),
        valor: avisoIndenizado,
        fontes: e.tipo === "acordo" ? [REF.CLT_484A, REF.CLT_487] : [REF.CLT_487],
      });
      verbas.push({ nome: `Aviso prévio indenizado (${diasAviso} dias${e.tipo === "acordo" ? ", metade" : ""})`, valor: avisoIndenizado, tipo: "provento" });
      fimProjetado = somarDias(e.desligamento, diasAviso);
      memoria.push({
        descricao: `O aviso indenizado conta como tempo de serviço: data projetada ${formatarData(fimProjetado)}`,
        fontes: [REF.CLT_487],
      });
      if (e.tipo === "acordo") {
        avisos.push("No acordo, projetamos o tempo de serviço pelo aviso inteiro, embora o valor seja pago pela metade. O art. 484-A não trata da projeção; confira com um contador.");
      }
      avisos.push(
        "Não descontamos INSS do aviso prévio indenizado. A incidência é tema decidido na Justiça, e essa decisão não está na base de fontes do chat. O IRRF não incide (Lei 7.713, art. 6º, V).",
      );
    } else {
      memoria.push({ descricao: "Aviso trabalhado: os dias já são pagos como salário" });
      if (diasAviso > 30) {
        avisos.push(`Com aviso trabalhado, os ${diasAviso - 30} dias além dos 30 costumam ser indenizados. Essa orientação não está na base; confira.`);
      }
    }
  } else if (e.tipo === "pedido_demissao" && e.aviso === "nao_cumprido") {
    const desconto = arred(salarioBase.valor);
    memoria.push({
      descricao: "Empregado não cumpriu o aviso: o empregador pode descontar o salário de 30 dias",
      conta: `${brl(salarioBase.valor)} ÷ 30 × 30`,
      valor: desconto,
      fontes: [REF.CLT_487],
    });
    verbas.push({ nome: "Aviso prévio não cumprido (desconto)", valor: desconto, tipo: "desconto" });
  }

  // ---- 13º proporcional ----
  let decimo = 0;
  if (e.tipo !== "justa_causa") {
    const fimAno = parseData(fimProjetado).ano > ano ? `${ano}-12-31` : fimProjetado;
    const avos = avosDecimoTerceiro(e.admissao, fimAno, ano);
    decimo = arred((rem.valor / 12) * avos);
    memoria.push({
      descricao: `13º proporcional: ${avos}/12 (meses de ${ano} com 15 dias ou mais, até ${formatarData(fimAno)})`,
      conta: `${brl(rem.valor)} ÷ 12 × ${avos}`,
      valor: decimo,
      fontes: [REF.L4090_1, REF.D10854_82],
    });
    verbas.push({ nome: `13º salário proporcional (${avos}/12)`, valor: decimo, tipo: "provento" });
    if (parseData(fimProjetado).ano > ano) {
      avisos.push(`A projeção do aviso passa para ${parseData(fimProjetado).ano}. Os avos do novo ano não foram calculados aqui.`);
    }
    if (e.adiantamento13Pago > 0) {
      verbas.push({ nome: "Adiantamento do 13º já pago (compensação)", valor: e.adiantamento13Pago, tipo: "desconto" });
      memoria.push({ descricao: "Compensação do adiantamento do 13º", valor: e.adiantamento13Pago, fontes: [REF.D10854_82, REF.L4749_2] });
    }
  } else {
    memoria.push({ descricao: "Justa causa: não há 13º proporcional", fontes: [REF.D10854_82] });
  }

  // ---- Férias vencidas ----
  if (e.diasFeriasVencidas > 0) {
    const vencidas = arred((rem.valor / 30) * e.diasFeriasVencidas);
    const terco = arred(vencidas / 3);
    memoria.push({
      descricao: `Férias vencidas: ${e.diasFeriasVencidas} dias (devidas em qualquer tipo de rescisão)`,
      conta: `${brl(rem.valor)} ÷ 30 × ${e.diasFeriasVencidas}`,
      valor: vencidas,
      fontes: [REF.CLT_146],
    });
    memoria.push({ descricao: "1/3 sobre férias vencidas", conta: `${brl(vencidas)} ÷ 3`, valor: terco, fontes: [REF.CF_7_XVII] });
    verbas.push({ nome: `Férias vencidas (${e.diasFeriasVencidas} dias)`, valor: vencidas, tipo: "provento" });
    verbas.push({ nome: "1/3 de férias vencidas", valor: terco, tipo: "provento" });
    avisos.push("Se as férias vencidas passaram do prazo de concessão, são devidas em dobro (CLT art. 137). Não aplicamos a dobra; informe se for o caso.");
  }

  // ---- Férias proporcionais ----
  const mesesDeServico = anosCompletos(e.admissao, e.desligamento) >= 1;
  let temProporcionais: boolean;
  const fontesElegibilidade = domestico ? [REF.LC150_17] : [REF.CLT_146, REF.CLT_147];
  switch (e.tipo) {
    case "justa_causa":
      temProporcionais = false;
      memoria.push({ descricao: "Justa causa: não há férias proporcionais", fontes: fontesElegibilidade });
      break;
    case "pedido_demissao":
      temProporcionais = domestico || mesesDeServico;
      if (!temProporcionais) {
        memoria.push({ descricao: "Pedido de demissão com menos de 12 meses: pelo texto da CLT, sem férias proporcionais", fontes: fontesElegibilidade });
        avisos.push(
          "Atenção: pelo texto da CLT (arts. 146 e 147), quem pede demissão com menos de 12 meses não recebe férias proporcionais. A Súmula 261 do TST entende que recebe, mas ela não está na base de fontes deste chat. Na prática, as empresas costumam pagar. Confira com um contador ou advogado.",
        );
      }
      break;
    default:
      temProporcionais = true;
  }

  let ferProp = 0;
  if (temProporcionais) {
    const anos = anosCompletos(e.admissao, fimProjetado);
    const inicioAquisitivo = somarMeses(e.admissao, 12 * anos);
    const avos = avosFerias(inicioAquisitivo, fimProjetado);
    const direito = diasDeDireito(e.vinculo, e.faltasPeriodoAtual, e.horasSemanaisTempoParcial);
    memoria.push(direito.passo);
    ferProp = arred((rem.valor / 30) * direito.dias * (avos / 12));
    const terco = arred(ferProp / 3);
    memoria.push({
      descricao: `Férias proporcionais: ${avos}/12 do período aquisitivo iniciado em ${formatarData(inicioAquisitivo)} (fração > 14 dias conta)`,
      conta: `${brl(rem.valor)} ÷ 30 × ${direito.dias} × ${avos}/12`,
      valor: ferProp,
      fontes: domestico ? [REF.LC150_17] : [REF.CLT_146],
    });
    memoria.push({ descricao: "1/3 sobre férias proporcionais", conta: `${brl(ferProp)} ÷ 3`, valor: terco, fontes: [REF.CF_7_XVII] });
    verbas.push({ nome: `Férias proporcionais (${avos}/12)`, valor: ferProp, tipo: "provento" });
    verbas.push({ nome: "1/3 de férias proporcionais", valor: terco, tipo: "provento" });
  }

  if (e.diasFeriasVencidas > 0 || ferProp > 0) {
    memoria.push({ descricao: "Férias indenizadas e seu 1/3 não têm INSS nem FGTS", fontes: [REF.L8212_28_9, REF.L8036_15] });
    avisos.push("Não retivemos IRRF sobre férias indenizadas: a Receita Federal as considera isentas, mas a norma específica não está na base de fontes do chat.");
  }

  // ---- Descontos: INSS e IRRF ----
  const inssSaldo = calcularInss(saldo, competencia, "INSS sobre saldo de salário");
  memoria.push(...inssSaldo.passos);
  const irrfSaldo = calcularIrrf({ rendimento: saldo, inss: inssSaldo.valor, dependentes: e.dependentes, competencia, rotulo: "IRRF sobre saldo de salário" });
  memoria.push(...irrfSaldo.passos);
  verbas.push({ nome: "INSS sobre saldo de salário", valor: inssSaldo.valor, tipo: "desconto" });
  verbas.push({ nome: "IRRF sobre saldo de salário", valor: irrfSaldo.valor, tipo: "desconto" });

  if (decimo > 0) {
    const inss13 = calcularInss(decimo, competencia, "INSS sobre 13º");
    memoria.push(...inss13.passos);
    const irrf13 = calcularIrrf({ rendimento: decimo, inss: inss13.valor, dependentes: e.dependentes, competencia, rotulo: "IRRF sobre 13º" });
    memoria.push(...irrf13.passos);
    verbas.push({ nome: "INSS sobre 13º", valor: inss13.valor, tipo: "desconto" });
    verbas.push({ nome: "IRRF sobre 13º", valor: irrf13.valor, tipo: "desconto" });
  }
  avisos.push("Se o trabalhador recebeu outros valores no mesmo mês (ex.: salário de dias anteriores pago à parte), o INSS e o IRRF devem considerar o total do mês.");

  // ---- FGTS e multa ----
  const aliquota = aliquotaFgts(e.vinculo === "aprendiz");
  const baseFgts = arred(saldo + avisoIndenizado + decimo);
  const fgtsMes = arred(baseFgts * aliquota);
  memoria.push({
    descricao: "FGTS sobre as verbas da rescisão (saldo + aviso indenizado + 13º)",
    conta: `${brl(baseFgts)} × ${aliquota * 100}%`,
    valor: fgtsMes,
    fontes: [REF.L8036_15],
  });
  verbas.push({ nome: "FGTS sobre verbas rescisórias (depósito)", valor: fgtsMes, tipo: "informativo" });

  const percentualMulta = domestico ? 0 : e.tipo === "sem_justa_causa" ? 0.4 : e.tipo === "acordo" ? 0.2 : 0;
  if (domestico && (e.tipo === "sem_justa_causa" || e.tipo === "acordo")) {
    memoria.push({
      descricao: "Doméstico: não há multa de 40%. O trabalhador saca os 3,2% depositados todo mês como indenização compensatória",
      fontes: [REF.LC150_22],
    });
    if (e.tipo === "acordo") avisos.push("O acordo do art. 484-A é regra da CLT; a LC 150 não trata dele. Confira se cabe ao doméstico.");
  } else if (percentualMulta > 0) {
    const fonteMulta = e.tipo === "acordo" ? [REF.CLT_484A, REF.L8036_18] : [REF.L8036_18];
    if (e.saldoFgts !== undefined) {
      const baseMulta = arred(e.saldoFgts + fgtsMes);
      const multa = arred(baseMulta * percentualMulta);
      memoria.push({
        descricao: `Multa do FGTS (${percentualMulta * 100}%) sobre saldo + depósitos da rescisão`,
        conta: `(${brl(e.saldoFgts)} + ${brl(fgtsMes)}) × ${percentualMulta * 100}%`,
        valor: multa,
        fontes: fonteMulta,
      });
      verbas.push({ nome: `Multa de ${percentualMulta * 100}% do FGTS (depositada na conta do FGTS)`, valor: multa, tipo: "informativo" });
    } else {
      memoria.push({ descricao: `Multa do FGTS: ${percentualMulta * 100}% do saldo para fins rescisórios (informe o saldo para calcular)`, fontes: fonteMulta });
      avisos.push("Para calcular a multa do FGTS, informe o saldo para fins rescisórios (extrato da Caixa).");
    }
  }

  return montarResultado({ titulo: `Rescisão: ${NOME_TIPO[e.tipo]}`, competencia, verbas, memoria, avisos });
}

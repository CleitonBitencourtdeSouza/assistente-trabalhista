/**
 * Calculadora do 13º salário (gratificação de Natal).
 */
import { z } from "zod";
import {
  arred,
  brl,
  diasNoMes,
  formatarData,
  montarResultado,
  parseData,
  REF,
  type Data,
  type Passo,
  type Resultado,
  type Verba,
} from "./base";
import { formaSalarioSchema, NOME_VINCULO, remuneracaoMensal, VINCULOS } from "./remuneracao";
import { calcularFgts, calcularInss, calcularIrrf } from "./tributos";

/**
 * Avos do 13º no ano: conta cada mês do calendário em que o empregado
 * trabalhou 15 dias ou mais (Lei 4.090 art. 1º § 2º; Decreto 10.854 art. 76 § 2º).
 * `ateMes` limita a contagem (ex.: até o mês anterior ao adiantamento).
 */
export function avosDecimoTerceiro(
  admissao: Data,
  fim: Data,
  ano: number,
  opcoes: { ateMes?: number; fracaoMinima?: number } = {},
): number {
  const ateMes = opcoes.ateMes ?? 12;
  const fracaoMinima = opcoes.fracaoMinima ?? 15;
  const a = parseData(admissao);
  const f = parseData(fim);
  let avos = 0;
  for (let mes = 1; mes <= ateMes; mes++) {
    const ultimo = diasNoMes(ano, mes);
    const inicio = a.ano > ano || (a.ano === ano && a.mes > mes) ? null : a.ano === ano && a.mes === mes ? a.dia : 1;
    const termino = f.ano < ano || (f.ano === ano && f.mes < mes) ? null : f.ano === ano && f.mes === mes ? f.dia : ultimo;
    if (inicio === null || termino === null || termino < inicio) continue;
    if (termino - inicio + 1 >= fracaoMinima) avos++;
  }
  return avos;
}

export const entradaDecimoTerceiroSchema = z.object({
  vinculo: z.enum(VINCULOS),
  salario: formaSalarioSchema,
  mediaVariaveis: z.number().min(0).default(0).describe("Média mensal das parcelas variáveis no ano (Decreto 10.854 art. 77)"),
  admissao: z.string().describe("Data de admissão, AAAA-MM-DD"),
  ano: z.number().int().describe("Ano do 13º"),
  mesesPerdidosPorFaltas: z
    .number()
    .int()
    .min(0)
    .default(0)
    .describe("Meses em que faltas injustificadas deixaram menos de 15 dias trabalhados (faltas legais não contam)"),
  adiantamentoJaPago: z.number().min(0).optional().describe("Valor da 1ª parcela já paga; se vazio, calculamos"),
  mesPagamentoAdiantamento: z.number().int().min(2).max(11).default(11).describe("Mês do pagamento da 1ª parcela (fev a nov)"),
  dependentes: z.number().int().min(0).default(0),
  pensaoAlimenticia: z.number().min(0).default(0),
});
export type EntradaDecimoTerceiro = z.input<typeof entradaDecimoTerceiroSchema>;

export function calcularDecimoTerceiro(entrada: EntradaDecimoTerceiro): Resultado {
  const e = entradaDecimoTerceiroSchema.parse(entrada);
  if (e.vinculo === "intermitente") {
    throw new Error("No intermitente o 13º proporcional é pago a cada convocação (CLT art. 452-A, § 6º). Use a calculadora do intermitente.");
  }
  const competencia = `${e.ano}-12`;
  const memoria: Passo[] = [];
  const avisos: string[] = [];
  memoria.push({ descricao: `Vínculo: ${NOME_VINCULO[e.vinculo]}` });

  const rem = remuneracaoMensal(e.salario, e.mediaVariaveis);
  memoria.push(...rem.passos);
  if (e.mediaVariaveis > 0) memoria.push({ descricao: "Parcelas variáveis entram pela média", fontes: [REF.D10854_77] });

  const fimAno = `${e.ano}-12-31`;
  const avosBrutos = avosDecimoTerceiro(e.admissao, fimAno, e.ano);
  const avos = Math.max(0, avosBrutos - e.mesesPerdidosPorFaltas);
  memoria.push({
    descricao: `Avos: meses de ${e.ano} com 15 dias ou mais de trabalho (admissão ${formatarData(e.admissao)})` +
      (e.mesesPerdidosPorFaltas ? `, menos ${e.mesesPerdidosPorFaltas} mês(es) perdido(s) por faltas` : ""),
    valor: avos,
    fontes: [REF.L4090_1, REF.D10854_76],
  });

  const total = arred((rem.valor / 12) * avos);
  memoria.push({ descricao: `13º salário (${avos}/12)`, conta: `${brl(rem.valor)} ÷ 12 × ${avos}`, valor: total, fontes: [REF.CF_7_VIII, REF.L4090_1] });

  // 1ª parcela (adiantamento)
  let adiantamento: number;
  if (e.adiantamentoJaPago !== undefined) {
    adiantamento = e.adiantamentoJaPago;
    memoria.push({ descricao: "1ª parcela informada como já paga", valor: adiantamento });
  } else {
    const anoCompleto = avosDecimoTerceiro(e.admissao, fimAno, e.ano, { ateMes: e.mesPagamentoAdiantamento - 1 }) === e.mesPagamentoAdiantamento - 1;
    if (anoCompleto && e.mesesPerdidosPorFaltas === 0) {
      adiantamento = arred(rem.valor / 2);
      memoria.push({
        descricao: "1ª parcela: metade da remuneração do mês anterior, sem descontos",
        conta: `${brl(rem.valor)} ÷ 2`,
        valor: adiantamento,
        fontes: [REF.L4749_2, REF.D10854_78],
      });
    } else {
      // Decreto 10.854 art. 78 § 4º: metade de 1/12 por mês de serviço ou fração superior a 15 dias.
      const avosAte = avosDecimoTerceiro(e.admissao, fimAno, e.ano, {
        ateMes: e.mesPagamentoAdiantamento - 1,
        fracaoMinima: 16,
      });
      adiantamento = arred((rem.valor / 12) * avosAte / 2);
      memoria.push({
        descricao: `1ª parcela de quem não trabalhou o ano todo: metade de 1/12 por mês até ${String(e.mesPagamentoAdiantamento - 1).padStart(2, "0")}/${e.ano}`,
        conta: `${brl(rem.valor)} ÷ 12 × ${avosAte} ÷ 2`,
        valor: adiantamento,
        fontes: [REF.D10854_78],
      });
    }
  }

  // 2ª parcela: INSS e IRRF incidem sobre o valor TOTAL do 13º.
  const inss = calcularInss(total, competencia, "INSS sobre o 13º");
  memoria.push({ descricao: "O 13º integra o salário de contribuição (INSS calculado em separado do salário)", fontes: [REF.L8212_28_7] });
  memoria.push(...inss.passos);
  const irrf = calcularIrrf({
    rendimento: total,
    inss: inss.valor,
    dependentes: e.dependentes,
    pensaoAlimenticia: e.pensaoAlimenticia,
    competencia,
    rotulo: "IRRF sobre o 13º",
  });
  memoria.push({ descricao: "O IRRF do 13º é exclusivo na fonte (separado do salário) e também tem a redução da Lei 15.270", fontes: [REF.L15270_13] });
  memoria.push(...irrf.passos);

  const fgts = calcularFgts(total, e.vinculo === "aprendiz", "FGTS sobre o 13º (soma das duas parcelas)");
  memoria.push(fgts.passo);

  if (adiantamento > total) {
    avisos.push(`O adiantamento (${brl(adiantamento)}) é maior que o 13º devido (${brl(total)}). A diferença pode ser compensada (Lei 4.749 art. 3º).`);
  }
  avisos.push("Prazos: 1ª parcela entre fevereiro e novembro; 2ª parcela até 20 de dezembro (Lei 4.749, arts. 1º e 2º).");
  if (e.mediaVariaveis > 0) {
    avisos.push("Com salário variável, o 13º é revisto até 10 de janeiro com a média de 12 meses (Decreto 10.854 art. 77, parágrafo único).");
  }

  const verbas: Verba[] = [
    { nome: `13º salário (${avos}/12)`, valor: total, tipo: "provento" },
    { nome: "Adiantamento (1ª parcela)", valor: adiantamento, tipo: "desconto" },
    { nome: "INSS", valor: inss.valor, tipo: "desconto" },
    { nome: "IRRF", valor: irrf.valor, tipo: "desconto" },
    ...(e.pensaoAlimenticia ? [{ nome: "Pensão alimentícia (informada)", valor: e.pensaoAlimenticia, tipo: "desconto" as const }] : []),
    { nome: "FGTS (depósito do empregador)", valor: fgts.valor, tipo: "informativo" },
  ];
  memoria.push({ descricao: "Líquido da 2ª parcela = 13º − adiantamento − INSS − IRRF" });

  return montarResultado({
    titulo: `13º salário de ${e.ano} (o líquido é o da 2ª parcela; a 1ª é paga sem descontos)`,
    competencia,
    verbas,
    memoria,
    avisos,
  });
}

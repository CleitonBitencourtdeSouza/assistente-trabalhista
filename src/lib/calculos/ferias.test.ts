/**
 * Casos de férias conferidos à mão (para o Cleiton validar).
 */
import { describe, expect, it } from "vitest";
import { calcularFerias, diasDeFeriasPorFaltas } from "./ferias";
import { TabelaNaoCadastradaError } from "@/lib/tabelas";

const verba = (r: ReturnType<typeof calcularFerias>, nome: string) =>
  r.verbas.find((v) => v.nome.startsWith(nome))?.valor;

describe("dias de férias por faltas (CLT art. 130)", () => {
  it.each([
    [0, 30], [5, 30], [6, 24], [14, 24], [15, 18], [23, 18], [24, 12], [32, 12], [33, 0],
  ])("%i faltas → %i dias", (faltas, dias) => {
    expect(diasDeFeriasPorFaltas(faltas)).toBe(dias);
  });
});

describe("Caso 1: CLT, R$ 3.000, 30 dias, sem abono, jul/2026", () => {
  // Férias 3.000,00 + 1/3 1.000,00 = base 4.000,00
  // INSS: 121,575 + 115,3656 + (4000 − 2902,84) × 12% = 131,6592 → 368,60
  // IRRF: legal (4000 − 368,60) × 15% − 394,16 = 150,55; simplificado (4000 − 607,20) × 15% − 394,16 = 114,76
  //       → vale o simplificado 114,76; rendimento 4.000 ≤ 5.000 → redução zera → 0,00
  // Líquido: 4.000,00 − 368,60 = 3.631,40   |   FGTS 8% de 4.000 = 320,00
  const r = calcularFerias({
    vinculo: "clt",
    salario: { tipo: "mensal", valor: 3000 },
    dataInicio: "2026-07-01",
  });
  it("valores", () => {
    expect(verba(r, "Férias")).toBe(3000);
    expect(verba(r, "1/3 de férias")).toBe(1000);
    expect(verba(r, "INSS")).toBe(368.6);
    expect(verba(r, "IRRF")).toBe(0);
    expect(r.liquido).toBe(3631.4);
    expect(verba(r, "FGTS")).toBe(320);
  });
  it("traz fontes e aviso legal", () => {
    expect(r.fontes.some((f) => f.local.startsWith("Art. 130"))).toBe(true);
    expect(r.avisoLegal).toMatch(/Ferramenta educativa/);
  });
});

describe("Caso 2: doméstica, R$ 2.000, 10 faltas (24 dias), vende 8 dias, mar/2026", () => {
  // Diária 2000/30 = 66,6667. Gozo 24 − 8 = 16 dias.
  // Férias 16 × 66,6667 = 1.066,67; 1/3 = 355,56; abono 8 dias = 533,33; 1/3 abono = 177,78
  // Base INSS = 1.066,67 + 355,56 = 1.422,23 × 7,5% = 106,67 (abono fora da base)
  // IRRF: base abaixo da faixa isenta → 0
  // Proventos 2.133,34 − 106,67 = 2.026,67   |   FGTS 8% × 1.422,23 = 113,78
  const r = calcularFerias({
    vinculo: "domestico",
    salario: { tipo: "mensal", valor: 2000 },
    faltasInjustificadas: 10,
    diasAbono: 8,
    dataInicio: "2026-03-10",
  });
  it("valores", () => {
    expect(verba(r, "Férias (16 dias)")).toBe(1066.67);
    expect(verba(r, "1/3 de férias")).toBe(355.56);
    expect(verba(r, "Abono")).toBe(533.33);
    expect(verba(r, "1/3 do abono")).toBe(177.78);
    expect(verba(r, "INSS")).toBe(106.67);
    expect(verba(r, "IRRF")).toBe(0);
    expect(r.totalProventos).toBe(2133.34);
    expect(r.liquido).toBe(2026.67);
    expect(verba(r, "FGTS")).toBe(113.78);
  });
  it("cita a LC 150", () => {
    expect(r.fontes.some((f) => f.documento === "LC 150/2015")).toBe(true);
  });
});

describe("Caso 3: horista R$ 25 × 220h + média HE R$ 500, vende 10 dias, 1 dependente, set/2026", () => {
  // Remuneração 5.500 + 500 = 6.000; diária 200
  // Férias 20 dias = 4.000,00; 1/3 = 1.333,33; abono 10 dias = 2.000,00; 1/3 abono = 666,67
  // Base 5.333,33. INSS: 121,575 + 115,3656 + 174,1716 + (5333,33 − 4354,27) × 14% = 548,1806 → 548,18
  // IRRF legal: 5333,33 − 548,18 − 189,59 = 4595,56 × 22,5% − 675,49 = 358,51
  //      simplificado: 4726,13 × 27,5% − 908,73 = 390,96 → vale o legal 358,51
  // Redução: 978,62 − 0,133145 × 5333,33 = 268,51 → IRRF 90,00
  // Líquido: 8.000,00 − 548,18 − 90,00 = 7.361,82
  const r = calcularFerias({
    vinculo: "clt",
    salario: { tipo: "hora", valorHora: 25, horasMensais: 220 },
    mediaVariaveis: 500,
    diasAbono: 10,
    dependentes: 1,
    dataInicio: "2026-09-01",
  });
  it("valores", () => {
    expect(verba(r, "Férias (20 dias)")).toBe(4000);
    expect(verba(r, "1/3 de férias")).toBe(1333.33);
    expect(verba(r, "Abono")).toBe(2000);
    expect(verba(r, "1/3 do abono")).toBe(666.67);
    expect(verba(r, "INSS")).toBe(548.18);
    expect(verba(r, "IRRF")).toBe(90);
    expect(r.liquido).toBe(7361.82);
  });
});

describe("Regras de bloqueio", () => {
  it("mais de 32 faltas: sem férias", () => {
    const r = calcularFerias({
      vinculo: "clt",
      salario: { tipo: "mensal", valor: 3000 },
      faltasInjustificadas: 33,
      dataInicio: "2026-07-01",
    });
    expect(r.totalProventos).toBe(0);
    expect(r.avisos.join(" ")).toMatch(/32 faltas/);
  });

  it("abono acima de 1/3: erro", () => {
    expect(() =>
      calcularFerias({ vinculo: "clt", salario: { tipo: "mensal", valor: 3000 }, diasAbono: 11, dataInicio: "2026-07-01" }),
    ).toThrow(/no máximo 1\/3/);
  });

  it("férias em 2027 (sem tabela): não calcula", () => {
    expect(() =>
      calcularFerias({ vinculo: "clt", salario: { tipo: "mensal", valor: 3000 }, dataInicio: "2027-01-05" }),
    ).toThrow(TabelaNaoCadastradaError);
  });

  it("intermitente: orienta usar a calculadora própria", () => {
    expect(() =>
      calcularFerias({ vinculo: "intermitente", salario: { tipo: "hora", valorHora: 10, horasMensais: 80 }, dataInicio: "2026-07-01" }),
    ).toThrow(/452-A/);
  });
});

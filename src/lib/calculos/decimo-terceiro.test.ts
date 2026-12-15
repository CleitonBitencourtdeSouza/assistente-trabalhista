/**
 * Casos de 13º salário conferidos à mão (para o Cleiton validar).
 */
import { describe, expect, it } from "vitest";
import { avosDecimoTerceiro, calcularDecimoTerceiro } from "./decimo-terceiro";

const verba = (r: ReturnType<typeof calcularDecimoTerceiro>, nome: string) =>
  r.verbas.find((v) => v.nome.startsWith(nome))?.valor;

describe("avos do 13º (fração ≥ 15 dias no mês)", () => {
  it("ano inteiro = 12", () => expect(avosDecimoTerceiro("2020-05-10", "2026-12-31", 2026)).toBe(12));
  it("admitido 20/03: março tem 12 dias (não conta) → abr a dez = 9", () =>
    expect(avosDecimoTerceiro("2026-03-20", "2026-12-31", 2026)).toBe(9));
  it("admitido 17/03: março tem 15 dias (conta) → 10", () =>
    expect(avosDecimoTerceiro("2026-03-17", "2026-12-31", 2026)).toBe(10));
  it("saída em 14/08 → jan a jul = 7", () => expect(avosDecimoTerceiro("2020-01-01", "2026-08-14", 2026)).toBe(7));
  it("saída em 15/08 → 8", () => expect(avosDecimoTerceiro("2020-01-01", "2026-08-15", 2026)).toBe(8));
});

describe("Caso 1: R$ 3.000, ano inteiro, sem dependentes", () => {
  // 13º = 3.000,00; 1ª parcela = 1.500,00
  // INSS sobre 3.000 = 248,60 (ver tributos.test)
  // IRRF: legal (3000 − 248,60) × 7,5% − 182,16 = 24,20; simplificado 2.392,80 → isento → 0,00
  // Líquido 2ª parcela = 3.000 − 1.500 − 248,60 = 1.251,40
  const r = calcularDecimoTerceiro({ vinculo: "clt", salario: { tipo: "mensal", valor: 3000 }, admissao: "2020-02-01", ano: 2026 });
  it("valores", () => {
    expect(verba(r, "13º salário (12/12)")).toBe(3000);
    expect(verba(r, "Adiantamento")).toBe(1500);
    expect(verba(r, "INSS")).toBe(248.6);
    expect(verba(r, "IRRF")).toBe(0);
    expect(r.liquido).toBe(1251.4);
    expect(verba(r, "FGTS")).toBe(240);
  });
});

describe("Caso 2: doméstica R$ 2.400, admitida em 20/03/2026", () => {
  // Avos: 9 (abr–dez). 13º = 2400 ÷ 12 × 9 = 1.800,00
  // 1ª parcela (Decreto 10.854 art. 78 § 4º), paga em nov: abr–out = 7 meses → 2400 ÷ 12 × 7 ÷ 2 = 700,00
  // INSS sobre 1.800: 121,575 + (1800 − 1621) × 9% = 16,11 → 137,685 → 137,69
  // IRRF: 0. Líquido = 1.800 − 700 − 137,69 = 962,31
  const r = calcularDecimoTerceiro({ vinculo: "domestico", salario: { tipo: "mensal", valor: 2400 }, admissao: "2026-03-20", ano: 2026 });
  it("valores", () => {
    expect(verba(r, "13º salário (9/12)")).toBe(1800);
    expect(verba(r, "Adiantamento")).toBe(700);
    expect(verba(r, "INSS")).toBe(137.69);
    expect(r.liquido).toBe(962.31);
  });
});

describe("Caso 3: R$ 9.000, 2 dependentes (acima de R$ 7.350: sem redução)", () => {
  // INSS: teto → 988,09
  // IRRF legal: 9000 − 988,09 − 379,18 = 7632,73 × 27,5% − 908,73 = 1.190,27
  //      simplificado: 8392,80 × 27,5% − 908,73 = 1.399,29 → vale o legal
  // Líquido: 9000 − 4500 − 988,09 − 1190,27 = 2.321,64
  const r = calcularDecimoTerceiro({
    vinculo: "clt",
    salario: { tipo: "mensal", valor: 9000 },
    admissao: "2015-01-01",
    ano: 2026,
    dependentes: 2,
  });
  it("valores", () => {
    expect(verba(r, "INSS")).toBe(988.09);
    expect(verba(r, "IRRF")).toBe(1190.27);
    expect(r.liquido).toBe(2321.64);
  });
});

describe("Regras de bloqueio", () => {
  it("13º de 2027 (sem tabela): não calcula", () => {
    expect(() =>
      calcularDecimoTerceiro({ vinculo: "clt", salario: { tipo: "mensal", valor: 3000 }, admissao: "2020-01-01", ano: 2027 }),
    ).toThrow(/não há tabela/i);
  });
});

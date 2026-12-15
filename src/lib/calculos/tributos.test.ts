/**
 * Casos conferidos à mão. Tabelas: INSS 2026 (Portaria MPS/MF 13/2026),
 * IRRF (Lei 11.482, art. 1º, XII) + redução da Lei 15.270/2025.
 */
import { describe, expect, it } from "vitest";
import { calcularFgts, calcularInss, calcularIrrf } from "./tributos";
import { TabelaNaoCadastradaError } from "@/lib/tabelas";

describe("INSS 2026", () => {
  it("salário mínimo: 1.621,00 × 7,5% = 121,58", () => {
    // 1621 × 0,075 = 121,575 → 121,58
    expect(calcularInss(1621, "2026-01").valor).toBe(121.58);
  });

  it("R$ 3.000,00", () => {
    // 121,575 + (2902,84−1621)×9% = 115,3656 + (3000−2902,84)×12% = 11,6592 → 248,60
    expect(calcularInss(3000, "2026-03").valor).toBe(248.6);
  });

  it("R$ 6.000,00", () => {
    // 121,575 + 115,3656 + 174,1716 + (6000−4354,27)×14% = 230,4022 → 641,51
    expect(calcularInss(6000, "2026-06").valor).toBe(641.51);
  });

  it("acima do teto usa o teto: contribuição máxima 988,09", () => {
    // 121,575 + 115,3656 + 174,1716 + 576,9792 = 988,0914
    expect(calcularInss(8475.55, "2026-01").valor).toBe(988.09);
    expect(calcularInss(20000, "2026-01").valor).toBe(988.09);
  });

  it("competência sem tabela: recusa calcular", () => {
    expect(() => calcularInss(3000, "2027-01")).toThrow(TabelaNaoCadastradaError);
    expect(() => calcularInss(3000, "2025-12")).toThrow(/não há tabela de INSS/i);
  });
});

describe("IRRF 2026", () => {
  it("até R$ 5.000 de rendimento: imposto zerado pela redução", () => {
    // INSS: 121,575 + 115,3656 + 174,1716 + (5000−4354,27)×14% = 90,4022 → 501,51
    // Deduções legais: 5000 − 501,51 = 4498,49 × 22,5% − 675,49 = 336,67
    // Simplificado: 5000 − 607,20 = 4392,80 × 22,5% − 675,49 = 312,89 (menor → vale este)
    // Redução da Lei 15.270: até 312,89 → imposto zero.
    const inss = calcularInss(5000, "2026-01").valor;
    expect(inss).toBe(501.51);
    const r = calcularIrrf({ rendimento: 5000, inss, dependentes: 0, competencia: "2026-01" });
    expect(r.metodo).toBe("simplificado");
    expect(r.valor).toBe(0);
  });

  it("R$ 6.000,00 sem dependentes: 564,85 − redução 179,75 = 385,10", () => {
    // base legal 6000 − 641,51 = 5358,49 × 27,5% − 908,73 = 564,85
    // redução: 978,62 − 0,133145 × 6000 = 179,75
    const r = calcularIrrf({ rendimento: 6000, inss: 641.51, dependentes: 0, competencia: "2026-02" });
    expect(r.metodo).toBe("legal");
    expect(r.valor).toBe(385.1);
  });

  it("R$ 6.000,00 com 2 dependentes", () => {
    // base 6000 − 641,51 − 379,18 = 4979,31 × 27,5% − 908,73 = 460,58 (arred. de 460,5803)
    // redução 179,75 → 280,83
    const r = calcularIrrf({ rendimento: 6000, inss: 641.51, dependentes: 2, competencia: "2026-02" });
    expect(r.valor).toBe(280.83);
  });

  it("acima de R$ 7.350: sem redução", () => {
    // 10000: INSS teto 988,09; base 9011,91 × 27,5% − 908,73 = 1569,55 (1569,5453)
    const r = calcularIrrf({ rendimento: 10000, inss: 988.09, dependentes: 0, competencia: "2026-01" });
    expect(r.valor).toBe(1569.55);
  });

  it("competência sem tabela: recusa calcular", () => {
    expect(() =>
      calcularIrrf({ rendimento: 3000, inss: 0, dependentes: 0, competencia: "2027-02" }),
    ).toThrow(TabelaNaoCadastradaError);
  });
});

describe("FGTS", () => {
  it("8% normal e 2% aprendiz", () => {
    expect(calcularFgts(3000, false).valor).toBe(240);
    expect(calcularFgts(3000, true).valor).toBe(60);
  });
});

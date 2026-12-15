/**
 * Casos de horas extras/DSR e intermitente conferidos à mão.
 */
import { describe, expect, it } from "vitest";
import { calcularHorasExtras } from "./horas-extras";
import { calcularIntermitente } from "./intermitente";

describe("Horas extras: salário R$ 2.200, divisor 220, 10h a 50% + 4h a 100%, 25 dias úteis e 5 domingos/feriados, mai/2026", () => {
  // Hora = 2200 ÷ 220 = 10,00 | 10 × 1,5 × 10 = 150,00 | 10 × 2 × 4 = 80,00 → HE 230,00
  // DSR = 230 ÷ 25 × 5 = 46,00 | Bruto 2.476,00
  // INSS: 121,575 + (2476 − 1621) × 9% = 198,525 → 198,53 | IRRF: base isenta → 0 | FGTS 198,08
  // Líquido 2.476,00 − 198,53 = 2.277,47
  const r = calcularHorasExtras({
    salarioMensal: 2200,
    horasExtras: [{ quantidade: 10, adicional: 0.5 }, { quantidade: 4, adicional: 1 }],
    diasUteis: 25,
    domingosEFeriados: 5,
    competencia: "2026-05",
  });
  const v = (n: string) => r.verbas.find((x) => x.nome.startsWith(n))?.valor;
  it("valores", () => {
    expect(v("Horas extras 50%")).toBe(150);
    expect(v("Horas extras 100%")).toBe(80);
    expect(v("DSR")).toBe(46);
    expect(v("INSS")).toBe(198.53);
    expect(v("IRRF")).toBe(0);
    expect(v("FGTS")).toBe(198.08);
    expect(r.liquido).toBe(2277.47);
  });
  it("adicional abaixo de 50% é recusado", () => {
    expect(() =>
      calcularHorasExtras({ salarioMensal: 2200, horasExtras: [{ quantidade: 1, adicional: 0.3 }], diasUteis: 25, domingosEFeriados: 5, competencia: "2026-05" }),
    ).toThrow();
  });
});

describe("Intermitente: R$ 10/h, 40h em 5 dias, 1 descanso, pago em 05/2026", () => {
  // Remuneração 400,00 | DSR 400 ÷ 5 × 1 = 80,00 | base 480,00
  // Férias 480 ÷ 12 = 40,00 | 1/3 = 13,33 | 13º = 40,00
  // INSS mensal: (480 + 40 + 13,33) × 7,5% = 533,33 × 7,5% = 39,99975 → 40,00 | INSS 13º: 3,00 → total 43,00
  // IRRF 0 | FGTS (533,33 + 40) × 8% = 45,87
  // Proventos 573,33 − 43,00 = 530,33
  const r = calcularIntermitente({ valorHora: 10, horasTrabalhadas: 40, diasTrabalhados: 5, diasDescanso: 1, dataPagamento: "2026-05-31" });
  const v = (n: string) => r.verbas.find((x) => x.nome.startsWith(n))?.valor;
  it("valores", () => {
    expect(v("Remuneração")).toBe(400);
    expect(v("DSR")).toBe(80);
    expect(v("Férias proporcionais")).toBe(40);
    expect(v("1/3 de férias")).toBe(13.33);
    expect(v("13º")).toBe(40);
    expect(v("INSS")).toBe(43);
    expect(v("FGTS")).toBe(45.87);
    expect(r.liquido).toBe(530.33);
  });
  it("hora abaixo do salário mínimo horário (R$ 7,37) é recusada", () => {
    expect(() =>
      calcularIntermitente({ valorHora: 7, horasTrabalhadas: 40, diasTrabalhados: 5, diasDescanso: 1, dataPagamento: "2026-05-31" }),
    ).toThrow(/salário mínimo horário/);
  });
});

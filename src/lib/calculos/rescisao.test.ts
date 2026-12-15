/**
 * Casos de rescisão conferidos à mão (para o Cleiton validar).
 */
import { describe, expect, it } from "vitest";
import { avosFerias, calcularRescisao, diasAvisoPrevio } from "./rescisao";

const verba = (r: ReturnType<typeof calcularRescisao>, nome: string) =>
  r.verbas.find((v) => v.nome.startsWith(nome))?.valor;

describe("regras auxiliares", () => {
  it("aviso prévio: 30 + 3 por ano completo, até 90 (Lei 12.506)", () => {
    expect(diasAvisoPrevio("2026-01-10", "2026-11-30")).toBe(30);
    expect(diasAvisoPrevio("2025-06-01", "2026-06-01")).toBe(33); // completou 1 ano
    expect(diasAvisoPrevio("2023-03-01", "2026-06-15")).toBe(39);
    expect(diasAvisoPrevio("1990-01-01", "2026-06-15")).toBe(90);
  });
  it("avos de férias: fração > 14 dias conta", () => {
    expect(avosFerias("2026-03-01", "2026-07-14")).toBe(4); // 14 dias em julho: não conta
    expect(avosFerias("2026-03-01", "2026-07-15")).toBe(5); // 15 dias: conta
    expect(avosFerias("2026-01-10", "2026-02-09")).toBe(1);
  });
});

describe("R1: sem justa causa, R$ 3.000, admitido 01/03/2023, saída 15/06/2026, aviso indenizado, saldo FGTS R$ 8.000", () => {
  // Aviso: 3 anos completos → 39 dias → 3000 ÷ 30 × 39 = 3.900,00; projeção 15/06 + 39 = 24/07/2026
  // Saldo: 15 dias = 1.500,00
  // 13º: jan–jun + jul (24 dias) = 7/12 → 1.750,00
  // Férias proporcionais: período desde 01/03/2026 até 24/07 → 4 meses + 24 dias = 5/12 → 1.250,00; 1/3 = 416,67
  // INSS saldo: 1500 × 7,5% = 112,50 | INSS 13º: 121,575 + (1750 − 1621) × 9% = 133,185 → 133,19 | IRRF: 0
  // FGTS: (1500 + 3900 + 1750) × 8% = 572,00 | multa 40% × (8000 + 572) = 3.428,80
  // Proventos 8.816,67 − descontos 245,69 = 8.570,98
  const r = calcularRescisao({
    vinculo: "clt",
    tipo: "sem_justa_causa",
    salario: { tipo: "mensal", valor: 3000 },
    admissao: "2023-03-01",
    desligamento: "2026-06-15",
    saldoFgts: 8000,
  });
  it("valores", () => {
    expect(verba(r, "Saldo de salário")).toBe(1500);
    expect(verba(r, "Aviso prévio indenizado (39 dias")).toBe(3900);
    expect(verba(r, "13º salário proporcional (7/12)")).toBe(1750);
    expect(verba(r, "Férias proporcionais (5/12)")).toBe(1250);
    expect(verba(r, "1/3 de férias proporcionais")).toBe(416.67);
    expect(verba(r, "INSS sobre saldo")).toBe(112.5);
    expect(verba(r, "INSS sobre 13º")).toBe(133.19);
    expect(verba(r, "FGTS sobre verbas")).toBe(572);
    expect(verba(r, "Multa de 40%")).toBe(3428.8);
    expect(r.totalProventos).toBe(8816.67);
    expect(r.liquido).toBe(8570.98);
  });
});

describe("R2: pedido de demissão, R$ 2.500, admitido 10/10/2025, saída 30/04/2026, aviso não cumprido", () => {
  // Menos de 12 meses → sem férias proporcionais pelo texto da CLT (com aviso sobre a Súmula 261)
  // Saldo: 30 dias = 2.500,00 | 13º: jan–abr = 4/12 → 833,33 | desconto aviso: 2.500,00
  // INSS saldo: 121,575 + (2500 − 1621) × 9% = 200,685 → 200,69 | INSS 13º: 833,33 × 7,5% = 62,50
  // Proventos 3.333,33 − descontos 2.763,19 = 570,14
  const r = calcularRescisao({
    vinculo: "clt",
    tipo: "pedido_demissao",
    aviso: "nao_cumprido",
    salario: { tipo: "mensal", valor: 2500 },
    admissao: "2025-10-10",
    desligamento: "2026-04-30",
  });
  it("valores", () => {
    expect(verba(r, "Saldo de salário (30 dias)")).toBe(2500);
    expect(verba(r, "13º salário proporcional (4/12)")).toBe(833.33);
    expect(verba(r, "Férias proporcionais")).toBeUndefined();
    expect(verba(r, "Aviso prévio não cumprido")).toBe(2500);
    expect(verba(r, "INSS sobre saldo")).toBe(200.69);
    expect(verba(r, "INSS sobre 13º")).toBe(62.5);
    expect(r.liquido).toBe(570.14);
    expect(verba(r, "Multa")).toBeUndefined();
  });
  it("avisa sobre a Súmula 261", () => expect(r.avisos.join(" ")).toMatch(/Súmula 261/));
});

describe("R3: justa causa, R$ 4.000, saída 20/05/2026, 30 dias de férias vencidas", () => {
  // Saldo 20 dias = 2.666,67 | Férias vencidas 4.000,00 + 1/3 1.333,33 | sem 13º e sem proporcionais
  // INSS saldo: 121,575 + (2666,67 − 1621) × 9% = 215,6853 → 215,69
  // IRRF saldo: legal (2666,67 − 215,69) × 7,5% − 182,16 = 1,66; simplificado isento → 0
  // Proventos 8.000,00 − 215,69 = 7.784,31
  const r = calcularRescisao({
    vinculo: "clt",
    tipo: "justa_causa",
    salario: { tipo: "mensal", valor: 4000 },
    admissao: "2022-01-10",
    desligamento: "2026-05-20",
    diasFeriasVencidas: 30,
  });
  it("valores", () => {
    expect(verba(r, "Saldo de salário (20 dias)")).toBe(2666.67);
    expect(verba(r, "Férias vencidas")).toBe(4000);
    expect(verba(r, "1/3 de férias vencidas")).toBe(1333.33);
    expect(verba(r, "13º")).toBeUndefined();
    expect(verba(r, "Férias proporcionais")).toBeUndefined();
    expect(verba(r, "Aviso prévio")).toBeUndefined();
    expect(verba(r, "INSS sobre saldo")).toBe(215.69);
    expect(verba(r, "IRRF sobre saldo")).toBe(0);
    expect(r.liquido).toBe(7784.31);
  });
});

describe("R4: acordo (484-A), R$ 5.000, admitido 01/08/2021, saída 31/08/2026, saldo FGTS R$ 20.000, 1 dependente", () => {
  // 5 anos → aviso 45 dias; metade: 5000 ÷ 30 × 45 ÷ 2 = 3.750,00; projeção 31/08 + 45 = 15/10/2026
  // Saldo 30 dias = 5.000,00 | 13º: jan–set + out (15 dias) = 10/12 → 4.166,67
  // Férias prop.: desde 01/08/2026 até 15/10 → 2 meses + 15 dias = 3/12 → 1.250,00; 1/3 = 416,67
  // INSS saldo 5.000 = 501,51 | IRRF saldo: legal 294,01, redução (até R$ 5.000) zera → 0
  // INSS 13º: 121,575 + 115,3656 + (4166,67 − 2902,84) × 12% = 388,60 | IRRF 13º: 0 (redução)
  // FGTS: (5000 + 3750 + 4166,67) × 8% = 1.033,33 | multa 20% × (20000 + 1033,33) = 4.206,67
  // Proventos 14.583,34 − 890,11 = 13.693,23
  const r = calcularRescisao({
    vinculo: "clt",
    tipo: "acordo",
    salario: { tipo: "mensal", valor: 5000 },
    admissao: "2021-08-01",
    desligamento: "2026-08-31",
    saldoFgts: 20000,
    dependentes: 1,
  });
  it("valores", () => {
    expect(verba(r, "Aviso prévio indenizado (45 dias, metade)")).toBe(3750);
    expect(verba(r, "13º salário proporcional (10/12)")).toBe(4166.67);
    expect(verba(r, "Férias proporcionais (3/12)")).toBe(1250);
    expect(verba(r, "INSS sobre saldo")).toBe(501.51);
    expect(verba(r, "IRRF sobre saldo")).toBe(0);
    expect(verba(r, "INSS sobre 13º")).toBe(388.6);
    expect(verba(r, "IRRF sobre 13º")).toBe(0);
    expect(verba(r, "Multa de 20%")).toBe(4206.67);
    expect(r.liquido).toBe(13693.23);
  });
});

describe("R5: doméstica sem justa causa, R$ 1.800, admitida 01/02/2024, saída 10/02/2026", () => {
  // 2 anos → aviso 36 dias = 2.160,00; projeção 10/02 + 36 = 18/03/2026
  // Saldo 10 dias = 600,00 | 13º: jan, fev, mar (18 dias) = 3/12 → 450,00
  // Férias prop.: desde 01/02/2026 até 18/03 → 1 mês + 18 dias = 2/12 → 300,00; 1/3 = 100,00
  // INSS: 600 × 7,5% = 45,00; 450 × 7,5% = 33,75 | Sem multa de 40% (LC 150 art. 22)
  // Proventos 3.610,00 − 78,75 = 3.531,25
  const r = calcularRescisao({
    vinculo: "domestico",
    tipo: "sem_justa_causa",
    salario: { tipo: "mensal", valor: 1800 },
    admissao: "2024-02-01",
    desligamento: "2026-02-10",
    saldoFgts: 5000,
  });
  it("valores", () => {
    expect(verba(r, "Aviso prévio indenizado (36 dias")).toBe(2160);
    expect(verba(r, "13º salário proporcional (3/12)")).toBe(450);
    expect(verba(r, "Férias proporcionais (2/12)")).toBe(300);
    expect(verba(r, "Multa")).toBeUndefined();
    expect(r.liquido).toBe(3531.25);
  });
  it("explica os 3,2%", () => expect(r.memoria.map((p) => p.descricao).join(" ")).toMatch(/3,2%/));
});

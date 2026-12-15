import { describe, expect, it } from "vitest";
import { analisarFaltas } from "./faltas";

describe("análise de faltas (13º e férias)", () => {
  it("16 faltas em fevereiro/2027 (28 dias): perde 1/12 do 13º; férias caem para 18 dias", () => {
    const r = analisarFaltas({ competencia: "2027-02", faltasNoMes: 16 });
    expect(r.decimoTerceiro.diasNoMes).toBe(28);
    expect(r.decimoTerceiro.diasSemFalta).toBe(12);
    expect(r.decimoTerceiro.mesConta).toBe(false);
    expect(r.ferias.diasDeFerias).toBe(18);
    expect(r.ferias.perdeDireito).toBe(false);
  });

  it("16 faltas em março (31 dias): sobram 15 dias, o mês conta", () => {
    const r = analisarFaltas({ competencia: "2027-03", faltasNoMes: 16 });
    expect(r.decimoTerceiro.diasSemFalta).toBe(15);
    expect(r.decimoTerceiro.mesConta).toBe(true);
  });

  it("fevereiro bissexto tem 29 dias", () => {
    expect(analisarFaltas({ competencia: "2028-02", faltasNoMes: 0 }).decimoTerceiro.diasNoMes).toBe(29);
  });

  it("usa o total do período aquisitivo quando informado", () => {
    expect(analisarFaltas({ competencia: "2027-02", faltasNoMes: 16, faltasNoPeriodoAquisitivo: 20 }).ferias.diasDeFerias).toBe(18);
    expect(analisarFaltas({ competencia: "2027-02", faltasNoMes: 16, faltasNoPeriodoAquisitivo: 24 }).ferias.diasDeFerias).toBe(12);
    const perde = analisarFaltas({ competencia: "2027-02", faltasNoMes: 16, faltasNoPeriodoAquisitivo: 33 });
    expect(perde.ferias.perdeDireito).toBe(true);
  });

  it("total do período menor que as faltas do mês: vale o maior", () => {
    expect(analisarFaltas({ competencia: "2027-02", faltasNoMes: 16, faltasNoPeriodoAquisitivo: 3 }).ferias.faltasConsideradas).toBe(16);
  });

  it("até 5 faltas: férias de 30 dias", () => {
    expect(analisarFaltas({ competencia: "2027-05", faltasNoMes: 5 }).ferias.diasDeFerias).toBe(30);
  });

  it("recusa mais faltas que dias no mês", () => {
    expect(() => analisarFaltas({ competencia: "2027-02", faltasNoMes: 29 })).toThrow(/28 dias/);
  });
});

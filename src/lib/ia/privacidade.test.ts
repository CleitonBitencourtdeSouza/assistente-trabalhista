import { describe, expect, it } from "vitest";
import { removerDadosPessoais } from "./privacidade";

describe("remoção de dados pessoais (LGPD)", () => {
  it("remove CPF, e-mail e telefone", () => {
    const r = removerDadosPessoais("meu cpf 123.456.789-09, email a.b@x.com.br, fone (11) 98765-4321");
    expect(r.removeu).toBe(true);
    expect(r.texto).not.toMatch(/123\.456|a\.b@|98765/);
  });
  it("não mexe em valores e datas", () => {
    const t = "salário de R$ 3.000,00, admitido em 01/03/2023, 10 dias de abono";
    expect(removerDadosPessoais(t)).toEqual({ texto: t, removeu: false });
  });
});

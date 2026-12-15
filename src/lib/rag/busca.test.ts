/**
 * A busca precisa achar o artigo certo para perguntas comuns.
 */
import { describe, expect, it } from "vitest";
import { buscar } from "./busca";

const top = (consulta: string, n = 3, opcoes = {}) =>
  buscar(consulta, { limite: n, ...opcoes }).map((t) => `${t.fonteId} ${t.local}`);

describe("busca nas fontes oficiais", () => {
  it("pedido direto de artigo", () => {
    expect(top("art. 130 da CLT", 1)[0]).toBe("clt Art. 130");
    expect(top("artigo 484-A CLT", 1)[0]).toBe("clt Art. 484-A");
    expect(top("art. 17 da LC 150", 1)[0]).toMatch(/^lc150 Art\. 17/);
  });

  it("vender férias → abono pecuniário (art. 143)", () => {
    expect(top("posso vender 10 dias das minhas férias?", 5)).toContain("clt Art. 143");
  });

  it("férias da empregada doméstica → LC 150 art. 17", () => {
    expect(top("quantos dias de férias tem a empregada doméstica", 5)).toContain("lc150 Art. 17");
  });

  it("estágio não gera vínculo → Lei 11.788 art. 3º", () => {
    expect(top("estagiário tem vínculo de emprego?", 5).some((x) => x.startsWith("l11788 Art. 3º"))).toBe(true);
  });

  it("aviso prévio proporcional → Lei 12.506", () => {
    expect(top("aviso prévio proporcional ao tempo de serviço", 5).some((x) => x.startsWith("l12506"))).toBe(true);
  });

  it("filtro por documento (eSocial)", () => {
    const r = buscar("evento de desligamento S-2299", { documento: "esocial", limite: 3 });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((t) => t.fonteId === "mos")).toBe(true);
  });

  it("consulta vazia ou só stopwords não retorna nada", () => {
    expect(buscar("o que é de")).toEqual([]);
  });
});

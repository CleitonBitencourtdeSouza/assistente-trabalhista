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

  it("escala 5x2 / fim da 6x1 → EC 141/2026", () => {
    expect(top("quando a escala 5x2 entra em vigor", 5).some((x) => x.startsWith("ec141"))).toBe(true);
    expect(top("fim da escala 6x1", 5).some((x) => x.startsWith("ec141"))).toBe(true);
  });

  it("divisor do salário-hora com 40 horas → Decreto 13.173 e Portaria MTE 2.041", () => {
    const r = top("divisor salário-hora 40 horas", 5);
    expect(r).toContain("d13173 Art. 5º");
    expect(r).toContain("pmte2041 Art. 10");
  });

  it("artigo de portaria citado → Portaria MTE 2.041", () => {
    expect(top("art. 11 portaria 2041", 3).some((x) => x.startsWith("pmte2041 Art. 11"))).toBe(true);
  });

  it("DSR do avulso traz só a redação vigente (Portaria MTE 2.184)", () => {
    const r = buscar("repouso semanal trabalhadores avulsos", { documento: "mte", limite: 5 });
    const art11 = r.find((t) => t.texto.includes("avulsos"));
    expect(art11?.texto).toContain("19,05%");
    expect(art11?.texto).toContain("Portaria MTE nº 2184");
    expect(art11?.texto).not.toContain("acréscimo de um sexto");
  });

  it("filtro por documento (portarias do MTE)", () => {
    const r = buscar("telefonistas regime especial", { documento: "mte", limite: 3 });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((t) => t.fonteId.startsWith("pmte"))).toBe(true);
  });

  it("consulta vazia ou só stopwords não retorna nada", () => {
    expect(buscar("o que é de")).toEqual([]);
  });
});

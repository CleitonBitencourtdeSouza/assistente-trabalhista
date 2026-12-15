/**
 * Teste de ponta a ponta da rota do chat com um modelo de IA simulado:
 * a "IA" pede o cálculo de férias, a rota executa a calculadora de verdade e
 * devolve o resultado no stream. Também confere a remoção de CPF (LGPD).
 */
import type { LanguageModelV4StreamPart } from "@ai-sdk/provider";
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";

const uso = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};

const promptsRecebidos: string[] = [];
let chamada = 0;

const modelo = new MockLanguageModelV4({
  doStream: async (opcoes) => {
    promptsRecebidos.push(JSON.stringify(opcoes.prompt));
    chamada++;
    const chunks: LanguageModelV4StreamPart[] =
      chamada === 1
        ? [
            {
              type: "tool-call" as const,
              toolCallId: "c1",
              toolName: "calcularFerias",
              input: JSON.stringify({
                vinculo: "clt",
                salario: { tipo: "mensal", valor: 3000 },
                dataInicio: "2026-07-01",
              }),
            },
            { type: "finish" as const, finishReason: { unified: "tool-calls" as const, raw: undefined }, usage: uso },
          ]
        : [
            { type: "text-start" as const, id: "t" },
            { type: "text-delta" as const, id: "t", delta: "Pronto." },
            { type: "text-end" as const, id: "t" },
            { type: "finish" as const, finishReason: { unified: "stop" as const, raw: undefined }, usage: uso },
          ];
    return { stream: simulateReadableStream({ chunks }) };
  },
});

vi.mock("@/lib/ia/provedor", () => ({
  modeloDeIA: () => modelo,
  ConfiguracaoError: class extends Error {},
}));

describe("POST /api/chat", () => {
  it("executa a calculadora pedida pela IA e remove o CPF antes de enviar", async () => {
    const { POST } = await import("./route");
    const req = new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.1" },
      body: JSON.stringify({
        messages: [
          { id: "1", role: "user", parts: [{ type: "text", text: "Férias de R$ 3.000, meu CPF é 123.456.789-09" }] },
        ],
      }),
    });
    const resp = await POST(req);
    expect(resp.status).toBe(200);
    const corpo = await resp.text();

    expect(corpo).toContain('"liquido":3631.4'); // mesmo valor do teste da calculadora
    expect(corpo).toContain("Ferramenta educativa");
    expect(corpo).toContain("Pronto.");
    expect(promptsRecebidos[0]).toContain("[CPF removido]");
    expect(promptsRecebidos[0]).not.toContain("123.456.789-09");
  });
});

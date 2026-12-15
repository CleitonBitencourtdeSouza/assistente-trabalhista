/**
 * Provedor de IA configurável pelo .env (nenhuma chave no código).
 *
 *   AI_PROVIDER=google (padrão) | groq
 *   AI_MODEL=<id do modelo>      (opcional)
 *   GOOGLE_GENERATIVE_AI_API_KEY / GROQ_API_KEY
 */
import { google } from "@ai-sdk/google";
import { groq } from "@ai-sdk/groq";

const PADRAO = {
  google: "gemini-3.5-flash-lite",
  groq: "openai/gpt-oss-120b",
} as const;

export function modeloDeIA() {
  const provedor = (process.env.AI_PROVIDER ?? "google").toLowerCase();
  if (provedor === "groq") {
    if (!process.env.GROQ_API_KEY) throw new ConfiguracaoError("GROQ_API_KEY");
    return groq(process.env.AI_MODEL || PADRAO.groq);
  }
  if (provedor !== "google") throw new Error(`AI_PROVIDER desconhecido: ${provedor} (use google ou groq)`);
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) throw new ConfiguracaoError("GOOGLE_GENERATIVE_AI_API_KEY");
  return google(process.env.AI_MODEL || PADRAO.google);
}

export class ConfiguracaoError extends Error {
  constructor(variavel: string) {
    super(`A variável ${variavel} não está configurada no .env.local.`);
    this.name = "ConfiguracaoError";
  }
}

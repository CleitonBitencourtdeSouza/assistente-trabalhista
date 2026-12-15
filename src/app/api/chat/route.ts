/**
 * Rota do chat: recebe as mensagens, aplica o limite de uso, remove dados
 * pessoais e conversa com a IA, que pode chamar as ferramentas
 * (busca nas fontes, roteiros de entrevista e calculadoras).
 */
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { ferramentas } from "@/lib/ia/ferramentas";
import { removerDadosPessoais } from "@/lib/ia/privacidade";
import { instrucoesDoSistema } from "@/lib/ia/prompt";
import { ConfiguracaoError, modeloDeIA } from "@/lib/ia/provedor";
import { verificarLimite } from "@/lib/limite-uso";

export const maxDuration = 60;

const MAX_MENSAGENS = 40;
const MAX_CARACTERES = 2000;

function ipDe(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

function respostaDeErro(status: number, mensagem: string) {
  return Response.json({ erro: mensagem }, { status });
}

export async function POST(req: Request) {
  const limite = await verificarLimite(ipDe(req));
  if (!limite.permitido) {
    const minutos = Math.ceil((limite.tenteEmSegundos ?? 60) / 60);
    return respostaDeErro(429, `Você atingiu o limite de mensagens deste chat gratuito. Tente de novo em cerca de ${minutos} minuto(s).`);
  }

  let messages: UIMessage[];
  try {
    ({ messages } = await req.json());
    if (!Array.isArray(messages) || messages.length === 0) throw new Error();
  } catch {
    return respostaDeErro(400, "Requisição inválida.");
  }

  // Só o histórico recente vai para a IA, e sem dados pessoais.
  const recentes = messages.slice(-MAX_MENSAGENS).map((m) =>
    m.role !== "user"
      ? m
      : {
          ...m,
          parts: m.parts.map((p) =>
            p.type === "text" ? { ...p, text: removerDadosPessoais(p.text.slice(0, MAX_CARACTERES)).texto } : p,
          ),
        },
  );

  let modelo;
  try {
    modelo = modeloDeIA();
  } catch (e) {
    const msg = e instanceof ConfiguracaoError ? e.message : "Provedor de IA mal configurado.";
    return respostaDeErro(500, msg);
  }

  const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const result = streamText({
    model: modelo,
    instructions: instrucoesDoSistema(hoje),
    messages: await convertToModelMessages(recentes),
    tools: ferramentas,
    stopWhen: isStepCount(8),
    temperature: 0.2,
    maxRetries: 4, // o plano gratuito às vezes responde 503 (alta demanda)
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      onError: (erro) => {
        console.error("[chat]", erro);
        const texto = String((erro as Error)?.message ?? erro);
        if (/high demand|unavailable|overloaded|503/i.test(texto)) {
          return "A IA gratuita está sobrecarregada neste momento (instabilidade do provedor). Clique em Tentar de novo em alguns segundos.";
        }
        if (/quota|rate|429|exhausted/i.test(texto)) {
          return "O limite gratuito da IA foi atingido por agora. Tente de novo mais tarde.";
        }
        return "Tive um problema para responder. Tente de novo em instantes.";
      },
    }),
  });
}

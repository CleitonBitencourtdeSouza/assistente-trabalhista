/**
 * Limite de uso por IP, para não estourar o plano gratuito da IA.
 *
 * Em produção usa o Upstash Redis (plano gratuito), que é compartilhado entre
 * todas as instâncias da Vercel. Sem as variáveis do Upstash (ex.: no seu
 * computador), usa um contador em memória.
 */
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const POR_HORA = Number(process.env.LIMITE_MENSAGENS_POR_HORA ?? 20);
const POR_DIA = Number(process.env.LIMITE_MENSAGENS_POR_DIA ?? 60);

export type Verificacao = { permitido: boolean; tenteEmSegundos?: number };

let limitadores: { hora: Ratelimit; dia: Ratelimit } | null = null;

function upstash() {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) return null;
  if (!limitadores) {
    const redis = Redis.fromEnv();
    limitadores = {
      hora: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(POR_HORA, "1 h"), prefix: "chat:h" }),
      dia: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(POR_DIA, "1 d"), prefix: "chat:d" }),
    };
  }
  return limitadores;
}

// Fallback em memória (uma janela fixa por hora e por dia).
const memoria = new Map<string, number[]>();

function verificarEmMemoria(ip: string): Verificacao {
  const agora = Date.now();
  const lista = (memoria.get(ip) ?? []).filter((t) => agora - t < 86_400_000);
  const ultimaHora = lista.filter((t) => agora - t < 3_600_000);
  if (ultimaHora.length >= POR_HORA) {
    return { permitido: false, tenteEmSegundos: Math.ceil((ultimaHora[0] + 3_600_000 - agora) / 1000) };
  }
  if (lista.length >= POR_DIA) {
    return { permitido: false, tenteEmSegundos: Math.ceil((lista[0] + 86_400_000 - agora) / 1000) };
  }
  lista.push(agora);
  memoria.set(ip, lista);
  return { permitido: true };
}

export async function verificarLimite(ip: string): Promise<Verificacao> {
  const l = upstash();
  if (!l) return verificarEmMemoria(ip);
  const [h, d] = await Promise.all([l.hora.limit(ip), l.dia.limit(ip)]);
  const bloqueio = [h, d].find((r) => !r.success);
  if (!bloqueio) return { permitido: true };
  return { permitido: false, tenteEmSegundos: Math.max(1, Math.ceil((bloqueio.reset - Date.now()) / 1000)) };
}

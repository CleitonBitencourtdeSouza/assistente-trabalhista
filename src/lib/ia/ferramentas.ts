/**
 * Ferramentas que a IA pode chamar. A IA só COLETA dados e chama estas
 * funções; quem calcula é o código TypeScript testado (cláusula pétrea 3).
 */
import { tool } from "ai";
import { z, ZodError } from "zod";
import { buscar } from "@/lib/rag/busca";
import { TabelaNaoCadastradaError } from "@/lib/tabelas";
import { calcularDecimoTerceiro, entradaDecimoTerceiroSchema } from "@/lib/calculos/decimo-terceiro";
import { calcularFerias, entradaFeriasSchema } from "@/lib/calculos/ferias";
import { calcularHorasExtras, entradaHorasExtrasSchema } from "@/lib/calculos/horas-extras";
import { calcularIntermitente, entradaIntermitenteSchema } from "@/lib/calculos/intermitente";
import { calcularRescisao, entradaRescisaoSchema } from "@/lib/calculos/rescisao";
import { analisarFaltas, entradaFaltasSchema } from "@/lib/calculos/faltas";
import type { Resultado } from "@/lib/calculos/base";
import canaisJson from "@/config/canais-oficiais.json";
import { CALCULOS, ROTEIROS } from "./entrevistas";

const DOCUMENTOS = ["clt", "domestico", "constituicao", "fgts", "inss", "irrf", "13", "esocial", "jornada", "mte"] as const;

export type SaidaCalculo = { resultado: Resultado } | { erro: string };

/** Executa a calculadora e transforma erros em mensagens seguras e claras. */
function executar<T, R = Resultado>(calcular: (entrada: T) => R) {
  return async (entrada: T): Promise<{ resultado: R } | { erro: string }> => {
    try {
      return { resultado: calcular(entrada) };
    } catch (e) {
      if (e instanceof TabelaNaoCadastradaError) return { erro: e.message };
      if (e instanceof ZodError) {
        return { erro: "Dados inválidos: " + e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
      }
      if (e instanceof Error && e.message.length < 400) return { erro: e.message };
      return { erro: "Não foi possível calcular com esses dados." };
    }
  };
}

export const ferramentas = {
  buscarFontes: tool({
    description:
      "Busca trechos nas fontes oficiais (CF art. 7º, CLT, LC 150, leis do 13º, FGTS, INSS, IRRF, estágio, temporário, DSR, aviso prévio, Decreto 10.854, Portaria do INSS 2026, Manual do eSocial e as novas regras do fim da escala 6x1: Emenda Constitucional 141/2026, Decreto 13.173/2026 e Portarias MTE 2.041/2026 e 2.141/2026, já com as alterações da Portaria MTE 2.184/2026). Documento 'jornada' = EC 141 + Decreto 13.173 + portarias MTE; 'mte' = só as portarias do MTE. Use antes de responder qualquer dúvida. Use palavras da lei; refaça a busca com outros termos se não achar.",
    inputSchema: z.object({
      consulta: z.string().min(2).describe("Palavras-chave ou artigo, ex.: 'abono pecuniário férias' ou 'art. 484-A CLT'"),
      documento: z
        .preprocess(
          (v) => (typeof v === "string" && DOCUMENTOS.includes(v as never) ? v : undefined),
          z.enum(DOCUMENTOS).optional(),
        )
        .describe("Opcional: restringe a busca a um documento"),
    }),
    execute: async ({ consulta, documento }) => {
      const trechos = buscar(consulta, { documento, limite: 6 });
      if (trechos.length === 0) return { trechos: [], observacao: "Nada encontrado. Tente outros termos." };
      return {
        trechos: trechos.map((t) => ({
          documento: t.documento,
          local: t.local,
          hierarquia: t.nivel,
          texto: t.texto.length > 1500 ? t.texto.slice(0, 1500) + " […]" : t.texto,
          link: t.link,
          conferidoEm: t.baixadoEm,
          ...(t.observacao ? { observacao: t.observacao } : {}),
        })),
      };
    },
  }),

  canaisOficiais: tool({
    description:
      "Devolve links OFICIAIS (Câmara, Senado, Diário Oficial, Ministério do Trabalho, eSocial) para acompanhar um assunto. Use quando a pergunta for sobre proposta, projeto, PEC, notícia ou mudança futura, ou quando buscarFontes não encontrar a resposta.",
    inputSchema: z.object({
      termo: z.string().min(2).max(80).describe("Assunto curto para a busca, ex.: 'escala 6x1'"),
    }),
    execute: async ({ termo }) => ({
      aviso: "Estes são canais oficiais para acompanhar o assunto. Eles não confirmam se ou quando uma mudança vai valer.",
      canais: canaisJson.canais.map((c) => ({
        nome: c.nome,
        paraQue: c.paraQue,
        link: c.url.replace("{termo}", encodeURIComponent(termo)),
      })),
    }),
  }),

  obterRoteiro: tool({
    description: "Devolve o roteiro de perguntas da entrevista guiada para um cálculo. Chame antes de começar a perguntar.",
    inputSchema: z.object({ calculo: z.enum(CALCULOS) }),
    execute: async ({ calculo }) => ROTEIROS[calculo],
  }),

  calcularFerias: tool({
    description: "Calcula férias em gozo (férias, 1/3, abono pecuniário, INSS, IRRF, FGTS).",
    inputSchema: entradaFeriasSchema,
    execute: executar(calcularFerias),
  }),

  calcularDecimoTerceiro: tool({
    description: "Calcula o 13º salário do ano (avos, 1ª e 2ª parcela, INSS, IRRF, FGTS).",
    inputSchema: entradaDecimoTerceiroSchema,
    execute: executar(calcularDecimoTerceiro),
  }),

  calcularRescisao: tool({
    description: "Calcula as verbas de rescisão (saldo, aviso, 13º, férias, multa do FGTS, INSS e IRRF).",
    inputSchema: entradaRescisaoSchema,
    execute: executar(calcularRescisao),
  }),

  calcularHorasExtras: tool({
    description: "Calcula horas extras do mês com reflexo no DSR e os descontos.",
    inputSchema: entradaHorasExtrasSchema,
    execute: executar(calcularHorasExtras),
  }),

  calcularIntermitente: tool({
    description: "Calcula o pagamento de uma convocação de trabalho intermitente.",
    inputSchema: entradaIntermitenteSchema,
    execute: executar(calcularIntermitente),
  }),

  analisarFaltas: tool({
    description:
      "Diz, por regra fixa, o efeito de faltas sem justificativa: se o mês ainda conta para o 13º (15 dias ou mais de trabalho) e quantos dias de férias sobram (CLT art. 130). Use sempre que alguém contar um caso de faltas. Copie as conclusões; não faça a conta por conta própria.",
    inputSchema: entradaFaltasSchema,
    execute: executar(analisarFaltas),
  }),
};

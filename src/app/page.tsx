"use client";

import { useChat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { CartaoResultado } from "@/components/CartaoResultado";
import type { SaidaCalculo } from "@/lib/ia/ferramentas";

const SUGESTOES = [
  "Calcular as férias de uma empregada doméstica",
  "Calcular uma rescisão sem justa causa",
  "Posso vender 10 dias das minhas férias?",
  "Estagiário tem vínculo de emprego?",
  "Qual o prazo para pagar a rescisão?",
  "Calcular o 13º salário",
];

const PASSOS: Record<string, string> = {
  buscarFontes: "Consultando as fontes oficiais",
  canaisOficiais: "Separando links oficiais para acompanhar",
  obterRoteiro: "Preparando as perguntas",
  calcularFerias: "Calculando férias",
  calcularDecimoTerceiro: "Calculando 13º",
  calcularRescisao: "Calculando rescisão",
  calcularHorasExtras: "Calculando horas extras",
  calcularIntermitente: "Calculando convocação",
  analisarFaltas: "Analisando o efeito das faltas",
};

function mensagemDeErro(erro: Error): string {
  try {
    const corpo = JSON.parse(erro.message);
    if (corpo?.erro) return corpo.erro;
  } catch {
    // Erros no meio da resposta chegam como texto simples, já em português.
    if (erro.message && erro.message.length < 300) return erro.message;
  }
  return "Não consegui responder agora. Tente de novo em instantes.";
}

export default function Pagina() {
  const [texto, setTexto] = useState("");
  const { messages, sendMessage, status, error, regenerate, stop } = useChat();
  const fim = useRef<HTMLDivElement>(null);
  const ocupado = status === "submitted" || status === "streaming";

  useEffect(() => {
    fim.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, status]);

  function enviar(mensagem: string) {
    const limpa = mensagem.trim();
    if (!limpa || ocupado) return;
    sendMessage({ text: limpa });
    setTexto("");
  }

  return (
    <div className="mx-auto flex h-dvh max-w-2xl flex-col">
      <header className="shrink-0 border-b border-gray-200 bg-white px-4 py-3">
        <h1 className="text-base font-bold text-marca-800">Assistente Trabalhista</h1>
        <p className="text-xs text-gray-600">eSocial, CLT e cálculos com fontes oficiais. Gratuito e educativo.</p>
      </header>

      <div className="shrink-0 space-y-1 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11px] leading-snug text-amber-900">
        <p>
          <strong>⚖️ Ferramenta educativa.</strong> Confira com um contador ou advogado antes de pagar ou assinar.
        </p>
        <p>
          <strong>🔒 Não digite dados pessoais</strong> (nome, CPF, empresa). A IA gratuita pode usar as conversas para
          treino. Nada fica salvo aqui.
        </p>
      </div>

      <main className="flex-1 overflow-y-auto px-3 py-4">
        {messages.length === 0 && (
          <div className="mx-auto max-w-md pt-4 text-center">
            <p className="text-sm text-gray-700">
              Pergunte sobre direitos trabalhistas ou peça um cálculo. Eu faço as perguntas certas, uma de cada vez, e
              mostro a conta passo a passo com a lei de cada regra.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {SUGESTOES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => enviar(s)}
                  className="rounded-xl border border-marca-100 bg-white px-3 py-2.5 text-left text-sm text-marca-800 shadow-sm hover:bg-marca-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-3">
          {messages.map((m) => (
            <Mensagem
              key={m.id}
              mensagem={m}
              mostrarAcoes={m.id === messages[messages.length - 1]?.id && !ocupado}
              onAcao={enviar}
            />
          ))}
          {status === "submitted" && <p className="animate-pulse px-1 text-xs text-gray-500">Pensando…</p>}
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {mensagemDeErro(error)}{" "}
              <button type="button" onClick={() => regenerate()} className="font-medium underline">
                Tentar de novo
              </button>
            </div>
          )}
        </div>
        <div ref={fim} />
      </main>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          enviar(texto);
        }}
        className="shrink-0 border-t border-gray-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex gap-2">
          <input
            value={texto}
            onChange={(e) => setTexto(e.currentTarget.value)}
            placeholder="Escreva sua dúvida…"
            maxLength={2000}
            aria-label="Mensagem"
            lang="pt-BR"
            spellCheck
            autoComplete="off"
            className="min-w-0 flex-1 rounded-xl border border-gray-300 px-3 py-2.5 text-base outline-none focus:border-marca-600 focus:ring-2 focus:ring-marca-100 sm:text-sm"
          />
          {ocupado ? (
            <button type="button" onClick={() => stop()} className="rounded-xl bg-gray-200 px-4 text-sm font-medium">
              Parar
            </button>
          ) : (
            <button
              type="submit"
              disabled={!texto.trim()}
              className="rounded-xl bg-marca-700 px-4 text-sm font-semibold text-white disabled:opacity-40"
            >
              Enviar
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

// Ofertas de próximo passo mostradas pelo código (não dependem da IA lembrar
// de oferecer): depois de analisar faltas, oferece os cálculos ligados ao caso.
const ACOES_APOS: Record<string, { rotulo: string; texto: string }[]> = {
  analisarFaltas: [
    { rotulo: "Calcular as férias", texto: "Quero calcular as férias desse funcionário, considerando essas faltas." },
    { rotulo: "Calcular o 13º", texto: "Quero calcular o 13º desse funcionário, considerando essas faltas." },
  ],
};

function Mensagem({
  mensagem,
  mostrarAcoes,
  onAcao,
}: {
  mensagem: UIMessage;
  mostrarAcoes: boolean;
  onAcao: (texto: string) => void;
}) {
  const acoes = mostrarAcoes
    ? mensagem.parts.flatMap((p) => {
        const parte = p as { type: string; state?: string };
        return parte.type.startsWith("tool-") && parte.state === "output-available"
          ? (ACOES_APOS[parte.type.slice(5)] ?? [])
          : [];
      })
    : [];
  if (mensagem.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-marca-700 px-3.5 py-2 text-sm text-white">
          {mensagem.parts.map((p, i) => (p.type === "text" ? <span key={i}>{p.text}</span> : null))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[95%] space-y-1">
      {mensagem.parts.map((p, i) => {
        if (p.type === "text") {
          return (
            <div key={i} className="resposta rounded-2xl rounded-bl-sm bg-white px-3.5 py-2 text-sm shadow-sm">
              <ReactMarkdown
                components={{ a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a> }}
              >
                {p.text}
              </ReactMarkdown>
            </div>
          );
        }
        if (p.type.startsWith("tool-")) {
          const nome = p.type.slice(5);
          const parte = p as { state: string; output?: unknown };
          if (nome.startsWith("calcular") && parte.state === "output-available") {
            const saida = parte.output as SaidaCalculo;
            if ("resultado" in saida) return <CartaoResultado key={i} resultado={saida.resultado} />;
            return null; // o erro é explicado pela IA em texto
          }
          if (parte.state === "output-error") return null;
          return (
            <p key={i} className="px-1 text-[11px] text-gray-500">
              {parte.state === "output-available" ? "✓" : "…"} {PASSOS[nome] ?? nome}
            </p>
          );
        }
        return null;
      })}
      {acoes.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {acoes.map((a) => (
            <button
              key={a.rotulo}
              type="button"
              onClick={() => onAcao(a.texto)}
              className="rounded-full border border-marca-100 bg-white px-3 py-1.5 text-xs font-medium text-marca-800 shadow-sm hover:bg-marca-50"
            >
              {a.rotulo}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

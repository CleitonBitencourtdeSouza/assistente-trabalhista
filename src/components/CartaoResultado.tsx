"use client";

/**
 * Mostra o resultado de uma calculadora exatamente como o código calculou.
 * Os números aqui NÃO passam pela IA.
 */
import { useState } from "react";
import type { Resultado } from "@/lib/calculos/base";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function CartaoResultado({ resultado: r }: { resultado: Resultado }) {
  const [abrirMemoria, setAbrirMemoria] = useState(false);
  const proventos = r.verbas.filter((v) => v.tipo === "provento");
  const descontos = r.verbas.filter((v) => v.tipo === "desconto");
  const informativos = r.verbas.filter((v) => v.tipo === "informativo");

  return (
    <section className="my-2 overflow-hidden rounded-xl border border-marca-100 bg-white shadow-sm">
      <header className="bg-marca-800 px-4 py-2.5 text-white">
        <h3 className="text-sm font-semibold">{r.titulo}</h3>
        {r.competencia && (
          <p className="text-xs text-marca-100">
            Tabelas da competência {r.competencia.slice(5)}/{r.competencia.slice(0, 4)}
          </p>
        )}
      </header>

      <div className="px-4 py-3 text-sm">
        <Grupo titulo="Proventos" itens={proventos} />
        {descontos.length > 0 && <Grupo titulo="Descontos" itens={descontos} negativo />}

        <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-gray-300 pt-3">
          <span className="font-semibold">Líquido</span>
          <span className="text-lg font-bold text-marca-700">{brl(r.liquido)}</span>
        </div>

        {informativos.length > 0 && (
          <div className="mt-3 rounded-lg bg-gray-50 p-2.5 text-xs text-gray-600">
            {informativos.map((v) => (
              <div key={v.nome} className="flex justify-between gap-3">
                <span>{v.nome}</span>
                <span className="shrink-0 tabular-nums">{brl(v.valor)}</span>
              </div>
            ))}
          </div>
        )}

        {r.avisos.length > 0 && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
            <p className="mb-1 font-semibold">Pontos de atenção</p>
            <ul className="list-disc space-y-1 pl-4">
              {r.avisos.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        )}

        <button
          type="button"
          onClick={() => setAbrirMemoria((v) => !v)}
          className="mt-3 w-full rounded-lg border border-marca-100 py-2 text-xs font-medium text-marca-700 hover:bg-marca-50"
          aria-expanded={abrirMemoria}
        >
          {abrirMemoria ? "Esconder" : "Ver"} memória de cálculo passo a passo
        </button>

        {abrirMemoria && (
          <ol className="mt-3 space-y-2 text-xs">
            {r.memoria.map((p, i) => (
              <li key={i} className="rounded-lg bg-gray-50 p-2">
                <div className="flex justify-between gap-3">
                  <span className="font-medium">{p.descricao}</span>
                  {p.valor !== undefined && (
                    <span className="shrink-0 tabular-nums font-semibold">
                      {Number.isInteger(p.valor) && p.valor < 100 && !p.conta ? p.valor : brl(p.valor)}
                    </span>
                  )}
                </div>
                {p.conta && <div className="mt-0.5 break-words text-gray-600">{p.conta}</div>}
                {p.fontes && p.fontes.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {p.fontes.map((f) => (
                      <a
                        key={f.documento + f.local}
                        href={f.link}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded bg-marca-50 px-1.5 py-0.5 text-[11px] text-marca-700 underline-offset-2 hover:underline"
                      >
                        {f.documento}, {f.local.split(" (")[0]}
                      </a>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}

        <details className="mt-3 text-xs">
          <summary className="cursor-pointer font-medium text-gray-700">Fontes oficiais ({r.fontes.length})</summary>
          <ul className="mt-2 space-y-1">
            {r.fontes.map((f) => (
              <li key={f.documento + f.local}>
                <a href={f.link} target="_blank" rel="noreferrer" className="text-marca-700 underline underline-offset-2">
                  {f.documento}
                </a>{" "}
                — {f.local}
              </li>
            ))}
          </ul>
        </details>

        <p className="mt-3 rounded-lg bg-red-50 p-2 text-xs font-medium text-red-800">⚖️ {r.avisoLegal}</p>
      </div>
    </section>
  );
}

function Grupo({ titulo, itens, negativo }: { titulo: string; itens: Resultado["verbas"]; negativo?: boolean }) {
  return (
    <div className="mt-1">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">{titulo}</p>
      {itens.map((v) => (
        <div key={v.nome} className="flex justify-between gap-3 py-0.5">
          <span>{v.nome}</span>
          <span className={`shrink-0 tabular-nums ${negativo ? "text-red-700" : ""}`}>
            {negativo ? "− " : ""}
            {brl(v.valor)}
          </span>
        </div>
      ))}
    </div>
  );
}

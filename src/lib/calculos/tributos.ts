/**
 * INSS (segurado empregado), IRRF e FGTS.
 */
import { tabelaInss, tabelaIrrf, formatarCompetencia, type FonteTabela } from "@/lib/tabelas";
import { arred, brl, pct, REF, type Passo, type Ref } from "./base";

const refTabela = (f: FonteTabela): Ref => ({ documento: f.documento, local: f.local, link: f.link });

// ---------------- INSS ----------------

export type ResultadoInss = { base: number; baseLimitada: number; valor: number; passos: Passo[] };

/**
 * Contribuição progressiva: cada alíquota incide só sobre a parte da base que
 * está dentro da sua faixa. Arredondamos uma vez, no total.
 */
export function calcularInss(base: number, competencia: string, rotulo = "INSS"): ResultadoInss {
  const t = tabelaInss(competencia);
  const fonte = refTabela(t.fonte);
  const baseLimitada = Math.min(Math.max(base, 0), t.teto);
  const passos: Passo[] = [];

  if (base > t.teto) {
    passos.push({
      descricao: `${rotulo}: a base ${brl(base)} passa do teto; usamos o teto de ${brl(t.teto)}`,
      fontes: [fonte],
    });
  }

  let anterior = 0;
  let total = 0;
  const partes: string[] = [];
  for (const faixa of t.faixas) {
    if (baseLimitada <= anterior) break;
    const fatia = Math.min(baseLimitada, faixa.ate) - anterior;
    const valorFaixa = fatia * faixa.aliquota;
    total += valorFaixa;
    partes.push(`${brl(arred(fatia))} × ${pct(faixa.aliquota)} = ${brl(arred(valorFaixa))}`);
    anterior = faixa.ate;
  }
  const valor = arred(total);
  passos.push({
    descricao: `${rotulo} progressivo sobre ${brl(baseLimitada)} (tabela de ${formatarCompetencia(t.inicio)})`,
    conta: partes.join(" + ") + ` → total ${brl(valor)}`,
    valor,
    fontes: [fonte],
  });
  return { base, baseLimitada, valor, passos };
}

// ---------------- IRRF ----------------

export type EntradaIrrf = {
  /** Rendimento tributável bruto (ex.: salário, férias + 1/3, 13º). */
  rendimento: number;
  inss: number;
  dependentes: number;
  pensaoAlimenticia?: number;
  competencia: string;
  rotulo?: string;
};

export type ResultadoIrrf = { valor: number; base: number; metodo: "legal" | "simplificado"; passos: Passo[] };

function impostoPelaTabela(base: number, faixas: { ate: number | null; aliquota: number; deduzir: number }[]) {
  const faixa = faixas.find((f) => f.ate === null || base <= f.ate)!;
  return { faixa, imposto: Math.max(0, arred(base * faixa.aliquota - faixa.deduzir)) };
}

/**
 * IRRF mensal:
 *  1. Base pelas deduções legais (INSS + dependentes + pensão) ou pelo desconto
 *     simplificado (Lei 9.250, art. 4º, § 2º) — vale o que for melhor ao trabalhador.
 *  2. Imposto pela tabela progressiva (Lei 11.482, art. 1º, XII).
 *  3. Redução da Lei 15.270/2025 (a partir de jan/2026), calculada sobre o
 *     rendimento tributável bruto e limitada ao imposto.
 */
export function calcularIrrf(e: EntradaIrrf): ResultadoIrrf {
  const t = tabelaIrrf(e.competencia);
  const [fonteTabela, fonteDeducoes, fonteRedutor] = t.fontes.map(refTabela);
  const rotulo = e.rotulo ?? "IRRF";
  const passos: Passo[] = [];

  const deducaoDependentes = arred(e.dependentes * t.deducaoPorDependente);
  const pensao = e.pensaoAlimenticia ?? 0;
  const baseLegal = Math.max(0, arred(e.rendimento - e.inss - deducaoDependentes - pensao));
  const baseSimplificada = Math.max(0, arred(e.rendimento - t.descontoSimplificado));

  const legal = impostoPelaTabela(baseLegal, t.faixas);
  const simplificado = impostoPelaTabela(baseSimplificada, t.faixas);
  const usarSimplificado = simplificado.imposto < legal.imposto;
  const escolhido = usarSimplificado ? simplificado : legal;
  const base = usarSimplificado ? baseSimplificada : baseLegal;

  passos.push({
    descricao: `${rotulo}: base com deduções legais`,
    conta:
      `${brl(e.rendimento)} − INSS ${brl(e.inss)} − ${e.dependentes} dependente(s) × ${brl(t.deducaoPorDependente)}` +
      (pensao ? ` − pensão ${brl(pensao)}` : "") +
      ` = ${brl(baseLegal)} → imposto ${brl(legal.imposto)}`,
    fontes: [fonteDeducoes],
  });
  passos.push({
    descricao: `${rotulo}: base com desconto simplificado`,
    conta: `${brl(e.rendimento)} − ${brl(t.descontoSimplificado)} = ${brl(baseSimplificada)} → imposto ${brl(simplificado.imposto)}`,
    fontes: [fonteDeducoes],
  });
  passos.push({
    descricao: `${rotulo}: usamos ${usarSimplificado ? "o desconto simplificado" : "as deduções legais"} (menor imposto)`,
    conta:
      escolhido.faixa.aliquota === 0
        ? `base ${brl(base)} está na faixa isenta`
        : `${brl(base)} × ${pct(escolhido.faixa.aliquota)} − ${brl(escolhido.faixa.deduzir)} = ${brl(escolhido.imposto)}`,
    valor: escolhido.imposto,
    fontes: [fonteTabela],
  });

  let valor = escolhido.imposto;
  if (t.redutor && valor > 0) {
    const r = t.redutor;
    let reducao = 0;
    let conta = "";
    if (e.rendimento <= r.isencaoAte) {
      reducao = Math.min(r.reducaoMaximaAteIsencao, valor);
      conta = `rendimento ${brl(e.rendimento)} ≤ ${brl(r.isencaoAte)}: redução até ${brl(r.reducaoMaximaAteIsencao)}, limitada ao imposto`;
    } else if (e.rendimento <= r.transicaoAte) {
      const bruta = arred(r.constante - r.fator * e.rendimento);
      reducao = Math.min(Math.max(bruta, 0), valor);
      conta = `${brl(r.constante)} − ${r.fator.toLocaleString("pt-BR")} × ${brl(e.rendimento)} = ${brl(bruta)}`;
    } else {
      conta = `rendimento ${brl(e.rendimento)} > ${brl(r.transicaoAte)}: sem redução`;
    }
    reducao = arred(reducao);
    passos.push({ descricao: `${rotulo}: redução da Lei 15.270/2025`, conta, valor: reducao, fontes: [fonteRedutor] });
    valor = arred(valor - reducao);
  }

  passos.push({ descricao: `${rotulo} a reter`, valor });
  return { valor, base, metodo: usarSimplificado ? "simplificado" : "legal", passos };
}

// ---------------- FGTS ----------------

export function aliquotaFgts(aprendiz: boolean): number {
  return aprendiz ? 0.02 : 0.08;
}

export function calcularFgts(base: number, aprendiz: boolean, rotulo = "FGTS"): { valor: number; passo: Passo } {
  const aliquota = aliquotaFgts(aprendiz);
  const valor = arred(base * aliquota);
  return {
    valor,
    passo: {
      descricao: `${rotulo} (depósito do empregador; não é descontado do trabalhador)`,
      conta: `${brl(base)} × ${pct(aliquota)}${aprendiz ? " (aprendiz)" : ""}`,
      valor,
      fontes: [REF.L8036_15],
    },
  };
}

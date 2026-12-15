/**
 * LGPD: removemos dados pessoais óbvios ANTES de mandar o texto para a IA
 * gratuita (que pode usar conversas para treino). Não guardamos nada.
 */
const PADROES: [RegExp, string][] = [
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[CPF removido]"],
  [/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, "[CNPJ removido]"],
  [/\b\d{3}\.?\d{5}\.?\d{2}-?\d\b/g, "[PIS removido]"],
  [/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[e-mail removido]"],
  [/(?:\+?55\s?)?\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/g, "[telefone removido]"],
];

export function removerDadosPessoais(texto: string): { texto: string; removeu: boolean } {
  let removeu = false;
  let resultado = texto;
  for (const [re, troca] of PADROES) {
    resultado = resultado.replace(re, () => {
      removeu = true;
      return troca;
    });
  }
  return { texto: resultado, removeu };
}

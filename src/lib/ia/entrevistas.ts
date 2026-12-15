/**
 * Roteiros de entrevista guiada, lidos de src/config/entrevistas/*.json.
 * Ficam em arquivos de configuração (e não escondidos no prompt) para que
 * qualquer pessoa possa ler e ajustar as perguntas.
 */
import decimoTerceiro from "@/config/entrevistas/decimo-terceiro.json";
import ferias from "@/config/entrevistas/ferias.json";
import horasExtras from "@/config/entrevistas/horas-extras.json";
import intermitente from "@/config/entrevistas/intermitente.json";
import rescisao from "@/config/entrevistas/rescisao.json";

export type Roteiro = {
  calculo: string;
  titulo: string;
  ferramenta: string;
  introducao: string;
  perguntas: { campo: string; pergunta: string; ajuda?: string; apenasVinculos?: string[]; apenasSe?: string }[];
};

export const ROTEIROS: Record<string, Roteiro> = Object.fromEntries(
  [ferias, decimoTerceiro, rescisao, horasExtras, intermitente].map((r) => [r.calculo, r as Roteiro]),
);

export const CALCULOS = Object.keys(ROTEIROS) as [string, ...string[]];

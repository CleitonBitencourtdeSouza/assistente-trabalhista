import { readFile } from "node:fs/promises";
import { extractText, getDocumentProxy } from "unpdf";

/** Extrai o texto de um PDF, uma string por página. */
export async function pdfParaPaginas(caminho: string): Promise<string[]> {
  const pdf = await getDocumentProxy(new Uint8Array(await readFile(caminho)));
  const { text } = await extractText(pdf, { mergePages: false });
  return text as string[];
}

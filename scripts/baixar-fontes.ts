/**
 * Baixa as fontes oficiais listadas em fontes/fontes.json para fontes/brutos/
 * e registra a data de download em fontes/downloads.json.
 *
 * Uso: npm run fontes:baixar
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

type Fonte = { id: string; nome: string; tipo: "html" | "pdf"; url: string };

const RAIZ = path.resolve(import.meta.dirname, "..");
const PASTA_BRUTOS = path.join(RAIZ, "fontes", "brutos");

async function baixar(fonte: Fonte): Promise<number> {
  const resp = await fetch(fonte.url, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    },
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const bytes = Buffer.from(await resp.arrayBuffer());
  await writeFile(path.join(PASTA_BRUTOS, `${fonte.id}.${fonte.tipo}`), bytes);
  return bytes.byteLength;
}

async function main() {
  const fontes: Fonte[] = JSON.parse(
    await readFile(path.join(RAIZ, "fontes", "fontes.json"), "utf8"),
  );
  await mkdir(PASTA_BRUTOS, { recursive: true });

  const registro: Record<string, { baixadoEm: string; bytes: number }> = {};
  let falhas = 0;
  for (const fonte of fontes) {
    try {
      const bytes = await baixar(fonte);
      registro[fonte.id] = { baixadoEm: new Date().toISOString().slice(0, 10), bytes };
      console.log(`ok    ${fonte.id.padEnd(8)} ${(bytes / 1024).toFixed(0)} KB`);
    } catch (e) {
      falhas++;
      console.error(`FALHA ${fonte.id.padEnd(8)} ${(e as Error).message} ${fonte.url}`);
    }
  }
  await writeFile(
    path.join(RAIZ, "fontes", "downloads.json"),
    JSON.stringify(registro, null, 2) + "\n",
  );
  if (falhas) process.exitCode = 1;
}

main();

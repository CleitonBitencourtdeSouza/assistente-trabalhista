/** Mostra trechos da base. Uso: npx tsx scripts/ver-trecho.ts clt:art142 [regex] */
import trechos from "../src/data/base/trechos.json";
const [prefixo, filtro] = process.argv.slice(2);
for (const t of trechos as { id: string; local: string; texto: string }[]) {
  if (!t.id.startsWith(prefixo + ":")) continue;
  const texto = t.texto.replace(/\s*\((Redação dada|Incluído|Incluída|Vide|Produção|Vigência)[^)]*\)/g, "").replace(/\n/g, " ");
  if (filtro && !new RegExp(filtro, "i").test(texto)) continue;
  console.log(`## ${t.id} ${t.local}\n${texto}\n`);
}

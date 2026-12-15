/**
 * Gera fontes/FONTES.md a partir de fontes/fontes.json e fontes/downloads.json.
 * Uso: npm run fontes:md (também roda junto com npm run fontes:base)
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const RAIZ = path.resolve(import.meta.dirname, "..");
const NIVEL = ["", "1 · Constituição", "2 · Lei", "3 · Decreto", "4 · Portaria", "5 · Manual eSocial"];

async function main() {
  const fontes = JSON.parse(await readFile(path.join(RAIZ, "fontes/fontes.json"), "utf8"));
  const downloads = JSON.parse(await readFile(path.join(RAIZ, "fontes/downloads.json"), "utf8"));
  const trechos: { fonteId: string }[] = JSON.parse(await readFile(path.join(RAIZ, "src/data/base/trechos.json"), "utf8"));
  const contagem = new Map<string, number>();
  for (const t of trechos) contagem.set(t.fonteId, (contagem.get(t.fonteId) ?? 0) + 1);

  const linhas = fontes.map(
    (f: { id: string; nome: string; nivel: number; url: string; somenteArtigos?: string[] }) =>
      `| ${f.nome}${f.somenteArtigos ? ` (só art. ${f.somenteArtigos.join(", ")})` : ""} | ${NIVEL[f.nivel]} | [link](${f.url.replace(/\/@@download\/file$/, "")}) | ${downloads[f.id]?.baixadoEm ?? "—"} | ${contagem.get(f.id) ?? 0} |`,
  );

  const md = `# Fontes oficiais da base de conhecimento

> Arquivo gerado por \`npm run fontes:md\`. Não edite à mão: edite \`fontes/fontes.json\`.

O chat responde **somente** com base nestes documentos. Cada trecho guarda o nome do
documento, o artigo (ou a página, no caso do MOS), o link e a data do download.

| Documento | Hierarquia | Link oficial | Baixado em | Trechos |
|---|---|---|---|---|
${linhas.join("\n")}

**Total:** ${trechos.length} trechos.

## Como os textos foram tratados

- **Texto revogado** aparece riscado no Planalto (\`<strike>\`) e foi **removido**.
- **Texto de Medida Provisória que caducou** (ex.: MP 808/2017) não é riscado pelo Planalto,
  só marcado com "(Vigência encerrada)". Esses parágrafos também foram removidos.
- Quando o Planalto mostra **mais de uma redação do mesmo artigo** sem riscar nenhuma (ex.: CLT
  art. 394-A), todas ficam na base. As extras são marcadas como
  "outra redação exibida no Planalto: confira a vigência no link", e o chat avisa o usuário.
- A **Portaria Interministerial MPS/MF nº 13/2026** é publicada como imagem (PDF escaneado). Os
  artigos usados (2º, 4º e 7º com o Anexo II) foram **transcritos manualmente** em
  \`fontes/transcricoes/pimpsmf13.json\` e conferidos contra o PDF oficial.
- As **Portarias MTE nº 2.041/2026 e 2.141/2026** entram pelo texto compilado/consolidado que o
  MTE publica em gov.br, que já incorpora as alterações da **Portaria MTE nº 2.184/2026** (o texto
  avulso da 2.184 só existe no visualizador do Diário Oficial, que bloqueia download automático).
  Nesse PDF a redação antiga continua impressa (riscada) ao lado da nova; como o risco se perde
  na extração, quando um item traz "(Redação dada pela...)" a versão anterior do mesmo item é
  removida. Os PDFs são divididos por artigo. Publicações originais no DOU: Portaria 2.041 em
  23/11/2026 (Edição 219-A, Seção 1 Extra A); Portaria 2.141 em 03/12/2026 (Edição 227-C,
  Seção 1, p. 115: https://pesquisa.in.gov.br/imprensa/jsp/visualiza/index.jsp?jornal=602&pagina=115&data=03/12/2026).
- O **Decreto 57.155/1965** (antigo regulamento do 13º) está **revogado** pelo Decreto
  10.854/2021, que é a norma usada na base.

## Como atualizar

\`\`\`bash
npm run fontes:baixar   # baixa as versões atuais dos sites oficiais
npm run fontes:base     # gera src/data/base/trechos.json e este arquivo
npm test                # confere se os links citados pelas calculadoras ainda existem
\`\`\`

## Fontes que ainda NÃO estão na base (sugestões para aprovação)

- Súmulas e Orientações Jurisprudenciais do TST (ex.: Súmula 261, férias no pedido de demissão).
- Instrução Normativa RFB nº 1.500/2014 (IRRF sobre férias indenizadas e abono).
- Leiautes e Notas Técnicas do eSocial (hoje só o MOS está na base).
- Perguntas Frequentes oficiais do eSocial.
- Regulamento da Previdência Social (Decreto 3.048/1999).
- Portaria MTP nº 671/2021 (normas trabalhistas infralegais consolidadas).
- Outras portarias do MTE de 2026 (ex.: 2.031, 1.582, 2.117 e Portaria Conjunta 6/2026) e as
  Perguntas e Respostas do MTE sobre o fim da escala 6x1.
`;
  await writeFile(path.join(RAIZ, "fontes/FONTES.md"), md);
  console.log("fontes/FONTES.md gerado");
}

main();

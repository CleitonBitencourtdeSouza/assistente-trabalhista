# Assistente Trabalhista ⚖️

Chat **gratuito** que tira dúvidas sobre **eSocial, CLT e leis trabalhistas** citando a fonte oficial,
e faz **cálculos trabalhistas** (férias, 13º, rescisão, horas extras, intermitente) por meio de uma
**entrevista guiada**, mostrando a memória de cálculo passo a passo.

🔗 **Site:** _(link após o deploy na Vercel)_

> Ferramenta educativa. Confira com um contador ou advogado antes de pagar ou assinar.

---

## O problema

Quem trabalha com folha de pagamento ouve as mesmas perguntas todos os dias: "quanto vou receber
de férias?", "posso vender 10 dias?", "quanto dá minha rescisão?". As respostas da internet
costumam vir **sem fonte**, com **tabelas desatualizadas**, e os chatbots de IA **erram contas**
e **inventam artigos de lei**.

## A solução

Um assistente com regras que nunca podem ser quebradas:

| Regra | Como foi garantida |
|---|---|
| Só responde com fontes oficiais | Busca (RAG) numa base com 2.563 trechos de 23 documentos oficiais (Planalto, gov.br), incluindo a EC 141/2026 (fim da escala 6x1), o Decreto 13.173/2026 e as Portarias MTE 2.041 e 2.141/2026 já com as alterações da Portaria MTE 2.184/2026. Fora disso: _"Não encontrei isso nas fontes oficiais da minha base."_ |
| Mudanças futuras não viram "previsão" | Perguntas sobre propostas (ex.: fim da escala 6x1) mostram a regra vigente e links **oficiais** para acompanhar (Câmara, Senado, DOU, MTE, eSocial), configurados em [`src/config/canais-oficiais.json`](src/config/canais-oficiais.json) |
| Toda resposta cita a fonte | Cada trecho guarda documento, artigo, link (com âncora do artigo) e data de conferência |
| **A IA nunca faz conta** | Cálculos em funções TypeScript determinísticas, com **92 testes automáticos** conferidos à mão. O resultado aparece num cartão desenhado direto do retorno da função: os números nem passam pela IA |
| Tabelas versionadas | INSS, IRRF e salário mínimo em JSON com vigência, fonte, link e data. Competência sem tabela → o sistema **recusa** calcular |
| Hierarquia das fontes | CF > Leis > Decretos > Portarias > Manuais eSocial. Redações conflitantes são mostradas lado a lado |
| LGPD | CPF, e-mail e telefone são removidos **no servidor** antes de chegar à IA. Nada é salvo |

### Entrevista guiada

O chat faz **uma pergunta por vez** antes de calcular (vínculo, salário, faltas, abono, médias,
dependentes, datas). Os roteiros ficam em arquivos de configuração
([`src/config/entrevistas/`](src/config/entrevistas)), não escondidos no prompt.

### Calculadoras

- **Férias**: dias por faltas (CLT art. 130), 1/3, abono pecuniário, médias de variáveis, horista,
  diarista, doméstico em tempo parcial (LC 150 art. 3º)
- **13º salário**: avos com a regra dos 15 dias, 1ª parcela (inclusive admitidos no ano), 2ª parcela
- **INSS, IRRF e FGTS**: INSS progressivo; IRRF compara deduções legais × desconto simplificado e
  aplica a **redução da Lei 15.270/2025** (isenção até R$ 5.000)
- **Rescisão**: sem justa causa, pedido de demissão, justa causa, acordo (art. 484-A) e término de
  contrato; aviso proporcional (Lei 12.506), projeção do aviso, multa do FGTS, regra do doméstico
- **Horas extras e DSR**
- **Intermitente**: pagamento por convocação, com piso do salário mínimo horário

## Tecnologias

- **Next.js 16** (App Router) + **TypeScript** + **Tailwind CSS 4**
- **Vercel AI SDK 7** com provedor configurável (Google Gemini ou Groq, planos gratuitos)
- **RAG com BM25 local**: busca por palavras-chave em memória sobre um JSON. Escolhido em vez de
  embeddings/pgvector porque tem custo zero, não precisa de banco, a base é pequena e perguntas
  trabalhistas usam termos exatos ("aviso prévio", "art. 130")
- **Zod** (validação das entradas das calculadoras e das ferramentas da IA)
- **Vitest** (92 testes: calculadoras, busca, privacidade e a rota do chat com modelo simulado)
- **Upstash Redis** (limite de mensagens por IP, plano gratuito)
- **cheerio + unpdf** (extração dos textos das leis e do Manual do eSocial)
- Deploy na **Vercel** (plano Hobby)

## Rodando no seu computador

```bash
npm install
cp .env.example .env.local   # coloque sua chave gratuita do Google AI Studio
npm run dev                  # http://localhost:3000
npm test                     # roda os 92 testes
```

Para atualizar as leis: `npm run fontes:baixar && npm run fontes:base`
(veja [`fontes/FONTES.md`](fontes/FONTES.md)).

## Estrutura

```
fontes/                  lista de fontes oficiais, FONTES.md e transcrições
scripts/                 baixar fontes e gerar a base de conhecimento
src/
  app/                   tela do chat e rota /api/chat
  components/            cartão de resultado do cálculo
  config/entrevistas/    roteiros da entrevista guiada (JSON)
  data/base/             base de conhecimento (trechos por artigo)
  data/tabelas/          tabelas versionadas: INSS, IRRF, salário mínimo
  lib/calculos/          calculadoras + testes
  lib/rag/               busca nas fontes
  lib/ia/                prompt, ferramentas, provedor e privacidade
  lib/limite-uso.ts      limite por IP
```

## Aprendizados

- **Texto de lei é bagunçado.** O Planalto mostra artigos revogados riscados e, às vezes, deixa sem
  risco o texto de Medidas Provisórias que perderam a validade. Foi preciso tratar cada caso para
  não citar regra velha.
- **Teste com caso conferido à mão pega erro dos dois lados.** Um teste falhou porque _a minha
  conta à mão_ estava errada, não o código.
- **Conferir a fonte primária muda o resultado.** O regulamento antigo do 13º (Decreto 57.155/1965)
  está revogado. O vigente (Decreto 10.854/2021) traz regras que mudam o cálculo do adiantamento.
- **O modelo "lembra" da lei antiga.** Mesmo com o trecho da CF dizendo 40 horas, a IA insistia
  em 44 e chegou a gastar todas as buscas procurando o número que lembrava. Resolvido com regra de
  copiar números do trecho, limite de buscas e um último passo que obriga a responder.
- **PDF compilado esconde texto revogado.** Nas portarias do MTE a redação antiga vem riscada; o
  risco some na extração. O gerador descarta o item anterior quando o seguinte diz "(Redação dada...)".
- **Separar "quem conversa" de "quem calcula"** deixa a IA útil sem deixar que ela erre contas.

## Limites conhecidos

Pontos sem fonte na base aparecem como "Pontos de atenção" no resultado. Exemplos: Súmula 261 do
TST, INSS sobre aviso prévio indenizado e IRRF sobre férias indenizadas.
Veja as fontes sugeridas em [`fontes/FONTES.md`](fontes/FONTES.md).

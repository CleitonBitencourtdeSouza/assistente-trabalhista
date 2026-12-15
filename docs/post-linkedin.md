# Rascunho: post para o LinkedIn

Depois de anos no suporte de folha de pagamento e eSocial, eu sempre ouvia as mesmas perguntas: "quanto dá minha rescisão?", "posso vender 10 dias de férias?".

Na internet, as respostas vêm sem fonte, com tabela velha. Os chatbots de IA erram conta e inventam artigo de lei.

Então construí o **Assistente Trabalhista**, um chat gratuito com regras que nunca podem ser quebradas:

✅ Só responde com base em fontes oficiais (CLT, LC 150, leis do FGTS, INSS, IRRF, Manual do eSocial…) e sempre cita o artigo com link
✅ A IA **não faz conta**: todo cálculo roda em funções TypeScript com 92 testes automáticos, conferidos à mão
✅ Tabelas de INSS e IRRF com vigência e fonte. Se a tabela do mês não existe, o sistema se recusa a calcular
✅ Entrevista guiada: o chat faz uma pergunta por vez antes de calcular férias, 13º, rescisão, horas extras ou intermitente
✅ Já considera a redução do IRRF da Lei 15.270/2025 (isenção até R$ 5 mil)
✅ LGPD: CPF, e-mail e telefone são apagados antes de chegar à IA

🛠️ Next.js 16, TypeScript, Tailwind, Vercel AI SDK, RAG com BM25, Vitest, Upstash. Custo zero.

O que mais me ensinou: **conferir a fonte primária muda o resultado**. O regulamento do 13º que eu tinha na cabeça (Decreto 57.155/65) foi revogado em 2021, e o atual traz uma regra diferente para o adiantamento de quem foi admitido no meio do ano.

🔗 Teste aqui: [link]
💻 Código: [link do GitHub]

É uma ferramenta educativa. Para pagar ou assinar, procure um contador ou advogado. 😉

#NextJS #TypeScript #IA #eSocial #DepartamentoPessoal #FolhaDePagamento #DesenvolvimentoWeb

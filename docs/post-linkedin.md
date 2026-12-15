# Post para o LinkedIn

🚧 Protótipo: Assistente Trabalhista, um chat sobre eSocial e CLT que não inventa lei

Sou estudante de Sistemas de Informação e tenho experiência em suporte de folha de pagamento e eSocial. As mesmas dúvidas aparecem sempre: "quanto dá minha rescisão?", "quem faltou no mês perde o 13º?", "quando acaba a escala 6x1?".

Na internet, as respostas vêm sem fonte ou com tabela velha. E os chatbots de IA erram conta e citam artigo que não existe.

Por isso construí um protótipo com regras que não podem ser quebradas:

✅ Só responde com fontes oficiais (Constituição, CLT, leis do FGTS, INSS e IRRF, decretos, portarias do MTE e Manual do eSocial) e cita o artigo com link
✅ Calcula férias, 13º, rescisão e horas extras, mostrando o passo a passo e a lei de cada etapa, e sempre pede para confirmar com a contabilidade ou o setor responsável. A conta não fica no "chute" da IA: roda em código testado, com 107 testes conferidos à mão
✅ Tabelas de INSS e IRRF com vigência: se não existe tabela para o mês, ele se recusa a calcular
✅ Em casos práticos, age como alguém do DP: aplica a regra ao caso, dá a conclusão, pede para confirmar com a contabilidade e oferece o cálculo
✅ Já tem a EC 141/2026 (fim da escala 6x1) e as portarias do MTE, inclusive a 2.184/2026
✅ LGPD: CPF, e-mail e telefone são apagados antes de chegar à IA

O que mais me ensinou: a IA "lembra" da lei antiga. Mesmo com o trecho da Constituição dizendo 40 horas semanais, o modelo insistia em 44. A solução foi tratar a fonte como verdade: ele copia os números do trecho, tem limite de buscas e é obrigado a responder com o que encontrou.

🛠️ Ferramentas: construí com Next.js e TypeScript (site e cálculos), Tailwind (visual), Vercel AI SDK com o Gemini do Google (a IA que conversa), uma busca RAG nas leis oficiais (para a IA responder só com o que está na base) e Vitest (testes automáticos). Tudo em planos gratuitos, com custo zero.

É um protótipo educativo, ainda em validação. Para pagar ou assinar, procure um contador ou advogado.

💻 Código aberto: https://github.com/CleitonBitencourtdeSouza/assistente-trabalhista

Feedback de quem é de DP, contabilidade ou desenvolvimento é muito bem-vindo! 🙌

#eSocial #DepartamentoPessoal #FolhaDePagamento #IA #NextJS #TypeScript #DesenvolvimentoWeb

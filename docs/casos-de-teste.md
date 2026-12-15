# Casos de teste para validação

Todos conferidos à mão e cobertos por testes automáticos (`npm test`).
Tabelas: INSS 2026 (Portaria MPS/MF 13/2026), IRRF (Lei 11.482 art. 1º XII) + redução da Lei 15.270/2025.

## Tributos
| Caso | Resultado |
|---|---|
| INSS de R$ 1.621,00 | 121,58 |
| INSS de R$ 3.000,00 | 248,60 |
| INSS de R$ 5.000,00 | 501,51 |
| INSS de R$ 6.000,00 | 641,51 |
| INSS no teto (R$ 8.475,55 ou mais) | 988,09 |
| IRRF de R$ 5.000,00 (0 dep.) | 0,00 (simplificado 312,89 − redução 312,89) |
| IRRF de R$ 6.000,00 (0 dep.) | 385,10 (564,85 − redução 179,75) |
| IRRF de R$ 6.000,00 (2 dep.) | 280,83 |
| IRRF de R$ 10.000,00 (0 dep.) | 1.569,55 (sem redução) |
| FGTS de R$ 3.000,00 (normal / aprendiz) | 240,00 / 60,00 |

## Férias
| Caso | Proventos | INSS | IRRF | Líquido |
|---|---|---|---|---|
| CLT R$ 3.000, 30 dias, início 01/07/2026 | 3.000,00 + 1/3 1.000,00 | 368,60 | 0,00 | 3.631,40 |
| Doméstica R$ 2.000, 10 faltas (24 dias), vende 8 dias, 10/03/2026 | 16 dias 1.066,67 + 1/3 355,56 + abono 533,33 + 1/3 177,78 | 106,67 | 0,00 | 2.026,67 |
| Horista R$ 25 × 220h + média HE R$ 500, vende 10 dias, 1 dep., 01/09/2026 | 20 dias 4.000,00 + 1/3 1.333,33 + abono 2.000,00 + 1/3 666,67 | 548,18 | 90,00 | 7.361,82 |
| 33 faltas | sem direito a férias | | | |

## 13º salário
| Caso | 13º | 1ª parcela | INSS | IRRF | Líquido 2ª parcela |
|---|---|---|---|---|---|
| R$ 3.000, ano inteiro | 3.000,00 (12/12) | 1.500,00 | 248,60 | 0,00 | 1.251,40 |
| Doméstica R$ 2.400, admitida 20/03/2026 | 1.800,00 (9/12) | 700,00 (7 meses × 1/12 ÷ 2) | 137,69 | 0,00 | 962,31 |
| R$ 9.000, 2 dependentes | 9.000,00 | 4.500,00 | 988,09 | 1.190,27 | 2.321,64 |

## Rescisão
| Caso | Principais verbas | Líquido |
|---|---|---|
| **R1** Sem justa causa, R$ 3.000, adm. 01/03/2023, saída 15/06/2026, aviso indenizado, saldo FGTS R$ 8.000 | saldo 15 dias 1.500,00; aviso 39 dias 3.900,00; 13º 7/12 1.750,00; férias prop. 5/12 1.250,00 + 1/3 416,67; INSS 112,50 + 133,19; FGTS 572,00; multa 40% 3.428,80 | 8.570,98 |
| **R2** Pedido de demissão, R$ 2.500, adm. 10/10/2025, saída 30/04/2026, aviso não cumprido | saldo 2.500,00; 13º 4/12 833,33; **sem** férias prop. (CLT, < 12 meses); desconto aviso 2.500,00; INSS 200,69 + 62,50 | 570,14 |
| **R3** Justa causa, R$ 4.000, saída 20/05/2026, 30 dias de férias vencidas | saldo 20 dias 2.666,67; férias vencidas 4.000,00 + 1/3 1.333,33; INSS 215,69 | 7.784,31 |
| **R4** Acordo (484-A), R$ 5.000, adm. 01/08/2021, saída 31/08/2026, 1 dep., saldo FGTS R$ 20.000 | aviso 45 dias pela metade 3.750,00; 13º 10/12 4.166,67; férias prop. 3/12 1.250,00 + 416,67; INSS 501,51 + 388,60; multa 20% 4.206,67 | 13.693,23 |
| **R5** Doméstica sem justa causa, R$ 1.800, adm. 01/02/2024, saída 10/02/2026 | aviso 36 dias 2.160,00; saldo 600,00; 13º 3/12 450,00; férias prop. 2/12 300,00 + 100,00; **sem multa de 40%** (LC 150 art. 22) | 3.531,25 |

## Horas extras e intermitente
| Caso | Resultado |
|---|---|
| Salário R$ 2.200 (divisor 220), 10h a 50% + 4h a 100%, 25 dias úteis, 5 dom./feriados | HE 150,00 + 80,00; DSR 46,00; INSS 198,53; líquido 2.277,47 |
| Intermitente R$ 10/h, 40h em 5 dias, 1 descanso | remuneração 400,00; DSR 80,00; férias 40,00 + 13,33; 13º 40,00; INSS 43,00; líquido 530,33 |
| Intermitente R$ 7/h | recusado (mínimo horário 2026: R$ 7,37) |

## Faltas (efeito no 13º e nas férias)
| Caso | Resultado |
|---|---|
| 16 faltas em fev/2027 (28 dias) | sobram 12 dias: o mês não conta, perde 1/12 do 13º; férias caem para 18 dias (só essas faltas no período) |
| 16 faltas em mar/2027 (31 dias) | sobram 15 dias: o mês conta para o 13º |
| 16 no mês, 24 no período aquisitivo | férias de 12 dias; com 33 ou mais, perde o direito às férias |

## Decisões que precisam do seu olhar
1. **Pedido de demissão com < 12 meses:** seguimos o texto da CLT (sem férias proporcionais) e avisamos sobre a Súmula 261 do TST. Prefere seguir a súmula?
2. **Aviso prévio indenizado:** sem INSS e sem IRRF; com FGTS.
3. **Acordo (484-A):** a projeção do aviso para avos usa os dias inteiros, e o valor é pago pela metade.
4. **Férias:** INSS calculado só sobre férias + 1/3, como no recibo de férias, e não sobre o total do mês.
5. **1ª parcela do 13º:** para quem trabalhou o ano todo, usamos metade da remuneração (salário + média de variáveis).
6. **Saldo de salário:** mês comercial de 30 dias. Quem sai no último dia do mês recebe 30 dias.
7. **Faltas e 13º:** "15 dias de trabalho" contado como dias do mês menos as faltas. Se a empresa também tira o repouso semanal das semanas com falta (Lei 605, art. 6º), sobram menos dias. O chat avisa, mas o cálculo não desconta o repouso. Concorda?

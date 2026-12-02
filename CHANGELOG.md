# Changelog

Todas as alterações relevantes do instrumento experimental são documentadas neste arquivo, seguindo o padrão [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [2.0.2] - 2026-12-01

### Corrigido
- **Fidelidade dos gráficos ao Censo Demográfico 2022 (IBGE/SIDRA):**
  - **T6 (`11.png`/`12.png` — População rural, Tab. `9923`):** substituídos os dados duplicados de população urbana pelos valores reais do Censo 2022 (`N 21,51%`, `NE 22,34%`, `SE 5,55%`, `S 11,73%`, `CO 8,65%`) e atualizadas as questões de compreensão (`Sudeste / Nordeste ≈ 25%`, gabarito `b`) e memória (`22%`, gabarito `b`).
  - **T4 (`7.png`/`8.png` — Rede geral de água, Tab. `6803`):** corrigida a compressão de escala (`×0,882`) para os valores oficiais (`N 56,45%`, `NE 77,00%`, `SE 91,17%`, `S 86,89%`, `CO 85,65%`) e ajustadas as alternativas de compreensão (`25% / 45% / 65% / 85%`, gabarito `c`) para garantir equivalência exata entre barras (`61,9%`) e ícones (`66,7%`).
  - **T7 (`13.png`/`14.png` — População urbana, Tab. `9923`):** corrigida a compressão de escala (`×0,880`) para os valores oficiais (`N 78,49%`, `NE 77,66%`, `SE 94,45%`, `S 88,27%`, `CO 91,35%`) e atualizada a questão de memória para `80%` (gabarito `c`).
  - **T5 (`9.png`/`10.png` — População residente, Tab. `4714`):** corrigida a grade vertical de 10 para 9 colunas exatas (`10 mi` por coluna) com ícones arredondados (`2, 5, 8, 3, 2`).
  - **T1 (`2.png`), T2 (`4.png`) e T3 (`6.png`):** padronizados todos os 16 gráficos em `1100×600` com arredondamento matemático determinístico `round(valor_SIDRA / unidade_icone)`.

### Adicionado
- **Auditoria externa automatizada contra a API do IBGE/SIDRA (`tests/auditoria_censo2022.py`):** valida ao vivo dimensões, grade, 40 barras pixel a pixel, 40 linhas de ícones e equivalência matemática dos gabaritos entre barras, ícones e scripts.

## [2.0.1] - 2026-12-01

### Corrigido
- **Questão 10 do Mini-VLAT (`vlat10` — Café em outubro/2019):** alternativa e gabarito ajustados para `$0,69` em conformidade com o valor exato da série desenhada (`$0,6863`).
- **Eixos do gráfico de área do café (`Grafico_Area_Preco_Cafe.svg`):** incluídos os rótulos `Jan/2018` (em `x = 0`) e `Jan/2019` (no marco de 2019), corrigido o último rótulo de `2020` para `Dez` (Dezembro/2019), padronizado o eixo Y para vírgula (`0,50` a `0,90`) e incluído o título do eixo X (`Mês / Ano`).

## [2.0.0] - 2026-12-01

Versão revisada após a análise do teste piloto, com ajustes metodológicos para eliminação de efeito teto, correções de gabarito, controle temporal granular, reforço de privacidade e suíte automatizada de validação.

### Adicionado
- **Registro de tempo por etapa e por gráfico:** medição em segundos (2 casas decimais) para Numeracia, páginas do Mini-VLAT e telas individuais de Compreensão e Memória/Engajamento, com médias consolidadas por condição (`com_icones` vs. `sem_icones`) e colunas individuais por tópico (`t1`–`t8`).
- **Opção explícita de pular no Mini-VLAT:** inclusão da alternativa *"Não sei / Pular questão"* em todos os 12 itens, alinhada ao instrumento original (Pandey & Ottley, 2023) e à penalidade de chute.
- **Privacidade no e-mail opcional:** criptografia assimétrica client-side (**RSA-OAEP 2048 bits, SHA-256**) antes da transmissão, mantendo a chave privada fora do controle de versão (`.gitignore` reforçado para `*.pem`, `*.key` e dados locais) e utilitário local de descriptografia (`scripts/descriptografar_emails.js`).
- **Verificação automatizada e testes E2E:**
  - Suíte unitária e de consistência cruzada (`tests/calculos.test.js`, 20 checagens) validando gabaritos contra HTML/SVGs e fórmulas estatísticas.
  - Bot de teste ponta a ponta (`tests/bot_teste_e2e.py`) em Playwright/Chromium validado em 100 execuções aleatórias completas com zero falhas.
- **Notificação discreta de conclusão:** substituição do `alert()` bloqueante por *toast* acessível (`role="status"`).

### Alterado
- **Perguntas de Compreensão (8 gráficos do Censo 2022):** reformuladas para tarefas quantitativas de **diferença percentual** e **percentual relativo** entre duas regiões, com **4 alternativas** cada, visando reduzir o efeito teto observado no piloto e mantendo equivalência de gabarito entre as versões de barras e ícones.
- **Cálculo do Mini-VLAT:** atualizado para a fórmula oficial de correção para chute (`R - W / (C - 1)`), preservando também o total bruto de acertos no JSON exportado.
- **Alocação intra-sujeito:** randomização simultânea da condição (`4 com ícones` + `4 sem ícones`) e da **ordem de apresentação** dos 8 gráficos.
- **Identificador anônimo do participante:** expandido de 3 para **5 dígitos** (`ESDI10000`–`ESDI99999` / `ENCE10000`–`ENCE99999`), reduzindo drasticamente o risco de colisão em coletas maiores.
- **Conforto visual (WCAG AA):** suavização do branco puro para tons *off-white* de menor fadiga visual mantendo alto contraste.
- **Envio de dados na tela final:** disparo automático do `POST` ao concluir o 8º gráfico, congelamento do tempo total (`tempoTotalFinal`) para consistência entre `POST` e `PATCH`, e desabilitação do botão **Finalizar** após o clique para evitar duplicidades.

### Corrigido
- **Gabaritos do Mini-VLAT:** corrigidos `vlat5` (`17,6%` — Samsung) e `vlat7` (`$6,1` — Amendoim em Seul) em conformidade com os dados dos SVGs e do repositório oficial do Mini-VLAT.
- **Gráfico de medalhas (`vlat2`):** maior contraste de cor para Bronze (`#9a5b25`) e alinhamento da ordem da legenda à pilha visual das barras.
- **Clareza e padronização textual:** revisão de concordância verbal (`regiões têm`), ajuste da pergunta do histograma (`vlat3`) para *"faixa de distância percorrida com mais frequência"*, padronização de *"taxa de desocupação"* no mapa coroplético (`vlat4`), e replicação da instrução de pular questão nas 4 páginas do Mini-VLAT.

## [1.0.0] - 2026-11-17

### Adicionado
- Versão inicial do instrumento experimental (piloto): tela inicial, Berlin Numeracy Test (4 itens), Mini-VLAT (12 itens), 8 gráficos do Censo 2022 (controle vs. ícones), exportação JSON local e integração com SheetDB.

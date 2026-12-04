# Instrumento Experimental: Ícones em Visualização de Dados e Letramento

Instrumento web da pesquisa de mestrado de **Guilherme da Costa Garcia** (ESDI/UERJ) sobre o impacto de **ícones** em gráficos do Censo 2022 (IBGE) na compreensão, memória e engajamento.

## Etapas do Experimento (`index.html`)

1. **Início**: escolha da instituição (`ESDI` ou `ENCE`) e geração de ID anônimo (`ESDI###` / `ENCE###`).
2. **Numeracia (Berlin Numeracy Test — Computer Adaptive / CAT)**: formato algorítmico adaptativo (Cokely et al., 2012), em que cada participante responde apenas `2` ou `3` questões conforme seus acertos (`Q1 → Q2a` ou `Q1 → Q2b → Q3`), classificando-o nos quartis de `1` a `4`.
3. **Mini-VLAT**: 12 questões com correção para chute (`R - W / (C - 1)`, de `-6` a `12`; opção explícita de pular sem desconto). Na questão 10 (gráfico de área do preço do café em outubro de 2019), a alternativa correta e o gabarito foram ajustados para `$0,69`, em conformidade com o valor exato desenhado no gráfico (`$0,6863`).
4. **Experimento Principal**: 8 gráficos em ordem aleatória, sendo **4 com ícones** e **4 sem ícones** por participante. Para cada gráfico:
   - Tela de **Compreensão** (gráfico visível).
   - Tela de **Memória + Engajamento** (gráfico oculto, 1 questão de recordação e 3 itens Likert de 1 a 5).
5. **Finalização**: envio automático para o SheetDB ao concluir os gráficos, campo opcional de e-mail (criptografado no navegador via RSA-OAEP antes do envio) e download de backup `.json`.

## Privacidade e E-mail Opcional

- O e-mail informado na tela final é criptografado no navegador com chave pública **RSA-OAEP (SHA-256)** antes de ser gravado no SheetDB ou no JSON.
- A chave privada permanece apenas localmente fora do Git (ignorada pelo `.gitignore`).
- Para descriptografar os e-mails localmente:
  ```bash
  node scripts/descriptografar_emails.js
  ```

## Checagem dos Cálculos

```bash
node tests/calculos.test.js
```

## Planilha SheetDB (Cabeçalho)

```text
id_participante	instituicao	data_hora	tempo_segundos	acertos_numeracia	acertos_vlat	comp_icones	comp_sem_icones	mem_icones	mem_sem_icones	engajamento_icones	engajamento_sem_icones	email	json_completo
```

Arquivos individuais de resposta (`experimento_*.json`, `.csv`, `.xlsx`) e chaves privadas (`*.pem`, `*.key`, `dados/`) são ignorados pelo `.gitignore`.

## Estrutura

```text
├── assets/          # Gráficos do Mini-VLAT (SVG), experimento (PNG) e logos
├── prints/          # Capturas das telas
├── scripts/         # Utilitário local para descriptografar e-mails
├── tests/           # Checagem automatizada (calculos.test.js)
├── index.html       # Instrumento experimental
├── script.js        # Lógica, gabaritos e envio ao SheetDB
├── style.css        # Estilos do experimento
└── README.md
```

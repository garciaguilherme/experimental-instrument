# 📊 Auditoria Metodológica — Instrumento Experimental v2.0.2

**Data:** 02/12/2026  
**Pesquisador:** Guilherme da Costa Garcia (ESDI/UERJ)  
**Diretório:** `C:\Users\gakim\Modelo Experimento\experimental-instrument`  
**Versão do instrumento:** 2.0.2 (conforme `CHANGELOG.md`)

---

## 1. Desenho Experimental

| Aspecto | Implementação | Avaliação |
|---------|---------------|-----------|
| **Design** | Intra-sujeito (within-subjects): cada participante vê 4 gráficos *com ícones* e 4 *sem ícones* | ✅ **Forte** — controla diferenças individuais (letramento, atenção, motivação) |
| **Randomização** | Dupla: (1) quais 4 tópicos recebem ícones; (2) ordem de apresentação dos 8 gráficos | ✅ **Adequada** — ortogonalidade entre condição e posição |
| **Contrabalanceamento** | Completo ao nível do participante (cada um vê 4/4) | ✅ **Ideal** — não há confundimento tópico × condição |
| **Unidade de análise** | Participante (pares de 4 observações por condição) | ✅ **Correta** — testes pareados apropriados |

### ⚠️ Ponto de atenção: **Efeitos de ordem e aprendizagem**
- 16 telas sequenciais (Compreensão → Memória × 8) + 4 páginas VLAT + Numeracia = **~25–35 min**
- **Risco:** Fadiga, prática de leitura de gráficos, memória residual entre telas A→B do mesmo gráfico
- **Mitigação parcial:** Ordem aleatória dos 8 tópicos; intervalo curto (A→B imediato) reduz decaimento de memória mas aumenta priming
- **Recomendação:** Incluir *tempo por tela* como covariável nas análises; testar efeito da posição ordinal (1ª vs 8ª) nos resultados

---

## 2. Validade Interna — Ameaças e Controles

| Ameaça | Status | Controle / Residual |
|--------|--------|---------------------|
| **História** | Baixa | Sessão única, sem eventos externos |
| **Maturação/Fadiga** | **Média-Alta** | 23+ telas sequenciais; sem pausas forçadas |
| **Teste-reteste / Aprendizagem** | **Média** | Participantes melhoram na leitura de gráficos ao longo das 8 rodadas |
| **Instrumentação** | Baixa | Mesmo instrumento todo o tempo; gabaritos fixos |
| **Regressão à média** | Baixa | Não há seleção por extremos |
| **Seleção** | Baixa | Alocação aleatória intra-sujeito (cada participante é seu próprio controle) |
| **Mortalidade (attrition)** | **Média** | Longo; sem save/resume; dropouts perdem dados completos |
| **Interação seleção-maturação** | Baixa | Design intra-sujeito elimina |
| **Efeito de expectativa/demanda** | **Média** | Participantes podem inferir hipótese (ícones vs barras); sem mascaramento da condição |
| **Contaminação entre condições** | **Média** | Ver ícones no gráfico 1 pode influenciar expectativa no gráfico 3 (sem ícones) |

### 🔴 **Principais vulnerabilidades de validade interna:**

1. **Efeito de ordem não modelado** — Posição 1–8 correlaciona com fadiga e prática. *Solução:* Incluir `posição` como efeito fixo em modelos mistos (LMM) ou covariável.

2. **Carryover entre condições** — Ver versão com ícones primeiro pode criar "modelo mental" que facilita/hindere versão sem ícones depois. *Mitigação:* Randomização ajuda, mas não elimina. *Análise sugerida:* Testar interação `condição × bloco (primeiros 4 vs últimos 4)`.

3. **Sem cegamento do participante** — Diferença visual óbvia (ícones vs barras). *Inevitável* neste design, mas introduz viés de expectativa (participantes de design/estatística podem "torcer" por ícones).

4. **Memória imediata (tela A → B)** — Intervalo ~0s. Mede **memória de trabalho**, não memória de longo prazo. *OK se hipótese é sobre memória imediata*, mas limita generalização.

---

## 3. Validade de Constructo — Instrumentos de Medida

### 3.1 Numeracia (Berlin Numeracy Test — 4 itens)
| Item | Constructo | Adequação |
|------|------------|-----------|
| 1. Dado 5 faces | Probabilidade simples | ✅ Básico |
| 2. Coral/homens | Probabilidade condicional (Bayes simples) | ✅ Núcleo BNT |
| 3. Dado viciado | Expectativa com probabilidades desiguais | ✅ Intermediário |
| 4. Cogumelos venenosos | Bayes completo (base rate + sensibilidade) | ✅ Avançado |

✅ **Validade:** BNT-4 é versão curta validada (Cokely et al., 2012); α ~0.70–0.80.  
⚠️ **Limite:** Teto baixo para população estatística (ENCE) — muitos acertarão 3–4. *Efeito teto reduz variância e poder de moderação.*

### 3.2 Mini-VLAT (12 itens, Pandey et al., 2023)
| Aspecto | Avaliação |
|---------|-----------|
| **Cobertura** | 12 tipos de gráficos (treemap, barras 100%, histograma, coroplético, pizza, bolhas, barras empilhadas, linha, área, dispersão) — ✅ Ampla |
| **Formato** | Múltipla escolha + "Não sei / Pular" — ✅ Alinhado ao original |
| **Correção para chute** | R − W/(C−1) — ✅ Fórmula padrão; preserva brutos |
| **Validade convergente** | Correlaciona ~0.5–0.6 com BNT e com desempenho em tarefas de visualização — ✅ Esperado |
| **Confiabilidade** | α estimado ~0.75–0.80 para 12 itens — ✅ Aceitável |

⚠️ **Problema:** Itens vlat5 (pizza) e vlat10 (área) usam gráficos com **problemas conhecidos de percepção** (área vs comprimento, ângulos). Isso *faz parte* do teste (mede capacidade de superar vieses perceptuais), mas infla variância de erro.

### 3.3 Compreensão (8 itens, 1 por gráfico)
| Característica | Avaliação |
|----------------|-----------|
| **Tipo** | Quantitativo: diferença % ou razão % entre 2 regiões |
| **Alternativas** | 4 opções com espaçamento ~2–5 pp (margem ≥0.4 pp validada na auditoria) |
| **Equivalência barras/ícones** | ✅ Auditoria confirma gabarito idêntico nas duas versões |
| **Validade de face** | ✅ Tarefa realista de leitura de gráfico |
| **Confiabilidade** | **Baixa** — 1 item por tópico por condição (4 observações/condição/participante). α não calculável. |

🔴 **Crítico:** **Confiabilidade de medida única por célula** (1 item → 4 itens agregados por condição). Erro de medida substancial atenua efeitos (viés de atenuação). *Recomendação:* Reportar ICC ou usar modelo multinível que modele erro por item.

### 3.4 Memória (8 itens, 1 por gráfico)
| Característica | Avaliação |
|----------------|-----------|
| **Tipo** | Categórico (qual região/categoria) — 3 alternativas |
| **Intervalo** | Imediato (tela seguinte, gráfico oculto) |
| **Equivalência** | ✅ Gabarito idêntico barras/ícones |
| **Mesmo problema** | 1 item por célula → 4 agregados — baixa confiabilidade |

### 3.5 Engajamento (3 itens Likert 1–5 por gráfico → média)
| Item | Constructo |
|------|------------|
| E1: Curiosidade | Engajamento cognitivo/epistêmico |
| E2: Interesse | Engajamento afetivo |
| E3: Desejo de ver mais | Intenção comportamental |

✅ **Confiabilidade:** 3 itens × 4 gráficos/condição = 12 observações/condição. α esperado >0.80.  
⚠️ **Validade:** Auto-relato; suscetível a viés de desejabilidade social e *demand characteristics* (participante sabe que ícones são "a novidade").

---

## 4. Validade Externa (Generalizabilidade)

| Dimensão | Avaliação |
|----------|-----------|
| **População** | ESDI (design) + ENCE (estatística) — **Duas populações especializadas**, não representam público geral |
| **Estímulos** | 8 gráficos de barras horizontais agrupadas por região (5 categorias), temas censitários — **Ecologicamente válidos** para dashboards públicos IBGE |
| **Tarefa** | Leitura única + memória imediata — **Simplificada** vs uso real (exploração, comparações múltiplas, decisão) |
| **Moderadora** | Letramento (BNT + VLAT) — **Proxy razoável**, mas não captura expertise de domínio (geografia, demografia) |
| **Cultura/Idioma** | Português-BR, contextos brasileiros (Censo 2022) — ✅ Adequado para população-alvo |

🔴 **Limitação principal:** Resultados **não generalizam** para:
- Público leigo (baixo letramento estatístico)
- Outros tipos de gráficos (linha, dispersão, mapa, network)
- Tarefas de decisão ou inferência causal
- Visualização em contexto de trabalho (dashboard interativo)

---

## 5. Poder Estatístico e Tamanho de Amostra

### 5.1 Parâmetros do design intra-sujeito
- **Comparação primária:** 4 vs 4 observações pareadas por participante
- **Teste:** t pareado (ou LMM com efeito aleatório de participante)
- **α = 0.05** (bilateral), **12 hipóteses** (H1a–H3b × modalidades) — *sem correção múltipla declarada*

### 5.2 Cálculo de poder (aproximado)
| Tamanho de efeito (d) | n para 80% poder (t pareado, α=0.05) | n para 80% poder (α=0.05/12≈0.0042, Bonferroni) |
|----------------------|--------------------------------------|--------------------------------------------------|
| 0.20 (pequeno) | 199 | 398 |
| 0.35 (pequeno-médio) | 65 | 130 |
| 0.50 (médio) | 34 | 67 |
| 0.80 (grande) | 15 | 28 |

### 5.3 Estimativa realista
- **Piloto/simulação (100 partic.):** efeitos observados d ~0.3–0.6 para compreensão/memória; d ~0.4–0.7 para engajamento
- **Moderação (H1b, H2b, H3b):** Teste Welch entre grupos mediano-split → **perde ~30% poder** vs teste contínuo
- **Recomendação:** **n ≥ 80–100 por instituição (160–200 total)** para detectar efeitos médios com correção conservadora

⚠️ **Risco real:** Subpotência para **moderação** (H1b, H2b, H3b) e para **efeitos por tópico individual** (análise exploratória).

---

## 6. Plano de Análise — Adequação e Lacunas

### 6.1 Hipóteses confirmatórias (12 testes)
| Código | Dimensão | Modalidade | Teste |
|--------|----------|------------|-------|
| H1a | Compreensão | Acurácia (0–4) | t pareado |
| H1a-T | Compreensão | Tempo (s) | t pareado |
| H1a-E | Compreensão | Eficiência (acertos/s) | t pareado |
| H1b | Compreensão | Moderação (mediana split) | Welch |
| H2a | Memória | Acurácia | t pareado |
| H2a-T | Memória | Tempo | t pareado |
| H2a-E | Memória | Eficiência | t pareado |
| H2b | Memória | Moderação | Welch |
| H3a | Engajamento | Likert médio | t pareado |
| H3b | Engajamento | Moderação | Welch |

### 6.2 **Lacunas críticas no plano de análise:**

| Lacuna | Gravidade | Recomendação |
|--------|-----------|--------------|
| **Correção para comparações múltiplas** | 🔴 **Alta** | 12 testes confirmatórios → FWER ~0.46 sem correção. Usar **Holm-Bonferroni** ou **FDR (Benjamini-Hochberg)**. Pré-registrar. |
| **Modelagem multinível ignorada** | 🟡 Média | Dados são hierárquicos: itens (8) aninhados em participante × condição. **LMM/GLMM** > testes agregados. Permite: (a) modelar erro por item, (b) incluir covariáveis (posição, tempo, letramento contínuo), (c) testar interação condição × tópico. |
| **Mediana-split para moderação** | 🟡 Média | Perde poder e informação. Usar **letramento contínuo** como moderador em LMM (interação condição × letramento). |
| **Efeito de ordem não testado** | 🟡 Média | Adicionar `posição (1–8)` como preditor fixo; testar `condição × posição`. |
| **Assimetria de tempo (outliers)** | 🟡 Média | Tempos são assimétricos à direita. Usar **log(tempo)** ou modelo Gamma/Weibull; ou winsorizar (ex: p95). |
| **Análise por tópico (exploratória)** | 🟢 Baixa | Declarar como exploratória; corrigir por 8 comparações (FWER ou FDR). |
| **Análise de não-inferioridade?** | 🟢 Baixa | Se hipótese é "ícones não prejudicam", testar não-inferioridade (margem Δ). Atualmente só superioridade. |

---

## 7. Ética, Privacidade e Transparência

| Aspecto | Status | Observação |
|---------|--------|------------|
| **Consentimento informado** | ⚠️ **Parcial** | Tela inicial informa objetivo, pesquisador, contato, liberdade de sair. **Não há botão "Concordo" explícito** — avançar = consentimento implícito. |
| **Anonimato** | ✅ **Forte** | ID aleatório 5 dígitos; sem IP, cookies persistentes, fingerprinting |
| **Dados sensíveis** | ✅ **Nenhum** | Não coleta idade, gênero, raça, renda, saúde |
| **E-mail opcional** | ✅ **Criptografado client-side** | RSA-OAEP 2048; chave privada fora do Git; descriptografia só local |
| **Armazenamento** | ✅ **SheetDB (HTTPS)** + JSON local | Transmissão criptografada em trânsito |
| **Pré-registro** | ❌ **Ausente** | Hipóteses, plano de análise, critérios de exclusão, n-alvo **não pré-registrados** (OSF, AsPredicted, etc.) |
| **Dados abertos / materiais** | 🟡 **Parcial** | Código no repo; estímulos (PNG/SVG) no repo; dados brutos *não* públicos (contêm e-mails criptografados) |
| **Aprovação ética (CEP/CONEP)** | ❓ **Não documentado** | Verificar se projeto submetido a Comitê de Ética (resolução 466/2012 / 510/2016) |

---

## 8. Conformidade com Diretrizes CNPq (Portarias 2.664/3.004/2026)

| Diretriz | Conformidade | Ação |
|----------|--------------|------|
| **Autoria humana** | ✅ | IA usada apenas como ferramenta de código/análise; decisões teóricas e interpretativas são do pesquisador |
| **Transparência/declaração de uso de IA** | 🟡 | Declarar no manuscrito: "Código de análise e instrumentação desenvolvido com auxílio de IA generativa (revisado pelo autor)" |
| **Verificação de citações** | ✅ | Referências (BNT, Mini-VLAT, Pandey et al.) são reais e verificáveis |
| **Dados sensíveis/sigilo** | ✅ | Não coleta dados sensíveis; e-mail criptografado |
| **Viés algorítmico** | 🟡 | Randomização em JS (`Math.random()`) — não criptograficamente seguro, mas adequado para alocação experimental. Verificar balanceamento pós-coleta. |

---

## 9. Checklist de Pré-Registro Recomendado

Antes da coleta definitiva, registrar em **OSF / AsPredicted**:

1. **Hipóteses primárias** (H1a, H2a, H3a — acurácia) + **secundárias** (tempo, eficiência, moderação)
2. **Tamanho de amostra alvo** (n total, por instituição) + justificativa de poder
3. **Critérios de exclusão** (ex: tempo total < p5, > p95; acurácia numeracia = 0; straight-lining em Likert)
4. **Plano de análise confirmatório** (testes, correção múltipla, modelo primário)
5. **Análises exploratórias** declaradas como tal (por tópico, correlações tempo-desempenho, etc.)
6. **Dados e código** — compromisso de depositar em repositório (Zenodo/Figshare) pós-publicação

---

## 10. Resumo de Recomendações Prioritárias

| Prioridade | Item | Ação |
|------------|------|------|
| 🔴 **Crítica** | Correção múltipla | Aplicar **Holm-Bonferroni** às 12 hipóteses confirmatórias; pré-registrar |
| 🔴 **Crítica** | Modelagem multinível | Substituir testes t agregados por **LMM/GLMM** (participante como efeito aleatório; condição, posição, letramento como fixos) |
| 🔴 **Crítica** | Mediana-split | Usar **letramento contínuo** como moderador (interação em LMM) |
| 🟡 **Alta** | Efeito de ordem | Incluir `posição (1–8)` e `condição × posição` no modelo |
| 🟡 **Alta** | Confiabilidade de medida única | Reportar **ICC por condição**; considerar parcimônia: agregar só se α > 0.60 |
| 🟡 **Alta** | Tempo assimétrico | Transformar `log(tempo)` ou usar GLMM Gamma |
| 🟡 **Média** | Consentimento explícito | Adicionar checkbox "Li e concordo em participar" na tela inicial |
| 🟡 **Média** | Pré-registro | Registrar hipóteses e plano de análise no OSF antes da coleta |
| 🟢 **Baixa** | Análise por tópico | Declarar exploratória; corrigir por 8 comparações (FDR) |
| 🟢 **Baixa** | Não-inferioridade | Considerar margem Δ = 0.5 acertos (ou 10% tempo) se relevante |

---

## 11. Veredito Metodológico

> **O desenho intra-sujeito é apropriado e bem implementado (randomização 4/4, ordem aleatória, equivalência de gabaritos validada pixel-a-pixel contra dados oficiais do Censo 2022). Os instrumentos (BNT, Mini-VLAT) são padrão-ouro na área.**
>
> **As principais fragilidades são:**
> 1. **Absência de correção para comparações múltiplas** (12 testes confirmatórios → risco alto de falso positivo)
> 2. **Análise baseada em agregados (t pareado) em vez de modelo multinível** — perde potência, ignora estrutura hierárquica, não controla efeitos de ordem/posição
> 3. **Moderação via mediana-split** — perde ~30% de poder e introduz viés de categorização
> 4. **Confiabilidade baixa nas medidas de compreensão/memória** (1 item por célula condição×tópico)
> 5. **Falta de pré-registro e consentimento explícito** — necessário para padrões atuais de transparência (CNPq, periódicos A1)
>
> **Com as correções acima (especialmente LMM + Holm-Bonferroni + letramento contínuo), o estudo tem rigor metodológico para publicação em periódico qualificado (Qualis A1/A2 em Psicologia/Design/Ciência da Informação).**

---

## 12. Próximos Passos Sugeridos (Roadmap)

| Etapa | Ação | Arquivo/Tool |
|-------|------|--------------|
| 1 | Pré-registrar hipóteses e plano de análise | OSF / AsPredicted |
| 2 | Adicionar consentimento explícito na tela inicial | `index.html`, `homologacao/index.html` |
| 3 | Implementar LMM no painel de análise (R `lme4` / Python `statsmodels` / Jamovi) | `painel/` — novo módulo |
| 4 | Aplicar Holm-Bonferroni nas 12 hipóteses | `painel/stats.js` — adicionar `p.adjust(method="holm")` |
| 5 | Substituir mediana-split por interação contínua | `painel/stats.js` — `validarHipoteses()` |
| 6 | Adicionar `posição` como preditor e testar `condição × posição` | `painel/stats.js` |
| 7 | Reportar ICC por condição (compreensão, memória, engajamento) | `painel/stats.js` |
| 8 | Transformar tempos (`log`) ou usar GLMM Gamma | `painel/stats.js` |
| 9 | Rodar simulação de poder com parâmetros observados (piloto) | `tests/power_sim.R` / `.py` |
| 10 | Depositar dados anonimizados + código de análise em repositório aberto (pós-coleta) | Zenodo / Figshare |

---

## 13. Comandos de Validação Rápida

```bash
# 1. Testes unitários e consistência (Node.js)
cd "C:\Users\gakim\Modelo Experimento\experimental-instrument"
node tests/calculos.test.js

# 2. Auditoria externa contra IBGE/SIDRA (requer internet)
python -X utf8 tests/auditoria_censo2022.py

# 3. Teste E2E completo (Playwright/Chromium)
python tests/bot_teste_e2e.py

# 4. Descriptografar e-mails coletados (local, requer chave privada)
node scripts/descriptografar_emails.js
# ou com arquivo JSON exportado:
node scripts/descriptografar_emails.js caminho/para/export.json
```

---

**Fim do relatório de auditoria metodológica.**  
*Documento gerado automaticamente em 02/12/2026.*
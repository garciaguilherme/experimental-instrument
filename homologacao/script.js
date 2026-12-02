// ==========================================================================
// INSTRUMENTO EXPERIMENTAL — HOMOLOGAÇÃO (ESCOLHA FINAL + LIKERT ÚNICO)
// Pesquisador: Guilherme da Costa Garcia (ESDI/UERJ)
// Diferenças em relação à versão de produção:
//   1. Remove as escalas Likert de engajamento das 8 telas individuais de memória.
//   2. Inclui, ao final, escolha forçada entre as 2 versões (com ícones vs. sem ícones)
//      de 1 tópico sorteado aleatoriamente entre os 8 anteriores (ordem A/B aleatória).
//   3. Aplica a escala Likert de engajamento (3 itens) apenas ao gráfico escolhido.
//   4. Salva apenas localmente (localStorage + download JSON); NÃO envia ao SheetDB.
// ==========================================================================

const NUM_GRAFICOS = 8;
const MODO_HOMOLOGACAO = "homologacao_escolha_final";

// Gabaritos para cálculo de acurácia
const GABARITO_NUMERACIA = {
  num1: 30,
  num2: 25,
  num3: 20,
  num4: 50
};

const GABARITO_VLAT = {
  vlat1: "Falso",
  vlat2: "Grã-Bretanha",
  vlat3: "30 – 40 km",
  vlat4: "Verdadeiro",
  vlat5: "17,6%",
  vlat6: "Xangai",
  vlat7: "$6,1",
  vlat8: "$50,54",
  vlat9: "40,51 Mbps",
  vlat10: "$0,69",
  vlat11: "1 para 2",
  vlat12: "Falso"
};

const OPCOES_VLAT = {
  vlat1: 2,
  vlat2: 4,
  vlat3: 4,
  vlat4: 2,
  vlat5: 4,
  vlat6: 4,
  vlat7: 4,
  vlat8: 4,
  vlat9: 4,
  vlat10: 4,
  vlat11: 4,
  vlat12: 2
};

// 8 tópicos de dados do Censo 2022 (reutiliza ../assets/experimento/)
const DADOS_GRAFICOS = [
  {
    id: 1,
    tema: "Uso de Bicicleta (%)",
    imgControle: "../assets/experimento/1.png",
    imgExperimental: "../assets/experimento/2.png",
    compreensao: {
      pergunta: "Qual é a diferença aproximada no uso de bicicleta entre a região Norte e a região Sudeste?",
      opcoes: [
        { valor: "a", texto: "aprox. 3%" },
        { valor: "b", texto: "aprox. 5%" },
        { valor: "c", texto: "aprox. 6%" },
        { valor: "d", texto: "aprox. 10%" }
      ],
      correta: "b"
    },
    memoria: {
      pergunta: "Que região apresentava o maior uso de bicicletas?",
      opcoes: [
        { valor: "a", texto: "Centro-Oeste" },
        { valor: "b", texto: "Nordeste" },
        { valor: "c", texto: "Norte" }
      ],
      correta: "c"
    }
  },
  {
    id: 2,
    tema: "Uso de Automóveis (%)",
    imgControle: "../assets/experimento/3.png",
    imgExperimental: "../assets/experimento/4.png",
    compreensao: {
      pergunta: "Qual é a diferença aproximada no uso de automóveis entre a região Sul e a região Norte?",
      opcoes: [
        { valor: "a", texto: "aprox. 5%" },
        { valor: "b", texto: "aprox. 15%" },
        { valor: "c", texto: "aprox. 25%" },
        { valor: "d", texto: "aprox. 50%" }
      ],
      correta: "c"
    },
    memoria: {
      pergunta: "Que regiões apresentavam o menor uso de automóveis?",
      opcoes: [
        { valor: "a", texto: "Norte e Sudeste" },
        { valor: "b", texto: "Nordeste" },
        { valor: "c", texto: "Norte e Nordeste" }
      ],
      correta: "c"
    }
  },
  {
    id: 3,
    tema: "Arborização (%)",
    imgControle: "../assets/experimento/5.png",
    imgExperimental: "../assets/experimento/6.png",
    compreensao: {
      pergunta: "Qual é a diferença aproximada de arborização entre a região Centro-Oeste e a região Sul?",
      opcoes: [
        { valor: "a", texto: "aprox. 1%" },
        { valor: "b", texto: "aprox. 5%" },
        { valor: "c", texto: "aprox. 10%" },
        { valor: "d", texto: "aprox. 80%" }
      ],
      correta: "c"
    },
    memoria: {
      pergunta: "Que regiões apresentavam a mesma arborização que a região Sul?",
      opcoes: [
        { valor: "a", texto: "Norte" },
        { valor: "b", texto: "Sudeste" },
        { valor: "c", texto: "Centro-Oeste" }
      ],
      correta: "b"
    }
  },
  {
    id: 4,
    tema: "Conexão à rede de água (%)",
    imgControle: "../assets/experimento/7.png",
    imgExperimental: "../assets/experimento/8.png",
    compreensao: {
      pergunta: "Se considerarmos a conexão à rede de água na região Sudeste como 100%, a da região Norte representa aproximadamente quanto?",
      opcoes: [
        { valor: "a", texto: "aprox. 25%" },
        { valor: "b", texto: "aprox. 45%" },
        { valor: "c", texto: "aprox. 65%" },
        { valor: "d", texto: "aprox. 85%" }
      ],
      correta: "c"
    },
    memoria: {
      pergunta: "Que região tem menos conexão com a rede de água?",
      opcoes: [
        { valor: "a", texto: "Sudeste" },
        { valor: "b", texto: "Nordeste" },
        { valor: "c", texto: "Norte" }
      ],
      correta: "c"
    }
  },
  {
    id: 5,
    tema: "População por região",
    imgControle: "../assets/experimento/9.png",
    imgExperimental: "../assets/experimento/10.png",
    compreensao: {
      pergunta: "Se considerarmos a população da região Sudeste como 100%, a da região Sul representa aproximadamente quanto?",
      opcoes: [
        { valor: "a", texto: "aprox. 15%" },
        { valor: "b", texto: "aprox. 35%" },
        { valor: "c", texto: "aprox. 55%" },
        { valor: "d", texto: "aprox. 75%" }
      ],
      correta: "b"
    },
    memoria: {
      pergunta: "Que regiões têm menos população?",
      opcoes: [
        { valor: "a", texto: "Norte e Centro-oeste" },
        { valor: "b", texto: "Norte" },
        { valor: "c", texto: "Centro-oeste" }
      ],
      correta: "a"
    }
  },
  {
    id: 6,
    tema: "População rural por região (%)",
    imgControle: "../assets/experimento/11.png",
    imgExperimental: "../assets/experimento/12.png",
    compreensao: {
      pergunta: "Se considerarmos a população rural da região Nordeste como 100%, a da região Sudeste representa aproximadamente quanto?",
      opcoes: [
        { valor: "a", texto: "aprox. 10%" },
        { valor: "b", texto: "aprox. 25%" },
        { valor: "c", texto: "aprox. 50%" },
        { valor: "d", texto: "aprox. 75%" }
      ],
      correta: "b"
    },
    memoria: {
      pergunta: "Quais regiões apresentavam os maiores percentuais de população rural?",
      opcoes: [
        { valor: "a", texto: "Sul e Centro-Oeste" },
        { valor: "b", texto: "Norte e Nordeste" },
        { valor: "c", texto: "Sudeste e Sul" }
      ],
      correta: "b"
    }
  },
  {
    id: 7,
    tema: "População urbana por região (%)",
    imgControle: "../assets/experimento/13.png",
    imgExperimental: "../assets/experimento/14.png",
    compreensao: {
      pergunta: "Qual é a diferença aproximada de população urbana entre a região Sul e a região Nordeste?",
      opcoes: [
        { valor: "a", texto: "aprox. 2%" },
        { valor: "b", texto: "aprox. 10%" },
        { valor: "c", texto: "aprox. 20%" },
        { valor: "d", texto: "aprox. 30%" }
      ],
      correta: "b"
    },
    memoria: {
      pergunta: "Quais regiões apresentavam os menores percentuais de população urbana?",
      opcoes: [
        { valor: "a", texto: "Sul e Sudeste" },
        { valor: "b", texto: "Centro-Oeste e Sul" },
        { valor: "c", texto: "Norte e Nordeste" }
      ],
      correta: "c"
    }
  },
  {
    id: 8,
    tema: "População de 70 anos ou mais (%)",
    imgControle: "../assets/experimento/15.png",
    imgExperimental: "../assets/experimento/16.png",
    compreensao: {
      pergunta: "Se considerarmos o valor de população com 70 anos ou mais na região Sudeste como 100%, o da região Norte representa aproximadamente quanto?",
      opcoes: [
        { valor: "a", texto: "aprox. 4%" },
        { valor: "b", texto: "aprox. 50%" },
        { valor: "c", texto: "aprox. 80%" },
        { valor: "d", texto: "aprox. 95%" }
      ],
      correta: "b"
    },
    memoria: {
      pergunta: "Que regiões apresentavam a maior população de 70 anos ou mais?",
      opcoes: [
        { valor: "a", texto: "Norte e Sudeste" },
        { valor: "b", texto: "Nordeste e Centro-Oeste" },
        { valor: "c", texto: "Sul e Sudeste" }
      ],
      correta: "c"
    }
  }
];

// ================================
// ESTADO GLOBAL DO EXPERIMENTO
// ================================
let participanteId = "";
let instituicao = "ESDI";
let alocacaoGraficos = [];
let parPreferencia = null;
let respostas = {
  modo: MODO_HOMOLOGACAO,
  id_participante: "",
  instituicao: "",
  numeracia: {},
  vlat: {},
  graficos: {},
  preferencia: {},
  tempos: {}
};
let tempoInicio = Date.now();
let tempoInicioTela = Date.now();
let tempoTotalFinal = null;

// ================================
// RANDOMIZAÇÃO INTRA-SUJEITO + PAR DE PREFERÊNCIA
// ================================
function embaralhar(arr) {
  const copia = [...arr];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function gerarAlocacaoGraficos() {
  const condicoes = embaralhar([
    "com_icones", "com_icones", "com_icones", "com_icones",
    "sem_icones", "sem_icones", "sem_icones", "sem_icones"
  ]);

  const dadosOrdenados = embaralhar(DADOS_GRAFICOS);

  alocacaoGraficos = dadosOrdenados.map((dado, index) => {
    const condicao = condicoes[index];
    return {
      index: index + 1,
      id: dado.id,
      tema: dado.tema,
      condicao: condicao,
      imgSrc: condicao === "com_icones" ? dado.imgExperimental : dado.imgControle,
      dado: dado
    };
  });
}

function sortearParPreferencia() {
  const escolhido = alocacaoGraficos[Math.floor(Math.random() * alocacaoGraficos.length)];
  const iconesNaEsquerda = Math.random() < 0.5;

  const opcaoA = iconesNaEsquerda
    ? { letra: "A", condicao: "com_icones", imgSrc: escolhido.dado.imgExperimental }
    : { letra: "A", condicao: "sem_icones", imgSrc: escolhido.dado.imgControle };

  const opcaoB = iconesNaEsquerda
    ? { letra: "B", condicao: "sem_icones", imgSrc: escolhido.dado.imgControle }
    : { letra: "B", condicao: "com_icones", imgSrc: escolhido.dado.imgExperimental };

  parPreferencia = {
    id_topico: escolhido.id,
    tema: escolhido.tema,
    ordem_vista_anteriormente: escolhido.index,
    condicao_vista_anteriormente: escolhido.condicao,
    opcaoA,
    opcaoB
  };

  renderizarTelaPreferencia();
}

function renderizarTelaPreferencia() {
  if (!parPreferencia) return;

  const pill = document.getElementById("preferencia-tema-pill");
  const imgA = document.getElementById("img-pref-A");
  const imgB = document.getElementById("img-pref-B");

  if (pill) pill.textContent = `Tema: ${parPreferencia.tema}`;
  if (imgA) {
    imgA.src = parPreferencia.opcaoA.imgSrc;
    imgA.alt = `Opção A — ${parPreferencia.tema}`;
  }
  if (imgB) {
    imgB.src = parPreferencia.opcaoB.imgSrc;
    imgB.alt = `Opção B — ${parPreferencia.tema}`;
  }
}

function prepararTelaAvaliacaoPreferido(letraEscolhida) {
  if (!parPreferencia) return;
  const opcao = letraEscolhida === "B" ? parPreferencia.opcaoB : parPreferencia.opcaoA;

  const rotulo = document.getElementById("escolhido-rotulo");
  const temaEl = document.getElementById("escolhido-tema");
  const imgEl = document.getElementById("img-grafico-escolhido");

  if (rotulo) rotulo.textContent = `Gráfico selecionado: Opção ${opcao.letra}`;
  if (temaEl) temaEl.textContent = parPreferencia.tema;
  if (imgEl) {
    imgEl.src = opcao.imgSrc;
    imgEl.alt = `Gráfico escolhido (Opção ${opcao.letra}) — ${parPreferencia.tema}`;
  }
}

// ================================
// GERAÇÃO DINÂMICA DOS 8 GRÁFICOS (SEM LIKERT INDIVIDUAL)
// ================================
function gerarTelasGraficos() {
  gerarAlocacaoGraficos();
  sortearParPreferencia();

  const container = document.getElementById("graficos-container");
  if (!container) return;

  let html = "";

  alocacaoGraficos.forEach((item, idx) => {
    const num = idx + 1;
    const dado = item.dado;

    let opcoesCompHtml = "";
    dado.compreensao.opcoes.forEach(op => {
      opcoesCompHtml += `
        <label class="radio-label">
          <input type="radio" name="g${num}_comp" value="${op.valor}" required />
          <strong>${op.valor})</strong> ${op.texto}
        </label>
      `;
    });

    html += `
    <!-- GRÁFICO ${num}: COMPREENSÃO -->
    <section id="tela-grafico${num}" class="tela" aria-label="Gráfico ${num} - Compreensão">
      <div class="conteudo">
        <div class="grafico-header">
          <h2>Gráfico ${num} de ${NUM_GRAFICOS}: ${dado.tema}</h2>
          <p class="instrucoes" style="margin-bottom: 10px;">Observe atentamente a visualização abaixo e responda à pergunta:</p>
        </div>

        <div class="grafico-experimento-container">
          <img src="${item.imgSrc}" alt="${dado.tema}" class="grafico-experimento" />
        </div>

        <div class="pergunta-card">
          <p><strong>${dado.compreensao.pergunta}</strong></p>
          ${opcoesCompHtml}
        </div>

        <button type="button" id="btn-g${num}-comp-avancar" class="btn-primary btn-avancar-comp" data-id="${num}">
          Avançar
        </button>
      </div>
    </section>
    `;

    let opcoesMemHtml = "";
    dado.memoria.opcoes.forEach(op => {
      opcoesMemHtml += `
        <label class="radio-label">
          <input type="radio" name="g${num}_mem" value="${op.valor}" required />
          <strong>${op.valor})</strong> ${op.texto}
        </label>
      `;
    });

    html += `
    <!-- GRÁFICO ${num}: RECORDAÇÃO (SOMENTE MEMÓRIA) -->
    <section id="tela-memoria${num}" class="tela" aria-label="Gráfico ${num} - Recordação">
      <div class="conteudo">
        <div class="grafico-header">
          <h2>Gráfico ${num} de ${NUM_GRAFICOS}: ${dado.tema}</h2>
          <div class="instrucoes-memoria">
            Responda à questão abaixo com base no gráfico que você acabou de visualizar na tela anterior.
          </div>
        </div>

        <div class="pergunta-card">
          <p><strong>${dado.memoria.pergunta}</strong></p>
          ${opcoesMemHtml}
        </div>

        <button type="button" id="btn-g${num}-mem-avancar" class="btn-primary btn-avancar-mem" data-id="${num}">
          Avançar
        </button>
      </div>
    </section>
    `;
  });

  container.innerHTML = html;
  conectarBotoesGraficos();
  atualizarMenuDebug();
}

// ================================
// CONTROLE DE NAVEGAÇÃO E PROGRESSO
// ================================
const ORDEM_TELAS = [
  "tela-inicial",
  "tela-numeracia",
  "tela-minivlat-1",
  "tela-minivlat-2",
  "tela-minivlat-3",
  "tela-minivlat-4",
  "tela-transicao",
  "tela-grafico1",
  "tela-memoria1",
  "tela-grafico2",
  "tela-memoria2",
  "tela-grafico3",
  "tela-memoria3",
  "tela-grafico4",
  "tela-memoria4",
  "tela-grafico5",
  "tela-memoria5",
  "tela-grafico6",
  "tela-memoria6",
  "tela-grafico7",
  "tela-memoria7",
  "tela-grafico8",
  "tela-memoria8",
  "tela-preferencia",
  "tela-avaliacao-preferido",
  "tela-final"
];

function mostrarTela(idTela) {
  if (idTela === "tela-avaliacao-preferido" && !respostas.preferencia.opcao_escolhida) {
    // Fallback amigável caso navegue via ?debug=1 diretamente para a tela de avaliação
    prepararTelaAvaliacaoPreferido("A");
  }

  document.querySelectorAll(".tela").forEach(t => t.classList.remove("ativo"));
  const tela = document.getElementById(idTela);
  if (tela) {
    tela.classList.add("ativo");
  }
  tempoInicioTela = Date.now();
  window.scrollTo(0, 0);

  const idx = ORDEM_TELAS.indexOf(idTela);
  const barra = document.getElementById("barra-progresso");
  if (barra && idx >= 0) {
    const percent = Math.round((idx / (ORDEM_TELAS.length - 1)) * 100);
    barra.style.width = percent + "%";
  }
}

function salvarLocalStorage() {
  try {
    localStorage.setItem("respostas_experimento_homologacao", JSON.stringify(respostas));
  } catch (err) {
    console.warn("Não foi possível salvar no localStorage:", err);
  }
}

function obterTempoTotal() {
  if (tempoTotalFinal !== null) return tempoTotalFinal;
  return Math.round((Date.now() - tempoInicio) / 1000);
}

function obterTempoTela() {
  return Number(((Date.now() - tempoInicioTela) / 1000).toFixed(2));
}

function getRadioValue(name) {
  const radios = document.getElementsByName(name);
  for (let i = 0; i < radios.length; i++) {
    if (radios[i].checked) return radios[i].value;
  }
  return null;
}

// ================================
// CÁLCULO DE RESULTADOS E EXPORTAÇÃO LOCAL (JSON)
// ================================
function calcularEstatisticas() {
  let acertosNumeracia = 0;
  if (parseInt(respostas.numeracia.num1, 10) === GABARITO_NUMERACIA.num1) acertosNumeracia++;
  if (parseFloat(respostas.numeracia.num2) === GABARITO_NUMERACIA.num2) acertosNumeracia++;
  if (parseInt(respostas.numeracia.num3, 10) === GABARITO_NUMERACIA.num3) acertosNumeracia++;
  if (parseFloat(respostas.numeracia.num4) === GABARITO_NUMERACIA.num4) acertosNumeracia++;

  let acertosVlatBrutos = 0;
  let pontuacaoVlat = 0;
  for (let i = 1; i <= 12; i++) {
    const chave = "vlat" + i;
    const resp = respostas.vlat[chave];
    const respLimpa = resp ? resp.toString().trim() : "";
    if (!respLimpa) continue;

    if (respLimpa === GABARITO_VLAT[chave]) {
      acertosVlatBrutos++;
      pontuacaoVlat += 1;
    } else {
      const numOpcoes = OPCOES_VLAT[chave] || 4;
      pontuacaoVlat -= 1 / (numOpcoes - 1);
    }
  }

  let compIconesAcertos = 0;
  let compSemIconesAcertos = 0;
  let memIconesAcertos = 0;
  let memSemIconesAcertos = 0;
  const tempoCompIcones = [];
  const tempoCompSemIcones = [];
  const tempoMemIcones = [];
  const tempoMemSemIcones = [];

  alocacaoGraficos.forEach((item, idx) => {
    const num = idx + 1;
    const respGrafico = respostas.graficos["g" + num] || {};
    const dado = item.dado;

    const compCorreta = respGrafico.compreensao === dado.compreensao.correta;
    const memCorreta = respGrafico.memoria === dado.memoria.correta;

    const tComp = typeof respGrafico.tempo_comp_seg === "number" && Number.isFinite(respGrafico.tempo_comp_seg)
      ? respGrafico.tempo_comp_seg
      : null;
    const tMem = typeof respGrafico.tempo_mem_seg === "number" && Number.isFinite(respGrafico.tempo_mem_seg)
      ? respGrafico.tempo_mem_seg
      : null;

    if (item.condicao === "com_icones") {
      if (compCorreta) compIconesAcertos++;
      if (memCorreta) memIconesAcertos++;
      if (tComp !== null) tempoCompIcones.push(tComp);
      if (tMem !== null) tempoMemIcones.push(tMem);
    } else {
      if (compCorreta) compSemIconesAcertos++;
      if (memCorreta) memSemIconesAcertos++;
      if (tComp !== null) tempoCompSemIcones.push(tComp);
      if (tMem !== null) tempoMemSemIcones.push(tMem);
    }
  });

  const mediaArr = arr => arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : null;
  const pref = respostas.preferencia || {};
  const e1 = parseInt(pref.e1, 10);
  const e2 = parseInt(pref.e2, 10);
  const e3 = parseInt(pref.e3, 10);
  const engajamentoPreferido = (Number.isFinite(e1) && Number.isFinite(e2) && Number.isFinite(e3))
    ? Number(((e1 + e2 + e3) / 3).toFixed(2))
    : null;

  return {
    acertos_numeracia: acertosNumeracia,
    acertos_vlat: Number(pontuacaoVlat.toFixed(2)),
    acertos_vlat_brutos: acertosVlatBrutos,
    comp_com_icones_acertos: compIconesAcertos,
    comp_sem_icones_acertos: compSemIconesAcertos,
    mem_com_icones_acertos: memIconesAcertos,
    mem_sem_icones_acertos: memSemIconesAcertos,
    tempo_comp_medio_com_icones: mediaArr(tempoCompIcones),
    tempo_comp_medio_sem_icones: mediaArr(tempoCompSemIcones),
    tempo_mem_medio_com_icones: mediaArr(tempoMemIcones),
    tempo_mem_medio_sem_icones: mediaArr(tempoMemSemIcones),
    preferencia_condicao: pref.condicao_preferida || null,
    preferencia_mesma_condicao_vista_antes: typeof pref.preferiu_condicao_vista_antes === "boolean"
      ? pref.preferiu_condicao_vista_antes
      : null,
    engajamento_preferido_media: engajamentoPreferido,
    tempo_escolha_preferencia_seg: typeof pref.tempo_escolha_seg === "number" ? pref.tempo_escolha_seg : null,
    tempo_avaliacao_preferido_seg: typeof pref.tempo_avaliacao_seg === "number" ? pref.tempo_avaliacao_seg : null
  };
}

function montarExportacao() {
  const estatisticas = calcularEstatisticas();
  const pref = respostas.preferencia || {};

  return {
    modo: MODO_HOMOLOGACAO,
    id_participante: participanteId || "HOMOLOGACAO",
    instituicao: instituicao,
    timestamp: new Date().toISOString(),
    tempo_total_segundos: obterTempoTotal(),
    alocacao_graficos: alocacaoGraficos.map(a => ({
      ordem: a.index,
      id_topico: a.id,
      tema: a.tema,
      condicao: a.condicao,
      imagem: a.imgSrc
    })),
    preferencia_final: parPreferencia ? {
      id_topico: parPreferencia.id_topico,
      tema: parPreferencia.tema,
      ordem_vista_anteriormente: parPreferencia.ordem_vista_anteriormente,
      condicao_vista_anteriormente: parPreferencia.condicao_vista_anteriormente,
      opcao_A_condicao: parPreferencia.opcaoA.condicao,
      opcao_B_condicao: parPreferencia.opcaoB.condicao,
      opcao_escolhida: pref.opcao_escolhida || null,
      condicao_preferida: pref.condicao_preferida || null,
      preferiu_condicao_vista_antes: typeof pref.preferiu_condicao_vista_antes === "boolean"
        ? pref.preferiu_condicao_vista_antes
        : null,
      tempo_escolha_seg: typeof pref.tempo_escolha_seg === "number" ? pref.tempo_escolha_seg : null,
      avaliacao_likert: {
        e1: pref.e1 ? parseInt(pref.e1, 10) : null,
        e2: pref.e2 ? parseInt(pref.e2, 10) : null,
        e3: pref.e3 ? parseInt(pref.e3, 10) : null,
        media: estatisticas.engajamento_preferido_media
      },
      tempo_avaliacao_seg: typeof pref.tempo_avaliacao_seg === "number" ? pref.tempo_avaliacao_seg : null
    } : null,
    resumo_desempenho: estatisticas,
    respostas: respostas
  };
}

function renderizarResumoFinal() {
  const grid = document.getElementById("resumo-homologacao-grid");
  if (!grid) return;

  const est = calcularEstatisticas();
  const labelCondicao = c => c === "com_icones" ? "Com ícones" : (c === "sem_icones" ? "Sem ícones (barras)" : "—");
  const fmtTempo = v => v !== null ? `${v} s` : "—";

  const itens = [
    { label: "Compreensão (ícones vs. barras)", valor: `${est.comp_com_icones_acertos}/4 vs. ${est.comp_sem_icones_acertos}/4` },
    { label: "Memória (ícones vs. barras)", valor: `${est.mem_com_icones_acertos}/4 vs. ${est.mem_sem_icones_acertos}/4` },
    { label: "Tempo médio Comp. (ícones vs. barras)", valor: `${fmtTempo(est.tempo_comp_medio_com_icones)} vs. ${fmtTempo(est.tempo_comp_medio_sem_icones)}` },
    { label: "Preferência final escolhida", valor: labelCondicao(est.preferencia_condicao) },
    { label: "Engajamento (Likert do escolhido)", valor: est.engajamento_preferido_media !== null ? `${est.engajamento_preferido_media} / 5` : "—" },
    { label: "Tempo total da sessão", valor: `${obterTempoTotal()} s` }
  ];

  grid.innerHTML = itens.map(i => `
    <div class="resumo-item">
      <span class="resumo-item-label">${i.label}</span>
      <span class="resumo-item-valor">${i.valor}</span>
    </div>
  `).join("");
}

function baixarJsonLocal() {
  const dataExport = montarExportacao();
  const blob = new Blob([JSON.stringify(dataExport, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `homologacao_${participanteId || "sessao"}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// ================================
// EVENTOS DOS GRÁFICOS E ETAPA DE PREFERÊNCIA
// ================================
function conectarBotoesGraficos() {
  document.querySelectorAll(".btn-avancar-comp").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const id = parseInt(e.currentTarget.getAttribute("data-id"), 10);
      const comp = getRadioValue(`g${id}_comp`);

      if (!comp) {
        alert("Por favor, selecione uma alternativa para a pergunta de compreensão antes de avançar.");
        return;
      }

      if (!respostas.graficos[`g${id}`]) {
        respostas.graficos[`g${id}`] = {};
      }
      respostas.graficos[`g${id}`].compreensao = comp;
      respostas.graficos[`g${id}`].condicao = alocacaoGraficos[id - 1].condicao;
      respostas.graficos[`g${id}`].tema = alocacaoGraficos[id - 1].tema;
      respostas.graficos[`g${id}`].tempo_comp_seg = obterTempoTela();
      salvarLocalStorage();

      mostrarTela(`tela-memoria${id}`);
    });
  });

  document.querySelectorAll(".btn-avancar-mem").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const id = parseInt(e.currentTarget.getAttribute("data-id"), 10);
      const mem = getRadioValue(`g${id}_mem`);

      if (!mem) {
        alert("Por favor, responda à pergunta de recordação (memória) antes de prosseguir.");
        return;
      }

      if (!respostas.graficos[`g${id}`]) {
        respostas.graficos[`g${id}`] = {};
      }
      respostas.graficos[`g${id}`].memoria = mem;
      respostas.graficos[`g${id}`].tempo_mem_seg = obterTempoTela();
      salvarLocalStorage();

      if (id < NUM_GRAFICOS) {
        mostrarTela(`tela-grafico${id + 1}`);
      } else {
        mostrarTela("tela-preferencia");
      }
    });
  });
}

function conectarEtapaPreferencia() {
  const radiosPref = document.querySelectorAll('input[name="pref_escolha"]');
  const cardA = document.getElementById("card-pref-A");
  const cardB = document.getElementById("card-pref-B");
  const labelA = document.getElementById("label-pref-A");
  const labelB = document.getElementById("label-pref-B");

  function sincronizarSelecaoPref() {
    const val = getRadioValue("pref_escolha");
    if (cardA) cardA.classList.toggle("selecionado", val === "A");
    if (cardB) cardB.classList.toggle("selecionado", val === "B");
    if (labelA) labelA.classList.toggle("selecionado", val === "A");
    if (labelB) labelB.classList.toggle("selecionado", val === "B");
  }

  radiosPref.forEach(radio => {
    radio.addEventListener("change", sincronizarSelecaoPref);
  });

  // Permite também clicar diretamente na imagem do gráfico para selecionar A ou B
  [cardA, cardB].forEach(card => {
    if (!card) return;
    card.addEventListener("click", () => {
      const opt = card.getAttribute("data-opcao");
      const radio = document.getElementById(`radio-pref-${opt}`);
      if (radio) {
        radio.checked = true;
        sincronizarSelecaoPref();
      }
    });
  });

  const btnPrefAvancar = document.getElementById("btn-pref-avancar");
  if (btnPrefAvancar) {
    btnPrefAvancar.addEventListener("click", () => {
      const escolha = getRadioValue("pref_escolha");
      if (!escolha) {
        alert("Por favor, escolha qual dos dois gráficos você prefere (Opção A ou Opção B) antes de avançar.");
        return;
      }

      const opcaoObj = escolha === "B" ? parPreferencia.opcaoB : parPreferencia.opcaoA;
      respostas.preferencia = {
        id_topico: parPreferencia.id_topico,
        tema: parPreferencia.tema,
        ordem_vista_anteriormente: parPreferencia.ordem_vista_anteriormente,
        condicao_vista_anteriormente: parPreferencia.condicao_vista_anteriormente,
        opcao_A_condicao: parPreferencia.opcaoA.condicao,
        opcao_B_condicao: parPreferencia.opcaoB.condicao,
        opcao_escolhida: escolha,
        condicao_preferida: opcaoObj.condicao,
        preferiu_condicao_vista_antes: opcaoObj.condicao === parPreferencia.condicao_vista_anteriormente,
        tempo_escolha_seg: obterTempoTela()
      };
      salvarLocalStorage();

      prepararTelaAvaliacaoPreferido(escolha);
      mostrarTela("tela-avaliacao-preferido");
    });
  }

  const btnAvalAvancar = document.getElementById("btn-aval-pref-avancar");
  if (btnAvalAvancar) {
    btnAvalAvancar.addEventListener("click", () => {
      const e1 = getRadioValue("pref_e1");
      const e2 = getRadioValue("pref_e2");
      const e3 = getRadioValue("pref_e3");

      if (!e1 || !e2 || !e3) {
        alert("Por favor, responda a todas as 3 perguntas de avaliação do gráfico selecionado.");
        return;
      }

      respostas.preferencia.e1 = e1;
      respostas.preferencia.e2 = e2;
      respostas.preferencia.e3 = e3;
      respostas.preferencia.tempo_avaliacao_seg = obterTempoTela();

      if (tempoTotalFinal === null) {
        tempoTotalFinal = Math.round((Date.now() - tempoInicio) / 1000);
      }

      salvarLocalStorage();

      const badgeElem = document.getElementById("id-participante-display");
      if (badgeElem) {
        badgeElem.textContent = participanteId || "HOMOLOGACAO";
      }
      renderizarResumoFinal();
      mostrarTela("tela-final");
    });
  }
}

// ================================
// ATUALIZAÇÃO DO MENU DE DEBUG
// ================================
function atualizarMenuDebug() {
  const debugDropdown = document.getElementById("debug-dropdown");
  if (!debugDropdown) return;

  debugDropdown.innerHTML = '<option value="">Selecione...</option>';
  const telas = document.querySelectorAll(".tela");
  telas.forEach(tela => {
    const option = document.createElement("option");
    option.value = tela.id;
    option.textContent = tela.getAttribute("aria-label") || tela.id;
    debugDropdown.appendChild(option);
  });
}

// ================================
// INICIALIZAÇÃO
// ================================
window.addEventListener("DOMContentLoaded", () => {
  gerarTelasGraficos();
  conectarEtapaPreferencia();

  const urlParams = new URLSearchParams(window.location.search);
  const telaParam = urlParams.get("tela") || window.location.hash.replace("#", "");
  if (telaParam && document.getElementById(telaParam)) {
    mostrarTela(telaParam);
  } else {
    mostrarTela("tela-inicial");
  }

  if (urlParams.get("debug") === "1") {
    const debugMenu = document.getElementById("debug-menu");
    if (debugMenu) {
      debugMenu.style.display = "block";
      debugMenu.removeAttribute("aria-hidden");
    }
  }

  document.getElementById("btn-iniciar").addEventListener("click", () => {
    const instSelect = document.getElementById("instituicao-select");
    instituicao = instSelect ? instSelect.value : "ESDI";

    tempoInicio = Date.now();
    tempoTotalFinal = null;

    const numAleatorio = Math.floor(10000 + Math.random() * 90000);
    participanteId = `${instituicao}${numAleatorio}`;

    respostas.id_participante = participanteId;
    respostas.instituicao = instituicao;
    salvarLocalStorage();

    mostrarTela("tela-numeracia");
  });

  document.getElementById("form-numeracia").addEventListener("submit", e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    respostas.numeracia = {
      num1: fd.get("num1"),
      num2: fd.get("num2"),
      num3: fd.get("num3"),
      num4: fd.get("num4")
    };
    respostas.tempos.numeracia_seg = obterTempoTela();
    salvarLocalStorage();
    mostrarTela("tela-minivlat-1");
  });

  document.getElementById("form-minivlat-1").addEventListener("submit", e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    for (let i = 1; i <= 3; i++) {
      respostas.vlat["vlat" + i] = fd.get("vlat" + i) || "";
    }
    respostas.tempos.minivlat_p1_seg = obterTempoTela();
    salvarLocalStorage();
    mostrarTela("tela-minivlat-2");
  });

  document.getElementById("form-minivlat-2").addEventListener("submit", e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    for (let i = 4; i <= 6; i++) {
      respostas.vlat["vlat" + i] = fd.get("vlat" + i) || "";
    }
    respostas.tempos.minivlat_p2_seg = obterTempoTela();
    salvarLocalStorage();
    mostrarTela("tela-minivlat-3");
  });

  document.getElementById("form-minivlat-3").addEventListener("submit", e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    for (let i = 7; i <= 9; i++) {
      respostas.vlat["vlat" + i] = fd.get("vlat" + i) || "";
    }
    respostas.tempos.minivlat_p3_seg = obterTempoTela();
    salvarLocalStorage();
    mostrarTela("tela-minivlat-4");
  });

  document.getElementById("form-minivlat-4").addEventListener("submit", e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    for (let i = 10; i <= 12; i++) {
      respostas.vlat["vlat" + i] = fd.get("vlat" + i) || "";
    }
    respostas.tempos.minivlat_p4_seg = obterTempoTela();
    respostas.tempos.minivlat_total_seg = Number((
      (respostas.tempos.minivlat_p1_seg || 0) +
      (respostas.tempos.minivlat_p2_seg || 0) +
      (respostas.tempos.minivlat_p3_seg || 0) +
      (respostas.tempos.minivlat_p4_seg || 0)
    ).toFixed(2));
    salvarLocalStorage();
    mostrarTela("tela-transicao");
  });

  document.getElementById("btn-avancar-transicao").addEventListener("click", () => {
    mostrarTela("tela-grafico1");
  });

  const btnFinalOk = document.getElementById("btn-final-ok");
  btnFinalOk.addEventListener("click", () => {
    baixarJsonLocal();
    const toast = document.getElementById("toast-concluido");
    if (toast) {
      toast.hidden = false;
      requestAnimationFrame(() => toast.classList.add("visivel"));
    }
  });

  const debugDropdown = document.getElementById("debug-dropdown");
  if (debugDropdown) {
    debugDropdown.addEventListener("change", (e) => {
      if (e.target.value) {
        mostrarTela(e.target.value);
      }
    });
  }
});

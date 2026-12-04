// ==========================================================================
// MÓDULO DE ESTATÍSTICA DESCRITIVA E TESTE T (Browser + Node.js)
// ==========================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PainelStats = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Gabarito e número de alternativas do Mini-VLAT para normalização de registros antigos
  const GABARITO_VLAT = {
    vlat1: 'Falso',
    vlat2: 'Grã-Bretanha',
    vlat3: '30 – 40 km',
    vlat4: 'Verdadeiro',
    vlat5: '17,6%',
    vlat6: 'Xangai',
    vlat7: '$6,1',
    vlat8: '$50,54',
    vlat9: '40,51 Mbps',
    vlat10: '$0,69',
    vlat11: '1 para 2',
    vlat12: 'Falso'
  };

  const OPCOES_VLAT = {
    vlat1: 2, vlat2: 4, vlat3: 4, vlat4: 2,
    vlat5: 4, vlat6: 4, vlat7: 4, vlat8: 4,
    vlat9: 4, vlat10: 4, vlat11: 4, vlat12: 2
  };

  const TOPICOS_GRAFICOS = [
    { id: 1, tema: 'Uso de Bicicleta (%)', compCorreta: 'b', memCorreta: 'c' },
    { id: 2, tema: 'Uso de Automóveis (%)', compCorreta: 'c', memCorreta: 'c' },
    { id: 3, tema: 'Arborização (%)', compCorreta: 'c', memCorreta: 'b' },
    { id: 4, tema: 'Conexão à rede de água (%)', compCorreta: 'c', memCorreta: 'c' },
    { id: 5, tema: 'População por região', compCorreta: 'b', memCorreta: 'a' },
    { id: 6, tema: 'População rural por região (%)', compCorreta: 'b', memCorreta: 'b' },
    { id: 7, tema: 'População urbana por região (%)', compCorreta: 'b', memCorreta: 'c' },
    { id: 8, tema: 'População de 70 anos ou mais (%)', compCorreta: 'b', memCorreta: 'c' }
  ];

  // -------------------------
  // Funções matemáticas base
  // -------------------------
  function logGamma(z) {
    const c = [
      76.18009172947146,
      -86.50532032941677,
      24.01409824083091,
      -1.231739572450155,
      0.001208650973866179,
      -0.000005395239384953
    ];
    let x = z;
    let y = z;
    let tmp = x + 5.5;
    tmp -= (x + 0.5) * Math.log(tmp);
    let ser = 1.000000000190015;
    for (let j = 0; j < 6; j++) {
      y += 1;
      ser += c[j] / y;
    }
    return -tmp + Math.log(2.5066282746310005 * ser / x);
  }

  function betacf(a, b, x) {
    const MAXIT = 200;
    const EPS = 3.0e-12;
    const FPMIN = 1.0e-30;

    const qab = a + b;
    const qap = a + 1.0;
    const qam = a - 1.0;
    let c = 1.0;
    let d = 1.0 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1.0 / d;
    let h = d;

    for (let m = 1; m <= MAXIT; m++) {
      const m2 = 2 * m;
      let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1.0 + aa * d;
      if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1.0 + aa / c;
      if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1.0 / d;
      h *= d * c;

      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1.0 + aa * d;
      if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1.0 + aa / c;
      if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1.0 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1.0) < EPS) break;
    }
    return h;
  }

  function betainc(a, b, x) {
    if (x <= 0.0) return 0.0;
    if (x >= 1.0) return 1.0;
    const bt = Math.exp(
      logGamma(a + b) - logGamma(a) - logGamma(b) +
      a * Math.log(x) + b * Math.log(1.0 - x)
    );
    if (x < (a + 1.0) / (a + b + 2.0)) {
      return bt * betacf(a, b, x) / a;
    }
    return 1.0 - bt * betacf(b, a, 1.0 - x) / b;
  }

  /**
   * Calcula o p-valor bilateral exato da distribuição t de Student.
   */
  function pValorTDistribution(tAbs, gl) {
    if (!Number.isFinite(tAbs) || !Number.isFinite(gl) || gl <= 0) return null;
    if (tAbs === 0) return 1.0;
    const x = gl / (gl + tAbs * tAbs);
    return betainc(gl / 2.0, 0.5, x);
  }

  // -------------------------
  // Estatística descritiva
  // -------------------------
  function filtrarNumeros(arr) {
    return (arr || []).filter(v => typeof v === 'number' && Number.isFinite(v));
  }

  function calcularDescritiva(valores) {
    const nums = filtrarNumeros(valores);
    const n = nums.length;
    if (n === 0) {
      return { n: 0, media: null, dp: null, mediana: null, min: null, max: null };
    }

    const soma = nums.reduce((acc, v) => acc + v, 0);
    const media = soma / n;

    let dp = 0;
    if (n > 1) {
      const somaQuad = nums.reduce((acc, v) => acc + Math.pow(v - media, 2), 0);
      dp = Math.sqrt(somaQuad / (n - 1));
    }

    const ordenados = [...nums].sort((a, b) => a - b);
    const meio = Math.floor(n / 2);
    const mediana = n % 2 !== 0
      ? ordenados[meio]
      : (ordenados[meio - 1] + ordenados[meio]) / 2;

    return {
      n,
      media,
      dp,
      mediana,
      min: ordenados[0],
      max: ordenados[n - 1]
    };
  }

  // -------------------------
  // Testes t
  // -------------------------

  /**
   * Teste t pareado (intra-sujeito): compara grupoA - grupoB.
   */
  function testeTPareado(grupoA, grupoB) {
    const pares = [];
    const len = Math.min((grupoA || []).length, (grupoB || []).length);
    for (let i = 0; i < len; i++) {
      const a = grupoA[i];
      const b = grupoB[i];
      if (typeof a === 'number' && Number.isFinite(a) && typeof b === 'number' && Number.isFinite(b)) {
        pares.push({ a, b, d: a - b });
      }
    }

    const n = pares.length;
    if (n < 2) {
      return {
        valido: false,
        motivo: 'Necessário ao menos 2 pares válidos.',
        n,
        mediaA: n === 1 ? pares[0].a : null,
        mediaB: n === 1 ? pares[0].b : null,
        mediaDif: null,
        dpDif: null,
        t: null,
        gl: null,
        pValor: null,
        cohenD: null,
        significativo: false
      };
    }

    const descA = calcularDescritiva(pares.map(p => p.a));
    const descB = calcularDescritiva(pares.map(p => p.b));
    const descD = calcularDescritiva(pares.map(p => p.d));

    const gl = n - 1;
    const ep = descD.dp / Math.sqrt(n);
    if (ep === 0) {
      const tInf = descD.media === 0 ? 0 : Infinity;
      const p = descD.media === 0 ? 1.0 : 0.0;
      return {
        valido: true,
        n,
        mediaA: descA.media,
        mediaB: descB.media,
        mediaDif: descD.media,
        dpDif: 0,
        t: tInf,
        gl,
        pValor: p,
        cohenD: descD.media === 0 ? 0 : Infinity,
        significativo: p < 0.05
      };
    }

    const t = descD.media / ep;
    const pValor = pValorTDistribution(Math.abs(t), gl);
    const cohenD = descD.media / descD.dp;

    return {
      valido: true,
      n,
      mediaA: descA.media,
      mediaB: descB.media,
      mediaDif: descD.media,
      dpDif: descD.dp,
      t,
      gl,
      pValor,
      cohenD,
      significativo: pValor !== null && pValor < 0.05
    };
  }

  /**
   * Teste t de Welch para amostras independentes (ex.: ESDI vs. ENCE).
   */
  function testeTIndependente(grupoA, grupoB) {
    const numsA = filtrarNumeros(grupoA);
    const numsB = filtrarNumeros(grupoB);
    const nA = numsA.length;
    const nB = numsB.length;

    const descA = calcularDescritiva(numsA);
    const descB = calcularDescritiva(numsB);

    if (nA < 2 || nB < 2) {
      return {
        valido: false,
        motivo: 'Necessário ao menos 2 participantes em cada grupo.',
        nA,
        nB,
        mediaA: descA.media,
        mediaB: descB.media,
        dpA: descA.dp,
        dpB: descB.dp,
        difMedias: (descA.media !== null && descB.media !== null) ? descA.media - descB.media : null,
        t: null,
        gl: null,
        pValor: null,
        cohenD: null,
        significativo: false
      };
    }

    const varA = descA.dp * descA.dp;
    const varB = descB.dp * descB.dp;
    const epA = varA / nA;
    const epB = varB / nB;
    const epTotal = Math.sqrt(epA + epB);
    const difMedias = descA.media - descB.media;

    if (epTotal === 0) {
      const p = difMedias === 0 ? 1.0 : 0.0;
      return {
        valido: true,
        nA,
        nB,
        mediaA: descA.media,
        mediaB: descB.media,
        dpA: 0,
        dpB: 0,
        difMedias,
        t: difMedias === 0 ? 0 : Infinity,
        gl: nA + nB - 2,
        pValor: p,
        cohenD: 0,
        significativo: p < 0.05
      };
    }

    const t = difMedias / epTotal;
    const glNum = Math.pow(epA + epB, 2);
    const glDen = (Math.pow(epA, 2) / (nA - 1)) + (Math.pow(epB, 2) / (nB - 1));
    const gl = glNum / glDen;
    const pValor = pValorTDistribution(Math.abs(t), gl);

    // d de Cohen com desvio padrão agrupado
    const dpAgrupado = Math.sqrt(((nA - 1) * varA + (nB - 1) * varB) / (nA + nB - 2));
    const cohenD = dpAgrupado > 0 ? difMedias / dpAgrupado : 0;

    return {
      valido: true,
      nA,
      nB,
      mediaA: descA.media,
      mediaB: descB.media,
      dpA: descA.dp,
      dpB: descB.dp,
      difMedias,
      t,
      gl,
      pValor,
      cohenD,
      significativo: pValor !== null && pValor < 0.05
    };
  }

  /**
   * Teste t para uma amostra contra valor de referência mu0.
   */
  function testeTUmaAmostra(valores, mu0) {
    const nums = filtrarNumeros(valores);
    const n = nums.length;
    const desc = calcularDescritiva(nums);

    if (n < 2) {
      return {
        valido: false,
        motivo: 'Necessário ao menos 2 participantes.',
        n,
        media: desc.media,
        dp: desc.dp,
        mu0,
        t: null,
        gl: null,
        pValor: null,
        cohenD: null,
        significativo: false
      };
    }

    const gl = n - 1;
    const ep = desc.dp / Math.sqrt(n);
    if (ep === 0) {
      const dif = desc.media - mu0;
      const p = dif === 0 ? 1.0 : 0.0;
      return {
        valido: true,
        n,
        media: desc.media,
        dp: 0,
        mu0,
        t: dif === 0 ? 0 : Infinity,
        gl,
        pValor: p,
        cohenD: 0,
        significativo: p < 0.05
      };
    }

    const t = (desc.media - mu0) / ep;
    const pValor = pValorTDistribution(Math.abs(t), gl);
    const cohenD = (desc.media - mu0) / desc.dp;

    return {
      valido: true,
      n,
      media: desc.media,
      dp: desc.dp,
      mu0,
      t,
      gl,
      pValor,
      cohenD,
      significativo: pValor !== null && pValor < 0.05
    };
  }

  // -------------------------
  // Normalização de registros (SheetDB ou JSON exportado)
  // -------------------------
  function calcularQuartilNumeracia(numObj) {
    if (!numObj || typeof numObj !== 'object') return null;
    const temCat = (
      numObj.q1 !== undefined || numObj.q2a !== undefined ||
      numObj.q2b !== undefined || numObj.q3 !== undefined
    );
    const vQ1 = temCat ? numObj.q1 : numObj.num2;
    const vQ2a = temCat ? numObj.q2a : numObj.num1;
    const vQ2b = temCat ? numObj.q2b : numObj.num3;
    const vQ3 = temCat ? numObj.q3 : numObj.num4;

    const temAlguma = [vQ1, vQ2a, vQ2b, vQ3].some(
      v => v !== undefined && v !== null && String(v).trim() !== ''
    );
    if (!temAlguma) return null;

    const check = (val, alvo, exigirInteiro) => {
      const n = toNumOrNull(val);
      if (n === null) return false;
      if (exigirInteiro && !Number.isInteger(n)) return false;
      return n === alvo;
    };

    const c1 = check(vQ1, 25, false);
    if (!c1) {
      return check(vQ2a, 30, true) ? 2 : 1;
    }
    const c2b = check(vQ2b, 20, true);
    if (c2b) {
      return 4;
    }
    return check(vQ3, 50, false) ? 4 : 3;
  }

  function calcularMiniVlatCorrigido(vlatObj) {
    if (!vlatObj || typeof vlatObj !== 'object') return null;
    let brutos = 0;
    let pontuacao = 0;
    for (let i = 1; i <= 12; i++) {
      const chave = 'vlat' + i;
      const resp = vlatObj[chave];
      const limpa = resp ? resp.toString().trim() : '';
      if (!limpa) continue;
      if (limpa === GABARITO_VLAT[chave]) {
        brutos++;
        pontuacao += 1;
      } else {
        pontuacao -= 1 / ((OPCOES_VLAT[chave] || 4) - 1);
      }
    }
    return {
      corrigido: Number(pontuacao.toFixed(2)),
      brutos
    };
  }

  function toNumOrNull(val) {
    if (val === null || val === undefined || val === '') return null;
    if (typeof val === 'number') return Number.isFinite(val) ? val : null;
    const texto = String(val).trim().replace(',', '.');
    if (!texto) return null;
    const n = Number(texto);
    return Number.isFinite(n) ? n : null;
  }

  function normalizarRegistro(row) {
    let parsedJson = null;
    if (row && typeof row.json_completo === 'string' && row.json_completo.trim()) {
      try {
        parsedJson = JSON.parse(row.json_completo);
      } catch (_) {
        parsedJson = null;
      }
    } else if (row && row.resumo_desempenho) {
      parsedJson = row;
    }

    const resumo = parsedJson && parsedJson.resumo_desempenho ? parsedJson.resumo_desempenho : {};
    const numBrutoObj = parsedJson && parsedJson.respostas && parsedJson.respostas.numeracia
      ? parsedJson.respostas.numeracia
      : null;
    const quartilRecalculado = calcularQuartilNumeracia(numBrutoObj);
    const acertosNumeracia = quartilRecalculado !== null
      ? quartilRecalculado
      : toNumOrNull(
        row.acertos_numeracia !== undefined
          ? row.acertos_numeracia
          : (resumo.quartil_numeracia !== undefined ? resumo.quartil_numeracia : resumo.acertos_numeracia)
      );

    const vlatBrutoObj = parsedJson && parsedJson.respostas && parsedJson.respostas.vlat
      ? parsedJson.respostas.vlat
      : null;

    const vlatRecalculado = calcularMiniVlatCorrigido(vlatBrutoObj);

    const acertosVlat = vlatRecalculado
      ? vlatRecalculado.corrigido
      : toNumOrNull(row.acertos_vlat !== undefined ? row.acertos_vlat : resumo.acertos_vlat);

    const acertosVlatBrutos = vlatRecalculado
      ? vlatRecalculado.brutos
      : toNumOrNull(resumo.acertos_vlat_brutos);

    // Extrai respostas individuais por tópico (1..8) a partir do JSON completo ou colunas t1..t8
    const porTopico = {};
    const graficosResp = parsedJson && parsedJson.respostas && parsedJson.respostas.graficos
      ? parsedJson.respostas.graficos
      : null;
    const alocList = parsedJson && Array.isArray(parsedJson.alocacao_graficos)
      ? parsedJson.alocacao_graficos
      : [];

    if (graficosResp && typeof graficosResp === 'object') {
      for (let i = 1; i <= 8; i++) {
        const g = graficosResp['g' + i];
        if (!g) continue;
        const alocItem = alocList.find(a => a.ordem === i) || {};
        const tema = g.tema || alocItem.tema || '';
        const topicoMeta = TOPICOS_GRAFICOS.find(t => t.id === alocItem.id_topico || t.tema === tema);
        if (!topicoMeta) continue;

        const condicao = g.condicao || alocItem.condicao || '';
        const e1 = toNumOrNull(g.e1);
        const e2 = toNumOrNull(g.e2);
        const e3 = toNumOrNull(g.e3);
        const eng = (e1 !== null && e2 !== null && e3 !== null) ? (e1 + e2 + e3) / 3 : null;

        porTopico[topicoMeta.id] = {
          id: topicoMeta.id,
          tema: topicoMeta.tema,
          condicao,
          comp: g.compreensao ? (g.compreensao === topicoMeta.compCorreta ? 1 : 0) : null,
          mem: g.memoria ? (g.memoria === topicoMeta.memCorreta ? 1 : 0) : null,
          eng,
          e1, e2, e3,
          tempo_comp: toNumOrNull(g.tempo_comp_seg),
          tempo_mem: toNumOrNull(g.tempo_mem_seg)
        };
      }
    } else {
      TOPICOS_GRAFICOS.forEach(t => {
        const condicao = row[`t${t.id}_condicao`];
        if (!condicao) return;
        porTopico[t.id] = {
          id: t.id,
          tema: t.tema,
          condicao,
          comp: toNumOrNull(row[`t${t.id}_comp`]),
          mem: toNumOrNull(row[`t${t.id}_mem`]),
          eng: toNumOrNull(row[`t${t.id}_eng`]),
          e1: toNumOrNull(row[`t${t.id}_e1`]),
          e2: toNumOrNull(row[`t${t.id}_e2`]),
          e3: toNumOrNull(row[`t${t.id}_e3`]),
          tempo_comp: toNumOrNull(row[`t${t.id}_tempo_comp`]),
          tempo_mem: toNumOrNull(row[`t${t.id}_tempo_mem`])
        };
      });
    }

    const mediaTopicos = (cond, campo) => {
      const vals = Object.values(porTopico)
        .filter(t => t.condicao === cond && t[campo] !== null)
        .map(t => t[campo]);
      return vals.length ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)) : null;
    };

    return {
      id_participante: row.id_participante || (parsedJson && parsedJson.id_participante) || '—',
      instituicao: row.instituicao || (parsedJson && parsedJson.instituicao) || 'Não informada',
      data_hora: row.data_hora || (parsedJson && parsedJson.timestamp) || '',
      tempo_segundos: toNumOrNull(row.tempo_segundos !== undefined ? row.tempo_segundos : (parsedJson && parsedJson.tempo_total_segundos)),
      acertos_numeracia: acertosNumeracia,
      acertos_vlat: acertosVlat,
      acertos_vlat_brutos: acertosVlatBrutos,
      comp_icones: toNumOrNull(row.comp_icones !== undefined ? row.comp_icones : resumo.comp_com_icones_acertos),
      comp_sem_icones: toNumOrNull(row.comp_sem_icones !== undefined ? row.comp_sem_icones : resumo.comp_sem_icones_acertos),
      mem_icones: toNumOrNull(row.mem_icones !== undefined ? row.mem_icones : resumo.mem_com_icones_acertos),
      mem_sem_icones: toNumOrNull(row.mem_sem_icones !== undefined ? row.mem_sem_icones : resumo.mem_sem_icones_acertos),
      engajamento_icones: toNumOrNull(row.engajamento_icones !== undefined ? row.engajamento_icones : resumo.engajamento_medio_com_icones),
      engajamento_sem_icones: toNumOrNull(row.engajamento_sem_icones !== undefined ? row.engajamento_sem_icones : resumo.engajamento_medio_sem_icones),
      tempo_comp_icones: toNumOrNull(row.tempo_comp_icones !== undefined ? row.tempo_comp_icones : resumo.tempo_comp_medio_com_icones) ?? mediaTopicos('com_icones', 'tempo_comp'),
      tempo_comp_sem_icones: toNumOrNull(row.tempo_comp_sem_icones !== undefined ? row.tempo_comp_sem_icones : resumo.tempo_comp_medio_sem_icones) ?? mediaTopicos('sem_icones', 'tempo_comp'),
      tempo_mem_icones: toNumOrNull(row.tempo_mem_icones !== undefined ? row.tempo_mem_icones : resumo.tempo_mem_medio_com_icones) ?? mediaTopicos('com_icones', 'tempo_mem'),
      tempo_mem_sem_icones: toNumOrNull(row.tempo_mem_sem_icones !== undefined ? row.tempo_mem_sem_icones : resumo.tempo_mem_medio_sem_icones) ?? mediaTopicos('sem_icones', 'tempo_mem'),
      por_topico: porTopico,
      vlat_recalculado: Boolean(vlatRecalculado)
    };
  }

  /**
   * Analisa cada gráfico/tópico individualmente (Com Ícones vs. Sem Ícones) usando teste t de Welch.
   */
  function analisarPorTopico(registros) {
    return TOPICOS_GRAFICOS.map(t => {
      const compIcon = [];
      const compSem = [];
      const memIcon = [];
      const memSem = [];
      const engIcon = [];
      const engSem = [];
      const tCompIcon = [];
      const tCompSem = [];

      (registros || []).forEach(r => {
        const item = r.por_topico && r.por_topico[t.id];
        if (!item) return;
        if (item.condicao === 'com_icones') {
          if (item.comp !== null) compIcon.push(item.comp);
          if (item.mem !== null) memIcon.push(item.mem);
          if (item.eng !== null) engIcon.push(item.eng);
          if (item.tempo_comp !== null) tCompIcon.push(item.tempo_comp);
        } else if (item.condicao === 'sem_icones') {
          if (item.comp !== null) compSem.push(item.comp);
          if (item.mem !== null) memSem.push(item.mem);
          if (item.eng !== null) engSem.push(item.eng);
          if (item.tempo_comp !== null) tCompSem.push(item.tempo_comp);
        }
      });

      return {
        id: t.id,
        tema: t.tema,
        comp: testeTIndependente(compIcon, compSem),
        mem: testeTIndependente(memIcon, memSem),
        eng: testeTIndependente(engIcon, engSem),
        tempoComp: testeTIndependente(tCompIcon, tCompSem)
      };
    });
  }

  /**
   * Validação das hipóteses da tese (H1a–H3b), adaptando Compreensão e Memória
   * para versão sem tempo (acurácia) e com tempo (velocidade e eficiência = acertos/tempo).
   * Corte da moderadora (Letramento) feito pela mediana do escore combinado BNT + Mini-VLAT.
   */
  function validarHipoteses(registros) {
    const lista = registros || [];

    // 1. Índice combinado normalizado de letramento: 0.5*((Quartil_BNT - 1)/3) + 0.5*(Mini-VLAT/12)
    const comLetramento = lista
      .map(r => {
        if (r.acertos_numeracia === null || r.acertos_vlat === null) return null;
        const bntNorm = Math.max(0, Math.min(1, (r.acertos_numeracia - 1) / 3));
        const vlatNorm = Math.max(0, Math.min(1, r.acertos_vlat / 12));
        const indice = 0.5 * bntNorm + 0.5 * vlatNorm;
        return { reg: r, indice };
      })
      .filter(Boolean);

    const descLet = calcularDescritiva(comLetramento.map(x => x.indice));
    const medianaLet = descLet.mediana;

    let baixoLet = [];
    let altoLet = [];
    if (medianaLet !== null) {
      baixoLet = comLetramento.filter(x => x.indice <= medianaLet).map(x => x.reg);
      altoLet = comLetramento.filter(x => x.indice > medianaLet).map(x => x.reg);
      if (altoLet.length === 0) {
        baixoLet = comLetramento.filter(x => x.indice < medianaLet).map(x => x.reg);
        altoLet = comLetramento.filter(x => x.indice >= medianaLet).map(x => x.reg);
      }
    }

    const eficiencia = (acertos, tempo) => {
      if (acertos === null || tempo === null || tempo <= 0) return null;
      return acertos / tempo;
    };

    const classificar = (teste, dif, esperarPositivo) => {
      if (!teste.valido || dif === null) {
        return { status: 'Dados insuficientes', tipoBadge: 'warn' };
      }
      const favoravel = esperarPositivo ? dif > 0 : dif < 0;
      const oposto = esperarPositivo ? dif < 0 : dif > 0;
      if (teste.significativo && favoravel) {
        return { status: 'Confirmada (p < 0,05)', tipoBadge: 'sig' };
      }
      if (teste.significativo && oposto) {
        return { status: 'Refutada — efeito oposto', tipoBadge: 'err' };
      }
      if (favoravel) {
        return { status: 'Tendência favorável (n.s.)', tipoBadge: 'nonsig' };
      }
      return { status: 'Não confirmada (n.s.)', tipoBadge: 'nonsig' };
    };

    const avaliarDireta = (codigo, dimensao, modalidade, descricao, fnA, fnB, esperarPositivo) => {
      const a = lista.map(fnA);
      const b = lista.map(fnB);
      const teste = testeTPareado(a, b);
      const cls = classificar(teste, teste.mediaDif, esperarPositivo);
      return {
        codigo,
        dimensao,
        modalidade,
        descricao,
        testeTipo: 't pareado',
        n: teste.n,
        estatistica: teste.t,
        gl: teste.gl,
        pValor: teste.pValor,
        efeito: teste.cohenD,
        diferenca: teste.mediaDif,
        detalhe: teste.valido
          ? `Íc: ${teste.mediaA.toFixed(2)} vs Sem: ${teste.mediaB.toFixed(2)}`
          : (teste.motivo || 'Sem dados'),
        ...cls
      };
    };

    const avaliarModeracao = (codigo, dimensao, modalidade, descricao, fnDif, esperarPositivo) => {
      const difBaixo = baixoLet.map(fnDif);
      const difAlto = altoLet.map(fnDif);
      const teste = testeTIndependente(difBaixo, difAlto);
      const cls = classificar(teste, teste.difMedias, esperarPositivo);
      return {
        codigo,
        dimensao,
        modalidade,
        descricao,
        testeTipo: 'Welch (Baixo vs Alto)',
        n: (teste.nA || 0) + (teste.nB || 0),
        estatistica: teste.t,
        gl: teste.gl,
        pValor: teste.pValor,
        efeito: teste.cohenD,
        diferenca: teste.difMedias,
        detalhe: teste.valido
          ? `Δ Baixo (${teste.nA}): ${teste.mediaA.toFixed(2)} vs Δ Alto (${teste.nB}): ${teste.mediaB.toFixed(2)}`
          : `Baixo (n=${teste.nA}) vs Alto (n=${teste.nB})`,
        ...cls
      };
    };

    const hipoteses = [
      // H1 — Compreensão
      avaliarDireta(
        'H1a', 'Compreensão', 'Sem tempo (acurácia)',
        'Ícones aumentam os acertos de compreensão',
        r => r.comp_icones, r => r.comp_sem_icones, true
      ),
      avaliarDireta(
        'H1a-T', 'Compreensão', 'Com tempo (velocidade)',
        'Ícones reduzem o tempo médio de compreensão (s)',
        r => r.tempo_comp_icones, r => r.tempo_comp_sem_icones, false
      ),
      avaliarDireta(
        'H1a-E', 'Compreensão', 'Com tempo (eficiência)',
        'Ícones aumentam a eficiência (acertos / segundo)',
        r => eficiencia(r.comp_icones, r.tempo_comp_icones),
        r => eficiencia(r.comp_sem_icones, r.tempo_comp_sem_icones),
        true
      ),
      avaliarModeracao(
        'H1b', 'Compreensão', 'Sem tempo (moderação)',
        'Ganho de acertos com ícones é maior em menor letramento',
        r => (r.comp_icones !== null && r.comp_sem_icones !== null) ? r.comp_icones - r.comp_sem_icones : null,
        true
      ),
      avaliarModeracao(
        'H1b-T', 'Compreensão', 'Com tempo (moderação)',
        'Redução de tempo com ícones é maior em menor letramento',
        r => (r.tempo_comp_icones !== null && r.tempo_comp_sem_icones !== null) ? r.tempo_comp_icones - r.tempo_comp_sem_icones : null,
        false
      ),

      // H2 — Memorização
      avaliarDireta(
        'H2a', 'Memória', 'Sem tempo (acurácia)',
        'Ícones aumentam os acertos de recordação/memória',
        r => r.mem_icones, r => r.mem_sem_icones, true
      ),
      avaliarDireta(
        'H2a-T', 'Memória', 'Com tempo (velocidade)',
        'Ícones reduzem o tempo médio na etapa de memória (s)',
        r => r.tempo_mem_icones, r => r.tempo_mem_sem_icones, false
      ),
      avaliarDireta(
        'H2a-E', 'Memória', 'Com tempo (eficiência)',
        'Ícones aumentam a eficiência de memória (acertos / segundo)',
        r => eficiencia(r.mem_icones, r.tempo_mem_icones),
        r => eficiencia(r.mem_sem_icones, r.tempo_mem_sem_icones),
        true
      ),
      avaliarModeracao(
        'H2b', 'Memória', 'Sem tempo (moderação)',
        'Ganho de memória com ícones é maior em menor letramento',
        r => (r.mem_icones !== null && r.mem_sem_icones !== null) ? r.mem_icones - r.mem_sem_icones : null,
        true
      ),
      avaliarModeracao(
        'H2b-T', 'Memória', 'Com tempo (moderação)',
        'Redução de tempo de memória com ícones é maior em menor letramento',
        r => (r.tempo_mem_icones !== null && r.tempo_mem_sem_icones !== null) ? r.tempo_mem_icones - r.tempo_mem_sem_icones : null,
        false
      ),

      // H3 — Engajamento
      avaliarDireta(
        'H3a', 'Engajamento', 'Likert (1–5)',
        'Ícones aumentam o engajamento afetivo',
        r => r.engajamento_icones, r => r.engajamento_sem_icones, true
      ),
      avaliarModeracao(
        'H3b', 'Engajamento', 'Moderação por letramento',
        'Ganho de engajamento com ícones é maior em menor letramento',
        r => (r.engajamento_icones !== null && r.engajamento_sem_icones !== null) ? r.engajamento_icones - r.engajamento_sem_icones : null,
        true
      )
    ];

    return {
      medianaLetramento: medianaLet,
      nBaixoLetramento: baixoLet.length,
      nAltoLetramento: altoLet.length,
      hipoteses
    };
  }

  // -------------------------
  // Correlações (Pearson r e Spearman rho)
  // -------------------------
  function calcularRanks(valores) {
    const indexados = valores.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
    const ranks = new Array(valores.length);
    let i = 0;
    while (i < indexados.length) {
      let j = i;
      while (j + 1 < indexados.length && indexados[j + 1].v === indexados[i].v) {
        j++;
      }
      const rankMedio = (i + j) / 2 + 1;
      for (let k = i; k <= j; k++) {
        ranks[indexados[k].i] = rankMedio;
      }
      i = j + 1;
    }
    return ranks;
  }

  function correlacaoPearson(arrX, arrY) {
    const pares = [];
    const len = Math.min((arrX || []).length, (arrY || []).length);
    for (let i = 0; i < len; i++) {
      const x = arrX[i];
      const y = arrY[i];
      if (typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y)) {
        pares.push([x, y]);
      }
    }

    const n = pares.length;
    if (n < 3) {
      return { valido: false, n, r: null, r2: null, t: null, gl: null, pValor: null, significativo: false, forca: 'Dados insuficientes' };
    }

    const mx = pares.reduce((s, p) => s + p[0], 0) / n;
    const my = pares.reduce((s, p) => s + p[1], 0) / n;
    let num = 0;
    let denX = 0;
    let denY = 0;
    for (const [x, y] of pares) {
      const dx = x - mx;
      const dy = y - my;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }

    if (denX === 0 || denY === 0) {
      return { valido: false, n, r: null, r2: null, t: null, gl: n - 2, pValor: null, significativo: false, forca: 'Sem variância' };
    }

    const r = Math.max(-1, Math.min(1, num / Math.sqrt(denX * denY)));
    const gl = n - 2;
    let t;
    let pValor;
    if (Math.abs(r) >= 1) {
      t = r > 0 ? Infinity : -Infinity;
      pValor = 0;
    } else {
      t = r * Math.sqrt(gl / (1 - r * r));
      pValor = pValorTDistribution(Math.abs(t), gl);
    }

    const absR = Math.abs(r);
    let forca = 'Desprezível';
    if (absR >= 0.7) forca = 'Forte';
    else if (absR >= 0.4) forca = 'Moderada';
    else if (absR >= 0.2) forca = 'Fraca';

    return {
      valido: true,
      n,
      r,
      r2: r * r,
      t,
      gl,
      pValor,
      significativo: pValor !== null && pValor < 0.05,
      forca: `${forca} (${r >= 0 ? '+' : '−'})`
    };
  }

  function correlacaoSpearman(arrX, arrY) {
    const pares = [];
    const len = Math.min((arrX || []).length, (arrY || []).length);
    for (let i = 0; i < len; i++) {
      const x = arrX[i];
      const y = arrY[i];
      if (typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y)) {
        pares.push([x, y]);
      }
    }
    if (pares.length < 3) {
      return { valido: false, n: pares.length, rho: null, pValor: null, significativo: false };
    }
    const rx = calcularRanks(pares.map(p => p[0]));
    const ry = calcularRanks(pares.map(p => p[1]));
    const p = correlacaoPearson(rx, ry);
    return {
      valido: p.valido,
      n: p.n,
      rho: p.r,
      pValor: p.pValor,
      significativo: p.significativo
    };
  }

  /**
   * Verifica se o tempo de resposta de compreensão tem correlação com memória e engajamento
   * (no nível de cada gráfico individual e no nível agregado por participante).
   */
  function analisarCorrelacoesTempo(registros) {
    const lista = registros || [];

    const extrairItens = (condFiltro) => {
      const tComp = [];
      const mem = [];
      const eng = [];
      lista.forEach(r => {
        if (!r.por_topico) return;
        Object.values(r.por_topico).forEach(item => {
          if (condFiltro && item.condicao !== condFiltro) return;
          if (item.tempo_comp === null) return;
          tComp.push(item.tempo_comp);
          mem.push(item.mem);
          eng.push(item.eng);
        });
      });
      return { tComp, mem, eng };
    };

    const gTodos = extrairItens(null);
    const gIcones = extrairItens('com_icones');
    const gSem = extrairItens('sem_icones');

    // Nível participante (média geral de tempo comp. vs memória total e engajamento médio)
    const pTempo = [];
    const pMem = [];
    const pEng = [];
    lista.forEach(r => {
      const tVals = [r.tempo_comp_icones, r.tempo_comp_sem_icones].filter(v => v !== null);
      if (!tVals.length) return;
      pTempo.push(tVals.reduce((a, b) => a + b, 0) / tVals.length);
      pMem.push((r.mem_icones !== null && r.mem_sem_icones !== null) ? r.mem_icones + r.mem_sem_icones : null);
      pEng.push((r.engajamento_icones !== null && r.engajamento_sem_icones !== null) ? (r.engajamento_icones + r.engajamento_sem_icones) / 2 : null);
    });

    const montar = (par, nivel, condicao, x, y) => ({
      par,
      nivel,
      condicao,
      pearson: correlacaoPearson(x, y),
      spearman: correlacaoSpearman(x, y)
    });

    return [
      montar('Tempo Comp. × Acerto Memória', 'Por gráfico', 'Todos', gTodos.tComp, gTodos.mem),
      montar('Tempo Comp. × Acerto Memória', 'Por gráfico', 'Com Ícones', gIcones.tComp, gIcones.mem),
      montar('Tempo Comp. × Acerto Memória', 'Por gráfico', 'Sem Ícones', gSem.tComp, gSem.mem),
      montar('Tempo Comp. × Engajamento', 'Por gráfico', 'Todos', gTodos.tComp, gTodos.eng),
      montar('Tempo Comp. × Engajamento', 'Por gráfico', 'Com Ícones', gIcones.tComp, gIcones.eng),
      montar('Tempo Comp. × Engajamento', 'Por gráfico', 'Sem Ícones', gSem.tComp, gSem.eng),
      montar('Tempo Comp. Médio × Memória Total', 'Por participante', 'Geral', pTempo, pMem),
      montar('Tempo Comp. Médio × Engajamento Médio', 'Por participante', 'Geral', pTempo, pEng)
    ];
  }

  return {
    TOPICOS_GRAFICOS,
    calcularDescritiva,
    testeTPareado,
    testeTIndependente,
    testeTUmaAmostra,
    pValorTDistribution,
    calcularQuartilNumeracia,
    calcularMiniVlatCorrigido,
    normalizarRegistro,
    analisarPorTopico,
    validarHipoteses,
    correlacaoPearson,
    correlacaoSpearman,
    analisarCorrelacoesTempo
  };
}));

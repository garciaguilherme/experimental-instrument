// ==========================================================================
// ESTRUTURA DE CHECAGEM DOS CÁLCULOS DO EXPERIMENTO E DO PAINEL
// Execução: node experimental-instrument/tests/calculos.test.js
// ==========================================================================
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const stats = require('../painel/stats.js');

// -------------------------
// Carrega script.js em contexto isolado (sem DOM real)
// -------------------------
function carregarScriptExperimento() {
  const scriptPath = path.join(__dirname, '..', 'script.js');
  const code = fs.readFileSync(scriptPath, 'utf8');

  const sandbox = {
    console,
    Date,
    Math,
    Set,
    Number,
    String,
    Array,
    Object,
    JSON,
    URLSearchParams,
    Blob: function () {},
    URL: { createObjectURL: () => '', revokeObjectURL: () => {} },
    localStorage: { setItem: () => {}, getItem: () => null },
    fetch: () => Promise.resolve({ json: () => Promise.resolve({}) }),
    alert: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    window: {
      addEventListener: () => {},
      scrollTo: () => {},
      location: { search: '', hash: '' }
    },
    document: {
      getElementById: () => null,
      querySelectorAll: () => [],
      getElementsByName: () => [],
      createElement: () => ({ click: () => {}, appendChild: () => {} })
    }
  };

  vm.createContext(sandbox);
  // Expõe let/const de topo para inspeção e testes
  const wrapped = `
    ${code}
    globalThis.__exp = {
      GABARITO_NUMERACIA,
      GABARITO_VLAT,
      OPCOES_VLAT,
      MINIVLAT_ITENS,
      DADOS_GRAFICOS,
      avaliarNumeraciaAdaptativa,
      proximoItemNumeracia,
      sortearAlocacaoIntraSujeito,
      calcularEstatisticas,
      montarExportacao,
      setEstado(novoEstado) {
        if (novoEstado.alocacaoGraficos) alocacaoGraficos = novoEstado.alocacaoGraficos;
        if (novoEstado.respostas) respostas = novoEstado.respostas;
        if (novoEstado.participanteId) participanteId = novoEstado.participanteId;
      }
    };
  `;
  vm.runInContext(wrapped, sandbox);
  return sandbox.__exp;
}

const testes = [];
function test(nome, fn) {
  testes.push({ nome, fn });
}

function approxEqual(atual, esperado, tolerancia = 1e-4, msg = '') {
  assert.ok(
    Math.abs(atual - esperado) <= tolerancia,
    `${msg ? msg + ': ' : ''}esperado ~${esperado}, recebido ${atual}`
  );
}

// -------------------------
// 1. Testes de Numeracia Adaptativa (BNT-CAT — Quartis 1 a 4)
// -------------------------
test('Numeracia Adaptativa (BNT-CAT): todos os 5 ramos da árvore de Cokely et al. (2012)', () => {
  const exp = carregarScriptExperimento();

  // Ramo 1: q1 errada -> q2a errada => Quartil 1 (2 itens)
  assert.strictEqual(exp.proximoItemNumeracia('q1', false), 'q2a');
  assert.strictEqual(exp.proximoItemNumeracia('q2a', false), null);
  exp.setEstado({ alocacaoGraficos: [], respostas: { numeracia: { q1: '10', q2a: '25' }, vlat: {}, graficos: {} } });
  let res = exp.calcularEstatisticas();
  assert.strictEqual(res.acertos_numeracia, 1);
  assert.strictEqual(res.numeracia_itens_respondidos, 2);

  // Ramo 2: q1 errada -> q2a certa (30) => Quartil 2 (2 itens)
  assert.strictEqual(exp.proximoItemNumeracia('q2a', true), null);
  exp.setEstado({ alocacaoGraficos: [], respostas: { numeracia: { q1: '10', q2a: '30' }, vlat: {}, graficos: {} } });
  res = exp.calcularEstatisticas();
  assert.strictEqual(res.acertos_numeracia, 2);
  assert.strictEqual(res.numeracia_itens_respondidos, 2);

  // Ramo 3: q1 certa (25) -> q2b certa (20) => Quartil 4 direto (2 itens)
  assert.strictEqual(exp.proximoItemNumeracia('q1', true), 'q2b');
  assert.strictEqual(exp.proximoItemNumeracia('q2b', true), null);
  exp.setEstado({ alocacaoGraficos: [], respostas: { numeracia: { q1: '25', q2b: '20' }, vlat: {}, graficos: {} } });
  res = exp.calcularEstatisticas();
  assert.strictEqual(res.acertos_numeracia, 4);
  assert.strictEqual(res.numeracia_itens_respondidos, 2);

  // Ramo 4: q1 certa (25) -> q2b errada -> q3 errada => Quartil 3 (3 itens)
  assert.strictEqual(exp.proximoItemNumeracia('q2b', false), 'q3');
  assert.strictEqual(exp.proximoItemNumeracia('q3', false), null);
  exp.setEstado({ alocacaoGraficos: [], respostas: { numeracia: { q1: '25', q2b: '14', q3: '20' }, vlat: {}, graficos: {} } });
  res = exp.calcularEstatisticas();
  assert.strictEqual(res.acertos_numeracia, 3);
  assert.strictEqual(res.numeracia_itens_respondidos, 3);

  // Ramo 5: q1 certa (25) -> q2b errada -> q3 certa (50) => Quartil 4 (3 itens)
  assert.strictEqual(exp.proximoItemNumeracia('q3', true), null);
  exp.setEstado({ alocacaoGraficos: [], respostas: { numeracia: { q1: '25', q2b: '14', q3: '50' }, vlat: {}, graficos: {} } });
  res = exp.calcularEstatisticas();
  assert.strictEqual(res.acertos_numeracia, 4);
  assert.strictEqual(res.numeracia_itens_respondidos, 3);
});

test('Numeracia Adaptativa: aceita decimais/vírgula em percentuais (q1/q3) e exige inteiro nos dados (q2a/q2b)', () => {
  const exp = carregarScriptExperimento();
  exp.setEstado({
    alocacaoGraficos: [],
    respostas: {
      numeracia: { q1: '25,0', q2b: '15', q3: '50.00' },
      vlat: {},
      graficos: {}
    }
  });
  assert.strictEqual(exp.calcularEstatisticas().acertos_numeracia, 4);

  // Decimal não inteiro em q2b (20.5) é rejeitado -> vai para q3; q3 errada => Quartil 3
  exp.setEstado({
    alocacaoGraficos: [],
    respostas: {
      numeracia: { q1: '25.0', q2b: '20.5', q3: '10' },
      vlat: {},
      graficos: {}
    }
  });
  assert.strictEqual(exp.calcularEstatisticas().acertos_numeracia, 3);
});

test('Numeracia Adaptativa (DOM/UI): form-numeracia alterna cards e avança após 2 ou 3 passos', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  for (const id of ['bnt-card-q1', 'bnt-card-q2a', 'bnt-card-q2b', 'bnt-card-q3']) {
    assert.ok(html.includes(`id="${id}"`), `Card ${id} ausente em index.html`);
  }

  // Simula DOM mínimo para testar o handler real de submit do form-numeracia
  const makeCard = (key, inputName) => {
    const input = { name: inputName, value: '', disabled: key !== 'q1', required: key === 'q1', focus: () => {} };
    const stepEl = { textContent: '1.' };
    return {
      key,
      hidden: key !== 'q1',
      input,
      stepEl,
      getAttribute: attr => (attr === 'data-bnt-item' ? key : null),
      querySelector: sel => (sel === 'input' ? input : (sel === '.bnt-numero-passo' ? stepEl : null))
    };
  };

  const simularCaminho = (entradas) => {
    const cards = {
      q1: makeCard('q1', 'bnt_q1'),
      q2a: makeCard('q2a', 'bnt_q2a'),
      q2b: makeCard('q2b', 'bnt_q2b'),
      q3: makeCard('q3', 'bnt_q3')
    };
    const telas = [
      { id: 'tela-numeracia', classList: { remove: () => {}, add: () => {} } },
      { id: 'tela-minivlat-1', classList: { remove: () => {}, add: () => {} } }
    ];
    let telaAtiva = 'tela-inicial';
    let submitHandler = null;
    let domReady = null;

    const sandbox = {
      console, Date, Math, Set, Number, String, Array, Object, JSON, URLSearchParams,
      setTimeout: fn => fn(),
      setInterval: () => 1,
      clearInterval: () => {},
      Blob: function () {}, URL: { createObjectURL: () => '', revokeObjectURL: () => {} },
      localStorage: { setItem: () => {}, getItem: () => null },
      fetch: () => Promise.resolve({ json: () => Promise.resolve({}) }),
      alert: () => {},
      window: {
        addEventListener: (ev, fn) => { if (ev === 'DOMContentLoaded') domReady = fn; },
        scrollTo: () => {},
        location: { search: '', hash: '' }
      },
      document: {
        getElementById: id => {
          if (id === 'form-numeracia') return { addEventListener: (ev, fn) => { if (ev === 'submit') submitHandler = fn; } };
          if (id === 'btn-iniciar' || id === 'btn-avancar-transicao' || id === 'btn-final-ok' ||
              id.startsWith('form-minivlat-')) {
            return { addEventListener: () => {} };
          }
          const t = telas.find(x => x.id === id);
          if (t) return { classList: { add: () => { telaAtiva = id; }, remove: () => {} } };
          return null;
        },
        querySelector: sel => {
          const m = sel.match(/^#bnt-card-(q1|q2a|q2b|q3) input$/);
          return m ? cards[m[1]].input : null;
        },
        querySelectorAll: sel => {
          if (sel === '#form-numeracia [data-bnt-item]') return Object.values(cards);
          return [];
        },
        getElementsByName: () => [],
        createElement: () => ({ click: () => {}, appendChild: () => {} })
      }
    };

    const code = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
    vm.createContext(sandbox);
    vm.runInContext(`${code}\nglobalThis.__s = { mostrarTela, calcularEstatisticas, getRespostas: () => respostas };`, sandbox);
    domReady();
    sandbox.__s.mostrarTela('tela-numeracia');

    const ordemExibida = [];
    for (const val of entradas) {
      const visiveis = Object.values(cards).filter(c => !c.hidden);
      assert.strictEqual(visiveis.length, 1, 'Exatamente 1 card deve estar visível por passo');
      ordemExibida.push({ item: visiveis[0].key, rotulo: visiveis[0].stepEl.textContent });
      visiveis[0].input.value = val;
      submitHandler({ preventDefault: () => {} });
    }

    return {
      telaAtiva,
      ordemExibida,
      est: sandbox.__s.calcularEstatisticas(),
      respNum: sandbox.__s.getRespostas().numeracia
    };
  };

  // Percurso 1: erra Q1 -> vai a Q2a ("2.") -> acerta Q2a => avança p/ tela-minivlat-1 com Quartil 2
  const r1 = simularCaminho(['10', '30']);
  assert.deepStrictEqual(r1.ordemExibida, [{ item: 'q1', rotulo: '1.' }, { item: 'q2a', rotulo: '2.' }]);
  assert.strictEqual(r1.telaAtiva, 'tela-minivlat-1');
  assert.strictEqual(r1.est.acertos_numeracia, 2);

  // Percurso 2: acerta Q1 -> vai a Q2b ("2.") -> acerta Q2b => avança direto p/ tela-minivlat-1 com Quartil 4
  const r2 = simularCaminho(['25', '20']);
  assert.deepStrictEqual(r2.ordemExibida, [{ item: 'q1', rotulo: '1.' }, { item: 'q2b', rotulo: '2.' }]);
  assert.strictEqual(r2.telaAtiva, 'tela-minivlat-1');
  assert.strictEqual(r2.est.acertos_numeracia, 4);

  // Percurso 3: acerta Q1 -> erra Q2b -> vai a Q3 ("3.") -> acerta Q3 => Quartil 4
  const r3 = simularCaminho(['25', '15', '50']);
  assert.deepStrictEqual(r3.ordemExibida, [
    { item: 'q1', rotulo: '1.' },
    { item: 'q2b', rotulo: '2.' },
    { item: 'q3', rotulo: '3.' }
  ]);
  assert.strictEqual(r3.telaAtiva, 'tela-minivlat-1');
  assert.strictEqual(r3.est.acertos_numeracia, 4);
  assert.deepStrictEqual(Array.from(r3.respNum.caminho), ['q1', 'q2b', 'q3']);
});

// -------------------------
// 2. Testes do Mini-VLAT (R - W / (C - 1))
// -------------------------
test('Mini-VLAT: 12 acertos resulta em pontuação 12 e brutos 12', () => {
  const exp = carregarScriptExperimento();
  exp.setEstado({
    alocacaoGraficos: [],
    respostas: {
      numeracia: {},
      vlat: { ...exp.GABARITO_VLAT },
      graficos: {}
    }
  });
  const res = exp.calcularEstatisticas();
  assert.strictEqual(res.acertos_vlat, 12);
  assert.strictEqual(res.acertos_vlat_brutos, 12);
});

test('Mini-VLAT: todas puladas resulta em 0 sem penalidade', () => {
  const exp = carregarScriptExperimento();
  exp.setEstado({
    alocacaoGraficos: [],
    respostas: { numeracia: {}, vlat: {}, graficos: {} }
  });
  const res = exp.calcularEstatisticas();
  assert.strictEqual(res.acertos_vlat, 0);
  assert.strictEqual(res.acertos_vlat_brutos, 0);
});

test('Mini-VLAT: erro em questão de 2 opções desconta 1 ponto; erro em 4 opções desconta 1/3', () => {
  const exp = carregarScriptExperimento();
  // 10 certas, vlat1 (2 opções) errada (-1), vlat2 (4 opções) errada (-0.333...) => 10 - 1 - 1/3 = 8.67
  exp.setEstado({
    alocacaoGraficos: [],
    respostas: {
      numeracia: {},
      vlat: { ...exp.GABARITO_VLAT, vlat1: 'Verdadeiro', vlat2: 'EUA' },
      graficos: {}
    }
  });
  const res = exp.calcularEstatisticas();
  assert.strictEqual(res.acertos_vlat_brutos, 10);
  assert.strictEqual(res.acertos_vlat, 8.67);
});

test('Mini-VLAT: 12 erros resulta em -6 (3*[-1] + 9*[-1/3])', () => {
  const exp = carregarScriptExperimento();
  const vlatErrado = {};
  for (let i = 1; i <= 12; i++) vlatErrado['vlat' + i] = 'ERRADA';
  exp.setEstado({
    alocacaoGraficos: [],
    respostas: { numeracia: {}, vlat: vlatErrado, graficos: {} }
  });
  const res = exp.calcularEstatisticas();
  assert.strictEqual(res.acertos_vlat, -6);
  assert.strictEqual(res.acertos_vlat_brutos, 0);
});

// -------------------------
// 3. Testes dos Gráficos e Alocação Intra-Sujeito
// -------------------------
test('Alocação intra-sujeito: exatamente 4 com_icones e 4 sem_icones nos 8 tópicos', () => {
  const exp = carregarScriptExperimento();
  for (let r = 0; r < 10; r++) {
    const aloc = exp.sortearAlocacaoIntraSujeito();
    assert.strictEqual(aloc.length, 8);
    const comIcones = aloc.filter(a => a.condicao === 'com_icones').length;
    const semIcones = aloc.filter(a => a.condicao === 'sem_icones').length;
    assert.strictEqual(comIcones, 4);
    assert.strictEqual(semIcones, 4);
  }
});

test('Gráficos: calcula acertos de compreensão, memória e média de engajamento por condição', () => {
  const exp = carregarScriptExperimento();
  // Índices 0..3 com ícones, 4..7 sem ícones
  const alocacaoFixa = exp.DADOS_GRAFICOS.map((dado, idx) => ({
    index: idx + 1,
    id: dado.id,
    tema: dado.tema,
    condicao: idx < 4 ? 'com_icones' : 'sem_icones',
    imgSrc: '',
    dado
  }));

  const graficos = {};
  alocacaoFixa.forEach((item, idx) => {
    const num = idx + 1;
    if (item.condicao === 'com_icones') {
      // 3 acertos de compreensão, 2 acertos de memória, Likert médio: (5+4+5)/3 = 4.6667 em todos
      graficos['g' + num] = {
        compreensao: idx < 3 ? item.dado.compreensao.correta : 'errada',
        memoria: idx < 2 ? item.dado.memoria.correta : 'errada',
        e1: '5', e2: '4', e3: '5'
      };
    } else {
      // 1 acerto de compreensão, 4 acertos de memória, Likert médio: (2+3+2)/3 = 2.3333 em todos
      graficos['g' + num] = {
        compreensao: idx === 4 ? item.dado.compreensao.correta : 'errada',
        memoria: item.dado.memoria.correta,
        e1: '2', e2: '3', e3: '2'
      };
    }
  });

  exp.setEstado({
    alocacaoGraficos: alocacaoFixa,
    respostas: { numeracia: {}, vlat: {}, graficos }
  });
  const res = exp.calcularEstatisticas();

  assert.strictEqual(res.comp_com_icones_acertos, 3);
  assert.strictEqual(res.comp_sem_icones_acertos, 1);
  assert.strictEqual(res.mem_com_icones_acertos, 2);
  assert.strictEqual(res.mem_sem_icones_acertos, 4);
  assert.strictEqual(res.engajamento_medio_com_icones, 4.67);
  assert.strictEqual(res.engajamento_medio_sem_icones, 2.33);
});

// -------------------------
// 4. Testes de Estatística Descritiva e Testes t (painel/stats.js)
// -------------------------
test('Descritiva: média, desvio padrão amostral, mediana, min e max', () => {
  const d = stats.calcularDescritiva([2, 4, 4, 4, 5, 5, 7, 9]);
  assert.strictEqual(d.n, 8);
  assert.strictEqual(d.media, 5);
  approxEqual(d.dp, 2.13809, 1e-4);
  assert.strictEqual(d.mediana, 4.5);
  assert.strictEqual(d.min, 2);
  assert.strictEqual(d.max, 9);
});

test('Distribuição t: p-valor bilateral confere com valores críticos clássicos', () => {
  // gl = 10, t = 2.22813885 => p = 0.05
  approxEqual(stats.pValorTDistribution(2.22813885, 10), 0.05, 1e-5, 'gl=10, p=0.05');
  // gl = 1, t = 12.7062047 => p = 0.05
  approxEqual(stats.pValorTDistribution(12.7062047, 1), 0.05, 1e-5, 'gl=1, p=0.05');
  // gl = 20, t = 2.84534 => p = 0.01
  approxEqual(stats.pValorTDistribution(2.84534, 20), 0.01, 1e-5, 'gl=20, p=0.01');
  // t = 0 => p = 1
  assert.strictEqual(stats.pValorTDistribution(0, 15), 1.0);
});

test('Teste t pareado: calcula t, gl, p-valor e Cohen d corretamente', () => {
  // Diferenças: [1, 2, 1, 2, 2] -> média = 1.6, dp = 0.5477225, t = 1.6 / (0.5477225 / sqrt(5)) = 6.53197
  const a = [4, 4, 3, 4, 3];
  const b = [3, 2, 2, 2, 1];
  const res = stats.testeTPareado(a, b);
  assert.strictEqual(res.valido, true);
  assert.strictEqual(res.n, 5);
  assert.strictEqual(res.gl, 4);
  approxEqual(res.mediaDif, 1.6, 1e-6);
  approxEqual(res.t, 6.5319726, 1e-4);
  approxEqual(res.pValor, 0.002837, 1e-4);
  assert.strictEqual(res.significativo, true);
});

test('Teste t independente de Welch: calcula t, gl e p-valor corretamente', () => {
  const g1 = [10, 12, 14, 16, 18]; // media 14, var 10
  const g2 = [8, 9, 10, 11, 12];   // media 10, var 2.5
  // ep = sqrt(10/5 + 2.5/5) = sqrt(2.5) = 1.5811388; t = 4 / 1.5811388 = 2.529822
  // gl = 2.5^2 / (4/4 + 0.25/4) = 6.25 / 1.0625 = 5.88235
  const res = stats.testeTIndependente(g1, g2);
  assert.strictEqual(res.valido, true);
  assert.strictEqual(res.nA, 5);
  assert.strictEqual(res.nB, 5);
  approxEqual(res.difMedias, 4, 1e-6);
  approxEqual(res.t, 2.529822, 1e-4);
  approxEqual(res.gl, 5.88235, 1e-4);
  approxEqual(res.pValor, 0.04547, 1e-4);
  assert.strictEqual(res.significativo, true);
});

test('Teste t de uma amostra: calcula t, gl e p-valor contra mu0', () => {
  const res = stats.testeTUmaAmostra([3, 4, 3, 4, 3], 2);
  assert.strictEqual(res.valido, true);
  assert.strictEqual(res.gl, 4);
  approxEqual(res.media, 3.4, 1e-6);
  // dp = 0.5477225, ep = 0.244949, t = 1.4 / 0.244949 = 5.715476
  approxEqual(res.t, 5.715476, 1e-4);
  approxEqual(res.pValor, 0.004636, 1e-4);
  assert.strictEqual(res.significativo, true);
});

test('Normalização de registro: recalcula Mini-VLAT antigo a partir de json_completo', () => {
  const exp = carregarScriptExperimento();
  const rowAntiga = {
    id_participante: 'ESDI123',
    instituicao: 'ESDI',
    tempo_segundos: '240',
    acertos_numeracia: '3',
    acertos_vlat: '10', // valor antigo sem penalidade
    comp_icones: '4',
    comp_sem_icones: '2',
    mem_icones: '3',
    mem_sem_icones: '2',
    engajamento_icones: '4.5',
    engajamento_sem_icones: '3.25',
    json_completo: JSON.stringify({
      respostas: {
        vlat: { ...exp.GABARITO_VLAT, vlat1: 'Verdadeiro', vlat2: 'EUA' }
      }
    })
  };

  const norm = stats.normalizarRegistro(rowAntiga);
  assert.strictEqual(norm.acertos_vlat_brutos, 10);
  assert.strictEqual(norm.acertos_vlat, 8.67);
  assert.strictEqual(norm.vlat_recalculado, true);
});

test('Normalização de registro: aceita decimais com vírgula vindos do Google Sheets (PT-BR)', () => {
  const rowPtBr = {
    id_participante: 'ESDI801',
    instituicao: 'ESDI',
    tempo_segundos: '310',
    acertos_numeracia: '2',
    acertos_vlat: '7,67',
    comp_icones: '4',
    comp_sem_icones: '3',
    mem_icones: '3',
    mem_sem_icones: '2',
    engajamento_icones: '4,67',
    engajamento_sem_icones: '2,75'
  };

  const norm = stats.normalizarRegistro(rowPtBr);
  assert.strictEqual(norm.acertos_vlat, 7.67);
  assert.strictEqual(norm.engajamento_icones, 4.67);
  assert.strictEqual(norm.engajamento_sem_icones, 2.75);
});

test('Análise por tópico individual: extrai respostas de json_completo e calcula teste t por gráfico', () => {
  const registros = [];
  for (let i = 0; i < 6; i++) {
    const comIcones = i < 3;
    registros.push(stats.normalizarRegistro({
      id_participante: `ESDI90${i}`,
      instituicao: 'ESDI',
      json_completo: JSON.stringify({
        alocacao_graficos: [{ ordem: 1, id_topico: 1, tema: 'Uso de Bicicleta (%)', condicao: comIcones ? 'com_icones' : 'sem_icones' }],
        respostas: {
          vlat: {},
          graficos: {
            g1: {
              tema: 'Uso de Bicicleta (%)',
              condicao: comIcones ? 'com_icones' : 'sem_icones',
              compreensao: comIcones ? 'b' : 'a',
              memoria: comIcones ? 'c' : 'b',
              e1: comIcones ? '5' : '2',
              e2: comIcones ? '5' : '2',
              e3: comIcones ? '4' : '2'
            }
          }
        }
      })
    }));
  }

  const analise = stats.analisarPorTopico(registros);
  const t1 = analise.find(t => t.id === 1);
  assert.strictEqual(t1.comp.nA, 3);
  assert.strictEqual(t1.comp.nB, 3);
  assert.strictEqual(t1.comp.mediaA, 1);
  assert.strictEqual(t1.comp.mediaB, 0);
  approxEqual(t1.eng.mediaA, 4.6667, 1e-3);
  assert.strictEqual(t1.eng.mediaB, 2);
});

test('Consistência de gabaritos: script.js (MINIVLAT_ITENS) e TODOS os 12 SVGs do Mini-VLAT estão sincronizados', () => {
  const exp = carregarScriptExperimento();
  const dirSvg = path.join(__dirname, '..', 'assets', 'minivlat');

  // 1. Cada resposta do GABARITO_VLAT existe nas opções de MINIVLAT_ITENS
  assert.strictEqual(exp.MINIVLAT_ITENS.length, 12);
  for (let i = 1; i <= 12; i++) {
    const k = 'vlat' + i;
    const esperado = exp.GABARITO_VLAT[k];
    const item = exp.MINIVLAT_ITENS.find(it => it.chave === k);
    assert.ok(item && item.opcoes.includes(esperado), `Gabarito ${k} ("${esperado}") não encontrado em MINIVLAT_ITENS`);
  }

  // 2. Auditoria matemática contra TODOS os 12 SVGs do Mini-VLAT
  const readSvg = nome => fs.readFileSync(path.join(dirSvg, nome), 'utf8');

  // vlat1: eBay em Varejo (não Software) => Falso
  assert.ok(readSvg('Treemap_Visitantes_Categorias_Sites.svg').includes('Varejo &gt; eBay'));
  assert.strictEqual(exp.GABARITO_VLAT.vlat1, 'Falso');

  // vlat2: menor proporção de Ouro => Grã-Bretanha (33.8%)
  const ouros = [...readSvg('Barras_Empilhadas_100_Olimpiadas_Toquio.svg').matchAll(/<title>([^<]+) - Ouro: ([0-9.]+)%<\/title>/g)]
    .map(m => ({ pais: m[1], val: parseFloat(m[2]) }))
    .sort((a, b) => a.val - b.val);
  assert.strictEqual(ouros[0].pais, exp.GABARITO_VLAT.vlat2);

  // vlat3: moda do histograma => 30 - 40 km
  const bins = [...readSvg('Histograma_Distancia_Clientes.svg').matchAll(/<title>([^:]+): (\d+) clientes<\/title>/g)]
    .map(m => ({ faixa: m[1].replace('-', '–'), n: parseInt(m[2], 10) }))
    .sort((a, b) => b.n - a.n);
  assert.strictEqual(bins[0].faixa, exp.GABARITO_VLAT.vlat3);

  // vlat4: SP > RS => Verdadeiro
  const sMapa = readSvg('Mapa_Coropletico_Brasil_IBGE_2020.svg');
  const sp = parseFloat(sMapa.match(/São Paulo \(SP\): ([0-9.]+)%/)[1]);
  const rs = parseFloat(sMapa.match(/Rio Grande do Sul \(RS\): ([0-9.]+)%/)[1]);
  assert.strictEqual(sp > rs ? 'Verdadeiro' : 'Falso', exp.GABARITO_VLAT.vlat4);

  // vlat5: Samsung => 17,6%
  assert.ok(readSvg('Grafico_Pizza_Market_Share_Smartphones.svg').includes('<title>Samsung: 17.6%</title>'));
  assert.strictEqual(exp.GABARITO_VLAT.vlat5, '17,6%');

  // vlat6: maior número de estações => Xangai
  const metros = [...readSvg('Grafico_Bolhas_Sistemas_Metro.svg').matchAll(/<title>([^\r\n]+)\r?\nNúmero de Estações: ([0-9.]+)/g)]
    .map(m => ({ cidade: m[1].trim(), est: parseFloat(m[2]) }))
    .sort((a, b) => b.est - a.est);
  assert.strictEqual(metros[0].cidade, exp.GABARITO_VLAT.vlat6);

  // vlat7: Seul - Amendoim => $6,1
  assert.ok(readSvg('Barras_Empilhadas_Servico_Quarto.svg').includes('<title>Seul - Amendoim: $6.1</title>'));
  assert.strictEqual(exp.GABARITO_VLAT.vlat7, '$6,1');

  // vlat8: Petróleo Fevereiro => $50,54
  assert.ok(readSvg('Grafico_Linha_Preco_Petroleo.svg').includes('<title>Fevereiro: $50.54</title>'));
  assert.strictEqual(exp.GABARITO_VLAT.vlat8, '$50,54');

  // vlat9: Internet Japão => 40,51 Mbps
  assert.ok(readSvg('Grafico_Barras_Velocidade_Internet.svg').includes('<title>Japão: 40.51 Mbps</title>'));
  assert.strictEqual(exp.GABARITO_VLAT.vlat9, '40,51 Mbps');

  // vlat10: Café Outubro de 2019 (x=607.1739...) => ~$0,69 (valor exato 0.6863 no dataset oficial)
  const mCafe = readSvg('Grafico_Area_Preco_Cafe.svg').match(/L 607\.1739[0-9]* ([0-9.]+)/);
  const precoOut19 = 0.90 - (parseFloat(mCafe[1]) / 655) * 0.40;
  assert.strictEqual('$' + precoOut19.toFixed(2).replace('.', ','), exp.GABARITO_VLAT.vlat10);

  // vlat11: Razão Isla / Amélia em 2012 (x=354) => ~1 para 2
  const sNomes = readSvg('Area_Empilhada_Nomes_Reino_Unido.svg');
  assert.ok(sNomes.includes('354 408.4394736842105') && sNomes.includes('354 288.66842105263163'));
  assert.strictEqual(exp.GABARITO_VLAT.vlat11, '1 para 2');

  // vlat12: Correlação altura x peso é positiva => afirmação "negativa" é Falso
  const pts = [...readSvg('Grafico_Dispersao_Altura_Peso.svg').matchAll(/Altura \(em cm\): ([0-9.]+) cm\r?\nPeso \(em kg\): ([0-9.]+) kg/g)]
    .map(m => [parseFloat(m[1]), parseFloat(m[2])]);
  assert.ok(pts.length === 85, `Esperado 85 pontos no gráfico de dispersão, encontrado ${pts.length}`);
  const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const cov = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0);
  assert.ok(cov > 0, 'Correlação deve ser positiva');
  assert.strictEqual(exp.GABARITO_VLAT.vlat12, 'Falso');

  // 3. Gabarito do painel/stats.js retorna 12/12 para o GABARITO_VLAT do script.js
  const recalc = stats.calcularMiniVlatCorrigido(exp.GABARITO_VLAT);
  assert.strictEqual(recalc.corrigido, 12);
  assert.strictEqual(recalc.brutos, 12);

  // 4. Gabaritos dos 8 gráficos em script.js e painel/stats.js estão 100% sincronizados
  assert.strictEqual(exp.DADOS_GRAFICOS.length, stats.TOPICOS_GRAFICOS.length);
  exp.DADOS_GRAFICOS.forEach((g, idx) => {
    const t = stats.TOPICOS_GRAFICOS[idx];
    assert.strictEqual(g.id, t.id);
    assert.strictEqual(g.tema, t.tema);
    assert.strictEqual(g.compreensao.correta, t.compCorreta, `Divergência compCorreta no tópico ${g.id}`);
    assert.strictEqual(g.memoria.correta, t.memCorreta, `Divergência memCorreta no tópico ${g.id}`);
    assert.ok(g.compreensao.opcoes.some(o => o.valor === g.compreensao.correta), `Opção correta ausente na compreensão do tópico ${g.id}`);
    assert.ok(g.memoria.opcoes.some(o => o.valor === g.memoria.correta), `Opção correta ausente na memória do tópico ${g.id}`);
  });
});

test('Tempos por gráfico: calcula médias de tempo de compreensão e memória por condição', () => {
  const exp = carregarScriptExperimento();
  const alocacaoFixa = exp.DADOS_GRAFICOS.map((dado, idx) => ({
    index: idx + 1,
    id: dado.id,
    tema: dado.tema,
    condicao: idx < 4 ? 'com_icones' : 'sem_icones',
    imgSrc: '',
    dado
  }));

  const graficos = {};
  alocacaoFixa.forEach((item, idx) => {
    const num = idx + 1;
    graficos['g' + num] = {
      compreensao: item.dado.compreensao.correta,
      memoria: item.dado.memoria.correta,
      e1: '4', e2: '4', e3: '4',
      tempo_comp_seg: item.condicao === 'com_icones' ? 12.5 : 20.0,
      tempo_mem_seg: item.condicao === 'com_icones' ? 15.0 : 18.5
    };
  });

  exp.setEstado({ alocacaoGraficos: alocacaoFixa, respostas: { numeracia: {}, vlat: {}, graficos } });
  const res = exp.calcularEstatisticas();
  assert.strictEqual(res.tempo_comp_medio_com_icones, 12.5);
  assert.strictEqual(res.tempo_comp_medio_sem_icones, 20);
  assert.strictEqual(res.tempo_mem_medio_com_icones, 15);
  assert.strictEqual(res.tempo_mem_medio_sem_icones, 18.5);
});

test('Validação de hipóteses (H1a–H3b): avalia versões com tempo, sem tempo e moderação por mediana', () => {
  const amostra = [];
  // 6 baixo letramento (grande ganho com ícones e forte redução de tempo)
  for (let i = 0; i < 6; i++) {
    amostra.push(stats.normalizarRegistro({
      id_participante: `ESDI1000${i}`, instituicao: 'ESDI',
      acertos_numeracia: 1 + (i % 2), acertos_vlat: 4 + (i % 2),
      comp_icones: 4, comp_sem_icones: 2 + (i % 2),
      mem_icones: 4, mem_sem_icones: 2,
      engajamento_icones: 4.5 + (i % 2) * 0.2, engajamento_sem_icones: 3.0,
      tempo_comp_icones: 10 + i * 0.5, tempo_comp_sem_icones: 22 + i * 0.5,
      tempo_mem_icones: 12 + i * 0.5, tempo_mem_sem_icones: 20 + i * 0.5
    }));
  }
  // 6 alto letramento (ganho menor com ícones)
  for (let i = 0; i < 6; i++) {
    amostra.push(stats.normalizarRegistro({
      id_participante: `ENCE2000${i}`, instituicao: 'ENCE',
      acertos_numeracia: 4, acertos_vlat: 10 + (i % 2),
      comp_icones: 4, comp_sem_icones: 4,
      mem_icones: 3 + (i % 2), mem_sem_icones: 3,
      engajamento_icones: 3.8, engajamento_sem_icones: 3.6 + (i % 2) * 0.1,
      tempo_comp_icones: 11 + i * 0.4, tempo_comp_sem_icones: 12 + i * 0.4,
      tempo_mem_icones: 13 + i * 0.4, tempo_mem_sem_icones: 14 + i * 0.4
    }));
  }

  const val = stats.validarHipoteses(amostra);
  assert.strictEqual(val.nBaixoLetramento, 6);
  assert.strictEqual(val.nAltoLetramento, 6);
  assert.strictEqual(val.hipoteses.length, 12);
  const byCode = Object.fromEntries(val.hipoteses.map(h => [h.codigo, h]));
  assert.strictEqual(byCode['H1a'].tipoBadge, 'sig');
  assert.strictEqual(byCode['H1a-T'].tipoBadge, 'sig');
  assert.strictEqual(byCode['H1a-E'].tipoBadge, 'sig');
  assert.strictEqual(byCode['H1b-T'].tipoBadge, 'sig');
  assert.strictEqual(byCode['H2a'].tipoBadge, 'sig');
  assert.strictEqual(byCode['H3a'].tipoBadge, 'sig');
  assert.strictEqual(byCode['H3b'].tipoBadge, 'sig');
});

test('Correlação (Pearson e Spearman): tempo de compreensão vs memória e engajamento', () => {
  // Relação linear forte positiva
  const p = stats.correlacaoPearson([5, 10, 15, 20, 25, 30], [1, 2, 3, 4, 5, 6]);
  assert.strictEqual(p.valido, true);
  approxEqual(p.r, 1, 1e-6);
  assert.strictEqual(p.significativo, true);

  const sp = stats.correlacaoSpearman([5, 10, 15, 20, 25, 30], [1, 1.5, 2.2, 3.8, 4.9, 5.0]);
  assert.strictEqual(sp.valido, true);
  approxEqual(sp.rho, 1, 1e-6);
  assert.strictEqual(sp.significativo, true);

  // Teste integrado de analisarCorrelacoesTempo com respostas por gráfico
  const regs = [];
  for (let i = 0; i < 6; i++) {
    regs.push(stats.normalizarRegistro({
      id_participante: `ESDI3000${i}`,
      instituicao: 'ESDI',
      tempo_comp_icones: 5 + i * 3,
      tempo_comp_sem_icones: 6 + i * 3,
      mem_icones: i < 3 ? 2 : 4,
      mem_sem_icones: i < 3 ? 2 : 4,
      engajamento_icones: 2 + i * 0.5,
      engajamento_sem_icones: 2 + i * 0.5,
      t1_condicao: 'com_icones',
      t1_comp: 1,
      t1_mem: i < 3 ? 0 : 1,
      t1_eng: 2 + i * 0.5,
      t1_tempo_comp: 5 + i * 4
    }));
  }
  const corrs = stats.analisarCorrelacoesTempo(regs);
  assert.strictEqual(corrs.length, 8);
  const engPorGrafico = corrs.find(c => c.par === 'Tempo Comp. × Engajamento' && c.condicao === 'Com Ícones');
  assert.strictEqual(engPorGrafico.pearson.valido, true);
  approxEqual(engPorGrafico.pearson.r, 1, 1e-5);
});

test('Randomização de ordem (50 permutações × one-hot nos 8 tópicos): g{pos} mapeia corretamente para t{id_topico} e gabarito certo', () => {
  const exp = carregarScriptExperimento();

  for (let perm = 0; perm < 50; perm++) {
    const aloc = exp.sortearAlocacaoIntraSujeito();
    assert.strictEqual(aloc.length, 8);

    // Garante que todos os 8 IDs aparecem exatamente 1 vez na permutação
    const idsPresentes = new Set(aloc.map(a => a.id));
    assert.strictEqual(idsPresentes.size, 8);

    // Teste one-hot: apenas o tópico alvoId acerta compreensão e memória; os outros 7 erram
    const alvoId = (perm % 8) + 1;
    const graficos = {};
    let condicaoAlvo = null;

    aloc.forEach((item, idx) => {
      const pos = idx + 1; // g1..g8 é a ORDEM DE APRESENTAÇÃO, não o id do tópico
      const ehAlvo = item.id === alvoId;
      if (ehAlvo) condicaoAlvo = item.condicao;

      const compErrada = item.dado.compreensao.opcoes.find(o => o.valor !== item.dado.compreensao.correta).valor;
      const memErrada = item.dado.memoria.opcoes.find(o => o.valor !== item.dado.memoria.correta).valor;

      graficos['g' + pos] = {
        compreensao: ehAlvo ? item.dado.compreensao.correta : compErrada,
        memoria: ehAlvo ? item.dado.memoria.correta : memErrada,
        condicao: item.condicao,
        tema: item.tema,
        e1: ehAlvo ? '5' : '1',
        e2: ehAlvo ? '5' : '1',
        e3: ehAlvo ? '5' : '1',
        tempo_comp_seg: ehAlvo ? 12.34 : 5.0,
        tempo_mem_seg: ehAlvo ? 6.78 : 3.0
      };
    });

    exp.setEstado({
      participanteId: `ESDI990${perm}`,
      alocacaoGraficos: aloc,
      respostas: { numeracia: {}, vlat: {}, graficos, tempos: {} }
    });

    // 1. Resumo agregado (calcularEstatisticas)
    const est = exp.calcularEstatisticas();
    if (condicaoAlvo === 'com_icones') {
      assert.strictEqual(est.comp_com_icones_acertos, 1, `perm ${perm}: comp com_icones deveria ser 1`);
      assert.strictEqual(est.comp_sem_icones_acertos, 0, `perm ${perm}: comp sem_icones deveria ser 0`);
      assert.strictEqual(est.mem_com_icones_acertos, 1, `perm ${perm}: mem com_icones deveria ser 1`);
      assert.strictEqual(est.mem_sem_icones_acertos, 0, `perm ${perm}: mem sem_icones deveria ser 0`);
    } else {
      assert.strictEqual(est.comp_com_icones_acertos, 0, `perm ${perm}: comp com_icones deveria ser 0`);
      assert.strictEqual(est.comp_sem_icones_acertos, 1, `perm ${perm}: comp sem_icones deveria ser 1`);
      assert.strictEqual(est.mem_com_icones_acertos, 0, `perm ${perm}: mem com_icones deveria ser 0`);
      assert.strictEqual(est.mem_sem_icones_acertos, 1, `perm ${perm}: mem sem_icones deveria ser 1`);
    }

    // 2. Mapeamento para colunas t1..t8 (montarExportacao)
    const { dataExport, dadosPlanilha } = exp.montarExportacao();
    for (let tid = 1; tid <= 8; tid++) {
      const itemReal = aloc.find(a => a.id === tid);
      assert.strictEqual(dadosPlanilha[`t${tid}_condicao`], itemReal.condicao, `perm ${perm}: t${tid}_condicao trocada`);
      assert.strictEqual(dadosPlanilha[`t${tid}_comp`], tid === alvoId ? 1 : 0, `perm ${perm}: t${tid}_comp trocado`);
      assert.strictEqual(dadosPlanilha[`t${tid}_mem`], tid === alvoId ? 1 : 0, `perm ${perm}: t${tid}_mem trocado`);
      assert.strictEqual(dadosPlanilha[`t${tid}_eng`], tid === alvoId ? 5 : 1, `perm ${perm}: t${tid}_eng trocado`);
      assert.strictEqual(dadosPlanilha[`t${tid}_tempo_comp`], tid === alvoId ? 12.34 : 5, `perm ${perm}: t${tid}_tempo_comp trocado`);
    }

    // 3. Reconstrução no painel/stats.js APENAS a partir de json_completo (sem colunas t1..t8)
    const norm = stats.normalizarRegistro({
      id_participante: `ESDI990${perm}`,
      instituicao: 'ESDI',
      json_completo: JSON.stringify(dataExport)
    });
    const analise = stats.analisarPorTopico([norm]);
    for (let tid = 1; tid <= 8; tid++) {
      const top = analise.find(t => t.id === tid);
      assert.ok(top, `perm ${perm}: painel nao reconstruiu topico ${tid}`);
      const itemReal = aloc.find(a => a.id === tid);
      const compPainel = itemReal.condicao === 'com_icones' ? top.comp.mediaA : top.comp.mediaB;
      const memPainel = itemReal.condicao === 'com_icones' ? top.mem.mediaA : top.mem.mediaB;
      assert.strictEqual(compPainel, tid === alvoId ? 1 : 0, `perm ${perm}: painel t${tid}.comp errado`);
      assert.strictEqual(memPainel, tid === alvoId ? 1 : 0, `perm ${perm}: painel t${tid}.mem errado`);
    }
  }
});

test('Mini-VLAT: casos mistos com dízimas (1/3 e 2/3) e arredondamento exato', () => {
  const exp = carregarScriptExperimento();
  // 5 acertos + 1 erro 2-opções (-1) + 2 erros 4-opções (-2/3 = -0.6667) + 4 pulos (0) = 3.33
  const vlatMisto = {
    vlat1: exp.GABARITO_VLAT.vlat1,     // +1 (2 op)
    vlat2: exp.GABARITO_VLAT.vlat2,     // +1 (4 op)
    vlat3: exp.GABARITO_VLAT.vlat3,     // +1 (4 op)
    vlat4: 'ERRADA',                    // -1 (2 op)
    vlat5: exp.GABARITO_VLAT.vlat5,     // +1 (4 op)
    vlat6: 'ERRADA',                    // -1/3 (4 op)
    vlat7: 'ERRADA',                    // -1/3 (4 op)
    vlat8: exp.GABARITO_VLAT.vlat8,     // +1 (4 op)
    vlat9: '', vlat10: '', vlat11: '', vlat12: ''
  };
  exp.setEstado({
    alocacaoGraficos: [],
    respostas: { numeracia: {}, vlat: vlatMisto, graficos: {} }
  });
  const res = exp.calcularEstatisticas();
  assert.strictEqual(res.acertos_vlat_brutos, 5);
  assert.strictEqual(res.acertos_vlat, 3.33);
});

test('Numeracia: bordas de entrada (espaços, zero, negativos e strings vazias)', () => {
  const exp = carregarScriptExperimento();
  exp.setEstado({
    alocacaoGraficos: [],
    respostas: {
      numeracia: { q1: ' 25.0 ', q2b: ' 0 ', q3: '-50' },
      vlat: {},
      graficos: {}
    }
  });
  const res = exp.calcularEstatisticas();
  assert.strictEqual(res.acertos_numeracia, 3); // q1 certa, q2b errada, q3 negativa errada => Quartil 3
  assert.strictEqual(stats.calcularQuartilNumeracia({ q1: ' 25,0 ', q2b: ' 0 ', q3: '-50' }), 3);
});

test('Tempos: médias ignoram null/NaN e retornam null quando todos ausentes', () => {
  const exp = carregarScriptExperimento();
  const aloc = exp.DADOS_GRAFICOS.map((dado, idx) => ({
    index: idx + 1, id: dado.id, tema: dado.tema,
    condicao: idx < 4 ? 'com_icones' : 'sem_icones', imgSrc: '', dado
  }));
  const graficos = {};
  // com_icones: 3 tempos válidos (10, 20, 30 -> média 20) + 1 null; mem todos null -> null
  // sem_icones: 2 tempos válidos (5, 15 -> média 10) + 2 NaN
  for (let i = 1; i <= 8; i++) {
    graficos['g' + i] = {
      compreensao: 'a', memoria: 'a', e1: '3', e2: '3', e3: '3',
      tempo_comp_seg: i <= 3 ? i * 10 : (i === 4 ? null : (i <= 6 ? (i - 4) * 10 - 5 : NaN)),
      tempo_mem_seg: i <= 4 ? null : 8
    };
  }
  exp.setEstado({ alocacaoGraficos: aloc, respostas: { numeracia: {}, vlat: {}, graficos } });
  const res = exp.calcularEstatisticas();
  assert.strictEqual(res.tempo_comp_medio_com_icones, 20);
  assert.strictEqual(res.tempo_mem_medio_com_icones, null);
  assert.strictEqual(res.tempo_comp_medio_sem_icones, 10);
  assert.strictEqual(res.tempo_mem_medio_sem_icones, 8);
});

test('Homologação (homologacao/script.js): par sorteado distinto, preferência e Likert único', () => {
  const homPath = path.join(__dirname, '..', 'homologacao', 'script.js');
  if (!fs.existsSync(homPath)) return; // caso não exista em clone remoto

  const code = fs.readFileSync(homPath, 'utf8');
  const sandbox = {
    console, Date, Math, Set, Number, String, Array, Object, JSON, URLSearchParams,
    Blob: function () {}, URL: { createObjectURL: () => '', revokeObjectURL: () => {} },
    localStorage: { setItem: () => {}, getItem: () => null },
    alert: () => {},
    window: { addEventListener: () => {}, scrollTo: () => {}, location: { search: '', hash: '' } },
    document: {
      getElementById: () => null, querySelectorAll: () => [],
      getElementsByName: () => [], createElement: () => ({ click: () => {}, appendChild: () => {} })
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(`
    ${code}
    globalThis.__hom = {
      DADOS_GRAFICOS,
      gerarAlocacaoGraficos,
      sortearParPreferencia,
      calcularEstatisticas,
      getPar: () => parPreferencia,
      setEstado(s) {
        if (s.alocacaoGraficos) alocacaoGraficos = s.alocacaoGraficos;
        if (s.respostas) respostas = s.respostas;
      }
    };
  `, sandbox);
  const hom = sandbox.__hom;

  for (let i = 0; i < 20; i++) {
    hom.gerarAlocacaoGraficos();
    hom.sortearParPreferencia();
    const par = hom.getPar();
    assert.notStrictEqual(par.opcaoA.condicao, par.opcaoB.condicao, 'Opções A e B devem ter condições distintas');
  }

  hom.setEstado({
    alocacaoGraficos: [],
    respostas: {
      numeracia: {}, vlat: {}, graficos: {},
      preferencia: {
        condicao_preferida: 'com_icones',
        preferiu_condicao_vista_antes: true,
        e1: '4', e2: '5', e3: '4',
        tempo_escolha_seg: 3.5,
        tempo_avaliacao_seg: 7.25
      }
    }
  });
  const res = hom.calcularEstatisticas();
  assert.strictEqual(res.preferencia_condicao, 'com_icones');
  assert.strictEqual(res.preferencia_mesma_condicao_vista_antes, true);
  assert.strictEqual(res.engajamento_preferido_media, 4.33);
  assert.strictEqual(res.tempo_escolha_preferencia_seg, 3.5);
  assert.strictEqual(res.tempo_avaliacao_preferido_seg, 7.25);
});

test('Fuzzing (200 simulações aleatórias): calcularEstatisticas() e t1..t8 batem com oráculo independente', () => {
  const exp = carregarScriptExperimento();

  // PRNG determinístico (LCG) para reprodutibilidade
  let seed = 421337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pick = arr => arr[Math.floor(rand() * arr.length)];

  for (let run = 0; run < 200; run++) {
    const aloc = exp.sortearAlocacaoIntraSujeito();
    const q1 = String(pick([25, 25.0, 20, 50, 0]));
    const num = { q1 };
    if (parseFloat(q1) === 25) {
      num.q2b = String(pick([20, 15, 30, 0]));
      if (!(Number(num.q2b) === 20 && Number.isInteger(Number(num.q2b)))) {
        num.q3 = String(pick([50, 50.0, 20, 40]));
      }
    } else {
      num.q2a = String(pick([30, 25, 10, 0]));
    }
    const vlat = {};
    for (let i = 1; i <= 12; i++) {
      const k = 'vlat' + i;
      vlat[k] = pick([exp.GABARITO_VLAT[k], 'ERRADA', '']);
    }
    const graficos = {};
    aloc.forEach((item, idx) => {
      const g = 'g' + (idx + 1);
      graficos[g] = {
        compreensao: pick(['a', 'b', 'c', 'd']),
        memoria: pick(['a', 'b', 'c']),
        e1: String(Math.floor(rand() * 5) + 1),
        e2: String(Math.floor(rand() * 5) + 1),
        e3: String(Math.floor(rand() * 5) + 1),
        tempo_comp_seg: Number((1 + rand() * 50).toFixed(2)),
        tempo_mem_seg: Number((1 + rand() * 40).toFixed(2))
      };
    });

    exp.setEstado({
      participanteId: `ESDI${10000 + run}`,
      alocacaoGraficos: aloc,
      respostas: { numeracia: num, vlat, graficos, tempos: {} }
    });
    const res = exp.calcularEstatisticas();
    const { dadosPlanilha } = exp.montarExportacao();

    // Oráculo independente (árvore adaptativa Cokely et al., 2012)
    let oQuartil;
    if (parseFloat(num.q1) !== 25) {
      oQuartil = (Number(num.q2a) === 30 && Number.isInteger(Number(num.q2a))) ? 2 : 1;
    } else if (Number(num.q2b) === 20 && Number.isInteger(Number(num.q2b))) {
      oQuartil = 4;
    } else {
      oQuartil = parseFloat(num.q3) === 50 ? 4 : 3;
    }
    assert.strictEqual(res.acertos_numeracia, oQuartil);
    assert.strictEqual(stats.calcularQuartilNumeracia(num), oQuartil);

    let oVlatBruto = 0, oVlat = 0;
    for (let i = 1; i <= 12; i++) {
      const r = (vlat['vlat' + i] || '').trim();
      if (!r) continue;
      if (r === exp.GABARITO_VLAT['vlat' + i]) { oVlatBruto++; oVlat += 1; }
      else { oVlat -= 1 / ((exp.OPCOES_VLAT['vlat' + i] || 4) - 1); }
    }
    assert.strictEqual(res.acertos_vlat_brutos, oVlatBruto);
    assert.strictEqual(res.acertos_vlat, Number(oVlat.toFixed(2)));

    // Invariante de conservação: soma de t1..t8 por condição == resumo_desempenho
    let sumCompIc = 0, sumCompSem = 0, sumMemIc = 0, sumMemSem = 0;
    for (let tid = 1; tid <= 8; tid++) {
      if (dadosPlanilha[`t${tid}_condicao`] === 'com_icones') {
        sumCompIc += dadosPlanilha[`t${tid}_comp`];
        sumMemIc += dadosPlanilha[`t${tid}_mem`];
      } else {
        sumCompSem += dadosPlanilha[`t${tid}_comp`];
        sumMemSem += dadosPlanilha[`t${tid}_mem`];
      }
    }
    assert.strictEqual(res.comp_com_icones_acertos, sumCompIc);
    assert.strictEqual(res.comp_sem_icones_acertos, sumCompSem);
    assert.strictEqual(res.mem_com_icones_acertos, sumMemIc);
    assert.strictEqual(res.mem_sem_icones_acertos, sumMemSem);
    assert.ok(sumCompIc + sumCompSem >= 0 && sumCompIc + sumCompSem <= 8);
    assert.ok(sumMemIc + sumMemSem >= 0 && sumMemIc + sumMemSem <= 8);
  }
});

// -------------------------
// Executor
// -------------------------
let passaram = 0;
let falharam = 0;

for (const t of testes) {
  try {
    t.fn();
    passaram++;
    console.log(`✔ ${t.nome}`);
  } catch (err) {
    falharam++;
    console.error(`✖ ${t.nome}`);
    console.error(`  ${err.message}`);
  }
}

console.log(`\nResultado: ${passaram}/${testes.length} checagens passaram.`);
if (falharam > 0) {
  process.exit(1);
}

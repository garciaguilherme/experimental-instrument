// ==========================================================================
// AUDITORIA DE CONSISTÊNCIA: BNT ADAPTATIVO (Cokely et al., 2012) vs SISTEMA
// Execução: node tests/bnt_adaptativo.test.js
//
// Referências normativas do código/especificação original:
// 1. Cokely, E. T., Galesic, M., Schulz, E., Ghazal, S., & Garcia-Retamero, R.
//    (2012). "Measuring risk literacy: The Berlin Numeracy Test."
//    Judgment and Decision Making, 7(1), 25–47 (Figure 1 & Appendix II).
// 2. NIMH Data Archive (NDA) Official Data Dictionary — `numeracy01`
//    (`bnt_choir`, `bnt_5die`, `bnt_6die`, `bnt_mushroom`, `bnt_adaptive_score`):
//      1 = Q1 incorrect, Q2a incorrect
//      2 = Q1 incorrect, Q2a correct
//      3 = Q1 correct, Q2b incorrect, Q3 incorrect
//      4 = Q1 correct, Q2b incorrect and Q3 correct OR Q2b correct
// ==========================================================================
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const painelStats = require('../painel/stats.js');

// --------------------------------------------------------------------------
// 1. IMPLEMENTAÇÃO DE REFERÊNCIA CANÔNICA DO BNT ORIGINAL (Cokely et al., 2012)
//    (Independente do código da aplicação — funciona como oráculo normativo)
// --------------------------------------------------------------------------
const BNT_ORIGINAL_SPEC = Object.freeze({
  items: {
    q1: {
      idOriginal: '1',
      ndaField: 'bnt_choir',
      resumo: '1.000 habitantes, 500 no coral (100 homens), 500 fora (300 homens) -> P(coral | homem)',
      unidade: '%',
      gabarito: 25,
      exigeInteiro: false,
      dadosNumericosEnunciado: ['1.000', '500', '100', '300']
    },
    q2a: {
      idOriginal: '2a',
      ndaField: 'bnt_5die',
      resumo: 'Dado de 5 faces lançado 50 vezes -> frequência esperada de ímpar (1, 3 ou 5)',
      unidade: 'de 50 jogadas',
      gabarito: 30,
      exigeInteiro: true,
      dadosNumericosEnunciado: ['5 faces', '50', '1, 3 ou 5']
    },
    q2b: {
      idOriginal: '2b',
      ndaField: 'bnt_6die',
      resumo: 'Dado viciado de 6 faces (6 tem dobro de chance) em 70 jogadas -> frequência esperada de 6',
      unidade: 'de 70 jogadas',
      gabarito: 20,
      exigeInteiro: true,
      dadosNumericosEnunciado: ['6 faces', 'duas vezes', '70']
    },
    q3: {
      idOriginal: '3',
      ndaField: 'bnt_mushroom',
      resumo: 'Floresta: 20% vermelhos (20% venenosos), 50% marrons, 30% brancos (não-vermelhos 5% venenosos) -> P(vermelho | venenoso)',
      unidade: '%',
      gabarito: 50,
      exigeInteiro: false,
      dadosNumericosEnunciado: ['20%', '50%', '30%', '5%']
    }
  },

  /**
   * Máquina de estados original da Figura 1 de Cokely et al. (2012).
   * Recebe um mapa booleano { q1, q2a, q2b, q3 } e executa estritamente os nós visitados.
   */
  executarArvoreOriginal(respostasBool) {
    const sequencia = ['q1'];
    if (!respostasBool.q1) {
      sequencia.push('q2a');
      return {
        quartil: respostasBool.q2a ? 2 : 1,
        sequencia,
        perguntasRespondidas: 2
      };
    }

    sequencia.push('q2b');
    if (respostasBool.q2b) {
      return {
        quartil: 4,
        sequencia,
        perguntasRespondidas: 2
      };
    }

    sequencia.push('q3');
    return {
      quartil: respostasBool.q3 ? 4 : 3,
      sequencia,
      perguntasRespondidas: 3
    };
  }
});

// --------------------------------------------------------------------------
// 2. CARREGADORES DO INSTRUMENTO (`script.js` + simulação real do DOM de `index.html`)
// --------------------------------------------------------------------------
function carregarInstrumentoIsolado() {
  const code = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
  const sandbox = {
    console, Date, Math, Set, Number, String, Array, Object, JSON, URLSearchParams,
    setTimeout: fn => fn(),
    setInterval: () => 1,
    clearInterval: () => {},
    Blob: function () {}, URL: { createObjectURL: () => '', revokeObjectURL: () => {} },
    localStorage: { setItem: () => {}, getItem: () => null },
    fetch: () => Promise.resolve({ json: () => Promise.resolve({}) }),
    alert: () => {},
    window: { addEventListener: () => {}, scrollTo: () => {}, location: { search: '', hash: '' } },
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      getElementsByName: () => [],
      createElement: () => ({ click: () => {}, appendChild: () => {} })
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(`
    ${code}
    globalThis.__bnt = {
      GABARITO_NUMERACIA,
      itemNumeraciaCorreto,
      avaliarNumeraciaAdaptativa,
      proximoItemNumeracia,
      calcularEstatisticas,
      montarExportacao,
      setRespostasNumeracia(numObj) {
        alocacaoGraficos = [];
        respostas = { numeracia: numObj, vlat: {}, graficos: {}, preferencia: {}, tempos: {} };
      }
    };
  `, sandbox);
  return sandbox.__bnt;
}

function simularFluxoDomInterativo(fnFornecerResposta) {
  const code = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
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

  const cards = {
    q1: makeCard('q1', 'bnt_q1'),
    q2a: makeCard('q2a', 'bnt_q2a'),
    q2b: makeCard('q2b', 'bnt_q2b'),
    q3: makeCard('q3', 'bnt_q3')
  };

  let telaAtual = 'tela-inicial';
  let onSubmit = null;
  let onDomReady = null;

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
      addEventListener: (ev, fn) => { if (ev === 'DOMContentLoaded') onDomReady = fn; },
      scrollTo: () => {},
      location: { search: '', hash: '' }
    },
    document: {
      getElementById: id => {
        if (id === 'form-numeracia') {
          return { addEventListener: (ev, fn) => { if (ev === 'submit') onSubmit = fn; } };
        }
        if (id === 'btn-iniciar' || id === 'btn-avancar-transicao' || id === 'btn-final-ok' || id.startsWith('form-minivlat-')) {
          return { addEventListener: () => {} };
        }
        if (id === 'tela-numeracia' || id === 'tela-minivlat-1' || id === 'tela-inicial') {
          return { classList: { add: () => { telaAtual = id; }, remove: () => {} } };
        }
        return null;
      },
      querySelector: sel => {
        const m = sel.match(/^#bnt-card-(q1|q2a|q2b|q3) input$/);
        return m ? cards[m[1]].input : null;
      },
      querySelectorAll: sel => (sel === '#form-numeracia [data-bnt-item]' ? Object.values(cards) : []),
      getElementsByName: () => [],
      createElement: () => ({ click: () => {}, appendChild: () => {} })
    }
  };

  vm.createContext(sandbox);
  vm.runInContext(`
    ${code}
    globalThis.__dom = {
      mostrarTela,
      calcularEstatisticas,
      montarExportacao,
      getRespostas: () => JSON.parse(JSON.stringify(respostas))
    };
  `, sandbox);

  onDomReady();
  sandbox.__dom.mostrarTela('tela-numeracia');

  const passosApresentados = [];
  let guard = 0;
  while (telaAtual === 'tela-numeracia') {
    guard++;
    assert.ok(guard <= 5, 'Loop infinito detectado na navegação adaptativa de Numeracia');

    const visiveis = Object.values(cards).filter(c => !c.hidden);
    const habilitados = Object.values(cards).filter(c => !c.input.disabled);
    const obrigatorios = Object.values(cards).filter(c => c.input.required);

    assert.strictEqual(visiveis.length, 1, 'Deve haver exatamente 1 card visível por etapa');
    assert.strictEqual(habilitados.length, 1, 'Deve haver exatamente 1 input habilitado por etapa');
    assert.strictEqual(obrigatorios.length, 1, 'Deve haver exatamente 1 input required por etapa');
    assert.strictEqual(visiveis[0].key, habilitados[0].key, 'Card visível e input habilitado divergem');

    const itemKey = visiveis[0].key;
    passosApresentados.push({
      item: itemKey,
      rotuloPasso: visiveis[0].stepEl.textContent
    });

    visiveis[0].input.value = fnFornecerResposta(itemKey, passosApresentados.length);
    onSubmit({ preventDefault: () => {} });
  }

  return {
    telaFinal: telaAtual,
    passosApresentados,
    estatisticas: sandbox.__dom.calcularEstatisticas(),
    exportacao: sandbox.__dom.montarExportacao(),
    respostas: sandbox.__dom.getRespostas()
  };
}

// --------------------------------------------------------------------------
// 3. SUÍTE DE VERIFICAÇÃO CONTRA O CÓDIGO/ALGORITMO ORIGINAL DO BNT
// --------------------------------------------------------------------------
const verificacoes = [];
function check(nome, fn) {
  verificacoes.push({ nome, fn });
}

// Teste 1: Fidelidade matemática e textual dos 4 itens em index.html e script.js
check('1. Fidelidade dos 4 itens (enunciados PT-BR, valores matemáticos e gabaritos 25%, 30, 20, 50%)', () => {
  const bnt = carregarInstrumentoIsolado();
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

  // Derivação matemática direta das respostas oficiais
  const gabaritoMatematico = {
    q1: (100 / (100 + 300)) * 100,                  // 25%
    q2a: (3 / 5) * 50,                              // 30
    q2b: (2 / (1 + 1 + 1 + 1 + 1 + 2)) * 70,        // 20
    q3: ((0.20 * 0.20) / ((0.20 * 0.20) + (0.80 * 0.05))) * 100 // 50%
  };

  for (const [chave, spec] of Object.entries(BNT_ORIGINAL_SPEC.items)) {
    assert.strictEqual(bnt.GABARITO_NUMERACIA[chave], spec.gabarito, `Gabarito divergente em ${chave}`);
    assert.strictEqual(bnt.GABARITO_NUMERACIA[chave], gabaritoMatematico[chave], `Matemática divergente em ${chave}`);

    const regexCard = new RegExp(`id="bnt-card-${chave}"[\\s\\S]*?<\\/div>\\s*<\\/div>`);
    const matchCard = html.match(regexCard);
    assert.ok(matchCard, `Card HTML #bnt-card-${chave} não encontrado em index.html`);

    const trechoCard = matchCard[0];
    assert.ok(trechoCard.includes(`name="bnt_${chave}"`), `Input bnt_${chave} ausente no card ${chave}`);
    assert.ok(trechoCard.includes(`<span>${spec.unidade}</span>`), `Unidade "${spec.unidade}" ausente em ${chave}`);
    for (const token of spec.dadosNumericosEnunciado) {
      assert.ok(trechoCard.includes(token), `Dado essencial "${token}" do BNT original ausente no enunciado de ${chave}`);
    }
  }
});

// Teste 2: Tabela-verdade exaustiva (2^4 = 16 combinações booleanas possíveis)
check('2. Tabela-verdade exaustiva (16 vetores booleanos): equivalência 100% com Cokely et al. (2012) e NIMH NDA', () => {
  const bnt = carregarInstrumentoIsolado();

  for (let mask = 0; mask < 16; mask++) {
    const bools = {
      q1: Boolean(mask & 8),
      q2a: Boolean(mask & 4),
      q2b: Boolean(mask & 2),
      q3: Boolean(mask & 1)
    };

    const esperado = BNT_ORIGINAL_SPEC.executarArvoreOriginal(bools);

    // Simula pelo fluxo interativo real do DOM (fornecendo respostas certas/erradas conforme `bools`)
    const domRun = simularFluxoDomInterativo(itemKey => {
      const acertar = bools[itemKey];
      const gab = BNT_ORIGINAL_SPEC.items[itemKey].gabarito;
      return acertar ? String(gab) : String(gab + 7);
    });

    const seqObtida = domRun.passosApresentados.map(p => p.item);
    assert.deepStrictEqual(
      seqObtida,
      esperado.sequencia,
      `Máscara ${mask.toString(2).padStart(4, '0')}: sequência de itens ${JSON.stringify(seqObtida)} != original ${JSON.stringify(esperado.sequencia)}`
    );
    assert.strictEqual(domRun.telaFinal, 'tela-minivlat-1', 'Deveria avançar para tela-minivlat-1 ao concluir BNT');
    assert.strictEqual(domRun.estatisticas.acertos_numeracia, esperado.quartil, 'Quartil divergente em calcularEstatisticas()');
    assert.strictEqual(domRun.estatisticas.quartil_numeracia, esperado.quartil, 'quartil_numeracia divergente');
    assert.strictEqual(domRun.estatisticas.numeracia_itens_respondidos, esperado.perguntasRespondidas, 'Contagem de itens respondidos divergente');

    // Verifica que itens fora do caminho NUNCA foram apresentados nem gravados
    for (const k of ['q1', 'q2a', 'q2b', 'q3']) {
      if (esperado.sequencia.includes(k)) {
        assert.notStrictEqual(domRun.respostas.numeracia[k], undefined, `Item visitado ${k} deveria estar gravado`);
      } else {
        assert.strictEqual(domRun.respostas.numeracia[k], undefined, `Item não visitado ${k} NÃO deveria existir nas respostas`);
      }
    }

    // Verifica numeração sequencial visível ao participante ("1.", "2.", e opcionalmente "3.")
    domRun.passosApresentados.forEach((p, idx) => {
      assert.strictEqual(p.rotuloPasso, `${idx + 1}.`, `Numeração visual incorreta no passo ${idx + 1}`);
    });

    // Verifica consistência com o módulo estatístico do painel (SheetDB + JSON completo)
    const normPainel = painelStats.normalizarRegistro(domRun.exportacao.dadosPlanilha);
    assert.strictEqual(
      normPainel.acertos_numeracia,
      esperado.quartil,
      `Painel divergiu do BNT original na máscara ${mask}`
    );

    // Verifica também compatibilidade de pós-avaliação estática quando as 4 respostas do formato papel-e-lápis estão presentes
    const respPapel = {
      num1: bools.q2a ? '30' : '15', // num1 legado = dado de 5 faces (2a)
      num2: bools.q1 ? '25' : '10',  // num2 legado = coral (1)
      num3: bools.q2b ? '20' : '14', // num3 legado = dado viciado (2b)
      num4: bools.q3 ? '50' : '20'   // num4 legado = cogumelos (3)
    };
    bnt.setRespostasNumeracia(respPapel);
    assert.strictEqual(
      bnt.calcularEstatisticas().acertos_numeracia,
      esperado.quartil,
      'Conversão post-hoc do formato tradicional (Appendix III -> Appendix II) divergiu do BNT original'
    );
    assert.strictEqual(
      painelStats.calcularQuartilNumeracia(respPapel),
      esperado.quartil,
      'Painel calcularQuartilNumeracia divergiu na conversão post-hoc do formato tradicional'
    );
  }
});

// Teste 3: Os 5 caminhos canônicos nomeados explicitamente
check('3. Cinco percursos canônicos da Figura 1: comprimentos (2 ou 3 itens) e quartis finais (1, 2, 3, 4)', () => {
  const casos = [
    { nome: 'Q1✗ -> Q2a✗ => Quartil 1', entradas: { q1: '50', q2a: '25' }, seq: ['q1', 'q2a'], quartil: 1 },
    { nome: 'Q1✗ -> Q2a✓ => Quartil 2', entradas: { q1: '20', q2a: '30' }, seq: ['q1', 'q2a'], quartil: 2 },
    { nome: 'Q1✓ -> Q2b✓ => Quartil 4 (curto)', entradas: { q1: '25', q2b: '20' }, seq: ['q1', 'q2b'], quartil: 4 },
    { nome: 'Q1✓ -> Q2b✗ -> Q3✗ => Quartil 3', entradas: { q1: '25', q2b: '10', q3: '80' }, seq: ['q1', 'q2b', 'q3'], quartil: 3 },
    { nome: 'Q1✓ -> Q2b✗ -> Q3✓ => Quartil 4 (recuperação)', entradas: { q1: '25', q2b: '12', q3: '50' }, seq: ['q1', 'q2b', 'q3'], quartil: 4 }
  ];

  for (const c of casos) {
    const res = simularFluxoDomInterativo(k => c.entradas[k]);
    assert.deepStrictEqual(res.passosApresentados.map(p => p.item), c.seq, `Falha de rota em: ${c.nome}`);
    assert.strictEqual(res.estatisticas.acertos_numeracia, c.quartil, `Falha de quartil em: ${c.nome}`);
  }
});

// Teste 4: Propriedade psicométrica fundamental de Cokely et al. (2012, Fig. 1):
// Sob probabilidade condicional de 50% de acerto em cada nó, a distribuição teórica
// dos 4 quartis deve ser perfeitamente uniforme (25% em Q1, 25% em Q2, 12.5% em Q3, 37.5%? Não!
// Espera: vamos verificar a calibração probabilística reportada no próprio artigo!)
check('4. Calibração probabilística de Monte Carlo (N = 40.000): reproduz exatamente a propriedade de Cokely et al. (2012)', () => {
  // Em Cokely et al. (2012):
  // - Ramo inferior (Q1 errada = 50%): Q2a errada (50%) -> Q1 = 25%; Q2a certa (50%) -> Q2 = 25%.
  // - Ramo superior (Q1 certa = 50%): se P(Q2b)=0.5 e P(Q3|Q2b✗)=0.5, então:
  //     Q3 (Q1✓, Q2b✗, Q3✗) = 0.5 * 0.5 * 0.5 = 12.5% (subestimação teórica de Q3)
  //     Q4 (Q1✓, Q2b✓ OU Q1✓, Q2b✗, Q3✓) = 0.5*0.5 + 0.5*0.5*0.5 = 37.5% (superestimação simétrica de Q4)
  // É EXATAMENTE por essa assimetria no ramo superior que Cokely et al. (2012, p. 33 & Table 5:
  // Total N=2.379 -> Q1=.23, Q2=.28, Q3=.18, Q4=.31) escreveram literalmente:
  // "We also observed some modest underestimation of the third quartile and commensurate overestimation in the top quartile."
  const bnt = carregarInstrumentoIsolado();
  let seed = 20120107;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const N = 40000;
  const contagem = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let somaItens = 0;

  for (let i = 0; i < N; i++) {
    let item = 'q1';
    const numObj = {};
    while (item) {
      const acertou = rand() < 0.5;
      const gab = BNT_ORIGINAL_SPEC.items[item].gabarito;
      numObj[item] = acertou ? String(gab) : String(gab + 5);
      item = bnt.proximoItemNumeracia(item, bnt.itemNumeraciaCorreto(item, numObj[item]));
    }
    const aval = bnt.avaliarNumeraciaAdaptativa(numObj);
    contagem[aval.quartil]++;
    somaItens += aval.respondidas;
  }

  const p1 = contagem[1] / N;
  const p2 = contagem[2] / N;
  const p3 = contagem[3] / N;
  const p4 = contagem[4] / N;
  const mediaItens = somaItens / N;

  // Probabilidades analíticas exatas da árvore com p=0.5 em cada nó:
  // P(Q1)=0.25, P(Q2)=0.25, P(Q3)=0.125, P(Q4)=0.375; E[itens] = 0.75*2 + 0.25*3 = 2.25 itens
  assert.ok(Math.abs(p1 - 0.25) < 0.01, `P(Q1) esperado ~0.25, obtido ${p1.toFixed(4)}`);
  assert.ok(Math.abs(p2 - 0.25) < 0.01, `P(Q2) esperado ~0.25, obtido ${p2.toFixed(4)}`);
  assert.ok(Math.abs(p3 - 0.125) < 0.01, `P(Q3) esperado ~0.125, obtido ${p3.toFixed(4)}`);
  assert.ok(Math.abs(p4 - 0.375) < 0.01, `P(Q4) esperado ~0.375, obtido ${p4.toFixed(4)}`);
  assert.ok(Math.abs(mediaItens - 2.25) < 0.02, `Média de itens esperada ~2.25, obtida ${mediaItens.toFixed(4)}`);
});

// Teste 5: Robustez de parsing de entradas numéricas e pegadinhas clássicas do BNT
check('5. Pegadinhas psicométricas clássicas e entradas limítrofes (decimais, vírgula PT-BR, espaços, vazios)', () => {
  const bnt = carregarInstrumentoIsolado();

  // Pegadinhas documentadas na literatura (respostas intuitivas erradas NÃO podem pontuar):
  // - Q1 (Coral): responder 20% (100/500 — negligência de denominador) ou 50% -> FALSO
  assert.strictEqual(bnt.itemNumeraciaCorreto('q1', '20'), false);
  assert.strictEqual(bnt.itemNumeraciaCorreto('q1', '50'), false);
  assert.strictEqual(bnt.itemNumeraciaCorreto('q1', '0.25'), false); // pede em % (25, não 0.25)
  assert.strictEqual(bnt.itemNumeraciaCorreto('q1', '25'), true);
  assert.strictEqual(bnt.itemNumeraciaCorreto('q1', ' 25,0 '), true);
  assert.strictEqual(bnt.itemNumeraciaCorreto('q1', '25.00'), true);

  // - Q2a (Dado de 5 faces): responder 25 (assumindo dado de 6 faces!) -> FALSO
  assert.strictEqual(bnt.itemNumeraciaCorreto('q2a', '25'), false);
  assert.strictEqual(bnt.itemNumeraciaCorreto('q2a', '30.5'), false); // jogadas inteiras
  assert.strictEqual(bnt.itemNumeraciaCorreto('q2a', '30'), true);
  assert.strictEqual(bnt.itemNumeraciaCorreto('q2a', '30.0'), true);

  // - Q2b (Dado viciado): responder 23 (70 * 2/6) ou 12 (70/6) -> FALSO
  assert.strictEqual(bnt.itemNumeraciaCorreto('q2b', '23'), false);
  assert.strictEqual(bnt.itemNumeraciaCorreto('q2b', '23.33'), false);
  assert.strictEqual(bnt.itemNumeraciaCorreto('q2b', '12'), false);
  assert.strictEqual(bnt.itemNumeraciaCorreto('q2b', '20'), true);

  // - Q3 (Cogumelos): responder 20% (confundir P(venenoso|vermelho) com P(vermelho|venenoso)) ou 4% -> FALSO
  assert.strictEqual(bnt.itemNumeraciaCorreto('q3', '20'), false);
  assert.strictEqual(bnt.itemNumeraciaCorreto('q3', '4'), false);
  assert.strictEqual(bnt.itemNumeraciaCorreto('q3', '0.5'), false);
  assert.strictEqual(bnt.itemNumeraciaCorreto('q3', '50'), true);
  assert.strictEqual(bnt.itemNumeraciaCorreto('q3', '50,0'), true);

  // Entradas vazias, nulas ou inválidas
  for (const k of ['q1', 'q2a', 'q2b', 'q3']) {
    for (const invalido of ['', '   ', null, undefined, 'abc', 'NaN', 'Infinity']) {
      assert.strictEqual(bnt.itemNumeraciaCorreto(k, invalido), false, `Entrada inválida aceita em ${k}: ${invalido}`);
    }
  }
});

// --------------------------------------------------------------------------
// 4. EXECUÇÃO E RELATÓRIO
// --------------------------------------------------------------------------
console.log('==========================================================================');
console.log('VERIFICAÇÃO DE CONSISTÊNCIA — BERLIN NUMERACY TEST ADAPTATIVO (BNT-CAT)');
console.log('Referência: Cokely et al. (2012, Fig. 1 & Appendix II) / NIMH NDA numeracy01');
console.log('==========================================================================\n');

let ok = 0;
let falhas = 0;

for (const v of verificacoes) {
  try {
    v.fn();
    ok++;
    console.log(`✔ ${v.nome}`);
  } catch (err) {
    falhas++;
    console.error(`✖ ${v.nome}`);
    console.error(`  → ${err.message}`);
  }
}

console.log(`\nResumo: ${ok}/${verificacoes.length} verificações de consistência aprovadas.`);
if (falhas > 0) {
  process.exit(1);
}


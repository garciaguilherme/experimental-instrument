// ==========================================================================
// INSTRUMENTO EXPERIMENTAL: Ícones em Visualização de Dados e Letramento
// Pesquisador: Guilherme da Costa Garcia (ESDI/UERJ)
// ==========================================================================

// ================================
// CONSTANTES E DADOS DOS GRÁFICOS
// ================================
const NUM_GRAFICOS = 8;
const SHEETDB_URL = 'https://sheetdb.io/api/v1/0hz7t51f4ukq9';
// Chave pública RSA-OAEP (SPKI Base64) usada apenas para criptografar o e-mail opcional
const EMAIL_PUBLIC_KEY_SPKI = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAvM44spu7jVuwOUve6cbXyn3tRGxmvyB/Z/i/pcYuTYNJELHyi1ITiBDkZwgmVBjrgLRr/hD4lu5wIVwEQSJj6Pj7Fn2K7PpmQd2S2hdRbkZjcvpzcJlMzONSw+83tL5tbZxpr0oMNY+ss6lyXIFXWWP9fsqu5/E14wsEpbtpp6ryEsCPLxr4uPsts+sTCe9pRsGOz+0WrZFdwNeqOKIzuLlbZlVOjmavo/8ssDiuNUIcxh47AxbocBXtPW+VqkXpVtcpDh30bJX26m0pH1IeDPZGmscNgZXI8zDPaR+eH3prwLGky1KPFw74rkySpwtdUfTwt0SNEEaJpqpLZxSpxwIDAQAB';

async function criptografarEmail(email) {
  const limpo = (email || "").trim();
  if (!limpo) return "";

  const subtle = (typeof window !== "undefined" && window.crypto && window.crypto.subtle)
    || (typeof crypto !== "undefined" && crypto.subtle);

  if (!subtle) {
    throw new Error("Web Crypto API indisponível neste contexto (requer HTTPS ou localhost).");
  }

  const bin = atob(EMAIL_PUBLIC_KEY_SPKI);
  const der = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) der[i] = bin.charCodeAt(i);

  const publicKey = await subtle.importKey(
    "spki",
    der.buffer,
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["encrypt"]
  );

  const bytes = new TextEncoder().encode(limpo);
  const encrypted = await subtle.encrypt({ name: "RSA-OAEP" }, publicKey, bytes);
  const encBytes = new Uint8Array(encrypted);
  let binStr = "";
  for (let i = 0; i < encBytes.length; i++) binStr += String.fromCharCode(encBytes[i]);
  return "ENC:v1:" + btoa(binStr);
}

// Gabaritos para cálculo de acurácia — Berlin Numeracy Test Computer Adaptive (Cokely et al., 2012)
const GABARITO_NUMERACIA = {
  q1: 25,  // Coral: 100 homens no coral / 400 homens total = 25% (item inicial)
  q2a: 30, // Dado de 5 faces: 3/5 de 50 = 30 (ramo mais fácil se errar q1)
  q2b: 20, // Dado viciado (6 faces): (2/7) * 70 = 20 (ramo mais difícil se acertar q1)
  q3: 50,  // Cogumelos: 0.04 / (0.04 + 0.04) = 50% (item final se acertar q1 e q2b)
  // Aliases legados (formato tradicional 4 itens)
  num1: 30,
  num2: 25,
  num3: 20,
  num4: 50
};

function itemNumeraciaCorreto(chave, valor) {
  if (valor === null || valor === undefined) return false;
  const texto = String(valor).trim().replace(',', '.');
  if (!texto) return false;
  const num = Number(texto);
  if (!Number.isFinite(num)) return false;
  if (chave === 'q2a' || chave === 'q2b' || chave === 'num1' || chave === 'num3') {
    return Number.isInteger(num) && num === GABARITO_NUMERACIA[chave];
  }
  return num === GABARITO_NUMERACIA[chave];
}

/**
 * Avalia o quartil do Berlin Numeracy Test adaptativo exatamente segundo Cokely et al. (2012,
 * Fig. 1 / Appendix II) e o dicionário oficial NIMH NDA (`numeracy01.bnt_adaptive_score`):
 * - 1 = q1 incorreta -> q2a incorreta => Quartil 1 (2 itens)
 * - 2 = q1 incorreta -> q2a correta   => Quartil 2 (2 itens)
 * - 4 = q1 correta   -> q2b correta   => Quartil 4 (2 itens — encerra direto)
 * - 3 = q1 correta   -> q2b incorreta -> q3 incorreta => Quartil 3 (3 itens)
 * - 4 = q1 correta   -> q2b incorreta -> q3 correta   => Quartil 4 (3 itens)
 */
function avaliarNumeraciaAdaptativa(numObj) {
  const n = numObj || {};
  const temChavesAdaptativas = (
    n.q1 !== undefined || n.q2a !== undefined || n.q2b !== undefined || n.q3 !== undefined
  );

  // Compatibilidade caso receba objeto legado { num1, num2, num3, num4 } sem chaves q1..q3
  const vQ1 = temChavesAdaptativas ? n.q1 : n.num2;
  const vQ2a = temChavesAdaptativas ? n.q2a : n.num1;
  const vQ2b = temChavesAdaptativas ? n.q2b : n.num3;
  const vQ3 = temChavesAdaptativas ? n.q3 : n.num4;

  const temValor = v => v !== undefined && v !== null && String(v).trim() !== '';
  if (!temValor(vQ1)) {
    return { quartil: null, incompleto: true, caminho: [], acertosNoCaminho: 0, respondidas: 0 };
  }

  const c1 = itemNumeraciaCorreto('q1', vQ1);
  if (!c1) {
    if (!temValor(vQ2a)) {
      return { quartil: null, incompleto: true, caminho: ['q1'], acertosNoCaminho: 0, respondidas: 1 };
    }
    const c2a = itemNumeraciaCorreto('q2a', vQ2a);
    return {
      quartil: c2a ? 2 : 1,
      incompleto: false,
      caminho: ['q1', 'q2a'],
      acertosNoCaminho: c2a ? 1 : 0,
      respondidas: 2
    };
  }

  if (!temValor(vQ2b)) {
    return { quartil: null, incompleto: true, caminho: ['q1'], acertosNoCaminho: 1, respondidas: 1 };
  }
  const c2b = itemNumeraciaCorreto('q2b', vQ2b);
  if (c2b) {
    return {
      quartil: 4,
      incompleto: false,
      caminho: ['q1', 'q2b'],
      acertosNoCaminho: 2,
      respondidas: 2
    };
  }

  if (!temValor(vQ3)) {
    return { quartil: null, incompleto: true, caminho: ['q1', 'q2b'], acertosNoCaminho: 1, respondidas: 2 };
  }
  const c3 = itemNumeraciaCorreto('q3', vQ3);
  return {
    quartil: c3 ? 4 : 3,
    incompleto: false,
    caminho: ['q1', 'q2b', 'q3'],
    acertosNoCaminho: c3 ? 2 : 1,
    respondidas: 3
  };
}

function proximoItemNumeracia(itemAtual, acertou) {
  if (itemAtual === 'q1') return acertou ? 'q2b' : 'q2a';
  if (itemAtual === 'q2a') return null; // encerra em Quartil 1 (errou) ou Quartil 2 (acertou)
  if (itemAtual === 'q2b') return acertou ? null : 'q3'; // se acertar encerra em Quartil 4; se errar vai para q3
  return null; // q3 encerra em Quartil 3 (errou) ou Quartil 4 (acertou)
}

function itemNumeraciaCorreto(chave, valor) {
  if (valor === null || valor === undefined) return false;
  const texto = String(valor).trim().replace(',', '.');
  if (!texto) return false;
  const num = Number(texto);
  if (!Number.isFinite(num)) return false;
  if (chave === 'q2a' || chave === 'q2b' || chave === 'num1' || chave === 'num3') {
    return Number.isInteger(num) && num === GABARITO_NUMERACIA[chave];
  }
  return num === GABARITO_NUMERACIA[chave];
}

/**
 * Avalia o quartil do Berlin Numeracy Test adaptativo exatamente segundo Cokely et al. (2012,
 * Fig. 1 / Appendix II) e o dicionário oficial NIMH NDA (`numeracy01.bnt_adaptive_score`):
 * - 1 = q1 incorreta -> q2a incorreta => Quartil 1 (2 itens)
 * - 2 = q1 incorreta -> q2a correta   => Quartil 2 (2 itens)
 * - 4 = q1 correta   -> q2b correta   => Quartil 4 (2 itens — encerra direto)
 * - 3 = q1 correta   -> q2b incorreta -> q3 incorreta => Quartil 3 (3 itens)
 * - 4 = q1 correta   -> q2b incorreta -> q3 correta   => Quartil 4 (3 itens)
 */
function avaliarNumeraciaAdaptativa(numObj) {
  const n = numObj || {};
  const temChavesAdaptativas = (
    n.q1 !== undefined || n.q2a !== undefined || n.q2b !== undefined || n.q3 !== undefined
  );

  // Compatibilidade caso receba objeto legado { num1, num2, num3, num4 } sem chaves q1..q3
  const vQ1 = temChavesAdaptativas ? n.q1 : n.num2;
  const vQ2a = temChavesAdaptativas ? n.q2a : n.num1;
  const vQ2b = temChavesAdaptativas ? n.q2b : n.num3;
  const vQ3 = temChavesAdaptativas ? n.q3 : n.num4;

  const temValor = v => v !== undefined && v !== null && String(v).trim() !== '';
  if (!temValor(vQ1)) {
    return { quartil: null, incompleto: true, caminho: [], acertosNoCaminho: 0, respondidas: 0 };
  }

  const c1 = itemNumeraciaCorreto('q1', vQ1);
  if (!c1) {
    if (!temValor(vQ2a)) {
      return { quartil: null, incompleto: true, caminho: ['q1'], acertosNoCaminho: 0, respondidas: 1 };
    }
    const c2a = itemNumeraciaCorreto('q2a', vQ2a);
    return {
      quartil: c2a ? 2 : 1,
      incompleto: false,
      caminho: ['q1', 'q2a'],
      acertosNoCaminho: c2a ? 1 : 0,
      respondidas: 2
    };
  }

  if (!temValor(vQ2b)) {
    return { quartil: null, incompleto: true, caminho: ['q1'], acertosNoCaminho: 1, respondidas: 1 };
  }
  const c2b = itemNumeraciaCorreto('q2b', vQ2b);
  if (c2b) {
    return {
      quartil: 4,
      incompleto: false,
      caminho: ['q1', 'q2b'],
      acertosNoCaminho: 2,
      respondidas: 2
    };
  }

  if (!temValor(vQ3)) {
    return { quartil: null, incompleto: true, caminho: ['q1', 'q2b'], acertosNoCaminho: 1, respondidas: 2 };
  }
  const c3 = itemNumeraciaCorreto('q3', vQ3);
  return {
    quartil: c3 ? 4 : 3,
    incompleto: false,
    caminho: ['q1', 'q2b', 'q3'],
    acertosNoCaminho: c3 ? 2 : 1,
    respondidas: 3
  };
}

function proximoItemNumeracia(itemAtual, acertou) {
  if (itemAtual === 'q1') return acertou ? 'q2b' : 'q2a';
  if (itemAtual === 'q2a') return null; // encerra em Quartil 1 (errou) ou Quartil 2 (acertou)
  if (itemAtual === 'q2b') return acertou ? null : 'q3'; // se acertar encerra em Quartil 4; se errar vai para q3
  return null; // q3 encerra em Quartil 3 (errou) ou Quartil 4 (acertou)
}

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

// Número de alternativas por questão do Mini-VLAT (para correção de chute: R - W / (C - 1))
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

// Sequência oficial do Mini-VLAT original (washuvis/Mini-VLAT, visualization_quiz.js),
// 1 questão por tela com limite de 25 segundos cada.
const MINIVLAT_TEMPO_LIMITE_SEG = 25;
const MINIVLAT_ITENS = [
  {
    chave: "vlat9",
    img: "assets/minivlat/Grafico_Barras_Velocidade_Internet.svg",
    alt: "Velocidade Global da Internet em 2021",
    pergunta: "Qual é a velocidade média da internet no Japão?",
    opcoes: ["42,30 Mbps", "40,51 Mbps", "35,25 Mbps", "16,16 Mbps"]
  },
  {
    chave: "vlat10",
    img: "assets/minivlat/Grafico_Area_Preco_Cafe.svg",
    alt: "Preço do Café Robusta",
    pergunta: "Qual foi o preço médio de uma libra de café em outubro de 2019?",
    opcoes: ["$0,69", "$0,90", "$0,80", "$0,63"]
  },
  {
    chave: "vlat6",
    img: "assets/minivlat/Grafico_Bolhas_Sistemas_Metro.svg",
    alt: "Sistemas de Metrô do Mundo",
    pergunta: "Qual cidade tem o maior número de estações de metrô?",
    opcoes: ["Pequim", "Xangai", "Londres", "Seul"]
  },
  {
    chave: "vlat4",
    img: "assets/minivlat/Mapa_Coropletico_Brasil_IBGE_2020.svg",
    alt: "Taxa de Desocupação por Estado em 2020",
    pergunta: "Em 2020, a taxa de desocupação de São Paulo (SP) foi maior do que a do Rio Grande do Sul (RS).",
    opcoes: ["Verdadeiro", "Falso"]
  },
  {
    chave: "vlat3",
    img: "assets/minivlat/Histograma_Distancia_Clientes.svg",
    alt: "Distância da Viagem e Clientes",
    pergunta: "Qual faixa de distância foi percorrida com mais frequência pelos clientes?",
    opcoes: ["60 – 70 km", "30 – 40 km", "20 – 30 km", "50 – 60 km"]
  },
  {
    chave: "vlat8",
    img: "assets/minivlat/Grafico_Linha_Preco_Petroleo.svg",
    alt: "Preço do Petróleo em 2020",
    pergunta: "Qual foi o preço do barril de petróleo em fevereiro de 2020?",
    opcoes: ["$50,54", "$47,02", "$42,34", "$43,48"]
  },
  {
    chave: "vlat1",
    img: "assets/minivlat/Treemap_Visitantes_Categorias_Sites.svg",
    alt: "Treemap de Visitantes por Categorias de Sites",
    pergunta: "O eBay está aninhado na categoria Software.",
    opcoes: ["Verdadeiro", "Falso"]
  },
  {
    chave: "vlat12",
    img: "assets/minivlat/Grafico_Dispersao_Altura_Peso.svg",
    alt: "Altura e Peso de 85 Indivíduos",
    pergunta: "Existe uma relação negativa entre a altura e o peso dos 85 homens.",
    opcoes: ["Verdadeiro", "Falso"]
  },
  {
    chave: "vlat2",
    img: "assets/minivlat/Barras_Empilhadas_100_Olimpiadas_Toquio.svg",
    alt: "Desempenho nas Olimpíadas de Tóquio 2020",
    pergunta: "Qual país tem a menor proporção de medalhas de Ouro?",
    opcoes: ["EUA", "Grã-Bretanha", "Japão", "Austrália"]
  },
  {
    chave: "vlat11",
    img: "assets/minivlat/Area_Empilhada_Nomes_Reino_Unido.svg",
    alt: "Nomes Femininos Populares no Reino Unido",
    pergunta: "Qual foi a razão entre meninas chamadas \"Isla\" e meninas chamadas \"Amelia\" em 2012 no Reino Unido?",
    opcoes: ["1 para 1", "1 para 2", "1 para 3", "1 para 4"]
  },
  {
    chave: "vlat7",
    img: "assets/minivlat/Barras_Empilhadas_Servico_Quarto.svg",
    alt: "Preços de Serviço de Quarto",
    pergunta: "Qual é o preço do amendoim em Seul?",
    opcoes: ["$5,2", "$6,1", "$7,5", "$4,5"]
  },
  {
    chave: "vlat5",
    img: "assets/minivlat/Grafico_Pizza_Market_Share_Smartphones.svg",
    alt: "Participação de Mercado Global de Smartphones em 2021",
    pergunta: "Qual é a fatia aproximada do mercado global de smartphone da Samsung?",
    opcoes: ["17,6%", "25,3%", "10,9%", "35,2%"]
  }
];

// 8 tópicos de dados do Censo 2022 com versões Controle (sem ícones) e Experimental (com ícones)
const DADOS_GRAFICOS = [
  {
    id: 1,
    tema: "Uso de Bicicleta (%)",
    imgControle: "assets/experimento/1.png",
    imgExperimental: "assets/experimento/2.png",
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
    imgControle: "assets/experimento/3.png",
    imgExperimental: "assets/experimento/4.png",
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
    imgControle: "assets/experimento/5.png",
    imgExperimental: "assets/experimento/6.png",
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
    imgControle: "assets/experimento/7.png",
    imgExperimental: "assets/experimento/8.png",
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
    imgControle: "assets/experimento/9.png",
    imgExperimental: "assets/experimento/10.png",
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
    imgControle: "assets/experimento/11.png",
    imgExperimental: "assets/experimento/12.png",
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
    imgControle: "assets/experimento/13.png",
    imgExperimental: "assets/experimento/14.png",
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
    imgControle: "assets/experimento/15.png",
    imgExperimental: "assets/experimento/16.png",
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
let alocacaoGraficos = []; // [{ id, tema, condicao, imgSrc, dado }]
let parPreferencia = null;
let respostas = {
  id_participante: "",
  instituicao: "",
  numeracia: {},
  vlat: {},
  graficos: {},
  preferencia: {},
  tempos: {},
  emailFinal: ""
};
let tempoInicio = Date.now();
let tempoInicioTela = Date.now();
let tempoInicioItemNumeracia = Date.now();
let tempoTotalFinal = null;
let dadosEnviadosSheetDB = false;
let bntItemAtual = 'q1';
let bntPassoAtual = 1;

function configurarPassoNumeracia(chaveItem, passo) {
  bntItemAtual = chaveItem;
  bntPassoAtual = passo;
  tempoInicioItemNumeracia = Date.now();

  const cards = document.querySelectorAll('#form-numeracia [data-bnt-item]');
  cards.forEach(card => {
    const ativo = card.getAttribute('data-bnt-item') === chaveItem;
    card.hidden = !ativo;
    const input = card.querySelector('input');
    if (input) {
      input.disabled = !ativo;
      input.required = ativo;
      if (ativo) {
        input.value = '';
        setTimeout(() => input.focus(), 0);
      }
    }
    const labelPasso = card.querySelector('.bnt-numero-passo');
    if (labelPasso && ativo) {
      labelPasso.textContent = `${passo}.`;
    }
  });
}

function reiniciarNumeraciaAdaptativa() {
  respostas.numeracia = {
    formato: 'adaptativo_cat',
    caminho: [],
    tempos_itens_seg: {}
  };
  configurarPassoNumeracia('q1', 1);
}

// ================================
// FUNÇÃO DE ALOCAÇÃO ALEATÓRIA INTRA-SUJEITO
// (Exatamente 4 com ícones e 4 sem ícones, em ordem aleatória)
// ================================
function embaralharArray(arr) {
  const copia = [...arr];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function sortearAlocacaoIntraSujeito() {
  // Sorteia 4 índices de tópicos para serem experimentais (com ícones)
  const indicesCondicao = embaralharArray([0, 1, 2, 3, 4, 5, 6, 7]);
  const experimentaisSet = new Set(indicesCondicao.slice(0, 4));

  // Embaralha também a ordem de apresentação dos 8 gráficos
  const ordemApresentacao = embaralharArray([0, 1, 2, 3, 4, 5, 6, 7]);

  return ordemApresentacao.map((idxDado, pos) => {
    const dado = DADOS_GRAFICOS[idxDado];
    const isExperimental = experimentaisSet.has(idxDado);
    const condicao = isExperimental ? "com_icones" : "sem_icones";
    const imgSrc = isExperimental ? dado.imgExperimental : dado.imgControle;

    return {
      index: pos + 1,
      id: dado.id,
      tema: dado.tema,
      condicao: condicao,
      imgSrc: imgSrc,
      dado: dado
    };
  });
}

function sortearParPreferencia() {
  if (!alocacaoGraficos || alocacaoGraficos.length === 0) return;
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
    imgA.alt = `Gráfico A — ${parPreferencia.tema}`;
  }
  if (imgB) {
    imgB.src = parPreferencia.opcaoB.imgSrc;
    imgB.alt = `Gráfico B — ${parPreferencia.tema}`;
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
// GERAÇÃO E CRONÔMETRO DO MINI-VLAT (12 TELAS, 25s CADA)
// ================================
let minivlatTimerId = null;
let minivlatItemAtual = null;

function pararTimerMiniVLAT() {
  if (minivlatTimerId !== null) {
    clearInterval(minivlatTimerId);
    minivlatTimerId = null;
  }
}

function iniciarTimerMiniVLAT(numItem) {
  pararTimerMiniVLAT();
  minivlatItemAtual = numItem;
  const deadline = Date.now() + MINIVLAT_TEMPO_LIMITE_SEG * 1000;

  const badge = document.getElementById(`minivlat-timer-${numItem}`);
  const atualizar = () => {
    const restante = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (badge) {
      badge.textContent = `Tempo: ${restante}s`;
      badge.classList.toggle("urgente", restante <= 5);
    }
    if (restante <= 0) {
      pararTimerMiniVLAT();
      const overlay = document.getElementById("minivlat-timeout-overlay");
      if (overlay) {
        overlay.hidden = false;
        const okBtn = document.getElementById("btn-minivlat-timeout-ok");
        if (okBtn) okBtn.focus();
      } else {
        avancarMiniVLAT(numItem, true);
      }
    }
  };

  atualizar();
  minivlatTimerId = setInterval(atualizar, 250);
}

function avancarMiniVLAT(numItem, porTimeout) {
  pararTimerMiniVLAT();
  const item = MINIVLAT_ITENS[numItem - 1];
  if (!item) return;

  const resp = porTimeout ? "" : (getRadioValue(item.chave) || "");
  respostas.vlat[item.chave] = resp;
  respostas.tempos[`minivlat_q${numItem}_seg`] = porTimeout
    ? MINIVLAT_TEMPO_LIMITE_SEG
    : obterTempoTela();

  if (numItem >= MINIVLAT_ITENS.length) {
    let total = 0;
    for (let k = 1; k <= MINIVLAT_ITENS.length; k++) {
      total += respostas.tempos[`minivlat_q${k}_seg`] || 0;
    }
    respostas.tempos.minivlat_total_seg = Number(total.toFixed(2));
  }
  salvarLocalStorage();

  if (numItem < MINIVLAT_ITENS.length) {
    mostrarTela(`tela-minivlat-${numItem + 1}`);
  } else {
    mostrarTela("tela-transicao");
  }
}

function gerarTelasMiniVLAT() {
  const container = document.getElementById("minivlat-container");
  if (!container) return;

  let html = "";
  MINIVLAT_ITENS.forEach((item, idx) => {
    const num = idx + 1;
    let opcoesHtml = "";
    item.opcoes.forEach(op => {
      opcoesHtml += `<label class="radio-label"><input type="radio" name="${item.chave}" value="${op}" /> ${op}</label>\n`;
    });
    opcoesHtml += `<label class="radio-label"><input type="radio" name="${item.chave}" value="" /> Não sei / Pular questão</label>`;

    html += `
    <section id="tela-minivlat-${num}" class="tela" aria-label="Teste Mini-VLAT ${num} de ${MINIVLAT_ITENS.length}">
      <div class="conteudo">
        <div class="minivlat-header-bar">
          <h2>Parte 2 (${num}/${MINIVLAT_ITENS.length})</h2>
          <span id="minivlat-timer-${num}" class="minivlat-timer-badge" aria-live="polite">Tempo: ${MINIVLAT_TEMPO_LIMITE_SEG}s</span>
        </div>
        <p class="instrucoes" style="margin-bottom: 14px;">Você tem 25 segundos para esta questão. Se não tiver certeza, pode pular e avançar.</p>
        <form id="form-minivlat-${num}" class="form-minivlat-item" data-item="${num}">
          <div class="pergunta-card">
            <div class="grafico-minivlat-container">
              <img src="${item.img}" alt="${item.alt}" class="grafico-minivlat" />
            </div>
            <p><strong>${num}.</strong> ${item.pergunta}</p>
            ${opcoesHtml}
          </div>
          <button type="submit" class="btn-primary">Avançar</button>
        </form>
      </div>
    </section>
    `;
  });

  container.innerHTML = html;

  container.querySelectorAll(".form-minivlat-item").forEach(form => {
    form.addEventListener("submit", e => {
      e.preventDefault();
      const num = parseInt(form.getAttribute("data-item"), 10);
      avancarMiniVLAT(num, false);
    });
  });

  const btnTimeoutOk = document.getElementById("btn-minivlat-timeout-ok");
  if (btnTimeoutOk) {
    btnTimeoutOk.addEventListener("click", () => {
      const overlay = document.getElementById("minivlat-timeout-overlay");
      if (overlay) overlay.hidden = true;
      if (minivlatItemAtual !== null) {
        const atual = minivlatItemAtual;
        minivlatItemAtual = null;
        avancarMiniVLAT(atual, true);
      }
    });
  }
}

// ================================
// GERAÇÃO DINÂMICA DAS TELAS DE GRÁFICOS
// (Tela de Compreensão com imagem + Tela de Memória sem imagem)
// ================================
function gerarTelasGraficos() {
  const container = document.getElementById('graficos-container');
  if (!container) return;

  if (alocacaoGraficos.length === 0) {
    alocacaoGraficos = sortearAlocacaoIntraSujeito();
  }
  sortearParPreferencia();

  let html = "";

  alocacaoGraficos.forEach((item, idx) => {
    const num = idx + 1;
    const dado = item.dado;

    // 1. TELA DE COMPREENSÃO (COM O GRÁFICO VISÍVEL)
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
    <!-- GRÁFICO ${num}: ETAPA DE COMPREENSÃO -->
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

    // 2. TELA DE RECORDAÇÃO E ENGAJAMENTO (SEM O GRÁFICO VISÍVEL)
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
    <!-- GRÁFICO ${num}: ETAPA DE RECORDAÇÃO (SOMENTE MEMÓRIA) -->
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
  "tela-minivlat-5",
  "tela-minivlat-6",
  "tela-minivlat-7",
  "tela-minivlat-8",
  "tela-minivlat-9",
  "tela-minivlat-10",
  "tela-minivlat-11",
  "tela-minivlat-12",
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
  pararTimerMiniVLAT();
  if (idTela === "tela-numeracia") {
    reiniciarNumeraciaAdaptativa();
  }
  if (idTela === "tela-avaliacao-preferido" && !(respostas.preferencia && respostas.preferencia.opcao_escolhida)) {
    prepararTelaAvaliacaoPreferido("A");
  }
  document.querySelectorAll('.tela').forEach(t => t.classList.remove('ativo'));
  const tela = document.getElementById(idTela);
  if (tela) {
    tela.classList.add('ativo');
  }
  tempoInicioTela = Date.now();
  window.scrollTo(0, 0);

  if (idTela.startsWith("tela-minivlat-")) {
    const numItem = parseInt(idTela.replace("tela-minivlat-", ""), 10);
    if (Number.isFinite(numItem)) {
      iniciarTimerMiniVLAT(numItem);
    }
  }

  // Atualizar barra de progresso
  const idx = ORDEM_TELAS.indexOf(idTela);
  const barra = document.getElementById('barra-progresso');
  if (barra && idx >= 0) {
    const percent = Math.round((idx / (ORDEM_TELAS.length - 1)) * 100);
    barra.style.width = percent + "%";
  }
}

function salvarLocalStorage() {
  localStorage.setItem("respostas_experimento", JSON.stringify(respostas));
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
// CÁLCULO DE RESULTADOS E EXPORTAÇÃO
// ================================
function calcularEstatisticas() {
  // 1. Numeracia — Berlin Numeracy Test Computer Adaptive (Quartil 1 a 4)
  const avalNum = avaliarNumeraciaAdaptativa(respostas.numeracia);
  const quartilNumeracia = avalNum.quartil;

  // 2. Mini-VLAT (escore corrigido para chute: R - W / (C - 1), máximo 12)
  let acertosVlatBrutos = 0;
  let pontuacaoVlat = 0;
  for (let i = 1; i <= 12; i++) {
    const chave = 'vlat' + i;
    const resp = respostas.vlat[chave];
    const respLimpa = resp ? resp.toString().trim() : '';

    if (!respLimpa) {
      continue;
    }

    if (respLimpa === GABARITO_VLAT[chave]) {
      acertosVlatBrutos++;
      pontuacaoVlat += 1;
    } else {
      const numOpcoes = OPCOES_VLAT[chave] || 4;
      pontuacaoVlat -= 1 / (numOpcoes - 1);
    }
  }

  // 3. Gráficos do Experimento
  let compIconesAcertos = 0;
  let compSemIconesAcertos = 0;
  let memIconesAcertos = 0;
  let memSemIconesAcertos = 0;
  let likertIcones = [];
  let likertSemIcones = [];
  let tempoCompIcones = [];
  let tempoCompSemIcones = [];
  let tempoMemIcones = [];
  let tempoMemSemIcones = [];

  alocacaoGraficos.forEach((item, idx) => {
    const num = idx + 1;
    const respGrafico = respostas.graficos['g' + num] || {};
    const dado = item.dado;

    const compCorreta = respGrafico.compreensao === dado.compreensao.correta;
    const memCorreta = respGrafico.memoria === dado.memoria.correta;

    const mediaLikert = (
      (parseInt(respGrafico.e1) || 0) +
      (parseInt(respGrafico.e2) || 0) +
      (parseInt(respGrafico.e3) || 0)
    ) / 3;

    const tComp = typeof respGrafico.tempo_comp_seg === 'number' && Number.isFinite(respGrafico.tempo_comp_seg)
      ? respGrafico.tempo_comp_seg
      : null;
    const tMem = typeof respGrafico.tempo_mem_seg === 'number' && Number.isFinite(respGrafico.tempo_mem_seg)
      ? respGrafico.tempo_mem_seg
      : null;

    if (item.condicao === "com_icones") {
      if (compCorreta) compIconesAcertos++;
      if (memCorreta) memIconesAcertos++;
      likertIcones.push(mediaLikert);
      if (tComp !== null) tempoCompIcones.push(tComp);
      if (tMem !== null) tempoMemIcones.push(tMem);
    } else {
      if (compCorreta) compSemIconesAcertos++;
      if (memCorreta) memSemIconesAcertos++;
      likertSemIcones.push(mediaLikert);
      if (tComp !== null) tempoCompSemIcones.push(tComp);
      if (tMem !== null) tempoMemSemIcones.push(tMem);
    }
  });

  const mediaArr = arr => arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : null;
  const mediaLikertIcones = likertIcones.length ? (likertIcones.reduce((a, b) => a + b, 0) / likertIcones.length) : 0;
  const mediaLikertSemIcones = likertSemIcones.length ? (likertSemIcones.reduce((a, b) => a + b, 0) / likertSemIcones.length) : 0;
  const pref = respostas.preferencia || {};
  const pe1 = parseInt(pref.e1, 10);
  const pe2 = parseInt(pref.e2, 10);
  const pe3 = parseInt(pref.e3, 10);
  const engajamentoPreferido = (Number.isFinite(pe1) && Number.isFinite(pe2) && Number.isFinite(pe3))
    ? Number(((pe1 + pe2 + pe3) / 3).toFixed(2))
    : null;

  return {
    acertos_numeracia: quartilNumeracia, // Quartil BNT-CAT (1 a 4; mantido nome da coluna para SheetDB)
    quartil_numeracia: quartilNumeracia,
    numeracia_caminho: avalNum.caminho.join(' -> '),
    numeracia_itens_respondidos: avalNum.respondidas,
    numeracia_acertos_caminho: avalNum.acertosNoCaminho,
    acertos_vlat: Number(pontuacaoVlat.toFixed(2)),
    acertos_vlat_brutos: acertosVlatBrutos,
    comp_com_icones_acertos: compIconesAcertos, // de 4
    comp_sem_icones_acertos: compSemIconesAcertos, // de 4
    mem_com_icones_acertos: memIconesAcertos, // de 4
    mem_sem_icones_acertos: memSemIconesAcertos, // de 4
    engajamento_medio_com_icones: Number(mediaLikertIcones.toFixed(2)),
    engajamento_medio_sem_icones: Number(mediaLikertSemIcones.toFixed(2)),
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

  const dataExport = {
    schema_version: "2.1",
    id_participante: participanteId,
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
    resumo_desempenho: estatisticas,
    respostas: respostas
  };

  const dadosPlanilha = {
    id_participante: participanteId,
    instituicao: instituicao,
    data_hora: dataExport.timestamp,
    tempo_segundos: dataExport.tempo_total_segundos,
    acertos_numeracia: estatisticas.acertos_numeracia,
    acertos_vlat: estatisticas.acertos_vlat,
    comp_icones: estatisticas.comp_com_icones_acertos,
    comp_sem_icones: estatisticas.comp_sem_icones_acertos,
    mem_icones: estatisticas.mem_com_icones_acertos,
    mem_sem_icones: estatisticas.mem_sem_icones_acertos,
    engajamento_icones: estatisticas.engajamento_medio_com_icones,
    engajamento_sem_icones: estatisticas.engajamento_medio_sem_icones,
    tempo_comp_icones: estatisticas.tempo_comp_medio_com_icones !== null ? estatisticas.tempo_comp_medio_com_icones : "",
    tempo_comp_sem_icones: estatisticas.tempo_comp_medio_sem_icones !== null ? estatisticas.tempo_comp_medio_sem_icones : "",
    tempo_mem_icones: estatisticas.tempo_mem_medio_com_icones !== null ? estatisticas.tempo_mem_medio_com_icones : "",
    tempo_mem_sem_icones: estatisticas.tempo_mem_medio_sem_icones !== null ? estatisticas.tempo_mem_medio_sem_icones : "",
    email: respostas.emailFinal || "",
    json_completo: JSON.stringify(dataExport)
  };

  // Colunas individuais por tópico/gráfico (t1..t8) para análise granular na planilha
  alocacaoGraficos.forEach((item, idx) => {
    const num = idx + 1;
    const tid = item.id;
    const respGrafico = respostas.graficos['g' + num] || {};
    const comp = respGrafico.compreensao ? (respGrafico.compreensao === item.dado.compreensao.correta ? 1 : 0) : "";
    const mem = respGrafico.memoria ? (respGrafico.memoria === item.dado.memoria.correta ? 1 : 0) : "";
    const e1 = parseInt(respGrafico.e1);
    const e2 = parseInt(respGrafico.e2);
    const e3 = parseInt(respGrafico.e3);
    const eng = (Number.isFinite(e1) && Number.isFinite(e2) && Number.isFinite(e3))
      ? Number(((e1 + e2 + e3) / 3).toFixed(2))
      : "";

    dadosPlanilha[`t${tid}_condicao`] = item.condicao;
    dadosPlanilha[`t${tid}_comp`] = comp;
    dadosPlanilha[`t${tid}_mem`] = mem;
    dadosPlanilha[`t${tid}_eng`] = eng;
    dadosPlanilha[`t${tid}_e1`] = Number.isFinite(e1) ? e1 : "";
    dadosPlanilha[`t${tid}_e2`] = Number.isFinite(e2) ? e2 : "";
    dadosPlanilha[`t${tid}_e3`] = Number.isFinite(e3) ? e3 : "";
    dadosPlanilha[`t${tid}_tempo_comp`] = typeof respGrafico.tempo_comp_seg === 'number' ? respGrafico.tempo_comp_seg : "";
    dadosPlanilha[`t${tid}_tempo_mem`] = typeof respGrafico.tempo_mem_seg === 'number' ? respGrafico.tempo_mem_seg : "";
  });

  return { dataExport, dadosPlanilha };
}

function enviarParaSheetDB() {
  if (dadosEnviadosSheetDB) return;
  dadosEnviadosSheetDB = true;
  if (tempoTotalFinal === null) {
    tempoTotalFinal = Math.round((Date.now() - tempoInicio) / 1000);
  }

  const { dadosPlanilha } = montarExportacao();

  fetch(SHEETDB_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: [ dadosPlanilha ] })
  })
  .then(res => res.json())
  .then(data => {
    console.log('Dados salvos no SheetDB com sucesso:', data);
  })
  .catch(err => {
    dadosEnviadosSheetDB = false;
    console.error('Erro ao salvar no SheetDB:', err);
  });
}

function finalizarExperimento() {
  const { dataExport } = montarExportacao();

  // Exportar arquivo JSON local como backup
  const blob = new Blob([JSON.stringify(dataExport, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `experimento_${participanteId}.json`;
  a.click();
  URL.revokeObjectURL(url);

  if (!dadosEnviadosSheetDB) {
    enviarParaSheetDB();
  } else if (respostas.emailFinal) {
    // Atualiza apenas o e-mail opcional no registro já enviado
    fetch(`${SHEETDB_URL}/id_participante/${encodeURIComponent(participanteId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { email: respostas.emailFinal, json_completo: JSON.stringify(dataExport) } })
    }).catch(err => console.error('Erro ao atualizar e-mail no SheetDB:', err));
  }
}

// ================================
// EVENT LISTENERS DOS BOTÕES DE GRÁFICOS
// ================================
function conectarBotoesGraficos() {
  // Botões de avanço da Compreensão (Tela A -> Tela B)
  document.querySelectorAll('.btn-avancar-comp').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = parseInt(e.target.getAttribute('data-id'));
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

  // Botões de avanço da Recordação (Tela B -> Gráfico seguinte ou Etapa de Preferência)
  document.querySelectorAll('.btn-avancar-mem').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = parseInt(e.target.getAttribute('data-id'));
      const mem = getRadioValue(`g${id}_mem`);

      if (!mem) {
        alert("Por favor, responda à pergunta de recordação (memória) antes de prosseguir.");
        return;
      }

      respostas.graficos[`g${id}`].memoria = mem;
      respostas.graficos[`g${id}`].tempo_mem_seg = obterTempoTela();
      salvarLocalStorage();

      if (id < NUM_GRAFICOS) {
        mostrarTela(`tela-grafico${id + 1}`);
      } else {
        mostrarTela('tela-preferencia');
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
        alert("Por favor, escolha qual dos dois gráficos você prefere (Gráfico A ou Gráfico B) antes de avançar.");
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
      salvarLocalStorage();

      const badgeElem = document.getElementById('id-participante-display');
      if (badgeElem) {
        badgeElem.textContent = participanteId;
      }
      enviarParaSheetDB();
      mostrarTela('tela-final');
    });
  }
}

// ================================
// ATUALIZAÇÃO DO MENU DE DEBUG
// ================================
function atualizarMenuDebug() {
  const debugDropdown = document.getElementById('debug-dropdown');
  if (!debugDropdown) return;

  debugDropdown.innerHTML = '<option value="">Selecione...</option>';
  const telas = document.querySelectorAll('.tela');
  telas.forEach(tela => {
    const option = document.createElement('option');
    option.value = tela.id;
    option.textContent = tela.getAttribute('aria-label') || tela.id;
    debugDropdown.appendChild(option);
  });
}

// ================================
// INICIALIZAÇÃO E EVENTOS GERAIS
// ================================
window.addEventListener('DOMContentLoaded', () => {
  // Gerar telas do Mini-VLAT (12 telas), dos gráficos e conectar etapa final de preferência
  gerarTelasMiniVLAT();
  gerarTelasGraficos();
  conectarEtapaPreferencia();

  // Iniciar na tela especificada na URL (ou na primeira tela)
  const urlParams = new URLSearchParams(window.location.search);
  const telaParam = urlParams.get('tela') || window.location.hash.replace('#', '');
  if (telaParam && document.getElementById(telaParam)) {
    mostrarTela(telaParam);
  } else {
    mostrarTela('tela-inicial');
  }

  // Exibir menu de debug apenas quando solicitado explicitamente via ?debug=1
  if (urlParams.get('debug') === '1') {
    const debugMenu = document.getElementById('debug-menu');
    if (debugMenu) {
      debugMenu.style.display = 'block';
      debugMenu.removeAttribute('aria-hidden');
    }
  }

  // BOTÃO INICIAR EXPERIMENTO
  document.getElementById('btn-iniciar').addEventListener('click', () => {
    const instSelect = document.getElementById('instituicao-select');
    instituicao = instSelect ? instSelect.value : "ESDI";

    // Inicia contagem do tempo efetivo do experimento
    tempoInicio = Date.now();
    tempoTotalFinal = null;

    // Gera ID anônimo de 5 dígitos no formato ENCE10000 ou ESDI10000 (90.000 combinações por instituição)
    const numAleatorio = Math.floor(10000 + Math.random() * 90000);
    participanteId = `${instituicao}${numAleatorio}`;

    respostas.id_participante = participanteId;
    respostas.instituicao = instituicao;
    salvarLocalStorage();

    mostrarTela('tela-numeracia');
  });

  // PARTE 1: NUMERACIA ADAPTATIVA (BNT-CAT: 2 a 3 questões ramificadas)
  document.getElementById('form-numeracia').addEventListener('submit', e => {
    e.preventDefault();
    const inputAtivo = document.querySelector(`#bnt-card-${bntItemAtual} input`);
    const valorBruto = inputAtivo ? inputAtivo.value.trim() : '';
    if (!valorBruto) {
      if (inputAtivo) inputAtivo.focus();
      return;
    }

    const tempoItem = Number(((Date.now() - tempoInicioItemNumeracia) / 1000).toFixed(2));
    if (!respostas.numeracia || typeof respostas.numeracia !== 'object') {
      respostas.numeracia = {};
    }
    if (!Array.isArray(respostas.numeracia.caminho)) {
      respostas.numeracia.caminho = [];
    }
    if (!respostas.numeracia.tempos_itens_seg) {
      respostas.numeracia.tempos_itens_seg = {};
    }

    respostas.numeracia.formato = 'adaptativo_cat';
    respostas.numeracia[bntItemAtual] = valorBruto;
    respostas.numeracia.caminho.push(bntItemAtual);
    respostas.numeracia.tempos_itens_seg[bntItemAtual] = tempoItem;

    const acertou = itemNumeraciaCorreto(bntItemAtual, valorBruto);
    const proximo = proximoItemNumeracia(bntItemAtual, acertou);

    if (proximo) {
      salvarLocalStorage();
      configurarPassoNumeracia(proximo, bntPassoAtual + 1);
      window.scrollTo(0, 0);
      return;
    }

    const avalFinal = avaliarNumeraciaAdaptativa(respostas.numeracia);
    respostas.numeracia.quartil = avalFinal.quartil;
    respostas.tempos.numeracia_seg = Number(
      Object.values(respostas.numeracia.tempos_itens_seg)
        .reduce((acc, v) => acc + (Number(v) || 0), 0)
        .toFixed(2)
    );

    salvarLocalStorage();
    mostrarTela('tela-minivlat-1');
  });

  // TELA DE TRANSIÇÃO -> GRÁFICO 1
  document.getElementById('btn-avancar-transicao').addEventListener('click', () => {
    mostrarTela('tela-grafico1');
  });

  // FINALIZAR EXPERIMENTO
  const btnFinalOk = document.getElementById('btn-final-ok');
  btnFinalOk.addEventListener('click', async () => {
    btnFinalOk.disabled = true;
    btnFinalOk.textContent = "Enviando...";
    const emailElem = document.getElementById('email-input');
    const emailRaw = emailElem ? emailElem.value.trim() : "";

    if (emailRaw) {
      try {
        respostas.emailFinal = await criptografarEmail(emailRaw);
      } catch (err) {
        console.error('Erro ao criptografar e-mail:', err);
        alert("Não foi possível criptografar o e-mail neste navegador. O restante das respostas foi salvo sem o e-mail.");
        respostas.emailFinal = "";
      }
    } else {
      respostas.emailFinal = "";
    }

    salvarLocalStorage();
    finalizarExperimento();
    btnFinalOk.textContent = "Enviado";
    const toast = document.getElementById('toast-concluido');
    if (toast) {
      toast.hidden = false;
      requestAnimationFrame(() => toast.classList.add('visivel'));
    }
  });

  // DEBUG DROPDOWN
  const debugDropdown = document.getElementById('debug-dropdown');
  if (debugDropdown) {
    debugDropdown.addEventListener('change', (e) => {
      if (e.target.value) {
        mostrarTela(e.target.value);
      }
    });
  }
});

"""
Auditoria externa automatizada dos 16 gráficos do experimento contra a API oficial
do IBGE/SIDRA (Censo Demográfico 2022).

Testes objetivos executados (sem avaliação subjetiva):
  1. Consulta ao vivo na API pública do SIDRA para os 8 tópicos do Censo 2022.
  2. Verificação de dimensões (1100x600) e quantidade exata de colunas de grade nos 16 PNGs.
  3. Extração pixel a pixel das 40 barras (8 gráficos x 5 regiões) e validação contra SIDRA.
  4. Contagem automática por coluna de grade dos ícones nas 40 linhas (8 gráficos x 5 regiões)
     e validação contra round(valor_SIDRA / passo).
  5. Consistência matemática de gabaritos (barras vs. ícones vs. script.js vs. homologacao/script.js vs. painel/stats.js).

Uso:
  python experimental-instrument/tests/auditoria_censo2022.py
"""
import json
import re
import subprocess
import sys
import urllib.request
from pathlib import Path
import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
EXP_DIR = REPO_ROOT / "assets" / "experimento"
REGIOES = ["Norte", "Nordeste", "Sudeste", "Sul", "Centro-Oeste"]

SPECS = [
    {"id": 1, "tema": "Uso de Bicicleta (%)", "bar": "1.png", "ico": "2.png", "xmax": 10.0, "step": 1.0, "n_int": 10,
     "tipo": "diff", "a": "Norte", "b": "Sudeste", "tabela": "10332"},
    {"id": 2, "tema": "Uso de Automóveis (%)", "bar": "3.png", "ico": "4.png", "xmax": 50.0, "step": 5.0, "n_int": 10,
     "tipo": "diff", "a": "Sul", "b": "Norte", "tabela": "10332"},
    {"id": 3, "tema": "Arborização (%)", "bar": "5.png", "ico": "6.png", "xmax": 90.0, "step": 10.0, "n_int": 9,
     "tipo": "diff", "a": "Centro-Oeste", "b": "Sul", "tabela": "9584"},
    {"id": 4, "tema": "Conexão à rede de água (%)", "bar": "7.png", "ico": "8.png", "xmax": 100.0, "step": 10.0, "n_int": 10,
     "tipo": "ratio", "a": "Norte", "b": "Sudeste", "tabela": "6803"},
    {"id": 5, "tema": "População por região", "bar": "9.png", "ico": "10.png", "xmax": 90.0, "step": 10.0, "n_int": 9,
     "tipo": "ratio", "a": "Sul", "b": "Sudeste", "tabela": "4714"},
    {"id": 6, "tema": "População rural por região (%)", "bar": "11.png", "ico": "12.png", "xmax": 24.0, "step": 2.0, "n_int": 12,
     "tipo": "ratio", "a": "Sudeste", "b": "Nordeste", "tabela": "9923"},
    {"id": 7, "tema": "População urbana por região (%)", "bar": "13.png", "ico": "14.png", "xmax": 100.0, "step": 10.0, "n_int": 10,
     "tipo": "diff", "a": "Sul", "b": "Nordeste", "tabela": "9923"},
    {"id": 8, "tema": "População de 70 anos ou mais (%)", "bar": "15.png", "ico": "16.png", "xmax": 8.0, "step": 1.0, "n_int": 8,
     "tipo": "ratio", "a": "Norte", "b": "Sudeste", "tabela": "9514"},
]


def sidra(path):
    url = f"https://apisidra.ibge.gov.br/values/{path}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def fetch_official_sidra():
    of = {}
    # T1 & T2: Tab 10332
    rows = sidra("t/10332/n2/all/v/1013377/p/2022/c2088/79194,79197/c1568/120704/c86/95251")
    of[1], of[2] = {}, {}
    for r in rows[1:]:
        if r["D4C"] == "79194":
            of[1][r["D1N"]] = float(r["V"])
        elif r["D4C"] == "79197":
            of[2][r["D1N"]] = float(r["V"])

    # T3: Tab 9584 (Domicilios PPO com >= 1 arvore)
    rows = sidra("t/9584/n2/all/v/9611/p/2022/c3/59998/c14/200,72279,72280,72281")
    tmp = {}
    for r in rows[1:]:
        tmp.setdefault(r["D1N"], {})[r["D5C"]] = float(r["V"])
    of[3] = {
        reg: (tmp[reg]["72279"] + tmp[reg]["72280"] + tmp[reg]["72281"]) / tmp[reg]["200"] * 100.0
        for reg in REGIOES
    }

    # T4: Tab 6803 (Rede geral como forma principal)
    rows = sidra("t/6803/n2/all/v/1000381/p/2022/c1821/72144")
    of[4] = {r["D1N"]: float(r["V"]) for r in rows[1:]}

    # T5: Tab 4714 (Populacao residente em milhoes)
    rows = sidra("t/4714/n2/all/v/93/p/2022")
    of[5] = {r["D1N"]: float(r["V"]) / 1e6 for r in rows[1:]}

    # T6 & T7: Tab 9923 (Rural e Urbana)
    rows = sidra("t/9923/n2/all/v/1000093/p/2022/c1/1,2")
    of[6], of[7] = {}, {}
    for r in rows[1:]:
        if r["D4C"] == "2":
            of[6][r["D1N"]] = float(r["V"])
        elif r["D4C"] == "1":
            of[7][r["D1N"]] = float(r["V"])

    # Sanity check: Rural + Urbana == 100%
    for reg in REGIOES:
        s = of[6][reg] + of[7][reg]
        assert abs(s - 100.0) < 0.05, f"Rural + Urbana != 100% em {reg}: {s}"

    # T8: Tab 9514 (70 anos ou mais)
    ids_70 = ["93097", "93098", "49108", "49109", "60040", "60041", "6653"]
    rows = sidra(f"t/9514/n2/all/v/1000093/p/2022/c2/6794/c287/{','.join(ids_70)}/c286/113635")
    of[8] = {reg: 0.0 for reg in REGIOES}
    for r in rows[1:]:
        of[8][r["D1N"]] += float(r["V"])

    return of


def measure_axes_and_grids(img_path):
    im = np.array(Image.open(img_path).convert("L"))
    h, w = im.shape
    assert (w, h) == (1100, 600), f"{img_path.name}: dimensao inesperada {w}x{h} (esperado 1100x600)"

    col_dark = (im < 100).sum(axis=0)
    x0 = 300 + int(np.argmax(col_dark[300:400]))
    row_dark = [(y, int((im[y, x0:x0 + 500] < 80).sum())) for y in range(450, 485)]
    x_axis_y = max(row_dark, key=lambda t: t[1])[0]

    # Contar linhas tracejadas verticais na faixa y=100..112
    band = im[100:112, x0 + 10:x0 + 503]
    cols = [x + x0 + 10 for x in range(band.shape[1]) if (band[:, x] < 220).sum() >= 3]
    grids = []
    for c in cols:
        if not grids or c - grids[-1] > 5:
            grids.append(c)
    return im, x0, x_axis_y, grids


def extract_bar_values(img_path, xmax, expected_n_int):
    im, x0, x_axis_y, grids = measure_axes_and_grids(img_path)
    assert len(grids) == expected_n_int, f"{img_path.name}: {len(grids)} grades (esperado {expected_n_int})"
    axis_w = grids[-1] - x0

    strip = im[99:x_axis_y - 5, x0 + 5] < 40
    bars = []
    in_b, st = False, 0
    for idx, v in enumerate(strip):
        if v and not in_b:
            in_b, st = True, idx + 99
        elif not v and in_b:
            in_b = False
            if (idx + 99) - st >= 10:
                bars.append((st, idx + 99))
    assert len(bars) == 5, f"{img_path.name}: encontrou {len(bars)} barras"

    vals = {}
    for reg, (y0, y1) in zip(REGIOES, bars):
        ymid = (y0 + y1) // 2
        row = im[ymid, x0:x0 + axis_w + 5]
        length = 0
        for d in (row < 40):
            if d:
                length += 1
            else:
                break
        vals[reg] = (length / axis_w) * xmax
    return vals, bars


def count_icons(img_path, expected_n_int, row_bands):
    im, x0, x_axis_y, grids = measure_axes_and_grids(img_path)
    assert len(grids) == expected_n_int, f"{img_path.name}: {len(grids)} grades (esperado {expected_n_int})"
    axis_w = grids[-1] - x0
    col_w = axis_w / expected_n_int

    counts = {}
    for reg, (y0, y1) in zip(REGIOES, row_bands):
        yc = (y0 + y1) // 2
        ry0, ry1 = max(100, yc - 28), min(x_axis_y - 4, yc + 28)
        occupied = []
        for k in range(expected_n_int):
            cx0 = int(round(x0 + k * col_w)) + 4
            cx1 = int(round(x0 + (k + 1) * col_w)) - 4
            cell = im[ry0:ry1, cx0:cx1]
            dark_pixels = int((cell < 100).sum())
            occupied.append(dark_pixels >= 40)
        # Verificar que icones sao contiguos a partir da coluna 0
        cnt = sum(occupied)
        assert occupied == [True] * cnt + [False] * (expected_n_int - cnt), (
            f"{img_path.name} ({reg}): padrao nao contiguo {occupied}"
        )
        counts[reg] = cnt
    return counts


def load_js_questions():
    node_code = r"""
    const fs = require('fs');
    const vm = require('vm');
    function loadDados(p) {
      const code = fs.readFileSync(p, 'utf8');
      const ctx = { window: { addEventListener: () => {} }, document: {}, console };
      vm.createContext(ctx);
      vm.runInContext(code + '\nthis.__OUT = DADOS_GRAFICOS;', ctx);
      return ctx.__OUT;
    }
    const stats = require('./painel/stats.js');
    console.log(JSON.stringify({
      prod: loadDados('./script.js'),
      hom: loadDados('./homologacao/script.js'),
      stats: stats.TOPICOS_GRAFICOS
    }));
    """
    out = subprocess.check_output(["node", "-e", node_code], cwd=str(REPO_ROOT), text=True, encoding="utf-8")
    return json.loads(out)


def parse_opt_num(texto):
    m = re.search(r"(\d+(?:[.,]\d+)?)", texto)
    assert m, f"Opcao sem numero: {texto}"
    return float(m.group(1).replace(",", "."))


def main():
    print("1) Consultando API oficial do IBGE/SIDRA (Censo 2022)...")
    official = fetch_official_sidra()

    print("2) Validando geometria, barras (40 celulas) e icones (40 celulas)...")
    measured_bars = {}
    measured_icons = {}
    max_bar_rel_err = 0.0

    for sp in SPECS:
        tid = sp["id"]
        bvals, bands = extract_bar_values(EXP_DIR / sp["bar"], sp["xmax"], sp["n_int"])
        icounts = count_icons(EXP_DIR / sp["ico"], sp["n_int"], bands)
        measured_bars[tid] = bvals
        measured_icons[tid] = {r: icounts[r] * sp["step"] for r in REGIOES}

        for r in REGIOES:
            of_v = official[tid][r]
            bar_v = bvals[r]
            rel_err = abs(bar_v - of_v) / sp["xmax"]
            max_bar_rel_err = max(max_bar_rel_err, rel_err)
            assert rel_err <= 0.007, (
                f"T{tid} ({sp['bar']}) {r}: barra={bar_v:.2f} vs SIDRA={of_v:.2f} (erro {rel_err*100:.2f}% do eixo)"
            )
            expected_ico = int(round(of_v / sp["step"]))
            assert icounts[r] == expected_ico, (
                f"T{tid} ({sp['ico']}) {r}: {icounts[r]} icones vs esperado {expected_ico} (SIDRA={of_v:.2f}, passo={sp['step']})"
            )
        print(f"   [OK] T{tid} ({sp['tema']}) — Tab. {sp['tabela']}: barras e icones 100% conferidos")

    print(f"   Erro maximo de pixel nas 40 barras: {max_bar_rel_err*100:.3f}% da largura do eixo (<= 0.70%).")

    print("3) Validando equivalencia matematica dos gabaritos (barras vs. icones vs. JS)...")
    js_data = load_js_questions()
    prod_by_id = {d["id"]: d for d in js_data["prod"]}
    hom_by_id = {d["id"]: d for d in js_data["hom"]}
    stats_by_id = {d["id"]: d for d in js_data["stats"]}

    for sp in SPECS:
        tid = sp["id"]
        p_item = prod_by_id[tid]
        h_item = hom_by_id[tid]
        s_item = stats_by_id[tid]

        # Sincronia de chaves corretas entre prod, homologacao e painel/stats.js
        assert p_item["compreensao"]["correta"] == h_item["compreensao"]["correta"] == s_item["compCorreta"], (
            f"T{tid}: divergencia no gabarito de compreensao entre script.js, homologacao e stats.js"
        )
        assert p_item["memoria"]["correta"] == h_item["memoria"]["correta"] == s_item["memCorreta"], (
            f"T{tid}: divergencia no gabarito de memoria entre script.js, homologacao e stats.js"
        )

        # Avaliar numericamente a pergunta de compreensao sobre BARRAS e sobre ICONES
        for cond_label, src_vals in [("barras", measured_bars[tid]), ("icones", measured_icons[tid])]:
            va, vb = src_vals[sp["a"]], src_vals[sp["b"]]
            target = abs(va - vb) if sp["tipo"] == "diff" else (va / vb) * 100.0
            opts = [(o["valor"], parse_opt_num(o["texto"])) for o in p_item["compreensao"]["opcoes"]]
            ranked = sorted(opts, key=lambda t: abs(t[1] - target))
            best_val, best_num = ranked[0]
            second_val, second_num = ranked[1]
            margin = abs(second_num - target) - abs(best_num - target)
            assert best_val == p_item["compreensao"]["correta"], (
                f"T{tid} ({cond_label}): alvo={target:.2f} -> mais proximo '{best_val}' ({best_num}), "
                f"mas gabarito='{p_item['compreensao']['correta']}'"
            )
            assert margin >= 0.4, (
                f"T{tid} ({cond_label}): margem muito estreita ({margin:.2f}) entre '{best_val}' e '{second_val}'"
            )

        print(f"   [OK] T{tid}: gabarito '{p_item['compreensao']['correta']}' e memoria '{p_item['memoria']['correta']}' univocos em barras e icones")

    print("\nAUDITORIA EXTERNA CENSO 2022: TODAS AS VERIFICACOES PASSARAM (0 FALHAS).")


if __name__ == "__main__":
    main()

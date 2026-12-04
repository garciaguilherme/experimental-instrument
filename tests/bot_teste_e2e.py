"""
Bot de teste E2E (Playwright + Chromium assíncrono) + Analisador Python.
Executa N preenchimentos aleatórios completos do experimento sem enviar dados
ao SheetDB real (intercepta POST/PATCH) e audita todas as saídas geradas.

Uso:
  python experimental-instrument/tests/bot_teste_e2e.py 100
"""
import asyncio
import json
import mimetypes
import random
import statistics
import sys
import time
from collections import Counter
from pathlib import Path
from playwright.async_api import async_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
BASE_URL = "https://experimento.local"
SHEETDB_PREFIX = "https://sheetdb.io/api/v1/"

GABARITO_VLAT = {
    "vlat1": "Falso",
    "vlat2": "Grã-Bretanha",
    "vlat3": "30 – 40 km",
    "vlat4": "Verdadeiro",
    "vlat5": "17,6%",
    "vlat6": "Xangai",
    "vlat7": "$6,1",
    "vlat8": "$50,54",
    "vlat9": "40,51 Mbps",
    "vlat10": "$0,69",
    "vlat11": "1 para 2",
    "vlat12": "Falso",
}
OPCOES_VLAT = {
    "vlat1": 2, "vlat2": 4, "vlat3": 4, "vlat4": 2,
    "vlat5": 4, "vlat6": 4, "vlat7": 4, "vlat8": 4,
    "vlat9": 4, "vlat10": 4, "vlat11": 4, "vlat12": 2,
}
GABARITO_TOPICOS = {
    1: ("b", "c"),
    2: ("c", "c"),
    3: ("c", "b"),
    4: ("c", "c"),
    5: ("b", "a"),
    6: ("b", "b"),
    7: ("b", "c"),
    8: ("b", "c"),
}

# Cache dos arquivos estáticos em memória para execução ultra-rápida
STATIC_CACHE = {}


def get_static(rel_path: str):
    if rel_path not in STATIC_CACHE:
        file_path = REPO_ROOT / rel_path
        if file_path.is_file():
            ctype, _ = mimetypes.guess_type(str(file_path))
            STATIC_CACHE[rel_path] = (200, ctype or "application/octet-stream", file_path.read_bytes())
        else:
            STATIC_CACHE[rel_path] = (404, "text/plain", b"Not found")
    return STATIC_CACHE[rel_path]


def make_route_handler(captured_requests):
    async def handle_route(route):
        url = route.request.url
        if url.startswith(BASE_URL):
            rel = url[len(BASE_URL):].split("?")[0].lstrip("/") or "index.html"
            status, ctype, body = get_static(rel)
            await route.fulfill(status=status, content_type=ctype, body=body)
        elif url.startswith(SHEETDB_PREFIX):
            body = route.request.post_data or ""
            captured_requests.append({
                "method": route.request.method,
                "url": url,
                "body": json.loads(body) if body else None,
            })
            await route.fulfill(
                status=201 if route.request.method == "POST" else 200,
                content_type="application/json",
                body=json.dumps({"created": 1} if route.request.method == "POST" else {"updated": 1}),
            )
        else:
            # Simula fontes externas vazias (sem gerar erro de rede no console)
            await route.fulfill(status=200, content_type="text/css", body=b"")
    return handle_route


async def executar_um_respondente(browser, sem, run_idx, seed):
    async with sem:
        rng = random.Random(seed)
        captured = []
        console_errors = []
        page_errors = []
        dialogs = []
        broken_images = []
        downloads = []

        context = await browser.new_context(accept_downloads=True)
        await context.route("**/*", make_route_handler(captured))
        page = await context.new_page()

        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))

        async def on_dialog(d):
            dialogs.append(d.message)
            await d.accept()

        page.on("dialog", lambda d: asyncio.create_task(on_dialog(d)))
        page.on("download", lambda dl: downloads.append(dl.suggested_filename))

        await page.goto(f"{BASE_URL}/index.html", wait_until="domcontentloaded")

        debug_visible = await page.locator("#debug-menu").is_visible()

        inst = rng.choice(["ESDI", "ENCE"])
        await page.select_option("#instituicao-select", inst)
        await page.click("#btn-iniciar")

        # Parte 1: Numeracia Adaptativa (BNT-CAT: 2 a 3 passos)
        bnt_choices = {
            "bnt_q1": [25, 25.0, 10, 50, 12.5],
            "bnt_q2a": [30, 25, 10, 0, 50],
            "bnt_q2b": [20, 10, 14, 35, 0],
            "bnt_q3": [50, 50.0, 20, 4, 25],
        }
        bnt_steps = 0
        while await page.locator("#tela-numeracia.ativo").is_visible():
            bnt_steps += 1
            if bnt_steps > 4:
                break
            active_input = page.locator("#form-numeracia input:not([disabled])")
            name_attr = await active_input.get_attribute("name")
            await active_input.fill(str(rng.choice(bnt_choices[name_attr])))
            await page.click('#form-numeracia button[type="submit"]')

        # Parte 2: Mini-VLAT (12 telas individuais na ordem original)
        for pg_idx in range(1, 13):
            await page.wait_for_selector(f"#tela-minivlat-{pg_idx}.ativo")
            radios = page.locator(f"#tela-minivlat-{pg_idx} input[type=\"radio\"]")
            total = await radios.count()
            if rng.random() > 0.15 and total > 0:
                await radios.nth(rng.randrange(total)).check()
            await page.click(f'#form-minivlat-{pg_idx} button[type="submit"]')

        # Tela de transição
        await page.click("#btn-avancar-transicao")

        # 8 gráficos (Compreensão + Memória/Engajamento)
        for g in range(1, 9):
            img = page.locator(f"#tela-grafico{g} img.grafico-experimento")
            nat_w = await img.evaluate("el => el.naturalWidth")
            if nat_w == 0:
                broken_images.append(f"g{g}")

            comp_radios = page.locator(f'input[name="g{g}_comp"]')
            await comp_radios.nth(rng.randrange(await comp_radios.count())).check()
            await page.click(f"#btn-g{g}-comp-avancar")

            mem_radios = page.locator(f'input[name="g{g}_mem"]')
            await mem_radios.nth(rng.randrange(await mem_radios.count())).check()
            await page.click(f"#btn-g{g}-mem-avancar")

        # Etapa Final 1: Preferência Visual (A vs B)
        await page.wait_for_selector("#tela-preferencia.ativo")
        pref_opt = rng.choice(["A", "B"])
        await page.click(f"#label-pref-{pref_opt}")
        await page.click("#btn-pref-avancar")

        # Etapa Final 2: Likert único para o gráfico escolhido
        await page.wait_for_selector("#tela-avaliacao-preferido.ativo")
        for e_idx in (1, 2, 3):
            e_radios = page.locator(f'input[name="pref_e{e_idx}"]')
            await e_radios.nth(rng.randrange(await e_radios.count())).check()
        await page.click("#btn-aval-pref-avancar")

        await page.wait_for_timeout(30)
        post_count_before_final = sum(1 for r in captured if r["method"] == "POST")

        mode = rng.random()
        clicked_final = False
        sent_email = False
        toast_visible = False
        btn_disabled = False

        if mode < 0.85:
            clicked_final = True
            if mode < 0.60:
                sent_email = True
                await page.fill("#email-input", f"bot_{run_idx}@teste.edu.br")
            await page.click("#btn-final-ok")
            await page.wait_for_timeout(60)
            toast_visible = await page.locator("#toast-concluido").is_visible()
            btn_disabled = await page.locator("#btn-final-ok").is_disabled()

        await context.close()
        return {
            "run": run_idx,
            "debug_visible": debug_visible,
            "broken_images": broken_images,
            "console_errors": console_errors,
            "page_errors": page_errors,
            "dialogs": dialogs,
            "downloads": downloads,
            "post_before_final": post_count_before_final,
            "clicked_final": clicked_final,
            "sent_email": sent_email,
            "toast_visible": toast_visible,
            "btn_disabled": btn_disabled,
            "requests": captured,
        }


def auditar_resultados(resultados):
    falhas = []
    ids_vistos = Counter()
    ordem_pos1 = Counter()
    cond_por_topico = {t: Counter() for t in range(1, 9)}
    vlat_scores = []
    num_scores = []
    tempos_comp_ic = []
    tempos_comp_sem = []
    emails_cifrados_ok = 0
    emails_enviados = 0
    patch_enviados = 0
    json_tamanhos = []
    post_vs_patch_tempo_dif = 0

    for res in resultados:
        if res["debug_visible"]:
            falhas.append(f"Run {res['run']}: #debug-menu visível por padrão!")
        if res["broken_images"]:
            falhas.append(f"Run {res['run']}: imagens quebradas {res['broken_images']}")
        if res["console_errors"]:
            falhas.append(f"Run {res['run']}: console.error {res['console_errors']}")
        if res["page_errors"]:
            falhas.append(f"Run {res['run']}: pageerror {res['page_errors']}")
        if res["dialogs"]:
            falhas.append(f"Run {res['run']}: alert/dialog inesperado {res['dialogs']}")
        if res["post_before_final"] != 1:
            falhas.append(f"Run {res['run']}: esperado 1 POST ao entrar na tela-final, obtido {res['post_before_final']}")

        posts = [r for r in res["requests"] if r["method"] == "POST"]
        patches = [r for r in res["requests"] if r["method"] == "PATCH"]
        if len(posts) != 1:
            falhas.append(f"Run {res['run']}: número de POSTs != 1 ({len(posts)})")

        if res["clicked_final"]:
            if not res["toast_visible"]:
                falhas.append(f"Run {res['run']}: toast 'Concluído com sucesso' não ficou visível")
            if not res["btn_disabled"]:
                falhas.append(f"Run {res['run']}: botão Finalizar não foi desabilitado")
            if len(res["downloads"]) != 1:
                falhas.append(f"Run {res['run']}: download JSON esperado (1), obtido {len(res['downloads'])}")

        if res["sent_email"]:
            emails_enviados += 1
            if len(patches) != 1:
                falhas.append(f"Run {res['run']}: e-mail preenchido mas PATCH não enviado ({len(patches)})")
            else:
                patch_enviados += 1
                p_data = patches[0]["body"]["data"]
                email_val = p_data.get("email", "")
                if email_val.startswith("ENC:v1:") and "@teste.edu.br" not in email_val:
                    emails_cifrados_ok += 1
                else:
                    falhas.append(f"Run {res['run']}: e-mail no PATCH não está cifrado! ({email_val[:30]})")
                if "@teste.edu.br" in p_data.get("json_completo", ""):
                    falhas.append(f"Run {res['run']}: e-mail em texto puro vazou no json_completo!")

        if not posts:
            continue

        row = posts[0]["body"]["data"][0]
        ids_vistos[row["id_participante"]] += 1
        json_str = row["json_completo"]
        json_tamanhos.append(len(json_str))
        jc = json.loads(json_str)

        if patches:
            jc_patch = json.loads(patches[0]["body"]["data"]["json_completo"])
            if jc_patch["tempo_total_segundos"] != row["tempo_segundos"]:
                post_vs_patch_tempo_dif += 1

        # Recálculo independente em Python de TODAS as métricas (BNT-CAT Quartil 1..4 — Cokely et al., 2012)
        resp_num = jc["respostas"]["numeracia"]
        q1_ok = float(resp_num["q1"]) == 25.0
        if not q1_ok:
            q2a_val = float(resp_num["q2a"])
            num_calc = 2 if (q2a_val.is_integer() and int(q2a_val) == 30) else 1
        else:
            q2b_val = float(resp_num["q2b"])
            if q2b_val.is_integer() and int(q2b_val) == 20:
                num_calc = 4
            else:
                num_calc = 4 if float(resp_num["q3"]) == 50.0 else 3
        if row["acertos_numeracia"] != num_calc:
            falhas.append(f"Run {res['run']}: divergência numeracia (row={row['acertos_numeracia']}, py={num_calc})")
        num_scores.append(num_calc)

        resp_vlat = jc["respostas"]["vlat"]
        vlat_calc = 0.0
        for i in range(1, 13):
            k = f"vlat{i}"
            val = (resp_vlat.get(k) or "").strip()
            if not val:
                continue
            if val == GABARITO_VLAT[k]:
                vlat_calc += 1.0
            else:
                vlat_calc -= 1.0 / (OPCOES_VLAT[k] - 1)
        vlat_calc = round(vlat_calc, 2)
        if abs(row["acertos_vlat"] - vlat_calc) > 1e-6:
            falhas.append(f"Run {res['run']}: divergência Mini-VLAT (row={row['acertos_vlat']}, py={vlat_calc})")
        vlat_scores.append(vlat_calc)

        aloc = jc["alocacao_graficos"]
        if len(aloc) != 8 or len({a["id_topico"] for a in aloc}) != 8:
            falhas.append(f"Run {res['run']}: alocacao_graficos não tem 8 tópicos distintos")
        ordem_pos1[aloc[0]["id_topico"]] += 1

        c_ic = c_sem = m_ic = m_sem = 0
        e_ic, e_sem = [], []
        for idx, a in enumerate(aloc, 1):
            tid = a["id_topico"]
            cond = a["condicao"]
            cond_por_topico[tid][cond] += 1
            g = jc["respostas"]["graficos"][f"g{idx}"]
            comp_ok = 1 if g["compreensao"] == GABARITO_TOPICOS[tid][0] else 0
            mem_ok = 1 if g["memoria"] == GABARITO_TOPICOS[tid][1] else 0

            if row.get(f"t{tid}_condicao") != cond:
                falhas.append(f"Run {res['run']}: t{tid}_condicao divergente")
            if row.get(f"t{tid}_comp") != comp_ok:
                falhas.append(f"Run {res['run']}: t{tid}_comp divergente")
            if row.get(f"t{tid}_mem") != mem_ok:
                falhas.append(f"Run {res['run']}: t{tid}_mem divergente")
            if not isinstance(g.get("tempo_comp_seg"), (int, float)) or g["tempo_comp_seg"] < 0:
                falhas.append(f"Run {res['run']}: g{idx} sem tempo_comp_seg válido")
            if not isinstance(g.get("tempo_mem_seg"), (int, float)) or g["tempo_mem_seg"] < 0:
                falhas.append(f"Run {res['run']}: g{idx} sem tempo_mem_seg válido")

            if cond == "com_icones":
                c_ic += comp_ok
                m_ic += mem_ok
                tempos_comp_ic.append(g["tempo_comp_seg"])
            else:
                c_sem += comp_ok
                m_sem += mem_ok
                tempos_comp_sem.append(g["tempo_comp_seg"])

        pref = jc["respostas"].get("preferencia", {})
        if not pref.get("opcao_escolhida") or not pref.get("condicao_preferida"):
            falhas.append(f"Run {res['run']}: preferencia final ausente")
        if pref.get("opcao_A_condicao") == pref.get("opcao_B_condicao"):
            falhas.append(f"Run {res['run']}: opcoes A e B com mesma condicao")
        if not all(pref.get(k) in ("1", "2", "3", "4", "5") for k in ("e1", "e2", "e3")):
            falhas.append(f"Run {res['run']}: Likert da preferencia invalido")

        if (row["comp_icones"], row["comp_sem_icones"], row["mem_icones"], row["mem_sem_icones"]) != (c_ic, c_sem, m_ic, m_sem):
            falhas.append(f"Run {res['run']}: divergência nas somas comp/mem")
        if abs(row["engajamento_icones"] - round(sum(e_ic) / 4, 2)) > 1e-6:
            falhas.append(f"Run {res['run']}: divergência engajamento_icones")
        if abs(row["engajamento_sem_icones"] - round(sum(e_sem) / 4, 2)) > 1e-6:
            falhas.append(f"Run {res['run']}: divergência engajamento_sem_icones")

    colisoes_id = {k: v for k, v in ids_vistos.items() if v > 1}

    print("=" * 68)
    print(f"RELATÓRIO DO BOT E2E — {len(resultados)} EXECUÇÕES ALEATÓRIAS")
    print("=" * 68)
    print(f"Falhas funcionais/matemáticas encontradas : {len(falhas)}")
    print(f"Colisões de ID anônimo (ESDI###/ENCE###)  : {len(colisoes_id)} IDs repetidos (total de {sum(v-1 for v in colisoes_id.values())} colisões)")
    if colisoes_id:
        print(f"  Exemplos de IDs colididos               : {list(colisoes_id.items())[:5]}")
    print(f"E-mails enviados / cifrados com sucesso   : {emails_cifrados_ok}/{emails_enviados} (PATCHs: {patch_enviados})")
    print(f"Divergência tempo POST vs PATCH           : {post_vs_patch_tempo_dif} casos")
    print(f"Tamanho do json_completo (caracteres)     : mín={min(json_tamanhos)}, méd={round(statistics.mean(json_tamanhos))}, máx={max(json_tamanhos)} (limite Sheets=50000)")
    print(f"Mini-VLAT aleatório (média / mín / máx)   : {statistics.mean(vlat_scores):.2f} / {min(vlat_scores)} / {max(vlat_scores)}")
    print(f"Numeracia aleatória (média / mín / máx)   : {statistics.mean(num_scores):.2f} / {min(num_scores)} / {max(num_scores)}")
    print(f"Tempo comp. médio por gráfico (s)         : com_icones={statistics.mean(tempos_comp_ic):.3f}s | sem_icones={statistics.mean(tempos_comp_sem):.3f}s")
    print("Balanceamento de condição por tópico (com_icones / sem_icones):")
    for tid in range(1, 9):
        print(f"  Tópico {tid}: {cond_por_topico[tid]['com_icones']} com_icones | {cond_por_topico[tid]['sem_icones']} sem_icones")
    print("Distribuição de qual tópico apareceu em 1º lugar:", dict(sorted(ordem_pos1.items())))

    if falhas:
        print("\nFALHAS DETALHADAS (primeiras 15):")
        for f in falhas[:15]:
            print("  ✖", f)


async def main_async():
    n_runs = int(sys.argv[1]) if len(sys.argv) > 1 else 100
    t0 = time.time()
    sem = asyncio.Semaphore(8)

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        tasks = [executar_um_respondente(browser, sem, i, 20261201 + i) for i in range(1, n_runs + 1)]
        resultados = await asyncio.gather(*tasks)
        await browser.close()

    dur = time.time() - t0
    print(f"Tempo total do bot ({n_runs} execuções no Chromium real): {dur:.1f}s\n")
    auditar_resultados(resultados)


if __name__ == "__main__":
    asyncio.run(main_async())

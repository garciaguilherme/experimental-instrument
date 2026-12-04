"""
QA automatizado de fluxo de funcionamento (Playwright + Chromium).
Testa transições de tela, bloqueios de validação, barra de progresso,
duplo clique, modo ?debug=1 e resiliência a falha do SheetDB.

Uso:
  python experimental-instrument/tests/qa_fluxo.py
"""
import asyncio
import json
import mimetypes
from pathlib import Path
from playwright.async_api import async_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
BASE_URL = "https://experimento.local"
SHEETDB_PREFIX = "https://sheetdb.io/api/v1/"


def get_static(rel_path: str):
    file_path = REPO_ROOT / rel_path
    if file_path.is_file():
        ctype, _ = mimetypes.guess_type(str(file_path))
        return 200, ctype or "application/octet-stream", file_path.read_bytes()
    return 404, "text/plain", b"Not found"


async def setup_route(context, captured, sheetdb_status=201):
    async def handle_route(route):
        url = route.request.url
        if url.startswith(BASE_URL):
            rel = url[len(BASE_URL):].split("?")[0].lstrip("/") or "index.html"
            st, ct, body = get_static(rel)
            await route.fulfill(status=st, content_type=ct, body=body)
        elif url.startswith(SHEETDB_PREFIX):
            body = route.request.post_data or ""
            captured.append({
                "method": route.request.method,
                "url": url,
                "body": json.loads(body) if body else None,
            })
            if sheetdb_status >= 500:
                await route.fulfill(status=sheetdb_status, content_type="application/json", body=b'{"error":"fail"}')
            else:
                st = 201 if route.request.method == "POST" else 200
                await route.fulfill(status=st, content_type="application/json", body=b'{"ok":1}')
        else:
            await route.fulfill(status=200, content_type="text/css", body=b"")

    await context.route("**/*", handle_route)


async def test_fluxo_completo_e_bloqueios(browser):
    captured = []
    dialogs = []
    downloads = []

    context = await browser.new_context(accept_downloads=True)
    await setup_route(context, captured, sheetdb_status=201)
    page = await context.new_page()
    page.on("dialog", lambda d: asyncio.create_task(_accept_dialog(d, dialogs)))
    page.on("download", lambda dl: downloads.append(dl.suggested_filename))

    await page.goto(f"{BASE_URL}/index.html", wait_until="domcontentloaded")

    # 1. Debug oculto por padrão
    assert not await page.locator("#debug-menu").is_visible(), "Debug menu nao deveria estar visivel"

    # 2. Barra de progresso inicial = 0%
    w0 = await page.eval_on_selector("#barra-progresso", "el => parseInt(el.style.width || '0')")
    assert w0 == 0, f"Progresso inicial esperado 0%, obtido {w0}%"

    await page.click("#btn-iniciar")
    await page.wait_for_selector("#tela-numeracia.ativo")

    # 3. Bloqueio em Numeracia Adaptativa sem preencher + percurso completo Q1 -> Q2b -> Q3 (Quartil 4)
    await page.click('#form-numeracia button[type="submit"]')
    assert await page.locator("#tela-numeracia.ativo").is_visible(), "Numeracia avancou sem preencher!"

    # Passo 1: Q1 (Coral = 25%) -> deve ramificar para Q2b na mesma tela
    await page.fill('input[name="bnt_q1"]', "25")
    await page.click('#form-numeracia button[type="submit"]')
    assert await page.locator("#tela-numeracia.ativo").is_visible(), "Numeracia encerrou no passo 1!"
    assert await page.locator('#bnt-card-q2b input[name="bnt_q2b"]').is_visible(), "Q1 correta nao ramificou para Q2b!"

    # Passo 2: Q2b (Dado viciado — resposta incorreta 15) -> deve ramificar para Q3 (Cogumelos)
    await page.fill('input[name="bnt_q2b"]', "15")
    await page.click('#form-numeracia button[type="submit"]')
    assert await page.locator('#bnt-card-q3 input[name="bnt_q3"]').is_visible(), "Q2b incorreta nao ramificou para Q3!"

    # Passo 3: Q3 (Cogumelos = 50%) -> avança para Mini-VLAT 1 (Quartil 4)
    await page.fill('input[name="bnt_q3"]', "50")
    await page.click('#form-numeracia button[type="submit"]')

    # 4. Mini-VLAT 1..12 (1 questão por tela, ordem original, pulando todas)
    for p in range(1, 13):
        await page.wait_for_selector(f"#tela-minivlat-{p}.ativo")
        timer_txt = await page.text_content(f"#minivlat-timer-{p}")
        assert "25s" in (timer_txt or ""), f"Timer inicial esperado 25s na q{p}, obtido {timer_txt}"
        await page.click(f'#form-minivlat-{p} button[type="submit"]')

    await page.wait_for_selector("#tela-transicao.ativo")
    await page.click("#btn-avancar-transicao")

    # 5. Bloqueios no Gráfico 1 (compreensão e memória/Likert)
    await page.wait_for_selector("#tela-grafico1.ativo")
    await page.click("#btn-g1-comp-avancar")
    assert await page.locator("#tela-grafico1.ativo").is_visible(), "Grafico 1 avancou sem compreensao!"
    assert len(dialogs) == 1, "Esperava 1 alerta de validacao em compreensao"

    await page.locator('#tela-grafico1 input[name="g1_comp"]').first.check()
    await page.click("#btn-g1-comp-avancar")
    await page.wait_for_selector("#tela-memoria1.ativo")

    # Tenta avançar sem memória
    await page.click("#btn-g1-mem-avancar")
    assert await page.locator("#tela-memoria1.ativo").is_visible(), "Memoria 1 avancou sem resposta!"

    # Marca memória e avança direto (sem Likert individual nos 8 gráficos)
    await page.locator(f'#tela-memoria{i} input[name="g{i}_mem"]').first.check() if False else None
    await page.locator('#tela-memoria1 input[name="g1_mem"]').first.check()
    await page.click("#btn-g1-mem-avancar")

    prev_prog = w0
    for i in range(2, 9):
        await page.wait_for_selector(f"#tela-grafico{i}.ativo")
        prog = await page.eval_on_selector("#barra-progresso", "el => parseInt(el.style.width || '0')")
        assert prog >= prev_prog, f"Progresso regrediu no grafico {i}: {prog} < {prev_prog}"
        prev_prog = prog
        await page.locator(f'#tela-grafico{i} input[name="g{i}_comp"]').first.check()
        await page.click(f"#btn-g{i}-comp-avancar")

        await page.wait_for_selector(f"#tela-memoria{i}.ativo")
        await page.locator(f'#tela-memoria{i} input[name="g{i}_mem"]').first.check()
        await page.click(f"#btn-g{i}-mem-avancar")

    # 5b. Etapa Final: Preferência Visual (bloqueio sem escolha -> escolha A -> Avaliação Likert única)
    await page.wait_for_selector("#tela-preferencia.ativo")
    await page.click("#btn-pref-avancar")
    assert await page.locator("#tela-preferencia.ativo").is_visible(), "Preferencia avancou sem escolha!"
    await page.click("#label-pref-A")
    await page.click("#btn-pref-avancar")

    await page.wait_for_selector("#tela-avaliacao-preferido.ativo")
    await page.click("#btn-aval-pref-avancar")
    assert await page.locator("#tela-avaliacao-preferido.ativo").is_visible(), "Avaliacao avancou sem Likert!"
    for e in ("e1", "e2", "e3"):
        await page.locator(f'#tela-avaliacao-preferido input[name="pref_{e}"]').nth(2).check()
    await page.click("#btn-aval-pref-avancar")

    # 6. Tela final: progresso 100%, POST automático, duplo clique protegido
    await page.wait_for_selector("#tela-final.ativo")
    w_final = await page.eval_on_selector("#barra-progresso", "el => parseInt(el.style.width || '0')")
    assert w_final == 100, f"Progresso final esperado 100%, obtido {w_final}%"
    await page.wait_for_timeout(100)
    assert sum(1 for r in captured if r["method"] == "POST") == 1, "Deveria ter exatamente 1 POST ao entrar na tela final"

    await page.fill("#email-input", "qa.teste@exemplo.com")
    # Duplo clique rápido em Finalizar
    await page.click("#btn-final-ok")
    await page.click("#btn-final-ok", force=True)
    await page.wait_for_timeout(150)

    assert await page.locator("#btn-final-ok").is_disabled(), "Botao Finalizar deveria ficar desabilitado"
    patches = [r for r in captured if r["method"] == "PATCH"]
    assert len(patches) == 1, f"Duplo clique gerou {len(patches)} PATCHs (esperado 1)"
    assert patches[0]["body"]["data"]["email"].startswith("ENC:v1:"), "E-mail nao foi cifrado"
    assert len(downloads) >= 1, "JSON local nao foi baixado"
    assert await page.locator("#toast-concluido").is_visible(), "Toast de conclusao nao apareceu"

    await context.close()
    print("[OK] Fluxo completo, bloqueios, progresso e protecao de duplo clique")


async def test_resiliencia_sheetdb_500_e_debug(browser):
    captured = []
    downloads = []
    context = await browser.new_context(accept_downloads=True)
    await setup_route(context, captured, sheetdb_status=500)
    page = await context.new_page()
    page.on("download", lambda dl: downloads.append(dl.suggested_filename))

    await page.goto(f"{BASE_URL}/index.html?debug=1", wait_until="domcontentloaded")
    assert await page.locator("#debug-menu").is_visible(), "Debug menu deveria estar visivel com ?debug=1"

    await page.select_option("#debug-dropdown", "tela-final")
    await page.wait_for_selector("#tela-final.ativo")
    await page.click("#btn-final-ok")
    await page.wait_for_timeout(100)

    assert len(downloads) == 1, "Mesmo com SheetDB 500, o backup JSON local deve baixar"
    assert await page.locator("#toast-concluido").is_visible(), "Toast deveria aparecer mesmo com SheetDB 500"

    await context.close()
    print("[OK] Modo ?debug=1 e resiliencia a falha 500 do SheetDB")


async def _accept_dialog(dialog, dialogs):
    dialogs.append(dialog.message)
    await dialog.accept()


async def test_minivlat_timeout_25s(browser):
    captured = []
    context = await browser.new_context(accept_downloads=True)
    await setup_route(context, captured, sheetdb_status=201)
    page = await context.new_page()
    await page.clock.install()

    await page.goto(f"{BASE_URL}/index.html", wait_until="domcontentloaded")
    await page.click("#btn-iniciar")
    await page.wait_for_selector("#tela-numeracia.ativo")
    # Responde 2 itens de numeracia adaptativa (30 -> 25 -> fim)
    await page.locator("#form-numeracia input:not([disabled])").fill("30")
    await page.click('#form-numeracia button[type="submit"]')
    await page.locator("#form-numeracia input:not([disabled])").fill("25")
    await page.click('#form-numeracia button[type="submit"]')

    await page.wait_for_selector("#tela-minivlat-1.ativo")
    # Avança 25 segundos no relógio simulado
    await page.clock.run_for(25500)
    await page.wait_for_selector("#minivlat-timeout-overlay:not([hidden])")
    await page.click("#btn-minivlat-timeout-ok")
    await page.wait_for_selector("#tela-minivlat-2.ativo")

    await context.close()
    print("[OK] Timeout de 25s no Mini-VLAT exibe overlay e avanca ao clicar OK")


async def test_saida_bnt_e_minivlat(browser):
    """Verifica os dados salvos (POST SheetDB + JSON baixado) para um perfil conhecido de BNT e Mini-VLAT."""
    captured = []
    dl_paths = []
    context = await browser.new_context(accept_downloads=True)
    await setup_route(context, captured, sheetdb_status=201)
    page = await context.new_page()
    await page.clock.install()

    await page.goto(f"{BASE_URL}/index.html", wait_until="domcontentloaded")
    await page.click("#btn-iniciar")

    # 1. BNT-CAT: q1=25 (certa) -> q2b=15 (errada) -> q3=50 (certa) => Quartil 3
    await page.wait_for_selector("#tela-numeracia.ativo")
    for val in ("25", "15", "50"):
        await page.locator("#form-numeracia input:not([disabled])").fill(val)
        await page.click('#form-numeracia button[type="submit"]')

    # 2. Mini-VLAT (12 telas): 6 acertos (+6), 1 erro 2-op (-1), 2 erros 4-op (-2/3), 2 pulos (0), 1 timeout (0)
    # Esperado: acertos_vlat_brutos = 6, acertos_vlat = 4.33
    acoes_vlat = [
        ("vlat9", "40,51 Mbps"),   # 1: acerto
        ("vlat10", "$0,69"),       # 2: acerto
        ("vlat6", "Xangai"),       # 3: acerto
        ("vlat4", "Verdadeiro"),   # 4: acerto
        ("vlat3", "30 – 40 km"),   # 5: acerto
        ("vlat8", "$50,54"),       # 6: acerto
        ("vlat1", "Verdadeiro"),   # 7: erro 2-op (-1)
        ("vlat12", ""),            # 8: pulo (0)
        ("vlat2", "EUA"),          # 9: erro 4-op (-1/3)
        ("vlat11", ""),            # 10: pulo (0)
        ("vlat7", "__TIMEOUT__"),  # 11: timeout 25s (0)
        ("vlat5", "25,3%"),        # 12: erro 4-op (-1/3)
    ]
    for idx, (chave, resp) in enumerate(acoes_vlat, 1):
        await page.wait_for_selector(f"#tela-minivlat-{idx}.ativo")
        if resp == "__TIMEOUT__":
            await page.clock.run_for(25500)
            await page.wait_for_selector("#minivlat-timeout-overlay:not([hidden])")
            await page.click("#btn-minivlat-timeout-ok")
        else:
            await page.locator(f'#tela-minivlat-{idx} input[name="{chave}"][value="{resp}"]').check()
            await page.click(f'#form-minivlat-{idx} button[type="submit"]')

    # 3. Avança transição + 8 gráficos rapidamente
    await page.wait_for_selector("#tela-transicao.ativo")
    await page.click("#btn-avancar-transicao")
    for g in range(1, 9):
        await page.wait_for_selector(f"#tela-grafico{g}.ativo")
        await page.locator(f'#tela-grafico{g} input[name="g{g}_comp"]').first.check()
        await page.click(f"#btn-g{g}-comp-avancar")
        await page.wait_for_selector(f"#tela-memoria{g}.ativo")
        await page.locator(f'#tela-memoria{g} input[name="g{g}_mem"]').first.check()
        await page.click(f"#btn-g{g}-mem-avancar")

    await page.wait_for_selector("#tela-preferencia.ativo")
    await page.click("#label-pref-A")
    await page.click("#btn-pref-avancar")
    await page.wait_for_selector("#tela-avaliacao-preferido.ativo")
    for e in ("e1", "e2", "e3"):
        await page.locator(f'#tela-avaliacao-preferido input[name="pref_{e}"]').nth(2).check()
    await page.click("#btn-aval-pref-avancar")

    await page.wait_for_selector("#tela-final.ativo")
    await page.wait_for_timeout(100)

    # Baixa o JSON local
    async with page.expect_download() as dl_info:
        await page.click("#btn-final-ok")
    dl = await dl_info.value
    tmp_json = Path(await dl.path())
    data_json = json.loads(tmp_json.read_text(encoding="utf-8"))

    # Confere POST do SheetDB
    posts = [r for r in captured if r["method"] == "POST"]
    assert len(posts) == 1, f"Esperado 1 POST, obtido {len(posts)}"
    row = posts[0]["body"]["data"][0]

    assert row["acertos_numeracia"] == 4, f"Planilha acertos_numeracia={row['acertos_numeracia']} (esperado 4)"
    assert row["acertos_vlat"] == 4.33, f"Planilha acertos_vlat={row['acertos_vlat']} (esperado 4.33)"

    # Confere JSON completo
    resumo = data_json["resumo_desempenho"]
    assert resumo["acertos_numeracia"] == 4
    assert resumo["acertos_vlat_brutos"] == 6
    assert resumo["acertos_vlat"] == 4.33
    assert data_json["respostas"]["numeracia"]["quartil"] == 4
    assert data_json["respostas"]["numeracia"]["caminho"] == ["q1", "q2b", "q3"]
    assert data_json["respostas"]["vlat"]["vlat7"] == ""
    assert data_json["respostas"]["tempos"]["minivlat_q11_seg"] == 25

    await context.close()
    print("[OK] Saida BNT (Quartil 4) e Mini-VLAT (6 brutos, 4.33 corrigido, timeout 25s) 100% conferida")


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        await test_fluxo_completo_e_bloqueios(browser)
        await test_resiliencia_sheetdb_500_e_debug(browser)
        await test_minivlat_timeout_25s(browser)
        await test_saida_bnt_e_minivlat(browser)
        await browser.close()
    print("\nQA DE FLUXO: TODOS OS TESTES PASSARAM (0 FALHAS).")


if __name__ == "__main__":
    asyncio.run(main())

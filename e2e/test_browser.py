import re
import time
from pathlib import Path

from playwright.sync_api import expect

from browser_support import application, browser

REPO = Path(__file__).resolve().parents[1]


def wait_until(page, expression, timeout_s=15.0):
    """Czeka na warunek przez page.evaluate (CDP), a nie wait_for_function.

    wait_for_function kompiluje wyrażenie tekstowe przez eval w stronie, co aplikacja
    słusznie blokuje polityką CSP bez 'unsafe-eval' (SCAM-02). Test nie wyłącza CSP.
    """
    deadline = time.monotonic() + timeout_s
    while not page.evaluate(expression):
        if time.monotonic() > deadline:
            raise AssertionError(f"Timed out waiting for: {expression}")
        page.wait_for_timeout(100)
SERVER = ['node', 'node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '18312']
URL = 'http://127.0.0.1:18312'


def test_scamshield_local_analysis_history_and_storage_retry():
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        page = b.new_page(viewport={'width': 390, 'height': 844})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script("""(() => { const original = Storage.prototype.setItem; window.__restoreSetItem = () => { Storage.prototype.setItem = original; }; Storage.prototype.setItem = function(key, value) { if (key === 'scamshield.analysisHistory') throw new DOMException('Full', 'QuotaExceededError'); return original.call(this, key, value); }; })();""")
        content = 'PILNE! Konto bankowe zostanie zablokowane. Wyślij hasło i kod BLIK na http://fake-bank.example.'
        page.goto(url + '/analyze')
        page.get_by_label('Treść wiadomości', exact=True).fill(content)
        page.get_by_role('button', name='Sprawdź wiadomość', exact=True).click()
        expect(page.get_by_text(re.compile('Wysokie ryzyko|Krytyczne ryzyko')).first).to_be_visible()
        expect(page.get_by_role('status')).to_contain_text('Nie zapisano historii')
        page.evaluate('window.__restoreSetItem()')
        page.get_by_role('button', name='Ponów zapis', exact=True).click()
        expect(page.get_by_role('status')).to_have_count(0)
        page.evaluate('window.scrollTo(0, 0)')
        page.screenshot(path=str(REPO / 'public' / 'screenshots' / 'mobile-analyzer.png'), full_page=True)
        page.goto(url + '/history')
        expect(page.get_by_text(content, exact=True)).to_be_visible()
        page.reload()
        expect(page.get_by_text(content, exact=True)).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors, errors


def test_analyzer_keeps_inert_message_local_and_renders_history_as_text():
    marker = "quietnote"
    message = f"<em>{marker}</em> https://note.invalid/{marker}"
    blocked = []

    with application("scamshield", SERVER, REPO, URL) as url, browser() as b:
        # Keep requests visible to routing. The offline test covers the PWA separately.
        context = b.new_context(service_workers="block")

        def allow_local_assets(route):
            request = route.request
            if (
                not request.url.startswith(url + "/")
                or request.method not in {"GET", "HEAD"}
                or marker in request.url
                or any(marker in value for value in request.headers.values())
                or request.post_data_buffer
            ):
                blocked.append(request.resource_type)
                route.abort()
                return
            route.continue_()

        context.route("**/*", allow_local_assets)
        page = context.new_page()
        response = page.goto(url + "/analyze")
        assert response is not None and response.ok
        headers = response.headers
        policy = {item.strip() for item in headers["content-security-policy"].split(";")}
        assert {"base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
                "object-src 'none'", "connect-src 'self'"} <= policy
        assert "'unsafe-eval'" not in headers["content-security-policy"]
        assert headers["x-dns-prefetch-control"] == "off"
        assert headers["referrer-policy"] == "no-referrer"

        page.get_by_label("Treść wiadomości", exact=True).fill(message)
        page.get_by_role("button", name="Sprawdź wiadomość", exact=True).click()
        expect(page.locator('[aria-label="Wynik analizy"]')).to_be_focused()
        expect(page).to_have_url(url + "/analyze")
        page.goto(url + "/history")
        expect(page.get_by_role("cell", name=message, exact=True)).to_be_visible()
        expect(page.locator('a[href*="note.invalid"]')).to_have_count(0)
        assert not blocked
        context.close()


def test_pwa_removes_old_cache_uses_current_html_and_falls_back_offline():
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        context = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='allow')
        page = context.new_page()
        page.add_init_script("""(() => { const original = navigator.serviceWorker.register.bind(navigator.serviceWorker); navigator.serviceWorker.register = async (...args) => { const old = await caches.open('scamshield-senior-v1'); await old.put(location.origin + '/history', new Response('<h1>STALE VERSION A</h1>', {headers:{'Content-Type':'text/html'}})); return original(...args); }; })();""")
        page.goto(url)
        wait_until(page, 'navigator.serviceWorker.controller !== null')
        cache_names = page.evaluate('caches.keys()')
        assert len(cache_names) == 1
        assert re.fullmatch(r'scamshield-[0-9a-f]{16}', cache_names[0])
        assert 'scamshield-senior-v1' not in cache_names

        page.evaluate("""async () => { const name = (await caches.keys()).find(key => key.startsWith('scamshield-')); const cache = await caches.open(name); await cache.put(location.origin + '/history', new Response('<h1>STALE VERSION A</h1>', {headers:{'Content-Type':'text/html'}})); }""")
        page.goto(url + '/history')
        expect(page.get_by_role('heading', name='Historia analiz', exact=True)).to_be_visible()
        expect(page.get_by_text('STALE VERSION A')).to_have_count(0)

        context.set_offline(True)
        page.goto(url + '/history')
        expect(page.get_by_role('heading', name='Brak połączenia', exact=True)).to_be_visible()
        context.set_offline(False)
        context.close()


def test_security_headers_and_csp_are_served():
    """SCAM-02: produkcyjny serwer wysyła CSP i nagłówki bezpieczeństwa."""
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        page = b.new_page()
        response = page.goto(url + '/')
        headers = response.headers
        csp = headers['content-security-policy']
        assert "frame-ancestors 'none'" in csp
        assert "object-src 'none'" in csp
        assert "'unsafe-eval'" not in csp
        assert headers['x-frame-options'] == 'DENY'
        assert headers['x-content-type-options'] == 'nosniff'
        assert 'x-powered-by' not in headers
        violations = []
        page.on('console', lambda m: violations.append(m.text) if 'Content Security Policy' in m.text else None)
        page.goto(url + '/analyze')
        page.wait_for_load_state('networkidle')
        assert violations == []


def test_history_keeps_75_results_across_failed_save_navigation_retry_and_reload():
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        page = b.new_page(viewport={'width': 1280, 'height': 900})
        page.goto(url + '/analyze')
        page.get_by_label('Treść wiadomości', exact=True).fill('Spotkanie jutro w bibliotece.')
        page.get_by_role('button', name='Sprawdź wiadomość', exact=True).click()
        page.wait_for_function("JSON.parse(localStorage.getItem('scamshield.analysisHistory') || '[]').length === 1")
        # A real analyzer result supplies the fixture schema; seed the documented
        # boundary so this tests the hook/UI as well as the storage helper.
        page.evaluate("""() => {
            const sample = JSON.parse(localStorage.getItem('scamshield.analysisHistory'))[0];
            const history = Array.from({length:75}, (_, i) => ({...sample,
                id:`archive-${i}`, originalText:`Archiwalna wiadomość ${i}`,
                createdAt:i === 4 ? 'not-a-date' : sample.createdAt,
                preview:`Archiwalna wiadomość ${i}`, maskedPreview:`Archiwalna wiadomość ${i}`
            }));
            localStorage.setItem('scamshield.analysisHistory', JSON.stringify(history));
        }""")
        page.reload()
        page.evaluate("""() => {
            const original = Storage.prototype.setItem;
            window.__restoreSetItem = () => { Storage.prototype.setItem = original; };
            Storage.prototype.setItem = function(key, value) {
                if (key === 'scamshield.analysisHistory') throw new DOMException('Full', 'QuotaExceededError');
                return original.call(this, key, value);
            };
        }""")
        content = 'Bank nigdy nie poprosi o PIN ani kod BLIK.'
        page.get_by_label('Treść wiadomości', exact=True).fill(content)
        page.get_by_role('button', name='Sprawdź wiadomość', exact=True).click()
        expect(page.get_by_role('status')).to_contain_text('Nie zapisano historii')
        assert page.evaluate("JSON.parse(localStorage.getItem('scamshield.analysisHistory'))[0].id") == 'archive-0'
        # Client-side navigation must preserve the unsaved result and 74 prior ones.
        page.get_by_role('link', name='Historia', exact=True).click()
        expect(page.locator('tbody tr')).to_have_count(75)
        expect(page.locator('tbody tr').first).to_contain_text(content)
        expect(page.locator('tbody tr').last).to_contain_text('Archiwalna wiadomość 73')
        expect(page.get_by_role('cell', name='Nieznana data', exact=True)).to_have_count(1)
        expect(page.get_by_role('status')).to_contain_text('Nie zapisano historii')
        page.evaluate('window.__restoreSetItem()')
        page.get_by_role('button', name='Ponów zapis', exact=True).click()
        expect(page.get_by_role('status')).to_have_count(0)
        stored = page.evaluate("JSON.parse(localStorage.getItem('scamshield.analysisHistory'))")
        assert len(stored) == 75
        assert stored[0]['originalText'] == content
        assert [item['id'] for item in stored[1:]] == [f'archive-{i}' for i in range(74)]
        page.reload()
        expect(page.locator('tbody tr')).to_have_count(75)
        expect(page.locator('tbody tr').first).to_contain_text(content)
        expect(page.locator('tbody tr').last).to_contain_text('Archiwalna wiadomość 73')
        expect(page.get_by_role('cell', name='Nieznana data', exact=True)).to_have_count(1)


def test_history_masks_fictional_card_number_after_reentry_and_reload():
    card = '4111 1111 1111 1234'  # synthetic test number, not a real card
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        page = b.new_page(viewport={'width': 1280, 'height': 900})
        page.goto(url + '/analyze')
        page.get_by_label('Treść wiadomości', exact=True).fill(f'Kurier: dopłać 2 zł kartą {card}')
        page.get_by_role('button', name='Sprawdź wiadomość', exact=True).click()
        result = page.get_by_label('Wynik analizy')
        expect(result).to_contain_text('Dopasowanie: **** **** **** 1234')
        expect(result).not_to_contain_text('4111 1111 1111')
        # Client-side re-entry (shared tab memory), then a reload from localStorage.
        page.get_by_role('link', name='Historia', exact=True).click()
        main = page.locator('main')
        expect(page.locator('tbody tr')).to_have_count(1)
        expect(main).to_contain_text('**** **** **** 1234')
        expect(main).not_to_contain_text('4111 1111 1111')
        page.reload()
        expect(page.locator('tbody tr')).to_have_count(1)
        expect(main).to_contain_text('**** **** **** 1234')
        expect(main).not_to_contain_text('4111 1111 1111')
        # Records written by version bcfe3c5 stored `preview` unmasked.
        page.evaluate("""(card) => localStorage.setItem('scamshield.analysisHistory', JSON.stringify([{
            id: 'legacy-bcfe3c5', createdAt: '2026-05-16T12:00:00.000Z', messageType: 'SMS', score: 55,
            level: 'medium', originalText: `Potwierdź kartę ${card}`, preview: `Potwierdź kartę ${card}`,
            indicators: [{id: 'suspicious-formatting', label: 'Nietypowy zapis', points: 10, matchedKeywords: [card]}]
        }]))""", card)
        page.reload()
        expect(page.locator('tbody tr').first).to_contain_text('Potwierdź kartę **** **** **** 1234')
        expect(main).not_to_contain_text('4111 1111 1111')


def test_blank_input_shows_error_and_neutral_message_scores_low():
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        page = b.new_page(viewport={'width': 1280, 'height': 900})
        page.goto(url + '/analyze')
        field = page.get_by_label('Treść wiadomości', exact=True)
        submit = page.get_by_role('button', name='Sprawdź wiadomość', exact=True)
        result = page.get_by_label('Wynik analizy')
        history = "JSON.parse(localStorage.getItem('scamshield.analysisHistory') || '[]').length"
        # Spaces, tab and newline only: validation error, nothing analyzed or saved.
        field.fill('   \t\n  ')
        submit.click()
        expect(page.locator('#input-error')).to_have_text('Wklej wiadomość lub wybierz przykład poniżej.')
        expect(field).to_have_attribute('aria-invalid', 'true')
        expect(result).to_contain_text('Tutaj pojawi się wynik')
        assert page.evaluate(history) == 0
        # Neutral message: no signals, only the 8-point baseline, low risk.
        field.fill('Cześć, będę na obiedzie o 18. Kupię chleb.')
        submit.click()
        expect(page.locator('#input-error')).to_have_text('')
        expect(result).to_contain_text('8/100')
        expect(result).to_contain_text('Nie wykryto typowych sygnałów oszustwa.')
        wait_until(page, f'{history} === 1')
        # Spaces after a result: the old result must not stay next to the error.
        field.fill('     ')
        submit.click()
        expect(page.locator('#input-error')).to_have_text('Wklej wiadomość lub wybierz przykład poniżej.')
        expect(result).to_contain_text('Tutaj pojawi się wynik')
        expect(result).not_to_contain_text('8/100')
        assert page.evaluate(history) == 1

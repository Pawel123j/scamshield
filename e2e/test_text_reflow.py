"""Browser regression: pages reflow at 390 px with text at 100% and 200%.

Text zoom is emulated through the root font size, which every rem size follows.
Kept in its own file so parallel changes do not all edit the end of test_browser.py.
"""
from playwright.sync_api import expect

from browser_support import application, browser
from test_browser import REPO, SERVER, URL

PAGES = ['/', '/analyze', '/history', '/lessons', '/checklist', '/scenario-simulator', '/trusted-contacts',
         '/dashboard', '/scams', '/demo', '/privacy-security', '/report', '/family-help']

# Page width, the menu button, and any text whose line height is smaller than its
# font size (lines would overlap; guards the --spacing cap against leading-* drift).
STATE = """() => {
    const cramped = [...document.querySelectorAll('body *')]
        .filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()))
        .filter(e => { const s = getComputedStyle(e); return parseFloat(s.lineHeight) < parseFloat(s.fontSize); })
        .map(e => e.textContent.trim().slice(0, 30));
    return {
        viewport: document.documentElement.clientWidth,
        page: document.documentElement.scrollWidth,
        menu: Math.round(document.querySelector('button[aria-label="Otwórz menu"]').getBoundingClientRect().right),
        cramped,
    };
}"""


def check(page, label, failures):
    state = page.evaluate(STATE)
    if state['page'] > state['viewport'] or state['menu'] > state['viewport'] or state['cramped']:
        failures.append((label, state))


def test_pages_reflow_with_enlarged_text():
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        failures = []
        for zoom in ('100%', '200%'):
            context = b.new_context(viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
            context.add_init_script(f"document.addEventListener('DOMContentLoaded', () => {{ document.documentElement.style.fontSize = '{zoom}'; }})")
            page = context.new_page()
            for path in PAGES:
                page.goto(url + path)
                page.get_by_role('button', name='Otwórz menu').wait_for()
                check(page, f'{zoom} {path}', failures)

            # States that only exist after interaction.
            page.goto(url + '/analyze')
            page.get_by_label('Treść wiadomości', exact=True).fill(
                'Bank: konto zablokowane. Podaj kartę 4111 1111 1111 1234, PIN i kod BLIK na http://bank-demo.example. Pilnie!')
            page.get_by_role('button', name='Sprawdź wiadomość', exact=True).click()
            expect(page.get_by_role('heading', name='Podsumowanie analizy')).to_be_visible()
            check(page, f'{zoom} /analyze result', failures)

            page.goto(url + '/trusted-contacts')
            page.get_by_label('Name', exact=True).fill('Testowa Osoba')
            page.get_by_label('Email', exact=True).fill('testowa.osoba.z.dlugim.adresem@example.com')
            page.get_by_role('button', name='Save contact locally').click()
            expect(page.locator('article h3')).to_have_text(['Testowa Osoba'])
            check(page, f'{zoom} /trusted-contacts with a long e-mail', failures)
            context.close()
        assert not failures, failures

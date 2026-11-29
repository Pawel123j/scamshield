"""Browser regression: family help at 390 px with enlarged text.

Kept in its own file so parallel changes do not all edit the end of test_browser.py.
"""
from playwright.sync_api import expect

from browser_support import application, browser
from test_browser import REPO, SERVER, URL


def test_family_help_fits_390px_with_200_percent_text():
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        for zoom in ('100%', '200%'):
            context = b.new_context(viewport={'width': 390, 'height': 844})
            # Text zoom: every rem-based size scales with the root font size.
            context.add_init_script(f"document.addEventListener('DOMContentLoaded', () => {{ document.documentElement.style.fontSize = '{zoom}'; }})")
            page = context.new_page()
            page.goto(url + '/family-help')
            first_field = page.get_by_label('What happened?', exact=True)
            expect(first_field).to_be_visible()
            expect(page.get_by_label('Urgency level')).to_be_visible()
            geometry = page.evaluate("""() => {
                const right = (el) => Math.round(el.getBoundingClientRect().right);
                const send = [...document.querySelectorAll('main p')].find(p => p.textContent.startsWith('Send this to a trusted person'));
                return {
                    viewport: document.documentElement.clientWidth,
                    page: document.documentElement.scrollWidth,
                    firstField: right(document.querySelector('main input')),
                    instruction: right(send),
                    menu: right(document.querySelector('button[aria-label="Otwórz menu"]')),
                };
            }""")
            assert geometry['page'] <= geometry['viewport'], (zoom, geometry)
            assert geometry['firstField'] <= geometry['viewport'], (zoom, geometry)
            assert geometry['instruction'] <= geometry['viewport'], (zoom, geometry)
            assert geometry['menu'] <= geometry['viewport'], (zoom, geometry)
            context.close()

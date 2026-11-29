"""Browser regression: trusted contact deletion across tabs.

Kept in its own file so parallel changes do not all edit the end of test_browser.py.
"""
from playwright.sync_api import expect

from browser_support import application, browser
from test_browser import REPO, SERVER, URL


def test_deleted_trusted_contact_stays_deleted_across_tabs_and_reload():
    def names(page):
        return page.locator('article h3')

    def add(page, name):
        page.get_by_label('Name', exact=True).fill(name)
        page.get_by_role('button', name='Save contact locally', exact=True).click()

    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        context = b.new_context(viewport={'width': 1280, 'height': 900})
        first = context.new_page()
        first.goto(url + '/trusted-contacts')
        add(first, 'Testowa Osoba A')
        add(first, 'Testowa Osoba B')
        expect(names(first)).to_have_text(['Testowa Osoba B', 'Testowa Osoba A'])
        # Same tab: deleting persists across reload and in the family-help picker.
        first.get_by_role('button', name='Delete Testowa Osoba A', exact=True).click()
        first.reload()
        expect(names(first)).to_have_text(['Testowa Osoba B'])
        second = context.new_page()
        second.goto(url + '/trusted-contacts')
        expect(names(second)).to_have_text(['Testowa Osoba B'])
        # Delete in the first tab; the second tab must not bring it back.
        first.get_by_role('button', name='Delete Testowa Osoba B', exact=True).click()
        expect(names(first)).to_have_count(0)
        expect(names(second)).to_have_count(0)
        add(second, 'Testowa Osoba C')
        expect(names(second)).to_have_text(['Testowa Osoba C'])
        stored = second.evaluate("JSON.parse(localStorage.getItem('scamshield.trustedContacts')).map(c => c.name)")
        assert stored == ['Testowa Osoba C']
        first.reload()
        expect(names(first)).to_have_text(['Testowa Osoba C'])
        helper = context.new_page()
        helper.goto(url + '/family-help')
        expect(helper.get_by_label('Trusted contact').locator('option')).to_have_text(['No saved contact selected', 'Testowa Osoba C'])
        context.close()

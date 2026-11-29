"""Browser regression: checklist counter with the keyboard.

Kept in its own file so parallel changes do not all edit the end of test_browser.py.
"""
import re

from playwright.sync_api import expect

from browser_support import application, browser
from test_browser import REPO, SERVER, URL, wait_until


def test_checklist_counter_follows_keyboard_check_and_uncheck():
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        page = b.new_page(viewport={'width': 1280, 'height': 900})
        page.goto(url + '/checklist')
        counter = page.get_by_text(re.compile(r'^\d+/10 complete$'))
        percent = page.get_by_text(re.compile(r'^\d+%$'))
        expect(counter).to_have_text('0/10 complete')
        first = page.get_by_role('checkbox').nth(0)
        first.focus()
        page.keyboard.press('Space')
        expect(first).to_be_checked()
        expect(counter).to_have_text('1/10 complete')
        expect(percent).to_have_text('10%')
        expect(page.get_by_text('No checklist progress yet')).to_have_count(0)
        # Undo with the keyboard: the counter must go back, not stay at 1.
        page.keyboard.press('Space')
        expect(first).not_to_be_checked()
        expect(counter).to_have_text('0/10 complete')
        expect(percent).to_have_text('0%')
        expect(page.get_by_text('No checklist progress yet')).to_be_visible()
        # A different item via Tab; the stored "false" for the first one is not counted.
        page.keyboard.press('Tab')
        page.keyboard.press('Space')
        expect(page.get_by_role('checkbox').nth(1)).to_be_checked()
        expect(counter).to_have_text('1/10 complete')
        wait_until(page, "localStorage.getItem('scamshield.checklist') !== null && JSON.parse(localStorage.getItem('scamshield.checklist'))['no-card-details'] === true")
        stored = page.evaluate("JSON.parse(localStorage.getItem('scamshield.checklist'))")
        assert stored == {'no-suspicious-links': False, 'no-card-details': True}
        page.reload()
        expect(counter).to_have_text('1/10 complete')
        expect(page.get_by_role('checkbox').nth(0)).not_to_be_checked()

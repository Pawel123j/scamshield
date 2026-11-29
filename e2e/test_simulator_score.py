"""Browser regression: the simulator's number is labelled as what it is.

It is a running total of correct answers (it keeps growing on repeated
scenarios), so it must not be called a best score.
Kept in its own file so parallel changes do not all edit the end of test_browser.py.
"""
from playwright.sync_api import expect

from browser_support import application, browser
from test_browser import REPO, SERVER, URL


def test_simulator_counts_correct_answers_under_an_accurate_label():
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        page = b.new_page(viewport={'width': 1280, 'height': 900})
        page.goto(url + '/scenario-simulator')
        label = page.get_by_text('Correct answers', exact=True)
        count = label.locator('xpath=following-sibling::p')
        expect(page.get_by_text('Best local score')).to_have_count(0)
        expect(count).to_have_text('0')
        # Scenario 1 is "Fake bank SMS" (dangerous): correct answer adds one.
        page.get_by_role('button', name='Dangerous', exact=True).click()
        expect(count).to_have_text('1')
        # Scenario 2 is "Delivery payment scam" (dangerous): a wrong answer adds nothing.
        page.get_by_role('button', name='Next scenario', exact=True).click()
        page.get_by_role('button', name='Safe', exact=True).click()
        expect(count).to_have_text('1')
        # Reload: the total is kept, and the same scenario answered again adds one more.
        page.reload()
        page.get_by_role('button', name='Dangerous', exact=True).click()
        expect(count).to_have_text('2')
        page.get_by_role('button', name='Reset score', exact=True).click()
        expect(count).to_have_text('0')

"""Browser regression: scenario simulator feedback.

Kept in its own file so parallel changes do not all edit the end of test_browser.py.
"""
from playwright.sync_api import expect

from browser_support import application, browser
from test_browser import REPO, SERVER, URL


def test_scenario_simulator_reports_different_feedback_for_two_choices():
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        for choice, feedback, score in [('Dangerous', 'Correct', '1'), ('Safe', 'Correct answer: Dangerous', '0')]:
            context = b.new_context(viewport={'width': 1280, 'height': 900})
            page = context.new_page()
            page.goto(url + '/scenario-simulator')
            expect(page.get_by_text('Scenario 1/', exact=False)).to_be_visible()
            button = page.get_by_role('button', name=choice, exact=True)
            button.focus()
            page.keyboard.press('Enter')
            status = page.get_by_role('status')
            # The feedback is announced and uses the same label as the buttons.
            expect(status).to_contain_text(feedback)
            expect(status).not_to_contain_text('dangerous')
            expect(button).to_have_attribute('aria-pressed', 'true')
            others = [o for o in ('Safe', 'Suspicious', 'Dangerous') if o != choice]
            for other in others:
                expect(page.get_by_role('button', name=other, exact=True)).to_have_attribute('aria-pressed', 'false')
            # The score is the large number in the page's side panel (the app sidebar is outside <main>),
            # located without its label so the test does not depend on the label wording.
            expect(page.locator('main aside p.text-3xl')).to_have_text(score)
            context.close()

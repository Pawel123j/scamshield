"""Browser regression: lesson focus.

Kept in its own file so parallel changes do not all edit the end of test_browser.py.
"""
from playwright.sync_api import expect

from browser_support import application, browser
from test_browser import REPO, SERVER, URL


def test_lesson_focus_moves_to_lesson_and_back_to_its_card():
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        for width in (390, 1280):
            page = b.new_page(viewport={'width': width, 'height': 844})
            page.goto(url + '/lessons')
            cards = page.locator('article')
            expect(cards).to_have_count(7)
            title = cards.nth(2).locator('h2').inner_text()
            open_button = cards.nth(2).get_by_role('button')
            open_button.focus()
            page.keyboard.press('Enter')
            heading = page.locator('main section > div h2', has_text=title)
            # Opening a lesson moves focus to its heading, which is on screen.
            expect(heading).to_be_focused()
            expect(heading).to_be_in_viewport(ratio=1)
            # Returning to the list puts focus back on the same lesson's card button.
            page.get_by_role('button', name='Wróć do listy lekcji', exact=True).click()
            expect(open_button).to_be_focused()
            expect(open_button).to_be_in_viewport(ratio=1)
            # After finishing the quiz, the way back lands on the now-completed card.
            open_button.focus()
            page.keyboard.press('Enter')
            for fieldset in page.locator('fieldset').all():
                fieldset.locator('input[type=radio]').first.check()
            page.get_by_role('button', name='Check answers', exact=True).click()
            expect(page.get_by_text('Lekcja została zapisana jako ukończona.', exact=False)).to_be_visible()
            page.get_by_role('button', name='Wróć do listy lekcji', exact=True).click()
            expect(open_button).to_be_focused()
            expect(open_button).to_have_text('Powtórz lekcję')
            expect(open_button).to_be_in_viewport(ratio=1)
            # A different lesson: focus follows the one that was opened.
            other = cards.nth(5).get_by_role('button')
            other.focus()
            page.keyboard.press('Enter')
            expect(page.locator('main section > div h2', has_text=cards.nth(5).locator('h2').inner_text())).to_be_focused()
            page.get_by_role('button', name='Wróć do listy lekcji', exact=True).focus()
            page.keyboard.press('Enter')
            expect(other).to_be_focused()
            page.close()

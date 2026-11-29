"""Browser regression: a keyboard user can see which checklist item has focus.

The checkbox is visually hidden (sr-only), so the visible card must show focus.
Kept in its own file so parallel changes do not all edit the end of test_browser.py.
"""
import re

from playwright.sync_api import expect

from browser_support import application, browser
from test_browser import REPO, SERVER, URL

# The focus ring is a 4 px spread box-shadow on the card. The card's style
# follows :has(:focus-visible), which Chromium applies on the next frame, so
# every check uses an auto-retrying assertion instead of reading the style once.
RING = re.compile(r'0px 0px 0px 4px')


def card(box):
    return box.locator('xpath=ancestor::label[1]')


def test_checklist_item_shows_keyboard_focus():
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        # Reduced motion turns the card transition off, so the ring is checked in
        # its final state, not mid-animation.
        page = b.new_page(viewport={'width': 1280, 'height': 900}, reduced_motion='reduce')
        page.goto(url + '/checklist')
        boxes = page.get_by_role('checkbox')
        expect(boxes).to_have_count(10)
        first, second, third = boxes.nth(0), boxes.nth(1), boxes.nth(2)
        expect(card(first)).not_to_have_css('box-shadow', RING)

        # Reach the first item with Tab from the control before it, as a keyboard user would.
        page.get_by_role('button', name='Reset checklist').focus()
        page.keyboard.press('Tab')
        expect(first).to_be_focused()
        expect(card(first)).to_have_css('box-shadow', RING)

        # Focus moves on: the ring moves from the first card to the second.
        page.keyboard.press('Tab')
        expect(second).to_be_focused()
        expect(card(first)).not_to_have_css('box-shadow', RING)
        expect(card(second)).to_have_css('box-shadow', RING)

        # Checking with Space keeps the focus indicator.
        page.keyboard.press('Space')
        expect(second).to_be_checked()
        expect(card(second)).to_have_css('box-shadow', RING)

        # A mouse click is not keyboard focus, so no ring (focus-visible, not focus).
        card(third).click()
        expect(third).to_be_checked()
        expect(third).to_be_focused()
        expect(card(third)).not_to_have_css('box-shadow', RING)

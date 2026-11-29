"""Browser regression: a keyboard user can see which checklist item has focus.

The checkbox is visually hidden (sr-only), so the visible card must show focus.
Kept in its own file so parallel changes do not all edit the end of test_browser.py.
"""
from playwright.sync_api import expect

from browser_support import application, browser
from test_browser import REPO, SERVER, URL

# The card's box-shadow: the focus ring is a 4 px spread shadow.
CARD_SHADOW = "(el) => getComputedStyle(el.closest('label')).boxShadow"
RING = '0px 0px 0px 4px'


def has_ring(box):
    return RING in box.evaluate(CARD_SHADOW)


def test_checklist_item_shows_keyboard_focus():
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        # Reduced motion turns the card transition off, so the ring is measured at
        # its final state instead of mid-animation.
        page = b.new_page(viewport={'width': 1280, 'height': 900}, reduced_motion='reduce')
        page.goto(url + '/checklist')
        boxes = page.get_by_role('checkbox')
        expect(boxes).to_have_count(10)
        first, second = boxes.nth(0), boxes.nth(1)
        assert not has_ring(first) and not has_ring(second)

        # Reach the first item with Tab from the control before it, as a keyboard user would.
        page.get_by_role('button', name='Reset checklist').focus()
        page.keyboard.press('Tab')
        expect(first).to_be_focused()
        assert has_ring(first)

        # Focus moves on: the first card returns to its idle look, the second shows focus.
        page.keyboard.press('Tab')
        expect(second).to_be_focused()
        assert not has_ring(first)
        assert has_ring(second)

        # Checking with Space does not remove the focus indicator.
        page.keyboard.press('Space')
        expect(second).to_be_checked()
        expect(second).to_be_focused()
        assert has_ring(second)

        # A mouse click is not keyboard focus: no ring (focus-visible, not focus).
        page.mouse.click(5, 5)
        boxes.nth(2).locator('xpath=..').click()
        expect(boxes.nth(2)).to_be_checked()
        assert not has_ring(boxes.nth(2))

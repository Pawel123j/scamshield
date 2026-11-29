"""Browser regression: incident report recommendations.

Kept in its own file so parallel changes do not all edit the end of test_browser.py.
"""
from playwright.sync_api import expect

from browser_support import application, browser
from test_browser import REPO, SERVER, URL


def test_report_recommendation_follows_selected_incident_type():
    with application('scamshield', SERVER, REPO, URL) as url, browser() as b:
        page = b.new_page(viewport={'width': 1280, 'height': 900})
        page.goto(url + '/report')
        summary = page.locator('pre')
        general = 'Recommended next step: contact the relevant organization through official details and ask a trusted person for help.'
        page.get_by_label('Incident type').select_option('Shared card details')
        expect(summary).to_contain_text('- Contact the bank immediately.')
        expect(summary).to_contain_text('- Block the card.')
        expect(summary).to_contain_text(general)
        # One field changed: the card-specific step disappears, the BLIK one appears.
        page.get_by_label('Incident type').select_option('Shared BLIK code')
        expect(summary).to_contain_text('- Check account history.')
        expect(summary).not_to_contain_text('- Block the card.')
        page.get_by_label('Incident type').select_option('Investment scam')
        expect(summary).not_to_contain_text('Recommended steps for this incident type:')
        expect(summary).to_contain_text(general)

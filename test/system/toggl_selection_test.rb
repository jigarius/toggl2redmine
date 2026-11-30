# frozen_string_literal: true

require_relative '../application_system_test_case'

# Selecting and importing entries on the Toggl page.
class TogglSelectionTest < T2r::SystemTestCase
  DAY = '2012-11-03'

  COMMENT_WRITING = 'Writing tests'

  setup do
    save_toggl_api_token(users(:jsmith), '0123456789abcdef0123456789abcdef')

    use_toggl_service(
      TogglFakeService.new(
        workspaces: [TogglFakeService.workspace],
        time_entries: [
          TogglFakeService.time_entry(
            id: 301,
            description: "##{issues(:alpha_001).id} #{COMMENT_WRITING}",
            start: "#{DAY} 09:00",
            minutes: 30
          )
        ]
      )
    )

    log_user('jsmith', 'jsmith')
    visit "/toggl2redmine##{DAY}"
    assert_selector :xpath, toggl_row_xpath(COMMENT_WRITING)
  end

  test 'invalid hours prevent the import' do
    select_for_import(COMMENT_WRITING)
    toggl_hours_field(COMMENT_WRITING).set('abc')

    hours_valid = page.evaluate_script(<<~JS)
      document.evaluate(
        "#{toggl_row_xpath(COMMENT_WRITING)}//input[@data-property='hours']",
        document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null
      ).singleNodeValue.validity.valid
    JS
    assert_not hours_valid, 'Expected "abc" to be rejected as hours'

    # The browser refuses to submit the form, so nothing is imported.
    assert_no_difference('TimeEntry.count') do
      click_button 'Import to Redmine'
      assert_no_selector :xpath, "#{toggl_row_xpath(COMMENT_WRITING)}[contains(@class, 't2r-success')]", wait: 2
    end
  end
end

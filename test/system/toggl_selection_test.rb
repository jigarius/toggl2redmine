# frozen_string_literal: true

require_relative '../application_system_test_case'

# Selecting, editing and importing entries on the Toggl page.
class TogglSelectionTest < T2r::SystemTestCase
  DAY = '2012-11-03'

  COMMENT_WRITING = 'Writing tests'
  COMMENT_REVIEWING = 'Reviewing code'
  COMMENT_CLOSED = 'Working on closed project'
  COMMENT_RUNNING = 'Timer still running'
  COMMENT_IMPORTED = 'Imported earlier'

  setup do
    @jsmith = users(:jsmith)
    save_toggl_api_token(@jsmith, '0123456789abcdef0123456789abcdef')

    open_issue = issues(:alpha_001).id
    use_toggl_service(
      TogglFakeService.new(
        workspaces: [TogglFakeService.workspace],
        time_entries: [
          toggl_entry(301, "##{open_issue} #{COMMENT_WRITING}", '09:00', 30),
          toggl_entry(302, "##{open_issue} #{COMMENT_REVIEWING}", '10:00', 45),
          toggl_entry(303, "##{issues(:charlie_001).id} #{COMMENT_CLOSED}", '11:00', 20),
          toggl_entry(304, "##{open_issue} #{COMMENT_RUNNING}", '12:00', nil),
          # Already imported: the fixtures map Toggl entry 1001 to a time entry.
          toggl_entry(1001, "##{open_issue} #{COMMENT_IMPORTED}", '13:00', 15)
        ]
      )
    )

    log_user('jsmith', 'jsmith')
    visit "/toggl2redmine##{DAY}"
    assert_selector :xpath, toggl_row_xpath(COMMENT_WRITING)
  end

  test 'check all selects importable entries and the total follows the selection' do
    assert_total('00:00')

    # Importing without a selection asks for one.
    accept_confirm { click_button 'Import to Redmine' }
    assert_selector '.flash.error', text: 'Please select the entries that you want to import to Redmine and try again.'

    find('#toggl-report input.check-all').check
    assert toggl_checkbox(COMMENT_WRITING).checked?
    assert toggl_checkbox(COMMENT_REVIEWING).checked?
    assert_not toggl_checkbox(COMMENT_CLOSED).checked?
    assert_total('01:15')

    toggl_checkbox(COMMENT_REVIEWING).uncheck
    assert_total('00:30')
  end

  test 'changes to an entry before importing it are saved in Redmine' do
    select_for_import(COMMENT_WRITING, activity: 'Other')
    # Rows are found by their original comment, even after editing it.
    within(:xpath, toggl_row_xpath(COMMENT_WRITING)) do
      find('input[data-property=comments]').set('Writing more tests')
    end
    toggl_hours_field(COMMENT_WRITING).set('00:40')
    assert_total('00:40')

    accept_confirm { click_button 'Import to Redmine' }
    assert_toggl_row(COMMENT_WRITING, status: :success, label: 'Imported')

    time_entry = TimeEntry.find_by!(user: @jsmith, comments: 'Writing more tests')
    assert_equal 0.67, time_entry.hours.to_f.round(2)
    assert_equal 'Other', time_entry.activity.name
    assert_equal [301], TogglMapping.where(time_entry: time_entry).pluck(:toggl_id)
  end

  test 'running and already imported entries cannot be selected' do
    assert_toggl_row(COMMENT_RUNNING, status: :running, label: 'Running')
    assert toggl_checkbox(COMMENT_RUNNING).disabled?

    assert_toggl_row(COMMENT_IMPORTED, status: :success, label: 'Imported')
    assert toggl_checkbox(COMMENT_IMPORTED).disabled?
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

  private

  # A time entry on DAY, starting at the given time (UTC); nil minutes for a
  # running timer.
  def toggl_entry(id, description, time, minutes)
    TogglFakeService.time_entry(id: id, description: description, start: "#{DAY} #{time}", minutes: minutes)
  end

  # Asserts the "Time to be imported" total of the Toggl report.
  def assert_total(hours)
    assert_selector '#toggl-report tfoot [data-property=total-hours]', text: hours
  end
end

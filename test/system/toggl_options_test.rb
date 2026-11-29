# frozen_string_literal: true

require_relative '../application_system_test_case'

# The options at the top of the Toggl page, and Toggl errors.
class TogglOptionsTest < T2r::SystemTestCase
  DAY = '2012-11-03'
  NEXT_DAY = '2012-11-04'

  COMMENT_WORK = 'Working in the work workspace'
  COMMENT_HOBBY = 'Working in the hobby workspace'
  COMMENT_NEXT_DAY = 'Working on the next day'

  setup do
    save_toggl_api_token(users(:jsmith), '0123456789abcdef0123456789abcdef')
    log_user('jsmith', 'jsmith')
  end

  test 'changing the date loads the entries for that date' do
    use_sample_toggl_service
    visit "/toggl2redmine##{DAY}"
    assert_selector :xpath, toggl_row_xpath(COMMENT_WORK)

    find('#date').set(Date.parse(NEXT_DAY))
    find('#btn-apply-filters').click

    assert_selector :xpath, toggl_row_xpath(COMMENT_NEXT_DAY)
    assert_no_selector :xpath, toggl_row_xpath(COMMENT_WORK)
    assert_equal "##{NEXT_DAY}", page.evaluate_script('window.location.hash')
  end

  test 'choosing a workspace shows only its entries' do
    use_sample_toggl_service
    visit "/toggl2redmine##{DAY}"
    assert_selector :xpath, toggl_row_xpath(COMMENT_WORK)
    assert_selector :xpath, toggl_row_xpath(COMMENT_HOBBY)

    find('#advanced-options legend').click
    select 'Hobby', from: 'toggl-workspace-id'
    find('#btn-apply-filters').click

    assert_no_selector :xpath, toggl_row_xpath(COMMENT_WORK)
    assert_selector :xpath, toggl_row_xpath(COMMENT_HOBBY)
  end

  test 'the default activity is preselected for every entry' do
    use_sample_toggl_service
    visit "/toggl2redmine##{DAY}"
    assert_selector :xpath, toggl_row_xpath(COMMENT_WORK)

    select 'Other', from: 'default-activity-id'
    find('#btn-apply-filters').click

    [COMMENT_WORK, COMMENT_HOBBY].each do |comment|
      within(:xpath, toggl_row_xpath(comment)) do
        assert_selector('select[data-property=activity_id] option:checked', text: 'Other')
      end
    end
  end

  test 'applied options are remembered and reset discards unapplied changes' do
    use_sample_toggl_service
    visit "/toggl2redmine##{DAY}"
    assert_selector :xpath, toggl_row_xpath(COMMENT_WORK)

    select 'Other', from: 'default-activity-id'
    find('#advanced-options legend').click
    select 'Round up', from: 'rounding-method'
    fill_in 'rounding-value', with: '15'
    find('#btn-apply-filters').click
    assert_selector :xpath, toggl_row_xpath(COMMENT_WORK)

    # Applied options survive a reload.
    page.refresh
    find('#advanced-options legend').click
    assert_select 'default-activity-id', selected: 'Other'
    assert_select 'rounding-method', selected: 'Round up'
    assert_field 'rounding-value', with: '15'

    # Reset discards changes that weren't applied.
    select 'Round down', from: 'rounding-method'
    find('#btn-reset-filters').click
    assert_select 'rounding-method', selected: 'Round up'
    assert_field 'rounding-value', with: '15'
  end

  test 'Toggl errors are shown on the page' do
    use_toggl_service(TogglFakeService.with_error(code: '403', body: 'Incorrect username and/or password'))
    visit "/toggl2redmine##{DAY}"

    assert_selector '.flash.error', text: 'Incorrect username and/or password'
  end

  private

  def use_sample_toggl_service
    open_issue = issues(:alpha_001).id

    use_toggl_service(
      TogglFakeService.new(
        workspaces: [
          TogglFakeService.workspace(id: 9001, name: 'Work'),
          TogglFakeService.workspace(id: 9002, name: 'Hobby')
        ],
        time_entries: [
          TogglFakeService.time_entry(id: 401, description: "##{open_issue} #{COMMENT_WORK}", start: "#{DAY} 09:00",
                                      minutes: 30, workspace_id: 9001),
          TogglFakeService.time_entry(id: 402, description: "##{open_issue} #{COMMENT_HOBBY}", start: "#{DAY} 10:00",
                                      minutes: 45, workspace_id: 9002),
          TogglFakeService.time_entry(id: 403, description: "##{open_issue} #{COMMENT_NEXT_DAY}",
                                      start: "#{NEXT_DAY} 09:00", minutes: 20, workspace_id: 9001)
        ]
      )
    )
  end
end

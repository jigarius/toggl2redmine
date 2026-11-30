# frozen_string_literal: true

require_relative '../application_system_test_case'

# The options at the top of the Toggl page.
class TogglOptionsTest < T2r::SystemTestCase
  DAY = '2012-11-03'

  COMMENT_WORK = 'Working in the work workspace'
  COMMENT_HOBBY = 'Working in the hobby workspace'

  setup do
    save_toggl_api_token(users(:jsmith), '0123456789abcdef0123456789abcdef')

    open_issue = issues(:alpha_001).id
    use_toggl_service(
      TogglFakeService.new(
        workspaces: [
          TogglFakeService.workspace(id: 9001, name: 'Work'),
          TogglFakeService.workspace(id: 9002, name: 'Hobby')
        ],
        time_entries: [
          TogglFakeService.time_entry(id: 401, description: "##{open_issue} #{COMMENT_WORK}",
                                      start: "#{DAY} 09:00", minutes: 30, workspace_id: 9001),
          TogglFakeService.time_entry(id: 402, description: "##{open_issue} #{COMMENT_HOBBY}",
                                      start: "#{DAY} 10:00", minutes: 45, workspace_id: 9002)
        ]
      )
    )

    log_user('jsmith', 'jsmith')
    visit "/toggl2redmine##{DAY}"
    assert_selector :xpath, toggl_row_xpath(COMMENT_WORK)
  end

  test 'all workspaces are shown until one is chosen' do
    # Applying without choosing a workspace keeps showing all of them.
    find('#btn-apply-filters').click
    assert_selector :xpath, toggl_row_xpath(COMMENT_WORK)
    assert_selector :xpath, toggl_row_xpath(COMMENT_HOBBY)
  end

  test 'choosing a workspace shows only its entries' do
    find('#advanced-options legend').click
    select 'Hobby', from: 'toggl-workspace-id'
    find('#btn-apply-filters').click

    assert_no_selector :xpath, toggl_row_xpath(COMMENT_WORK)
    assert_selector :xpath, toggl_row_xpath(COMMENT_HOBBY)
  end
end

# frozen_string_literal: true

require_relative '../application_system_test_case'

# jsmith's workflow, from saving a Toggl API token to importing a day.
#
# Toggl is replaced with a TogglFakeService. The time entries mirror the
# development seed data (.docker/redmine/seeds.rb). For jsmith:
#
# - Project alpha: Can log time.
# - Project bravo: Member, but his role cannot log time.
# - Project charlie: Closed.
# - Project delta: Not a member, so he can't see its issues.
class TogglImportTest < T2r::SystemTestCase
  TOKEN = '0123456789abcdef0123456789abcdef'
  DAY = '2012-11-03'

  setup do
    @jsmith = users(:jsmith)
  end

  test 'jsmith is asked for a Toggl API token and can save it' do
    use_toggl_service(TogglFakeService.new(workspaces: [TogglFakeService.workspace]))
    log_user('jsmith', 'jsmith')

    visit '/toggl2redmine'
    assert_current_path '/my/account'
    assert_text 'To use Toggl 2 Redmine, please add a Toggl API Token to your account.'

    fill_in 'Toggl API Token', with: TOKEN
    click_button 'Save'
    assert_text 'Account was successfully updated.'

    visit '/toggl2redmine'
    assert_current_path '/toggl2redmine'
    assert_selector 'h3', text: 'Time logged on Toggl'
  end

  test 'jsmith imports his Toggl time entries for a day' do
    save_toggl_api_token(@jsmith, TOKEN)
    use_toggl_service(sample_toggl_service)
    redmine_entries_before = TimeEntry.where(user: @jsmith, spent_on: DAY).count

    log_user('jsmith', 'jsmith')
    visit "/toggl2redmine##{DAY}"

    # Icons come from Redmine's SVG icon sprite.
    assert_icon('#btn-apply-filters', 'checked')
    assert_icon('#btn-reset-filters', 'reload')
    assert_icon('#btn-help', 'help')
    assert_icon('#toggl-report th.hours', 'help')

    # Time already logged on Redmine for the day.
    within('#redmine-report') do
      assert_selector 'tr.time-entry', count: redmine_entries_before
    end

    # Entries that can't be imported are marked as such, and entries from
    # other days are not shown at all.
    assert_toggl_row('Working on closed project', status: :error, label: 'Invalid')
    # jsmith can't see issues in projects he is not a member of.
    assert_toggl_row('Working on unauthorized project', status: :error, label: 'Invalid')
    # His role in bravo can't log time.
    assert_toggl_row('Working without permission to log time', status: :error, label: 'Invalid')
    # Without an issue ID ("Lunch break"), the plugin leaves the comment empty.
    assert_toggl_row('', status: :error, label: 'Invalid')
    assert_no_selector(:xpath, toggl_row_xpath('Worked on another day, but not today (ignored)'))

    # The two "task 1" entries are combined into a single row of 1 hour.
    within(:xpath, toggl_row_xpath('Working on open project - task 1')) do
      assert_equal '01:00', find('input[data-property=hours]').value
    end

    [
      'Working on open project - task 1',
      'Working on open project - task 2',
      'Working on open project - task 3'
    ].each { |comment| select_for_import(comment) }

    accept_confirm { click_button 'Import to Redmine' }

    # Imported.
    assert_toggl_row('Working on open project - task 1', status: :success, label: 'Imported')
    assert_toggl_row('Working on open project - task 2', status: :success, label: 'Imported')
    assert_toggl_row('Working on open project - task 3', status: :success, label: 'Imported')

    # The imported entries now appear under "Time logged on Redmine".
    within('#redmine-report') do
      assert_selector 'tr.time-entry', count: redmine_entries_before + 3
      assert_text 'Working on open project - task 3'
    end

    # Saved in the database, with both "task 1" entries mapped to one entry.
    task1 = TimeEntry.find_by!(user: @jsmith, comments: 'Working on open project - task 1')
    assert_equal 1.0, task1.hours.to_f
    assert_equal [101, 102], TogglMapping.where(time_entry: task1).pluck(:toggl_id).sort
    assert_equal 150 / 60.0, TimeEntry.find_by!(comments: 'Working on open project - task 3').hours.to_f
  end

  private

  def sample_toggl_service
    open_issue = issues(:alpha_001).id

    TogglFakeService.new(
      workspaces: [TogglFakeService.workspace],
      time_entries: [
        toggl_entry(101, "##{open_issue} Working on open project - task 1", '09:00', 25),
        toggl_entry(102, "##{open_issue} Working on open project - task 1", '09:30', 35),
        toggl_entry(103, "##{open_issue} Working on open project - task 2", '10:10', 45),
        toggl_entry(104, "##{open_issue} Working on open project - task 3", '11:00', 150),
        toggl_entry(105, "##{issues(:bravo_001).id} Working without permission to log time", '13:35', 45),
        toggl_entry(106, "##{issues(:charlie_001).id} Working on closed project", '14:25', 20),
        toggl_entry(107, "##{issues(:delta_001).id} Working on unauthorized project", '14:50', 15),
        toggl_entry(108, 'Lunch break', '15:10', 30),
        TogglFakeService.time_entry(
          id: 109,
          description: "##{issues(:alpha_002).id} Worked on another day, but not today (ignored)",
          start: '2012-11-04 09:00',
          minutes: 40
        )
      ]
    )
  end

  # A time entry on DAY, starting at the given time (UTC).
  def toggl_entry(id, description, time, minutes)
    TogglFakeService.time_entry(id: id, description: description, start: "#{DAY} #{time}", minutes: minutes)
  end
end

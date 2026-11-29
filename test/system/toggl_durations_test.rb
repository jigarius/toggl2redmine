# frozen_string_literal: true

require_relative '../application_system_test_case'

# Durations on the Toggl page: rounding (Advanced options) and changing the
# hours of an entry with the keyboard.
class TogglDurationsTest < T2r::SystemTestCase
  DAY = '2012-11-03'

  # 1:26 and 1:24 round differently to the nearest 10 minutes.
  LONGER = 'Working for 1 hour 26 minutes'
  SHORTER = 'Working for 1 hour 24 minutes'

  setup do
    save_toggl_api_token(users(:jsmith), '0123456789abcdef0123456789abcdef')

    issue = issues(:alpha_001).id
    use_toggl_service(
      TogglFakeService.new(
        workspaces: [TogglFakeService.workspace],
        time_entries: [
          TogglFakeService.time_entry(id: 201, description: "##{issue} #{LONGER}", start: "#{DAY} 09:00", minutes: 86),
          TogglFakeService.time_entry(id: 202, description: "##{issue} #{SHORTER}", start: "#{DAY} 11:00", minutes: 84)
        ]
      )
    )

    log_user('jsmith', 'jsmith')
    visit "/toggl2redmine##{DAY}"
  end

  test 'durations are rounded as chosen in the advanced options' do
    # By default, durations are not rounded.
    assert_toggl_hours(LONGER, '01:26')
    assert_toggl_hours(SHORTER, '01:24')

    find('#advanced-options legend').click
    fill_in 'rounding-value', with: '10'

    apply_rounding('Round up')
    assert_toggl_hours(LONGER, '01:30')
    assert_toggl_hours(SHORTER, '01:30')

    apply_rounding('Round down')
    assert_toggl_hours(LONGER, '01:20')
    assert_toggl_hours(SHORTER, '01:20')

    apply_rounding('Round off')
    assert_toggl_hours(LONGER, '01:30')
    assert_toggl_hours(SHORTER, '01:20')

    apply_rounding("Don't round")
    assert_toggl_hours(LONGER, '01:26')
    assert_toggl_hours(SHORTER, '01:24')
  end

  test 'the up and down keys change the hours of an entry' do
    find(:xpath, "#{toggl_row_xpath(LONGER)}//input[contains(@class, 'cb-import')]").check
    hours = toggl_hours_field(LONGER)
    assert_toggl_hours(LONGER, '01:26')

    # Up and down: to the next multiple of 5 minutes.
    hours.send_keys(:up)
    assert_toggl_hours(LONGER, '01:30')
    hours.send_keys(:up)
    assert_toggl_hours(LONGER, '01:35')
    hours.send_keys(:down)
    assert_toggl_hours(LONGER, '01:30')
    hours.send_keys(:down)
    assert_toggl_hours(LONGER, '01:25')

    # Shift + up and shift + down: to the next multiple of 15 minutes.
    hours.send_keys(%i[shift up])
    assert_toggl_hours(LONGER, '01:30')
    hours.send_keys(%i[shift up])
    assert_toggl_hours(LONGER, '01:45')
    hours.send_keys(%i[shift down])
    assert_toggl_hours(LONGER, '01:30')
    hours.send_keys(%i[shift down])
    assert_toggl_hours(LONGER, '01:15')
  end

  private

  def apply_rounding(method)
    select method, from: 'rounding-method'
    find('#btn-apply-filters').click
  end
end

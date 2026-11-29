# frozen_string_literal: true

require_relative '../application_system_test_case'

# Durations on the Toggl page: rounding (Advanced options) and changing the
# hours of an entry with the keyboard.
class TogglDurationsTest < T2r::SystemTestCase
  DAY = '2012-11-03'

  # 1:26 and 1:24 round differently to the nearest 10 minutes.
  COMMENT_LONGER = 'Working for 1 hour 26 minutes'
  COMMENT_SHORTER = 'Working for 1 hour 24 minutes'

  setup do
    save_toggl_api_token(users(:jsmith), '0123456789abcdef0123456789abcdef')

    issue = issues(:alpha_001).id
    use_toggl_service(
      TogglFakeService.new(
        workspaces: [TogglFakeService.workspace],
        time_entries: [
          TogglFakeService.time_entry(
            id: 201, description: "##{issue} #{COMMENT_LONGER}", start: "#{DAY} 09:00", minutes: 86
          ),
          TogglFakeService.time_entry(
            id: 202, description: "##{issue} #{COMMENT_SHORTER}", start: "#{DAY} 11:00", minutes: 84
          )
        ]
      )
    )

    log_user('jsmith', 'jsmith')
    visit "/toggl2redmine##{DAY}"
  end

  test 'durations are rounded as chosen in the advanced options' do
    # By default, durations are not rounded.
    assert_toggl_hours(COMMENT_LONGER, '01:26')
    assert_toggl_hours(COMMENT_SHORTER, '01:24')

    find('#advanced-options legend').click
    select 'Round up', from: 'rounding-method'
    fill_in 'rounding-value', with: '10'

    apply_rounding('Round up')
    assert_toggl_hours(COMMENT_LONGER, '01:30')
    assert_toggl_hours(COMMENT_SHORTER, '01:30')

    apply_rounding('Round down')
    assert_toggl_hours(COMMENT_LONGER, '01:20')
    assert_toggl_hours(COMMENT_SHORTER, '01:20')

    apply_rounding('Round off')
    assert_toggl_hours(COMMENT_LONGER, '01:30')
    assert_toggl_hours(COMMENT_SHORTER, '01:20')

    apply_rounding("Don't round")
    assert_toggl_hours(COMMENT_LONGER, '01:26')
    assert_toggl_hours(COMMENT_SHORTER, '01:24')
  end

  test 'the rounding value is only shown when a rounding method is chosen' do
    find('#advanced-options legend').click

    # Don't round (the default): there's nothing to round to.
    assert_select 'rounding-method', selected: "Don't round"
    assert_no_selector '#rounding-value'
    assert_no_selector '.rounding-text'

    select 'Round up', from: 'rounding-method'
    assert_selector '#rounding-value'
    assert_selector '.rounding-text', text: '·'

    select "Don't round", from: 'rounding-method'
    assert_no_selector '#rounding-value'
    assert_no_selector '.rounding-text'

    # A remembered rounding method shows the value after a reload.
    select 'Round up', from: 'rounding-method'
    fill_in 'rounding-value', with: '10'
    find('#btn-apply-filters').click
    assert_toggl_hours(COMMENT_LONGER, '01:30')
    page.refresh
    find('#advanced-options legend').click
    assert_field 'rounding-value', with: '10'
  end

  test 'the up and down keys change the hours of an entry' do
    find(:xpath, "#{toggl_row_xpath(COMMENT_LONGER)}//input[contains(@class, 'cb-import')]").check
    hours = toggl_hours_field(COMMENT_LONGER)
    assert_toggl_hours(COMMENT_LONGER, '01:26')

    # Up and down: to the next multiple of 5 minutes.
    hours.send_keys(:up)
    assert_toggl_hours(COMMENT_LONGER, '01:30')
    hours.send_keys(:up)
    assert_toggl_hours(COMMENT_LONGER, '01:35')
    hours.send_keys(:down)
    assert_toggl_hours(COMMENT_LONGER, '01:30')
    hours.send_keys(:down)
    assert_toggl_hours(COMMENT_LONGER, '01:25')

    # Shift + up and shift + down: to the next multiple of 15 minutes.
    hours.send_keys(%i[shift up])
    assert_toggl_hours(COMMENT_LONGER, '01:30')
    hours.send_keys(%i[shift up])
    assert_toggl_hours(COMMENT_LONGER, '01:45')
    hours.send_keys(%i[shift down])
    assert_toggl_hours(COMMENT_LONGER, '01:30')
    hours.send_keys(%i[shift down])
    assert_toggl_hours(COMMENT_LONGER, '01:15')
  end

  private

  def apply_rounding(method)
    select method, from: 'rounding-method'
    find('#btn-apply-filters').click
  end
end

# frozen_string_literal: true

require_relative '../test_helper'

class TogglFakeServiceTest < T2r::TestCase
  test '.load_workspaces returns the given workspaces' do
    fake = TogglFakeService.new(
      workspaces: [
        TogglFakeService.workspace(id: 1, name: 'Toggl2Redmine'),
        TogglFakeService.workspace(id: 2, name: 'Personal')
      ]
    )

    expected = [
      TogglWorkspace.new(id: 1, name: 'Toggl2Redmine'),
      TogglWorkspace.new(id: 2, name: 'Personal')
    ]
    assert_equal(expected, fake.load_workspaces)
  end

  test '.load_time_entries returns entries parsed by TogglService' do
    fake = TogglFakeService.new(
      time_entries: [
        TogglFakeService.time_entry(
          id: 101,
          description: '#123 Working on open project',
          start: '2012-11-03 09:00',
          minutes: 25
        )
      ]
    )

    entries = fake.load_time_entries(
      start_date: Time.zone.parse('2012-11-03 00:00'),
      end_date: Time.zone.parse('2012-11-03 23:59')
    )

    assert_equal(1, entries.length)
    entry = entries.first
    assert_equal(101, entry.id)
    assert_equal(TogglFakeService::DEFAULT_WORKSPACE_ID, entry.wid)
    assert_equal(123, entry.issue_id)
    assert_equal('Working on open project', entry.comments)
    assert_equal(25 * 60, entry.duration)
    assert_not(entry.running?)
  end

  test '.load_time_entries only returns entries starting in the date range' do
    fake = TogglFakeService.new(
      time_entries: [
        TogglFakeService.time_entry(id: 101, description: 'Yesterday', start: '2012-11-02 09:00', minutes: 10),
        TogglFakeService.time_entry(id: 102, description: 'Today', start: '2012-11-03 09:00', minutes: 10),
        TogglFakeService.time_entry(id: 103, description: 'Tomorrow', start: '2012-11-04 09:00', minutes: 10)
      ]
    )

    entries = fake.load_time_entries(
      start_date: Time.zone.parse('2012-11-03 00:00'),
      end_date: Time.zone.parse('2012-11-03 23:59')
    )

    assert_equal([102], entries.map(&:id))
  end

  test '.load_time_entries filters by workspace like TogglService' do
    fake = TogglFakeService.new(
      time_entries: [
        TogglFakeService.time_entry(id: 101, description: 'Work', start: '2012-11-03 09:00', minutes: 10,
                                    workspace_id: 1),
        TogglFakeService.time_entry(id: 102, description: 'Hobby', start: '2012-11-03 10:00', minutes: 10,
                                    workspace_id: 2)
      ]
    )

    entries = fake.load_time_entries(
      start_date: Time.zone.parse('2012-11-03 00:00'),
      end_date: Time.zone.parse('2012-11-03 23:59'),
      workspace_id: 2
    )

    assert_equal([102], entries.map(&:id))
  end

  test '.time_entry without minutes is a running timer' do
    fake = TogglFakeService.new(
      time_entries: [
        TogglFakeService.time_entry(id: 101, description: 'Still going', start: '2012-11-03 09:00', minutes: nil)
      ]
    )

    entries = fake.load_time_entries(
      start_date: Time.zone.parse('2012-11-03 00:00'),
      end_date: Time.zone.parse('2012-11-03 23:59')
    )

    assert(entries.first.running?)
  end

  test '.with_error raises errors like TogglApiService does' do
    fake = TogglFakeService.with_error(code: '403', body: 'Incorrect username and/or password')

    error = assert_raises(TogglService::Error) { fake.load_workspaces }
    assert_equal('403', error.response.code)
    assert_equal('Incorrect username and/or password', error.response.body)

    assert_raises(TogglService::Error) do
      fake.load_time_entries(start_date: Time.zone.now, end_date: Time.zone.now)
    end
  end
end

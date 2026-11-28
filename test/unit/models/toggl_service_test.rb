# frozen_string_literal: true

require_relative '../../test_helper'

class TogglServiceTest < T2r::TestCase
  test '.load_time_entries requires a subclass to fetch time entries' do
    error = assert_raises(NotImplementedError) do
      TogglService.new.load_time_entries(start_date: Time.zone.now, end_date: Time.zone.now)
    end

    assert_match(/must implement #fetch_time_entries/, error.message)
  end

  test '.load_workspaces requires a subclass to fetch workspaces' do
    error = assert_raises(NotImplementedError) { TogglService.new.load_workspaces }

    assert_match(/must implement #fetch_workspaces/, error.message)
  end
end

# frozen_string_literal: true

# A TogglService that never talks to Toggl.
#
# Only the HTTP request is replaced: the fake answers with data shaped like
# Toggl Track API v9 responses, and the real TogglService turns it into
# TogglWorkspace and TogglTimeEntry objects, exactly as in production.
#
# Example:
#
#   fake = FakeTogglService.new(
#     workspaces: [
#       FakeTogglService.workspace(id: 9001, name: 'Toggl2Redmine')
#     ],
#     time_entries: [
#       FakeTogglService.time_entry(
#         id: 101,
#         description: "##{issue.id} Working on open project",
#         start: '2012-11-03 09:00',
#         minutes: 25
#       )
#     ]
#   )
class FakeTogglService < TogglService
  DEFAULT_WORKSPACE_ID = 9001

  # Builds a workspace, as returned by GET /api/v9/workspaces.
  def self.workspace(id: DEFAULT_WORKSPACE_ID, name: 'Toggl2Redmine')
    { 'id' => id, 'name' => name }
  end

  # Builds a time entry, as returned by GET /api/v9/me/time_entries.
  #
  # - description: As typed in Toggl, e.g. "#123 Working on open project".
  # - start: A time, or a string like "2012-11-03 09:00" (UTC).
  # - minutes: The duration, or nil for a timer that is still running.
  def self.time_entry(id:, description:, start:, minutes:, workspace_id: DEFAULT_WORKSPACE_ID)
    start = Time.zone.parse(start) if start.is_a?(String)

    {
      'id' => id,
      'wid' => workspace_id,
      'workspace_id' => workspace_id,
      'description' => description,
      'start' => start.utc.iso8601,
      # Toggl reports running timers with a negative duration.
      'duration' => minutes ? minutes * 60 : -1,
      'at' => start.utc.iso8601
    }
  end

  def initialize(workspaces: [], time_entries: [])
    super('fake-toggl-api-token')

    @workspaces = workspaces
    @time_entries = time_entries
  end

  private

  # Answers the requests that TogglService makes, instead of calling Toggl.
  def get(path, data = nil)
    response =
      case path
      when '/api/v9/workspaces'
        @workspaces
      when '/api/v9/me/time_entries'
        time_entries_starting_between(data[:start_date], data[:end_date])
      else
        raise ArgumentError, "FakeTogglService cannot answer GET #{path}"
      end

    # Round-trip through JSON, so callers get a fresh copy with string keys,
    # just like a parsed Toggl response.
    JSON.parse(response.to_json)
  end

  # Like Toggl, only returns entries that start within the given range.
  def time_entries_starting_between(start_date, end_date)
    range = Time.zone.parse(start_date)..Time.zone.parse(end_date)

    @time_entries.select { |entry| range.cover?(Time.zone.parse(entry['start'])) }
  end
end

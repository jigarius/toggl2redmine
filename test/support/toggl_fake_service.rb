# frozen_string_literal: true

# A TogglService that never talks to Toggl, for tests.
#
# It returns the data given by the test, shaped like Toggl Track API v9
# responses. TogglService then turns it into TogglWorkspace and
# TogglTimeEntry objects, exactly as it does with data from Toggl.
#
# Example:
#
#   fake = TogglFakeService.new(
#     workspaces: [
#       TogglFakeService.workspace(id: 9001, name: 'Toggl2Redmine')
#     ],
#     time_entries: [
#       TogglFakeService.time_entry(
#         id: 101,
#         description: "##{issue.id} Working on open project",
#         start: '2012-11-03 09:00',
#         minutes: 25
#       )
#     ]
#   )
#
# To simulate a Toggl error, e.g. for an invalid API token:
#
#   fake = TogglFakeService.with_error(code: '403', body: 'Incorrect username and/or password')
class TogglFakeService < TogglService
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

  # A Toggl response, as passed along with a TogglService::Error.
  Response = Struct.new(:code, :body)

  # Builds a fake that answers every request with an error, like Toggl does
  # e.g. for an invalid API token.
  def self.with_error(code: '403', body: 'Incorrect username and/or password')
    new(error: Response.new(code, body))
  end

  def initialize(workspaces: [], time_entries: [], error: nil)
    super()

    @workspaces = workspaces
    @time_entries = time_entries
    @error = error
  end

  protected

  # Like Toggl, only returns entries that start within the given range.
  def fetch_time_entries(start_date:, end_date:)
    raise_error_if_any
    range = start_date..end_date
    entries = @time_entries.select { |entry| range.cover?(Time.zone.parse(entry['start'])) }

    copy(entries)
  end

  def fetch_workspaces
    raise_error_if_any
    copy(@workspaces)
  end

  private

  def raise_error_if_any
    return unless @error

    raise Error.new("Toggl error: #{@error.body}.", nil, @error)
  end

  # Returns a fresh copy with string keys, just like a parsed Toggl response.
  def copy(data)
    JSON.parse(data.to_json)
  end
end

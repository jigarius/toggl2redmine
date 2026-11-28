# frozen_string_literal: true

# Loads time entries and workspaces from Toggl Track.
#
# This is the common interface for all Toggl services. Subclasses only fetch
# raw data, shaped like Toggl Track API v9 responses, by implementing
# #fetch_time_entries and #fetch_workspaces. This class validates the input
# and turns the data into TogglTimeEntry and TogglWorkspace objects.
#
# Implementations:
#
# - TogglApiService: Fetches data from the Toggl Track API.
# - TogglFakeService: Returns data given by a test (tests only).
class TogglService
  class Error < StandardError
    attr_reader :request, :response

    def initialize(message = nil, request = nil, response = nil)
      super(message)

      @request = request
      @response = response
    end
  end

  # Loads time entries that start between the given times.
  def load_time_entries(
    start_date:,
    end_date:,
    workspace_id: nil
  )
    if workspace_id && !workspace_id.is_a?(Integer)
      raise ArgumentError, 'Workspace ID must be a valid integer'
    end

    raw_entries = fetch_time_entries(start_date: start_date, end_date: end_date)

    # The workspace filter is only supported on certain versions of the
    # Toggl API. Thus, it is easier to filter out such records ourselves.
    raw_entries = raw_entries.select { |r| workspace_id == r['wid'] } if workspace_id&.positive?
    raw_entries.map { |e| TogglTimeEntry.new(e.symbolize_keys) }
  end

  # Loads the user's workspaces.
  def load_workspaces
    fetch_workspaces.map { |w| TogglWorkspace.new(w.symbolize_keys) }
  end

  protected

  # Returns time entries that start between the given times, as hashes with
  # string keys, like GET /api/v9/me/time_entries.
  def fetch_time_entries(start_date:, end_date:)
    raise NotImplementedError, "#{self.class.name} must implement #fetch_time_entries"
  end

  # Returns workspaces as hashes with string keys, like GET /api/v9/workspaces.
  def fetch_workspaces
    raise NotImplementedError, "#{self.class.name} must implement #fetch_workspaces"
  end
end

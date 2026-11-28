# frozen_string_literal: true

require 'net/http'

# Toggl web service helper.
class TogglService
  attr_reader :api_key

  ENDPOINT = 'https://api.track.toggl.com'

  class Error < StandardError
    attr_reader :request, :response

    def initialize(message = nil, request = nil, response = nil)
      super(message)

      @request = request
      @response = response
    end
  end

  def initialize(api_key)
    @api_key = api_key
  end

  # Loads time entries form Toggl.
  def load_time_entries(
    start_date:,
    end_date:,
    workspace_id: nil
  )
    if workspace_id && !workspace_id.is_a?(Integer)
      raise ArgumentError, 'Workspace ID must be a valid integer'
    end

    raw_entries = get('/api/v9/me/time_entries', { start_date: start_date.iso8601, end_date: end_date.iso8601 })

    # The workspace filter is only supported on certain versions of the
    # Toggl API. Thus, it is easier to filter out such records ourselves.
    raw_entries = raw_entries.keep_if { |r| workspace_id == r['wid'] } if workspace_id&.positive?
    raw_entries.map { |e| TogglTimeEntry.new(e.symbolize_keys) }
  end

  # Loads workspaces from Toggl.
  def load_workspaces
    get('/api/v9/workspaces')
      .map { |w| TogglWorkspace.new(w.symbolize_keys) }
  end

  private

  # Makes a GET request to Toggl.
  def get(path, data = nil)
    uri = URI(ENDPOINT + path)
    uri.query = data.to_query if data.present?

    request = Net::HTTP::Get.new(uri)
    request.basic_auth @api_key, 'api_token'
    request['Accept'] = 'application/json'

    http = Net::HTTP.new(uri.host, uri.port)
    http.use_ssl = true
    response = http.request(request)

    raise_on_error(request, response)

    JSON.parse(response.body)
  end

  def raise_on_error(request, response)
    return if response.code == '200'

    raise Error.new("Toggl error: #{response.body}.", request, response)
  end
end

# frozen_string_literal: true

require 'net/http'

# A TogglService that fetches data from the Toggl Track API (v9).
class TogglApiService < TogglService
  ENDPOINT = 'https://api.track.toggl.com'

  attr_reader :api_key

  def initialize(api_key)
    super()

    @api_key = api_key
  end

  protected

  def fetch_time_entries(start_date:, end_date:)
    get('/api/v9/me/time_entries', { start_date: start_date.iso8601, end_date: end_date.iso8601 })
  end

  def fetch_workspaces
    get('/api/v9/workspaces')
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

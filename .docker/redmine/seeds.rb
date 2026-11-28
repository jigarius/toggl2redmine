# frozen_string_literal: true

# Toggl 2 Redmine: Seed data
#
# To use this file, copy it to "redmine/db/seeds.rb" (or symlink) and execute
# the command "rake db:seed".
#
# Using fixtures for seeding the database is not the best idea, however,
# it helps manage all sample data using fixtures and prevents duplication.

require 'active_record/fixtures'
require 'net/http'

lambda {
  # For DEVELOPMENT use only.
  return unless Rails.env == 'development'

  fixture_directory = File.join(Toggl2Redmine.root, 'test', 'fixtures')
  fixture_set_names = Dir[File.join(fixture_directory, '*.yml')].map do |f|
    File.basename(f, '.yml')
  end

  ActiveRecord::FixtureSet.create_fixtures(
    fixture_directory,
    fixture_set_names
  )

  # The fixtures use fixed dates for the tests. Move the sample time entries
  # to today, since Toggl only serves recent time entries.
  today = Date.current
  TimeEntry.find_each do |time_entry|
    time_entry.update_columns(
      spent_on: today,
      tyear: today.year,
      tmonth: today.month,
      tweek: today.cweek
    )
  end
}.call

# Creates sample time entries on Toggl for testing imports.
#
# Requires TOGGL_API_TOKEN (see .env.example) and a Toggl workspace named
# "Toggl2Redmine". Only entries tagged "t2r-sample" are ever deleted.
lambda do
  return unless Rails.env == 'development'

  token = ENV.fetch('TOGGL_API_TOKEN', '').strip
  if token.empty?
    puts 'Toggl: TOGGL_API_TOKEN is not set; skipping sample Toggl entries.'
    return
  end

  workspace_name = 'Toggl2Redmine'
  tag = 't2r-sample'

  # Save the token on the sample user, so that the plugin works right away.
  jsmith = User.find_by!(login: 'jsmith')
  field = UserCustomField.find_by!(name: 'Toggl API Token')
  custom_value = CustomValue.find_or_initialize_by(customized: jsmith, custom_field: field)
  custom_value.update!(value: token)

  toggl = lambda do |method, path, body = nil|
    uri = URI("https://api.track.toggl.com/api/v9#{path}")
    request = Net::HTTP.const_get(method.to_s.capitalize).new(uri)
    request.basic_auth(token, 'api_token')
    request['Content-Type'] = 'application/json'
    request.body = body.to_json if body
    response = Net::HTTP.start(uri.host, uri.port, use_ssl: true) { |http| http.request(request) }
    unless response.is_a?(Net::HTTPSuccess)
      raise "#{method.upcase} #{uri.path} failed with #{response.code}: #{response.body.to_s.strip}"
    end

    response.body.present? ? JSON.parse(response.body) : nil
  end

  workspace = toggl.call(:get, '/me/workspaces').find { |w| w['name'] == workspace_name }
  unless workspace
    puts "Toggl: Create a workspace named '#{workspace_name}' to get sample Toggl entries."
    return
  end

  workspace_id = workspace['id']
  today = Date.current

  issue = ->(subject) { Issue.find_by!(subject: subject) }
  at = ->(day, hour, minute = 0) { day.in_time_zone.change(hour: hour, min: minute) }

  # Each sample is [description, start time, minutes].
  samples = []
  start = at.call(today, 9)
  open_issue = issue.call('Abstract apples').id
  [
    # Same issue and comment, so they are grouped into one Redmine entry.
    ["##{open_issue} Working on open project - task 1", 25],
    ["##{open_issue} Working on open project - task 1", 35],
    # Same issue, different comments, so they are imported separately.
    ["##{open_issue} Working on open project - task 2", 45],
    ["##{open_issue} Working on open project - task 3", 150],
    # Issue in a project where jsmith's role cannot log time.
    ["##{issue.call('Condition cherries').id} Working without permission to log time", 45],
    # Issue in a closed project.
    ["##{issue.call('Extract essence').id} Working on closed project", 20],
    # Issue in a project where jsmith is not a member.
    ["##{issue.call('Make perfume').id} Working on unauthorized project", 15],
    # No issue ID.
    ['Lunch break', 30]
  ].each do |description, minutes|
    samples << [description, start, minutes]
    start += (minutes + 5).minutes
  end

  # Entries on other days, which must not show up when viewing today.
  other_day = "##{issue.call('Boil bananas').id} Worked on another day, but not today (ignored)"
  samples << [other_day, at.call(today - 1, 9), 40]
  samples << [other_day, at.call(today + 1, 9), 40]

  # Toggl's free plan allows few API calls per hour, so leave the samples
  # alone if they are already in place, e.g. when reseeding on the same day.
  query = { start_date: (today - 1).iso8601, end_date: (today + 2).iso8601 }.to_query
  existing = toggl.call(:get, "/me/time_entries?#{query}")
    .select { |e| e['workspace_id'] == workspace_id && Array(e['tags']).include?(tag) }
  signature = ->(description, time, minutes) { [description, time.to_time.utc.to_i, minutes * 60] }
  wanted = samples.map { |s| signature.call(*s) }.sort
  found = existing.map { |e| [e['description'], Time.parse(e['start']).utc.to_i, e['duration']] }.sort
  if wanted == found
    puts "Toggl: Sample entries in '#{workspace_name}' are up to date."
    return
  end

  # Replace sample entries from earlier runs. Only tagged entries are deleted.
  existing.each { |e| toggl.call(:delete, "/workspaces/#{workspace_id}/time_entries/#{e['id']}") }
  samples.each do |description, time, minutes|
    toggl.call(
      :post,
      "/workspaces/#{workspace_id}/time_entries",
      {
        created_with: 'toggl2redmine-seeds',
        description: description,
        start: time.utc.iso8601,
        duration: minutes * 60,
        workspace_id: workspace_id,
        tags: [tag]
      }
    )
  end

  puts "Toggl: Created #{samples.length} sample entries in '#{workspace_name}' " \
       "(#{today - 1} to #{today + 1})."
rescue StandardError => e
  puts "Toggl: Could not create sample entries. #{e.message}"
end.call

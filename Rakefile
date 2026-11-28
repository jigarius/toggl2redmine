# frozen_string_literal: true

REDMINE_URL = 'http://localhost:3000'
MAILHOG_URL = 'http://localhost:8025'

desc "SSH into a service. Defaults to 'redmine'."
task :ssh do
  rails_env = ENV.fetch('RAILS_ENV', 'development')
  service = ENV.fetch('SERVICE', 'redmine')

  sh "docker compose exec -e RAILS_ENV=#{rails_env} #{service} bash"
end

desc 'Execute a Rails command'
task :rails do |_t, args|
  sh "docker compose exec redmine rails #{args.extras.join(' ')}"
end

desc 'Launch MySQL'
task :mysql do |_t, args|
  args.with_defaults(
    user: 'root',
    pass: 'root',
    rails_env: ENV.fetch('RAILS_ENV', 'development')
  )
  sh "docker compose exec mysql mysql -u#{args.user} -p#{args.pass} redmine_#{args.rails_env}"
end

desc 'Reset the database.'
task :reset do
  rails_env = ENV.fetch('RAILS_ENV') do
    abort('Env var RAILS_ENV cannot be empty')
  end

  commands = [
    'db:drop',
    'db:create',
    'db:migrate',
    'redmine:plugins:migrate'
  ]

  commands << 'db:seed' if rails_env == 'development'

  # If all commands are sent at once, redmine:plugins:migrate fails.
  # Hence, the commands are being sent separately.
  commands.each do |command|
    sh "docker compose exec -e RAILS_ENV=#{rails_env} redmine rake #{command}"
  end

  puts "The env '#{rails_env}' has been reset."
end

desc 'Provision the environment.'
task :provision do
  puts 'Installing dev packages...'
  sleep(2)
  sh 'docker compose exec redmine bundle lock --add-platform x86-mingw32 x64-mingw32 x86-mswin32'
  sh 'docker compose exec redmine bundle config set with "default dev test"'
  sh 'docker compose exec redmine bundle install'

  puts 'Preparing database...'
  sleep(2)
  sh 'docker compose exec redmine rake db:seed'

  puts 'Publishing plugin assets...'
  Rake::Task[:assets].invoke

  puts <<~RESULT
    ======
    Redmine is ready!
    ======
  RESULT

  Rake::Task[:info].invoke
end

desc 'Dev env info.'
task :info do
  # The seeds move the sample time entries to the day of provisioning.
  query = 'print TimeEntry.joins(:user).where(users: { login: "jsmith" }).maximum(:spent_on)'
  sample_date = `docker compose exec -T redmine rails runner '#{query}' 2>/dev/null`.strip
  sample_date = 'unknown (is Redmine running and provisioned?)' if sample_date.empty?

  puts <<~INFO
    Sample time entries exist for jsmith on #{sample_date}.

    USERS
    ----------------------------------------------------
    Login  | Email address      | Password
    ----------------------------------------------------
    admin  | admin@example.com  | admin
    jsmith | jsmith@example.com | jsmith
    ----------------------------------------------------

    URLS
    ----------------------------------------------------
    Redmine         | #{REDMINE_URL}/
    Toggl 2 Redmine | #{REDMINE_URL}/toggl2redmine
    Mailhog         | #{MAILHOG_URL}/
    ----------------------------------------------------
  INFO
end

desc 'Lint all code.'
task :lint do
  Rake::Task['lint_ruby'].execute
  Rake::Task['lint_javascript'].execute
end

desc 'Lint Ruby code.'
task :lint_ruby do
  sh 'docker compose exec redmine rubocop -c plugins/toggl2redmine/.rubocop.yml plugins/toggl2redmine'
end

desc 'Lint JavaScript code.'
task :lint_javascript do
  sh 'docker compose exec -w /app/assets.src/javascripts node npm run lint'
end

desc 'Test all code.'
task :test do
  Rake::Task['test_ruby'].execute
  Rake::Task['test_javascript'].execute
end

desc 'Test Ruby code.'
task :test_ruby do
  file = ENV.fetch('TEST', nil)
  type = ENV.fetch('TYPE', nil)
  type = type ? ":#{type}" : nil

  command =
    if file
      "test TEST=plugins/toggl2redmine/#{file}"
    else
      "redmine:plugins:test#{type} NAME=toggl2redmine"
    end

  sh "docker compose exec -e RAILS_ENV=test redmine rake #{command}"
end

desc 'Test JavaScript code.'
task :test_javascript do
  sh 'docker compose exec -w /app/assets.src node npm run test'
end

desc 'Copy plugin assets (JS, CSS, images) to where Redmine serves them.'
task :assets do
  # Redmine does not copy plugin assets on startup in this environment
  # (mirror_plugins_assets_on_startup: false), so it serves stale copies
  # until this task runs.
  sh 'docker compose exec redmine rake redmine:plugins:assets NAME=toggl2redmine'
end

desc 'Watch and compile CSS and JS assets.'
task :watch do
  sh 'docker compose exec -w /app/assets.src node npm run watch'
end

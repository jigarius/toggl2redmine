# frozen_string_literal: true

require 'io/console'
require 'net/http'

REDMINE_URL = 'http://localhost:3000'
MAILHOG_URL = 'http://localhost:8025'
ENV_FILE = File.join(__dir__, '.env')

# Reads and writes variables in the local .env file.
module EnvFile
  def self.get(name)
    return '' unless File.exist?(ENV_FILE)

    line = File.readlines(ENV_FILE).find { |l| l.start_with?("#{name}=") }
    line ? line.split('=', 2).last.strip : ''
  end

  def self.set(name, value)
    # Start from .env.example, so that a new .env keeps its comments.
    source = [ENV_FILE, File.join(__dir__, '.env.example')].find { |f| File.exist?(f) }
    content = source ? File.read(source) : ''

    if content.match?(/^#{name}=.*$/)
      content = content.sub(/^#{name}=.*$/, "#{name}=#{value}")
    else
      content += "\n" unless content.empty? || content.end_with?("\n")
      content += "#{name}=#{value}\n"
    end

    File.write(ENV_FILE, content)
    File.chmod(0o600, ENV_FILE)
  end
end

# Whether Toggl Track accepts the given API token.
def toggl_token_valid?(token)
  uri = URI('https://api.track.toggl.com/api/v9/me')
  request = Net::HTTP::Get.new(uri)
  request.basic_auth(token, 'api_token')
  response = Net::HTTP.start(uri.host, uri.port, use_ssl: true) { |http| http.request(request) }
  response.code == '200'
rescue StandardError
  false
end

# Waits until Redmine responds, e.g. after the container was recreated.
def wait_for_redmine(timeout: 300)
  deadline = Time.now + timeout
  until Time.now > deadline
    begin
      return if Net::HTTP.get_response(URI(REDMINE_URL)).code == '200'
    rescue StandardError
      # Not up yet.
    end
    sleep(3)
  end
  abort("Redmine did not respond at #{REDMINE_URL} within #{timeout} seconds.")
end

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

  # Since Rails 8, db:migrate loads db/schema.rb into an empty database. The
  # generated schema includes the plugin's tables, but not its migration
  # versions, so redmine:plugins:migrate would fail. Migrate from scratch.
  # Run as the user Redmine runs as, so that files created here (like the
  # regenerated schema.rb) don't block Redmine from rewriting them on boot.
  exec = "docker compose exec --user redmine -e RAILS_ENV=#{rails_env} redmine"
  sh "#{exec} rm -f db/schema.rb"

  # If all commands are sent at once, redmine:plugins:migrate fails.
  # Hence, the commands are being sent separately.
  commands.each do |command|
    sh "#{exec} rake #{command}"
  end

  puts "The env '#{rails_env}' has been reset."
end

namespace :provision do
  desc 'Set up a Toggl API token for sample Toggl entries (may recreate the redmine container).'
  task :toggl do
    token = EnvFile.get('TOGGL_API_TOKEN')

    if !token.empty?
      puts 'Toggl: Using TOGGL_API_TOKEN from .env.'
    elsif !$stdin.tty?
      puts 'Toggl: No TOGGL_API_TOKEN in .env; skipping sample Toggl entries.'
    else
      puts <<~TEXT
        Toggl: Sample entries can be created on Toggl Track for testing imports.
        They go into a workspace named "Toggl2Redmine", which must exist.
      TEXT
      print 'Toggl Track API token (press Enter to skip): '
      input = $stdin.noecho(&:gets).to_s.strip
      puts

      if input.empty?
        puts 'Toggl: Skipped; no sample Toggl entries will be created.'
      elsif toggl_token_valid?(input)
        EnvFile.set('TOGGL_API_TOKEN', input)
        token = input
        puts 'Toggl: Token saved to .env.'
      else
        puts 'Toggl: Toggl rejected that token; it was not saved.'
      end
    end

    # The container only sees variables from .env when it is created.
    current = `docker compose exec -T redmine printenv TOGGL_API_TOKEN 2>/dev/null`.strip
    next if current == token

    puts 'Toggl: Recreating the redmine container to apply .env...'
    sh 'docker compose up -d --no-deps redmine'
    wait_for_redmine
  end
end

desc 'Provision the environment.'
task :provision do
  Rake::Task['provision:toggl'].invoke

  puts 'Installing dev packages...'
  sleep(2)
  sh 'docker compose exec redmine bundle lock --add-platform x86-mingw32 x64-mingw32 x86-mswin32'
  sh 'docker compose exec redmine bundle config set with "default dev test"'
  sh 'docker compose exec redmine bundle install'

  puts 'Preparing database...'
  sleep(2)
  sh 'docker compose exec redmine rake db:seed'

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
  Rake::Task['test_system'].execute
  Rake::Task['test_javascript'].execute
end

desc 'Run Ruby unit and integration tests. Set TEST to run a single file, or TYPE=units|integration.'
task :test_ruby do
  file = ENV.fetch('TEST', nil)
  types = ENV['TYPE'] ? [ENV['TYPE']] : %w[units integration]

  commands =
    if file
      ["test TEST=plugins/toggl2redmine/#{file}"]
    else
      # Redmine's plain plugins:test would also run the browser tests.
      types.map { |type| "redmine:plugins:test:#{type} NAME=toggl2redmine" }
    end

  commands.each { |command| sh "docker compose exec -e RAILS_ENV=test redmine rake #{command}" }
end

desc 'Run browser tests (test/system). Set TEST to run a single file.'
task :test_system do
  sh 'docker compose up -d selenium'

  file = ENV.fetch('TEST', nil)
  command =
    if file
      "test TEST=plugins/toggl2redmine/#{file}"
    else
      'redmine:plugins:test:system NAME=toggl2redmine'
    end

  sh "docker compose exec -e RAILS_ENV=test redmine rake #{command}"
end

desc 'Test JavaScript code.'
task :test_javascript do
  sh 'docker compose exec -w /app/assets.src node npm run test'
end

desc 'Watch TypeScript and rebuild the JS bundle on change.'
task :watch do
  sh 'docker compose exec -w /app/assets.src node npm run watch'
end

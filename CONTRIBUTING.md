# Contributing to Toggl 2 Redmine

Want to fiddle with the code? Or just get a demo of the plugin? If you use
Docker, you can do so with ease.

## Local environment

* Clone the code repository.
  ```
  # Replace x.y with a real branch name, e.g. 7.x
  git clone --branch x.y git@github.com:jigarius/toggl2redmine.git
  cd toggl2redmine
  ```
* Optional: to get sample entries on Toggl for testing imports, create a
  Toggl workspace named `Toggl2Redmine`. `rake provision` asks for your Toggl
  Track API token and saves it to `.env` (press Enter to skip; run
  `rake provision:toggl` to set it up later). Sample entries are tagged
  `t2r-sample`; only entries with that tag are ever deleted.
* Prepare docker containers.
  ```
  docker compose up
  # When Redmine is ready, you'll see a message like:
  # INFO  WEBrick::HTTPServer#start: pid=X port=3000
  # At this point, press Ctrl+C and run the next command.
  docker compose start
  ```
* Provision the environment, e.g. create seed data, etc.
  ```
  rake provision
  ```

Run `rake info` to learn how to access your demo installation!

## JavaScript and CSS

* The JavaScript is written in TypeScript under `assets.src/javascripts`.
  Run `rake watch` to rebuild the bundle in `assets/javascripts/t2r.js` as
  you edit. The bundle is committed, so include it in your commits.
* CSS is edited directly in `assets/stylesheets`.
* Redmine serves both straight from the plugin's `assets` directory; reload
  the page to see changes.

## Testing

Thanks to the Docker setup, the plugin code can easily be linted and tested.

* `rake reset RAILS_ENV=test`: Prepare/reset the test environment.
* `rake lint`: Run Rubocop and ESLint.
* `rake test`: Run all tests: Ruby, browser and JavaScript.
* `rake test_ruby`: Run Ruby unit and integration tests.
* `rake test_system`: Run browser tests (`test/system`). They drive Chromium
  in the `selenium` container; watch them at http://localhost:7901
  (password: `secret`). Toggl is replaced with a fake, so no token is needed.
* `rake test_javascript`: Run JavaScript tests.

## Mailhog

Mailhog has been included in the Docker setup so that you can easily reset
your password or test Toggl 2 Redmine with more than one user accounts.

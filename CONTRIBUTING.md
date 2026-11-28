# Contributing to Toggl 2 Redmine

Want to fiddle with the code? Or just get a demo of the plugin? If you use
Docker, you can do so with ease.

## Local environment

* Clone the code repository.
  ```
  # Replace x.y with a real branch name, e.g. 5.x
  git clone --branch x.y git@github.com:jigarius/toggl2redmine.git
  cd toggl2redmine
  ```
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

## Testing

Thanks to the Docker setup, the plugin code can easily be linted and tested.

* `rake reset RAILS_ENV=test`: Prepare/reset the test environment.
* `rake lint`: Run Rubocop and ESLint.
* `rake test`: Run Ruby and JavaScript tests.

## Mailhog

Mailhog has been included in the Docker setup so that you can easily reset
your password or test Toggl 2 Redmine with more than one user accounts.

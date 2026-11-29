# frozen_string_literal: true

# A minimal controller for testing T2rBaseController's behaviour.
#
# Reachable at /toggl2redmine/test, a route that only exists in the test
# environment (see config/routes.rb).
class T2rTestController < T2rBaseController
  def index
    render plain: 'OK', status: 200
  end
end

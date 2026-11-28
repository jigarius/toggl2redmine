# frozen_string_literal: true

# Redmine's own test helper; this file lives in <redmine>/plugins/toggl2redmine/test.
require File.expand_path('../../../test/test_helper', __dir__)
require_relative 'support/toggl_fake_service'

module T2r
  # Lets a test replace the Toggl service, e.g. with a TogglFakeService.
  module TogglServiceSwap
    protected

    # Makes the plugin's controllers use the given TogglService.
    def use_toggl_service(service)
      T2rBaseController.any_instance.stubs(:toggl_service).returns(service)
    end
  end

  class TestCase < ActiveSupport::TestCase
    # Redmine's test helper declares "fixtures :all" for its own fixtures,
    # which would otherwise be looked up in the plugin's fixture directory.
    self.fixture_table_names = []
    self.fixture_paths = [File.join(Toggl2Redmine.root, 'test', 'fixtures')]
  end

  class IntegrationTest < Redmine::IntegrationTest
    include TogglServiceSwap

    self.fixture_table_names = []
    self.fixture_paths = [File.join(Toggl2Redmine.root, 'test', 'fixtures')]

    protected

    def log_user(login, password)
      post signin_url, params: {
        username: login,
        password: password
      }
    end

    def set_custom_field_value(user, field, value)
      assert_not_nil(field, "Unexpected: Field 'Toggl API Token' not found")

      custom_value =
        CustomValue.find_by(customized: user, custom_field: field) ||
        CustomValue.new(customized: user, custom_field: field)

      custom_value.value = value
      custom_value.save!
    end
  end
end

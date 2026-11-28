# frozen_string_literal: true

# Redmine's own test helper; this file lives in <redmine>/plugins/toggl2redmine/test.
require File.expand_path('../../../test/test_helper', __dir__)
require_relative 'support/fake_toggl_service'

module T2r
  # Lets a test replace Toggl with a FakeTogglService.
  module FakeToggl
    protected

    # Makes the plugin's controllers use the given fake instead of Toggl.
    def use_fake_toggl_service(fake)
      T2rBaseController.any_instance.stubs(:toggl_service).returns(fake)
    end
  end

  class TestCase < ActiveSupport::TestCase
    # Redmine's test helper declares "fixtures :all" for its own fixtures,
    # which would otherwise be looked up in the plugin's fixture directory.
    self.fixture_table_names = []
    self.fixture_paths = [File.join(Toggl2Redmine.root, 'test', 'fixtures')]
  end

  class IntegrationTest < Redmine::IntegrationTest
    include FakeToggl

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

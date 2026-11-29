# frozen_string_literal: true

require_relative 'test_helper'
# Redmine's own browser test case; this file lives in <redmine>/plugins/toggl2redmine/test.
require File.expand_path('../../../test/application_system_test_case', __dir__)

module T2r
  # Base class for browser tests (test/system).
  #
  # The browser loads pages from a test server running in the same process,
  # so use_toggl_service also replaces Toggl for the pages under test.
  class SystemTestCase < ApplicationSystemTestCase
    include TogglServiceSwap

    self.fixture_table_names = []
    self.fixture_paths = [File.join(Toggl2Redmine.root, 'test', 'fixtures')]
    fixtures :all

    # The page uses Redmine's REST API. Like Redmine's own API tests, enable it
    # explicitly: cached settings don't reliably reflect the settings fixture.
    setup do
      Setting.rest_api_enabled = '1'
    end

    # Leave a clean browser for the next test: no remembered options (the page
    # saves e.g. duration rounding in local storage) and no session. Capybara's
    # own cleanup can miss the app's cookies with a remote browser, leaving the
    # user logged in for the next test. This runs before Capybara's reset
    # (which moves the browser to a blank page) and after Rails takes its
    # failure screenshot.
    def before_teardown
      super
    ensure
      if page.current_url.start_with?('http')
        page.execute_script('window.localStorage.clear()')
        page.driver.browser.manage.delete_all_cookies
      end
    end

    protected

    def save_toggl_api_token(user, token)
      field = UserCustomField.find_by!(name: 'Toggl API Token')
      CustomValue.find_or_initialize_by(customized: user, custom_field: field).update!(value: token)
    end

    # XPath for the row in "Time logged on Toggl" with the given comment.
    def toggl_row_xpath(comment)
      "//table[@id='toggl-report']/tbody/tr[.//input[@data-property='comments' and @value='#{comment}']]"
    end

    def toggl_row(comment)
      find(:xpath, toggl_row_xpath(comment))
    end

    # Asserts the status of a Toggl row: :success or :error, and the label
    # shown in its status column, e.g. "Imported", "Failed" or "Invalid".
    # Also checks the status icon: a check mark, or a warning for errors.
    def assert_toggl_row(comment, status:, label:)
      assert_selector(:xpath, "#{toggl_row_xpath(comment)}[contains(@class, 't2r-#{status}')]")
      within(:xpath, toggl_row_xpath(comment)) do
        assert_selector('td.status', text: label)
        assert_icon('td.status', status == :success ? 'checked' : 'warning')
      end
    end

    # Asserts that the element shows an icon from Redmine's SVG icon sprite,
    # e.g. "checked" or "help".
    def assert_icon(selector, icon)
      assert_selector("#{selector} svg.icon-svg")
      assert_selector("#{selector} svg.icon-svg use[href$='#icon--#{icon}']", visible: :all)
    end

    # The checkbox that selects a Toggl row for import.
    def toggl_checkbox(comment)
      find(:xpath, "#{toggl_row_xpath(comment)}//input[contains(@class, 'cb-import')]")
    end

    # The hours field of a Toggl row.
    def toggl_hours_field(comment)
      find(:xpath, "#{toggl_row_xpath(comment)}//input[@data-property='hours']")
    end

    # Asserts the hours shown for a Toggl row, e.g. "01:30". Waits for the
    # value, since rows are re-rendered when options change.
    def assert_toggl_hours(comment, hours)
      actual = nil
      page.document.synchronize do
        actual = toggl_hours_field(comment).value
        raise Capybara::ExpectationNotMet unless actual == hours
      end
    rescue Capybara::ExpectationNotMet
      flunk("Expected the hours of '#{comment}' to be #{hours}, but they are #{actual.inspect}.")
    end

    # Ticks a row for import and chooses its activity.
    def select_for_import(comment, activity: 'Development')
      within(:xpath, toggl_row_xpath(comment)) do
        # The row's fields stay disabled until it is ticked.
        find('input.cb-import').check

        # Activities are loaded in the background, and loading them resets
        # the selection; wait for them before choosing one.
        assert_selector('select[data-property=activity_id] option', text: activity)
        find('select[data-property=activity_id]').select(activity)
      end
    end
  end
end

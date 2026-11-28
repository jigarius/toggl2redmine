# frozen_string_literal: true

require_relative 'lib/toggl_2_redmine'

Redmine::Plugin.register :toggl2redmine do
  # Package info.
  name 'Toggl 2 Redmine'
  author 'Jigarius'
  description 'Imports time entries from Toggl into Redmine.'
  version Toggl2Redmine::VERSION
  url 'https://github.com/jigarius/toggl2redmine'
  author_url 'https://jigarius.com/'

  # Redmine version the plugin is tested with.
  requires_redmine version_or_higher: '6.1.0'

  # Menu items.
  menu :application_menu,
       :toggl2redmine,
       { controller: 't2r_import', action: 'index' },
       caption: 'Toggl'
end

# Patches.
TimeEntry.include Toggl2Redmine::TimeEntryPatch

# frozen_string_literal: true

class T2rTogglController < T2rBaseController
  include Rails.application.routes.url_helpers

  rescue_from TogglService::Error, with: :render_toggl_error

  def read_time_entries
    parse_params

    time_entries = toggl_service.load_time_entries(
      start_date: params[:from],
      end_date: params[:till],
      workspace_id: params[:workspace_id]
    )
    groups = TogglTimeEntryGroup.group(time_entries)

    result = groups.merge(groups) do |_, group|
      item = group.as_json
      item['issue'] = nil
      item['project'] = nil

      if group.issue && user_can_view_issue?(group.issue)
        item['issue'] =
          group.issue.as_json(
            only: %i[id subject],
            include: {
              tracker: { only: %i[id name] }
            }
          )
        item['issue']['is_closed'] = group.issue.closed?
        item['issue']['path'] = issue_path(group.issue)

        # Mark the entry as invalid right away instead of failing on import.
        # A closed project already has an error of its own.
        project = group.issue.project
        if !project.closed? && !@user.allowed_to?(:log_time, project)
          item['errors'] << I18n.t('t2r.error.log_time_not_allowed')
        end
      elsif group.issue
        # Treat issues the user can't view as missing: don't reveal anything
        # about them (e.g. a closed project), and don't offer them for import.
        item['errors'] = [I18n.t('t2r.error.issue_not_found')]
      end

      if group.project && user_is_member_of?(@user, group.project)
        item['project'] =
          group.project.as_json(only: %i[id name status])
        item['project']['path'] = project_path(group.project)
      end

      item
    end

    render json: result
  rescue ActionController::ParameterMissing => e
    render json: { errors: [e.message] }, status: 400
  end

  def read_workspaces
    @workspaces = toggl_service.load_workspaces
    render json: @workspaces
  end

  private

  # Passes Toggl's error response, e.g. for an invalid API token, through to
  # the client instead of failing with a generic server error.
  def render_toggl_error(error)
    response = error.response
    render json: { errors: response.body }, status: response.code
  end

  def parse_params
    params[:from] = Time.parse(params.require(:from))
    params[:till] = Time.parse(params.require(:till))

    wid = params.fetch(:workspace_id, nil)
    params[:workspace_id] = wid&.to_i
  end
end

# frozen_string_literal: true

class T2rRedmineController < T2rBaseController
  include Rails.application.routes.url_helpers

  def read_time_entries
    parse_params

    time_entries = TimeEntry.where(
      user: @user,
      spent_on: params[:from]..params[:till]
    ).order(:id)

    result = time_entries.map do |time_entry|
      item = time_entry.as_json(
        only: %i[id comments hours],
        include: {
          issue: {
            only: %i[id subject],
            include: {
              tracker: { only: %i[id name] }
            }
          },
          project: { only: %i[id name status] },
          activity: { only: %i[id name] }
        }
      )
      # Since Redmine 6, hours is a Rational, which JSON renders as e.g. "5/4".
      item['hours'] = time_entry.hours.to_f

      if item['issue']
        item['issue']['is_closed'] = time_entry.issue.closed?
        item['issue']['path'] = issue_path(time_entry.issue)
      end

      item['project']['path'] = project_path(time_entry.project) if item['project']

      item
    end

    render json: { time_entries: result }
  rescue ActionController::ParameterMissing => e
    render json: { errors: [e.message] }, status: 400
  end

  private

  def parse_params
    params[:from] = Time.parse(params.require(:from))
    params[:till] = Time.parse(params.require(:till))
  end
end

module Api
  module V1
    class SalaryInsightsController < ApplicationController
      def show
        country_code = params[:country_code].to_s.strip
        currency_code = params[:currency_code].to_s.strip
        job_title = params[:job_title].to_s.strip.presence

        if country_code.blank? || currency_code.blank?
          render json: { error: "country_code and currency_code are required" },
            status: :bad_request
          return
        end

        employees = Employee.where(country_code: country_code, currency_code: currency_code)
        role_employees = employees.where(job_title: job_title) if job_title

        render json: {
          country_code: country_code,
          currency_code: currency_code,
          job_title: job_title,
          employee_count: employees.count,
          minimum_salary: employees.minimum(:salary)&.to_f,
          maximum_salary: employees.maximum(:salary)&.to_f,
          average_salary: employees.average(:salary)&.to_f,
          job_title_employee_count: role_employees&.count || 0,
          job_title_average_salary: role_employees&.average(:salary)&.to_f
        }
      end
    end
  end
end

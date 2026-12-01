module Api
  module V1
    class EmployeesController < ApplicationController
      rescue_from ActiveRecord::RecordNotFound, with: :render_not_found

      def index
        render json: Employee.order(created_at: :desc, id: :desc)
      end

      def create
        employee = Employee.new(employee_params)

        if employee.save
          render json: employee, status: :created
        else
          render json: { errors: employee.errors.full_messages }, status: :unprocessable_entity
        end
      end

      def update
        employee = Employee.find(params[:id])

        if employee.update(employee_params)
          render json: employee, status: :ok
        else
          render json: { errors: employee.errors.full_messages }, status: :unprocessable_entity
        end
      end

      def destroy
        Employee.find(params[:id]).destroy!
        head :no_content
      end

      private

      def employee_params
        params.require(:employee).permit(:full_name, :job_title, :country_code, :currency_code, :salary)
      end

      def render_not_found
        render json: { error: "Employee not found" }, status: :not_found
      end
    end
  end
end

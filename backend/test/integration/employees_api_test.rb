require "test_helper"

class EmployeesApiTest < ActionDispatch::IntegrationTest
  def employee_params
    {
      full_name: "Alex Doe",
      job_title: "Engineer",
      country_code: "US",
      currency_code: "USD",
      salary: 75_000
    }
  end

  test "creates an employee" do
    assert_difference("Employee.count", 1) do
      post api_v1_employees_url, params: { employee: employee_params }
    end

    assert_response :created
    response_employee = response.parsed_body
    assert_equal "Alex Doe", response_employee["full_name"]
    assert_equal "75000.0", response_employee["salary"]
  end

  test "lists employees newest first" do
    first_employee = Employee.create!(employee_params)
    second_employee = Employee.create!(employee_params.merge(full_name: "Jamie Lee"))

    get api_v1_employees_url

    assert_response :success
    assert_equal [second_employee.id, first_employee.id],
      response.parsed_body.map { |employee| employee["id"] }
  end

  test "rejects an employee with missing data" do
    assert_no_difference("Employee.count") do
      post api_v1_employees_url, params: { employee: employee_params.except(:job_title) }
    end

    assert_response :unprocessable_entity
    assert_includes response.parsed_body["errors"], "Job title can't be blank"
  end

  test "rejects a non-positive salary" do
    assert_no_difference("Employee.count") do
      post api_v1_employees_url, params: { employee: employee_params.merge(salary: -1) }
    end

    assert_response :unprocessable_entity
    assert_includes response.parsed_body["errors"], "Salary must be greater than 0"
  end

  test "updates an employee" do
    employee = Employee.create!(employee_params)

    patch api_v1_employee_url(employee), params: { employee: { job_title: "Senior Engineer" } }

    assert_response :ok
    assert_equal "Senior Engineer", response.parsed_body["job_title"]
  end

  test "deletes an employee" do
    employee = Employee.create!(employee_params)

    assert_difference("Employee.count", -1) do
      delete api_v1_employee_url(employee)
    end

    assert_response :no_content
  end
end

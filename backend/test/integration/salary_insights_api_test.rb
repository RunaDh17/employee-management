require "test_helper"

class SalaryInsightsApiTest < ActionDispatch::IntegrationTest
  test "returns salary metrics filtered by country, currency, and job title" do
    create_employee(country_code: "GB", currency_code: "GBP", salary: 50_000)
    create_employee(country_code: "GB", currency_code: "GBP", salary: 70_000)
    create_employee(
      country_code: "GB",
      currency_code: "GBP",
      job_title: "Designer",
      salary: 100_000
    )
    create_employee(country_code: "GB", currency_code: "EUR", salary: 900_000)
    create_employee(country_code: "US", currency_code: "GBP", salary: 800_000)

    get "/api/v1/salary-insights",
      params: {
        country_code: "GB",
        currency_code: "GBP",
        job_title: "Software Engineer"
      }

    assert_response :success
    assert_equal(
      {
        "country_code" => "GB",
        "currency_code" => "GBP",
        "job_title" => "Software Engineer",
        "employee_count" => 3,
        "minimum_salary" => 50_000.0,
        "maximum_salary" => 100_000.0,
        "average_salary" => 73_333.33333333333,
        "job_title_employee_count" => 2,
        "job_title_average_salary" => 60_000.0
      },
      response.parsed_body
    )
  end

  test "returns country metrics without a job title filter" do
    create_employee(country_code: "GB", currency_code: "GBP")

    get "/api/v1/salary-insights", params: { country_code: "GB", currency_code: "GBP" }

    assert_response :success
    assert_equal 1, response.parsed_body["employee_count"]
    assert_equal 0, response.parsed_body["job_title_employee_count"]
    assert_nil response.parsed_body["job_title_average_salary"]
  end

  test "requires a country and currency code" do
    get "/api/v1/salary-insights", params: { country_code: "GB" }

    assert_response :bad_request
    assert_equal(
      "country_code and currency_code are required",
      response.parsed_body["error"]
    )
  end

  private

  def create_employee(country_code:, currency_code:, salary: 75_000, job_title: "Software Engineer")
    Employee.create!(
      full_name: "Alex Doe",
      job_title: job_title,
      country_code: country_code,
      currency_code: currency_code,
      salary: salary
    )
  end
end

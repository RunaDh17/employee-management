require "test_helper"

class EmployeeTest < ActiveSupport::TestCase
  test "requires every employee field" do
    employee = Employee.new

    assert_not employee.valid?
    %w[full_name job_title country_code currency_code salary].each do |attribute|
      assert_includes employee.errors.attribute_names, attribute.to_sym
    end
  end

  test "requires a positive salary" do
    employee = Employee.new(
      full_name: "Alex Doe",
      job_title: "Engineer",
      country_code: "US",
      currency_code: "USD",
      salary: 0
    )

    assert_not employee.valid?
    assert_includes employee.errors.attribute_names, :salary
  end

  test "accepts a complete employee with a positive salary" do
    employee = Employee.new(
      full_name: "Alex Doe",
      job_title: "Engineer",
      country_code: "US",
      currency_code: "USD",
      salary: 75_000
    )

    assert_predicate employee, :valid?
  end
end

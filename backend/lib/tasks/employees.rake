require "csv"

namespace :employees do
  desc "Import employees from lib/tasks/employees_dummy.csv"
  task import: :environment do
    csv_path = Rails.root.join("lib/tasks/employees_dummy.csv")
    required_headers = %w[first_name last_name country currency job_title salary]
    country_codes = {
      "India" => "IN",
      "United States" => "US",
      "United Kingdom" => "GB",
      "Singapore" => "SG"
    }
    csv = CSV.read(csv_path, headers: true)
    missing_headers = required_headers - csv.headers
    unless missing_headers.empty?
      raise ArgumentError, "CSV is missing required headers: #{missing_headers.join(', ')}"
    end

    imported_count = 0

    Employee.transaction do
      csv.each.with_index(2) do |row, line_number|
        country = row["country"]&.strip
        country_code = country_codes[country]
        unless country_code
          raise ArgumentError, "Unsupported country #{country.inspect} on CSV line #{line_number}"
        end

        full_name = [row["first_name"], row["last_name"]]
          .map { |name| name&.strip }
          .reject(&:blank?)
          .join(" ")

        Employee.create!(
          full_name: full_name,
          job_title: row["job_title"],
          country_code: country_code,
          currency_code: row["currency"],
          salary: row["salary"]
        )
        imported_count += 1
      end
    end

    puts "Imported #{imported_count} employees from #{csv_path}."
  end
end

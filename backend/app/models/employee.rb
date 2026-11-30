class Employee < ApplicationRecord
  validates :full_name, :job_title, :country_code, :currency_code, presence: true
  validates :salary, presence: true, numericality: { greater_than: 0 }
end

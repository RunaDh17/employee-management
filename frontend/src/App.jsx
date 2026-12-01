import { useEffect, useMemo, useState } from 'react'
import './App.css'

const EMPLOYEES_API = '/api/v1/employees'
const SALARY_INSIGHTS_API = '/api/v1/salary-insights'
const EMPLOYEE_PAGE_SIZE = 10

const EMPTY_EMPLOYEE = {
  full_name: '',
  job_title: '',
  country_code: '',
  currency_code: '',
  salary: '',
}

const COUNTRY_NAMES = {
  GB: 'United Kingdom',
  IN: 'India',
  SG: 'Singapore',
  US: 'United States',
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  const data = response.status === 204 ? null : await response.json()

  if (!response.ok) {
    const message = data?.errors?.join(', ') || data?.error
    throw new Error(message || `Request failed with status ${response.status}`)
  }

  return data
}

function formatSalary(salary, currencyCode) {
  if (salary == null || !currencyCode) return '—'
  return `${currencyCode} ${Number(salary).toLocaleString(undefined, {
    maximumFractionDigits: 2,
  })}`
}

function App() {
  const [employees, setEmployees] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [search, setSearch] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [insightCountry, setInsightCountry] = useState('')
  const [insightCurrency, setInsightCurrency] = useState('')
  const [insightJobTitle, setInsightJobTitle] = useState('')
  const [salaryInsightResult, setSalaryInsightResult] = useState({
    key: '',
    data: null,
    error: '',
  })
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState(null)
  const [form, setForm] = useState(EMPTY_EMPLOYEE)
  const [isSaving, setIsSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  useEffect(() => {
    let isCurrent = true

    async function loadEmployees() {
      try {
        const data = await request(EMPLOYEES_API)
        if (isCurrent) setEmployees(data)
      } catch (error) {
        if (isCurrent) setLoadError(error.message)
      } finally {
        if (isCurrent) setIsLoading(false)
      }
    }

    loadEmployees()
    return () => {
      isCurrent = false
    }
  }, [])

  const filteredEmployees = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return employees

    return employees.filter((employee) =>
      [
        employee.full_name,
        employee.job_title,
        employee.country_code,
        employee.currency_code,
      ]
        .join(' ')
        .toLowerCase()
        .includes(query),
    )
  }, [employees, search])

  const totalPages = Math.ceil(filteredEmployees.length / EMPLOYEE_PAGE_SIZE)
  const activePage = Math.min(currentPage, Math.max(totalPages, 1))
  const firstPageNumber = Math.max(
    1,
    Math.min(activePage - 2, totalPages - 4),
  )
  const pageNumbers = Array.from(
    { length: Math.min(totalPages, 5) },
    (_, index) => firstPageNumber + index,
  )
  const pageEmployees = filteredEmployees.slice(
    (activePage - 1) * EMPLOYEE_PAGE_SIZE,
    activePage * EMPLOYEE_PAGE_SIZE,
  )
  const firstVisibleEmployee =
    filteredEmployees.length === 0 ? 0 : (activePage - 1) * EMPLOYEE_PAGE_SIZE + 1
  const lastVisibleEmployee = Math.min(
    activePage * EMPLOYEE_PAGE_SIZE,
    filteredEmployees.length,
  )

  const insightCountries = useMemo(
    () => [...new Set(employees.map((employee) => employee.country_code))].sort(),
    [employees],
  )
  const selectedCountry = insightCountries.includes(insightCountry)
    ? insightCountry
    : insightCountries[0] || ''
  const countryEmployees = useMemo(
    () => employees.filter((employee) => employee.country_code === selectedCountry),
    [employees, selectedCountry],
  )
  const insightCurrencies = useMemo(
    () => [...new Set(countryEmployees.map((employee) => employee.currency_code))].sort(),
    [countryEmployees],
  )
  const selectedCurrency = insightCurrencies.includes(insightCurrency)
    ? insightCurrency
    : insightCurrencies[0] || ''
  const currencyEmployees = useMemo(
    () =>
      countryEmployees.filter((employee) => employee.currency_code === selectedCurrency),
    [countryEmployees, selectedCurrency],
  )
  const insightJobTitles = useMemo(
    () => [...new Set(currencyEmployees.map((employee) => employee.job_title))].sort(),
    [currencyEmployees],
  )
  const selectedJobTitle = insightJobTitles.includes(insightJobTitle)
    ? insightJobTitle
    : ''
  const insightQueryKey = JSON.stringify([
    selectedCountry,
    selectedCurrency,
    selectedJobTitle,
  ])
  const currentSalaryInsights =
    salaryInsightResult.key === insightQueryKey ? salaryInsightResult.data : null
  const insightError =
    salaryInsightResult.key === insightQueryKey ? salaryInsightResult.error : ''
  const insightLoading =
    Boolean(selectedCountry && selectedCurrency) &&
    salaryInsightResult.key !== insightQueryKey

  useEffect(() => {
    if (!selectedCountry || !selectedCurrency) return undefined

    const controller = new AbortController()
    const query = new URLSearchParams({
      country_code: selectedCountry,
      currency_code: selectedCurrency,
    })
    if (selectedJobTitle) query.set('job_title', selectedJobTitle)

    request(`${SALARY_INSIGHTS_API}?${query}`, { signal: controller.signal })
      .then((data) => {
        setSalaryInsightResult({ key: insightQueryKey, data, error: '' })
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setSalaryInsightResult({ key: insightQueryKey, data: null, error: error.message })
        }
      })

    return () => controller.abort()
  }, [insightQueryKey, selectedCountry, selectedCurrency, selectedJobTitle])

  const salaryMetricValue = (salary) => {
    if (insightLoading) return 'Loading...'
    if (insightError) return 'Unavailable'
    return formatSalary(salary, selectedCurrency)
  }
  const insightMetrics = [
    {
      label: 'MINIMUM SALARY',
      value: salaryMetricValue(currentSalaryInsights?.minimum_salary),
      note: `All ${selectedCountry || 'country'} employees in ${selectedCurrency}`,
    },
    {
      label: 'MAXIMUM SALARY',
      value: salaryMetricValue(currentSalaryInsights?.maximum_salary),
      note: `All ${selectedCountry || 'country'} employees in ${selectedCurrency}`,
    },
    {
      label: 'AVERAGE SALARY',
      value: salaryMetricValue(currentSalaryInsights?.average_salary),
      note: `All ${selectedCountry || 'country'} employees in ${selectedCurrency}`,
    },
    {
      label: 'JOB TITLE AVERAGE',
      value: !selectedJobTitle
        ? 'Select a job title'
        : salaryMetricValue(currentSalaryInsights?.job_title_average_salary),
      note: selectedJobTitle
        ? `${selectedJobTitle} in ${selectedCountry} (${selectedCurrency})`
        : 'Choose a title to see its average',
    },
  ]

  function openCreateForm() {
    setEditingEmployee(null)
    setForm(EMPTY_EMPLOYEE)
    setActionError('')
    setIsFormOpen(true)
  }

  function openEditForm(employee) {
    setEditingEmployee(employee)
    setForm({
      full_name: employee.full_name,
      job_title: employee.job_title,
      country_code: employee.country_code,
      currency_code: employee.currency_code,
      salary: employee.salary,
    })
    setActionError('')
    setIsFormOpen(true)
  }

  function closeForm() {
    if (isSaving) return
    setIsFormOpen(false)
    setEditingEmployee(null)
  }

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function submitForm(event) {
    event.preventDefault()
    setIsSaving(true)
    setActionError('')

    const isEditing = Boolean(editingEmployee)
    const path = isEditing ? `/${editingEmployee.id}` : ''

    try {
      const employee = await request(`${EMPLOYEES_API}${path}`, {
        method: isEditing ? 'PATCH' : 'POST',
        body: JSON.stringify({ employee: form }),
      })

      setEmployees((current) =>
        isEditing
          ? current.map((item) => (item.id === employee.id ? employee : item))
          : [employee, ...current],
      )
      if (!isEditing) setCurrentPage(1)
      setIsFormOpen(false)
      setEditingEmployee(null)
    } catch (error) {
      setActionError(error.message)
    } finally {
      setIsSaving(false)
    }
  }

  async function deleteEmployee(employee) {
    const confirmed = window.confirm(
      `Delete ${employee.full_name}? This action cannot be undone.`,
    )
    if (!confirmed) return

    setDeletingId(employee.id)
    setActionError('')
    try {
      await request(`${EMPLOYEES_API}/${employee.id}`, { method: 'DELETE' })
      setEmployees((current) =>
        current.filter((item) => item.id !== employee.id),
      )
    } catch (error) {
      setActionError(error.message)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="PeopleDesk home">
          <span className="brand-mark" aria-hidden="true">P</span>
          <span>PeopleDesk</span>
        </a>
        <span className="topbar-label">PEOPLE OPERATIONS</span>
      </header>

      <section className="page-content">
        <div className="page-heading">
          <div>
            <p className="eyebrow">DIRECTORY</p>
            <h1>Employees</h1>
            <p className="page-description">
              Manage your team, roles, and employee details.
            </p>
          </div>
          <button className="button button-primary add-button" onClick={openCreateForm}>
            <span aria-hidden="true">+</span>
            Add employee
          </button>
        </div>

        <section className="summary-grid" aria-label="Employee summary">
          <article className="summary-card">
            <span className="summary-label">TOTAL EMPLOYEES</span>
            <strong>{employees.length.toLocaleString()}</strong>
            <span className="summary-note">In your directory</span>
          </article>
          <article className="summary-card">
            <span className="summary-label">LOCATIONS</span>
            <strong>{new Set(employees.map((employee) => employee.country_code)).size}</strong>
            <span className="summary-note">Countries represented</span>
          </article>
          <article className="summary-card">
            <span className="summary-label">JOB TITLES</span>
            <strong>{new Set(employees.map((employee) => employee.job_title)).size}</strong>
            <span className="summary-note">Distinct roles</span>
          </article>
        </section>

        <section className="salary-insights-panel" aria-labelledby="salary-insights-title">
          <div className="salary-insights-heading">
            <div>
              <p className="eyebrow">COMPENSATION</p>
              <h2 id="salary-insights-title">Salary insights</h2>
              <p>Compare pay across a country and job title.</p>
            </div>
            <div className="insight-filters">
              <label className="insight-filter">
                <span>Country</span>
                <select
                  value={selectedCountry}
                  onChange={(event) => {
                    setInsightCountry(event.target.value)
                    setInsightCurrency('')
                    setInsightJobTitle('')
                  }}
                  disabled={insightCountries.length === 0}
                >
                  {insightCountries.length === 0 ? (
                    <option value="">No countries</option>
                  ) : (
                    insightCountries.map((country) => (
                      <option key={country} value={country}>
                        {COUNTRY_NAMES[country] || country} ({country})
                      </option>
                    ))
                  )}
                </select>
              </label>
              <label className="insight-filter">
                <span>Currency</span>
                <select
                  value={selectedCurrency}
                  onChange={(event) => {
                    setInsightCurrency(event.target.value)
                    setInsightJobTitle('')
                  }}
                  disabled={insightCurrencies.length === 0}
                >
                  {insightCurrencies.length === 0 ? (
                    <option value="">No currencies</option>
                  ) : (
                    insightCurrencies.map((currency) => (
                      <option key={currency} value={currency}>{currency}</option>
                    ))
                  )}
                </select>
              </label>
              <label className="insight-filter">
                <span>Job title</span>
                <select
                  value={selectedJobTitle}
                  onChange={(event) => setInsightJobTitle(event.target.value)}
                  disabled={insightJobTitles.length === 0}
                >
                  <option value="">Select a job title</option>
                  {insightJobTitles.map((jobTitle) => (
                    <option key={jobTitle} value={jobTitle}>{jobTitle}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="insight-metrics">
            {insightMetrics.map((metric) => (
              <article className="insight-metric" key={metric.label}>
                <span className="summary-label">{metric.label}</span>
                <strong>{metric.value}</strong>
                <span className="summary-note">{metric.note}</span>
              </article>
            ))}
          </div>
          {insightLoading && (
            <p className="insight-disclaimer" role="status">
              Loading salary insights...
            </p>
          )}
          {insightError && (
            <p className="insight-disclaimer" role="alert">
              Salary insights could not be loaded: {insightError}
            </p>
          )}
          {currentSalaryInsights?.employee_count === 0 && !insightLoading && !insightError && (
            <p className="insight-disclaimer" role="status">
              No employees match the selected country and currency.
            </p>
          )}
        </section>

        <section className="directory-panel">
          <div className="panel-heading">
            <div>
              <h2>All employees</h2>
              <p>{employees.length.toLocaleString()} people in your directory</p>
            </div>
            <label className="search-field">
              <span className="search-icon" aria-hidden="true">⌕</span>
              <span className="visually-hidden">Search employees</span>
              <input
                type="search"
                placeholder="Search employees"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setCurrentPage(1)
                }}
              />
            </label>
          </div>

          {actionError && (
            <div className="alert alert-error" role="alert">{actionError}</div>
          )}
          {loadError && (
            <div className="load-error" role="alert">
              <p>Employees could not be loaded: {loadError}</p>
              <p>Check that the backend is running at http://localhost:3000.</p>
            </div>
          )}

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">EMPLOYEE</th>
                  <th scope="col">JOB TITLE</th>
                  <th scope="col">LOCATION</th>
                  <th scope="col">SALARY</th>
                  <th scope="col"><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td className="table-message" colSpan="5">Loading employees...</td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td className="table-message" colSpan="5">Unable to show employees.</td>
                  </tr>
                ) : filteredEmployees.length === 0 ? (
                  <tr>
                    <td className="table-message" colSpan="5">
                      {search
                        ? 'No employees match your search.'
                        : 'No employees yet. Add your first employee to get started.'}
                    </td>
                  </tr>
                ) : (
                  pageEmployees.map((employee) => (
                    <tr key={employee.id}>
                      <td>
                        <div className="employee-cell">
                          <span className="avatar" aria-hidden="true">
                            {employee.full_name
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((part) => part[0])
                              .join('')
                              .toUpperCase()}
                          </span>
                          <span className="employee-name">{employee.full_name}</span>
                        </div>
                      </td>
                      <td className="muted-cell">{employee.job_title}</td>
                      <td>
                        <span className="location-badge">{employee.country_code}</span>
                      </td>
                      <td className="salary-cell">
                        {employee.currency_code}{' '}
                        {Number(employee.salary).toLocaleString()}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            className="button button-quiet"
                            onClick={() => openEditForm(employee)}
                            aria-label={`Edit ${employee.full_name}`}
                          >
                            Edit
                          </button>
                          <button
                            className="button button-danger-quiet"
                            onClick={() => deleteEmployee(employee)}
                            disabled={deletingId === employee.id}
                            aria-label={`Delete ${employee.full_name}`}
                          >
                            {deletingId === employee.id ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="table-footer">
            <span>
              Showing {firstVisibleEmployee}-{lastVisibleEmployee} of{' '}
              {filteredEmployees.length} employees
            </span>
            {totalPages > 1 && (
              <nav className="pagination" aria-label="Employee list pages">
                <button
                  type="button"
                  className="pagination-button pagination-direction"
                  onClick={() => setCurrentPage(activePage - 1)}
                  disabled={activePage === 1}
                >
                  Previous
                </button>
                {pageNumbers.map((page) => (
                  <button
                    type="button"
                    className="pagination-button"
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    aria-current={page === activePage ? 'page' : undefined}
                    aria-label={`Page ${page}`}
                  >
                    {page}
                  </button>
                ))}
                <button
                  type="button"
                  className="pagination-button pagination-direction"
                  onClick={() => setCurrentPage(activePage + 1)}
                  disabled={activePage === totalPages}
                >
                  Next
                </button>
              </nav>
            )}
          </div>
        </section>
      </section>

      {isFormOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeForm()
        }}>
          <section
            className="employee-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="employee-form-title"
          >
            <div className="modal-heading">
              <div>
                <p className="eyebrow">{editingEmployee ? 'EDIT DETAILS' : 'NEW TEAM MEMBER'}</p>
                <h2 id="employee-form-title">
                  {editingEmployee ? 'Edit employee' : 'Add employee'}
                </h2>
              </div>
              <button
                className="close-button"
                type="button"
                onClick={closeForm}
                aria-label="Close form"
                disabled={isSaving}
              >
                ×
              </button>
            </div>

            {actionError && (
              <div className="alert alert-error" role="alert">{actionError}</div>
            )}

            <form onSubmit={submitForm}>
              <label className="form-field form-field-wide">
                <span>Full name</span>
                <input
                  autoFocus
                  name="full_name"
                  value={form.full_name}
                  onChange={updateField}
                  placeholder="e.g. Alex Morgan"
                  required
                />
              </label>
              <label className="form-field form-field-wide">
                <span>Job title</span>
                <input
                  name="job_title"
                  value={form.job_title}
                  onChange={updateField}
                  placeholder="e.g. Product Designer"
                  required
                />
              </label>
              <div className="form-row">
                <label className="form-field">
                  <span>Country code</span>
                  <input
                    name="country_code"
                    value={form.country_code}
                    onChange={updateField}
                    placeholder="US"
                    maxLength="2"
                    required
                  />
                </label>
                <label className="form-field">
                  <span>Currency code</span>
                  <input
                    name="currency_code"
                    value={form.currency_code}
                    onChange={updateField}
                    placeholder="USD"
                    maxLength="3"
                    required
                  />
                </label>
              </div>
              <label className="form-field form-field-wide">
                <span>Annual salary</span>
                <input
                  name="salary"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.salary}
                  onChange={updateField}
                  placeholder="75000"
                  required
                />
              </label>
              <div className="form-actions">
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={closeForm}
                  disabled={isSaving}
                >
                  Cancel
                </button>
                <button className="button button-primary" type="submit" disabled={isSaving}>
                  {isSaving
                    ? 'Saving...'
                    : editingEmployee
                      ? 'Save changes'
                      : 'Add employee'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}

export default App

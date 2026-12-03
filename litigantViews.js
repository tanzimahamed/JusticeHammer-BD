import { CASE_PRIORITIES, CASE_STATUSES, DISTRICTS } from '../data/referenceData.js';
import {
  getActiveUser,
  getCaseById,
  getUnreadNotificationsForActiveRole,
  getUserById
} from '../state/appState.js';
import {
  escapeHtml,
  formatDate,
  renderEmptyState,
  renderInfoBanner,
  renderPriorityBadge,
  renderStatusBadge
} from '../ui/components.js';

export function renderLitigantDashboard(state) {
  const user = getActiveUser();
  const myCases = state.cases.filter((c) => c.litigantId === user.id);
  const unreadNotifs = getUnreadNotificationsForActiveRole();

  const search = state.filters.litigantSearch.trim().toLowerCase();
  const statusFilter = state.filters.litigantStatus;

  const filteredCases = myCases.filter((c) => {
    const matchesSearch =
      !search ||
      c.trackingCode.toLowerCase().includes(search) ||
      c.title.toLowerCase().includes(search) ||
      c.district.toLowerCase().includes(search);
    const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const activeCount = myCases.filter((c) => c.status !== 'Solved' && c.status !== 'Closed').length;
  const solvedCount = myCases.filter((c) => c.status === 'Solved' || c.status === 'Closed').length;

  return `
    <!-- Top Header Strip -->
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
      <div>
        <h1 class="h3 fw-bold mb-1">Welcome, ${escapeHtml(user.name)}</h1>
        <p class="text-secondary mb-0 small">
          Track your reported cases, review interested lawyers, and monitor updates from ${escapeHtml(user.district)} and nationwide offices.
        </p>
      </div>
      <button type="button" class="btn btn-jh-primary px-4 py-2" data-action="navigate" data-screen="file-case">
        <i class="bi bi-plus-lg me-1" aria-hidden="true"></i>File a Case
      </button>
    </div>

    <!-- Summary KPI Row -->
    <div class="row g-3 mb-4">
      <div class="col-6 col-md-3">
        <div class="jh-card p-3 h-100">
          <div class="small text-secondary fw-medium">My Total Cases</div>
          <div class="h3 fw-bold mt-1 mb-0 tabular-nums">${myCases.length}</div>
        </div>
      </div>
      <div class="col-6 col-md-3">
        <div class="jh-card p-3 h-100">
          <div class="small text-secondary fw-medium">Active Cases</div>
          <div class="h3 fw-bold mt-1 mb-0 tabular-nums" style="color:var(--jh-teal-hover);">${activeCount}</div>
        </div>
      </div>
      <div class="col-6 col-md-3">
        <div class="jh-card p-3 h-100">
          <div class="small text-secondary fw-medium">Solved / Closed</div>
          <div class="h3 fw-bold mt-1 mb-0 tabular-nums text-success">${solvedCount}</div>
        </div>
      </div>
      <div class="col-6 col-md-3">
        <div class="jh-card p-3 h-100">
          <div class="small text-secondary fw-medium">Unread Notifications</div>
          <div class="h3 fw-bold mt-1 mb-0 tabular-nums">${unreadNotifs.length}</div>
        </div>
      </div>
    </div>

    <div class="row g-4">
      <!-- Cases List & Filters -->
      <div class="col-12 col-xl-8">
        <section class="jh-card" aria-labelledby="recentCasesHeading">
          <div class="p-3 border-bottom d-flex flex-wrap align-items-center justify-content-between gap-2">
            <h2 class="h5 fw-bold mb-0" id="recentCasesHeading">Recent Cases</h2>
            <div class="d-flex flex-wrap gap-2">
              <div class="input-group input-group-sm" style="width: 240px;">
                <span class="input-group-text bg-white"><i class="bi bi-search" aria-hidden="true"></i></span>
                <input
                  type="search"
                  class="form-control"
                  placeholder="Search tracking code or title..."
                  aria-label="Search by tracking code or title"
                  value="${escapeHtml(state.filters.litigantSearch)}"
                  data-filter="litigantSearch"
                />
              </div>
              <select
                class="form-select form-select-sm"
                style="width: 170px;"
                aria-label="Filter cases by status"
                data-filter="litigantStatus"
              >
                <option value="All" ${statusFilter === 'All' ? 'selected' : ''}>All Statuses</option>
                ${CASE_STATUSES.map(
                  (s) => `<option value="${s}" ${statusFilter === s ? 'selected' : ''}>${s}</option>`
                ).join('')}
              </select>
            </div>
          </div>

          ${
            filteredCases.length === 0
              ? myCases.length === 0
                ? renderEmptyState({
                    icon: 'bi-folder-plus',
                    title: 'No cases filed yet',
                    message:
                      'You have not reported any cases yet. File your first case to receive a tracking code and legal assistance.',
                    actionLabel: 'File a Case',
                    actionAttr: 'data-action="navigate" data-screen="file-case"'
                  })
                : renderEmptyState({
                    icon: 'bi-folder-x',
                    title: 'No matching cases found',
                    message:
                      'No cases match your current tracking code search or status filter. Reset filters or file a new case.',
                    actionLabel: 'Reset Filters',
                    actionAttr: 'data-action="reset-litigant-filters"'
                  })
              : `
            <div class="table-responsive">
              <table class="table jh-table mb-0">
                <thead>
                  <tr>
                    <th scope="col">Tracking Code</th>
                    <th scope="col">Case &amp; District</th>
                    <th scope="col">Priority</th>
                    <th scope="col">Status</th>
                    <th scope="col">Updated</th>
                    <th scope="col" class="text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${filteredCases
                    .map((c) => {
                      const lawyer = c.lawyerId ? getUserById(c.lawyerId) : null;
                      const interests = state.lawyerInterests.filter((i) => i.caseId === c.id).length;
                      return `
                        <tr>
                          <td>
                            <span class="jh-tracking-code fw-semibold small text-nowrap" style="color:var(--jh-navy);">
                              ${escapeHtml(c.trackingCode)}
                            </span>
                          </td>
                          <td>
                            <div class="fw-semibold" style="color:var(--jh-navy);">${escapeHtml(c.title)}</div>
                            <div class="small text-secondary">
                              ${escapeHtml(c.district)}
                              ${lawyer ? ` · Counsel: ${escapeHtml(lawyer.name)}` : interests > 0 ? ` · ${interests} interested lawyer(s)` : ''}
                            </div>
                          </td>
                          <td>${renderPriorityBadge(c.priority)}</td>
                          <td>${renderStatusBadge(c.status)}</td>
                          <td class="small text-secondary tabular-nums text-nowrap">${formatDate(c.updatedAt)}</td>
                          <td class="text-end">
                            <button
                              type="button"
                              class="btn btn-sm btn-outline-primary text-nowrap"
                              data-action="open-case"
                              data-case-id="${c.id}"
                            >
                              Open Case
                            </button>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          `
          }
        </section>
      </div>

      <!-- Unread Notifications Panel -->
      <div class="col-12 col-xl-4">
        <section class="jh-card p-3" aria-labelledby="unreadNotifHeading">
          <div class="d-flex align-items-center justify-content-between mb-3">
            <h2 class="h6 fw-bold mb-0" id="unreadNotifHeading">Unread Notifications</h2>
            ${
              unreadNotifs.length > 0
                ? `<button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" data-action="mark-all-read">Mark all read</button>`
                : ''
            }
          </div>

          ${
            unreadNotifs.length === 0
              ? `<div class="text-center py-4 text-secondary small">
                   <i class="bi bi-bell-slash d-block fs-4 mb-2" aria-hidden="true"></i>
                   You have no unread notifications.
                 </div>`
              : `<div class="d-flex flex-column gap-2">
                   ${unreadNotifs
                     .map(
                       (n) => `
                     <div class="jh-card-muted p-2 px-3">
                       <div class="fw-semibold small" style="color:var(--jh-navy);">${escapeHtml(n.title)}</div>
                       <div class="small text-secondary mt-1">${escapeHtml(n.message)}</div>
                       <div class="d-flex align-items-center justify-content-between mt-2">
                         <span class="text-muted" style="font-size:0.75rem;">${formatDate(n.createdAt)}</span>
                         ${
                           n.caseId
                             ? `<button type="button" class="btn btn-link btn-sm p-0 text-decoration-none fw-semibold" data-action="open-notif" data-notif-id="${n.id}" data-case-id="${n.caseId}">View Case</button>`
                             : ''
                         }
                       </div>
                     </div>
                   `
                     )
                     .join('')}
                 </div>`
          }
        </section>
      </div>
    </div>
  `;
}

export function renderFileCaseView(state) {
  const filedCase = state.navigation.lastFiledCaseId
    ? getCaseById(state.navigation.lastFiledCaseId)
    : null;

  return `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
      <div>
        <h1 class="h3 fw-bold mb-1">File a New Case</h1>
        <p class="text-secondary small mb-0">
          Submit a legal assistance request or civil grievance with your district and optional supporting evidence.
        </p>
      </div>
      <button type="button" class="btn btn-outline-secondary btn-sm" data-action="navigate" data-screen="litigant-dashboard">
        <i class="bi bi-arrow-left me-1" aria-hidden="true"></i>Back to Dashboard
      </button>
    </div>

    ${
      filedCase
        ? `
      <div class="alert alert-success d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4" role="status">
        <div>
          <div class="fw-bold">
            <i class="bi bi-check-circle-fill me-1" aria-hidden="true"></i>Case Submitted Successfully
          </div>
          <div class="small mt-1">
            Tracking Code: <span class="jh-tracking-code fw-bold">${escapeHtml(filedCase.trackingCode)}</span> ·
            District: ${escapeHtml(filedCase.district)}
          </div>
        </div>
        <button type="button" class="btn btn-jh-primary btn-sm" data-action="open-case" data-case-id="${filedCase.id}">
          View Case
        </button>
      </div>
    `
        : ''
    }

    <div class="row g-4">
      <div class="col-12 col-lg-8">
        <section class="jh-card p-4" aria-labelledby="fileCaseFormHeading">
          <h2 class="h5 fw-bold mb-3" id="fileCaseFormHeading">Case Details</h2>
          ${renderInfoBanner(
            'Supporting evidence files are stored in the MySQL database (PDF, JPG, PNG up to 5 MB).'
          )}

          <form id="fileCaseForm" class="mt-3" novalidate>
            <div class="mb-3">
              <label for="caseTitle" class="form-label fw-semibold small">Case Title <span class="text-danger">*</span></label>
              <input
                type="text"
                class="form-control"
                id="caseTitle"
                name="title"
                placeholder="e.g., Unlawful Tenant Eviction Without Notice in Uttara"
                minlength="6"
                required
              />
              <div class="invalid-feedback">Please provide a clear title (at least 6 characters).</div>
            </div>

            <div class="row g-3 mb-3">
              <div class="col-12 col-md-6">
                <label for="caseDistrict" class="form-label fw-semibold small">District <span class="text-danger">*</span></label>
                <select id="caseDistrict" name="district" class="form-select" required>
                  <option value="">Choose Bangladesh district...</option>
                  ${DISTRICTS.map(
                    (d) => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)} (${escapeHtml(d.division)} Division)</option>`
                  ).join('')}
                </select>
                <div class="invalid-feedback">Please select the district where the issue occurred.</div>
              </div>

              <div class="col-12 col-md-6">
                <label for="casePriority" class="form-label fw-semibold small">Priority Level <span class="text-danger">*</span></label>
                <select id="casePriority" name="priority" class="form-select" required>
                  ${CASE_PRIORITIES.map(
                    (p) => `<option value="${p}" ${p === 'Medium' ? 'selected' : ''}>${p}</option>`
                  ).join('')}
                </select>
              </div>
            </div>

            <div class="mb-3">
              <label for="caseDescription" class="form-label fw-semibold small">Case Description <span class="text-danger">*</span></label>
              <textarea
                class="form-control"
                id="caseDescription"
                name="description"
                rows="4"
                placeholder="Describe key dates, parties involved, and the legal assistance needed..."
                minlength="20"
                required
              ></textarea>
              <div class="invalid-feedback">Please enter at least 20 characters describing the case.</div>
            </div>

            <div class="mb-4">
              <label for="caseEvidence" class="form-label fw-semibold small">Optional Evidence Attachment</label>
              <input
                type="file"
                class="form-control"
                id="caseEvidence"
                name="evidence"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              />
              <div class="form-text">
                Accepted formats: <strong>PDF, JPG, PNG</strong> · Maximum file size: <strong>5 MB</strong>.
              </div>
              <div id="evidenceValidationError" class="text-danger small mt-1 d-none" role="alert"></div>
            </div>

            <div class="d-flex flex-wrap gap-2">
              <button type="submit" class="btn btn-jh-primary px-4 py-2">
                <i class="bi bi-send me-1" aria-hidden="true"></i>Submit Case
              </button>
              <button type="button" class="btn btn-outline-secondary" data-action="navigate" data-screen="litigant-dashboard">
                Cancel
              </button>
            </div>
          </form>
        </section>
      </div>

      <div class="col-12 col-lg-4">
        <aside class="jh-card p-4">
          <h2 class="h6 fw-bold mb-3">What happens after filing?</h2>
          <ol class="small text-secondary ps-3 mb-0 d-flex flex-column gap-2">
            <li>You receive a unique tracking code (e.g. <span class="jh-mono">JH-2026-DHK-XXXX</span>).</li>
            <li>An Admin assigns a district Official from the same Bangladesh district.</li>
            <li>Verified Lawyers can review the case and express interest in representing you.</li>
            <li>You select a lawyer, collaborate via Chat &amp; Timeline, and rate the service once Solved.</li>
          </ol>
        </aside>
      </div>
    </div>
  `;
}

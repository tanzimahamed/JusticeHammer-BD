import { DISTRICTS } from '../data/referenceData.js';
import { getLawyerRatingStats, getOfficialsByDistrict, getUserById } from '../state/appState.js';
import {
  escapeHtml,
  formatDate,
  renderEmptyState,
  renderStatusBadge
} from '../ui/components.js';

function renderAdminAccessDenied() {
  return `
    <div class="jh-card p-5 text-center">
      <div class="d-inline-flex align-items-center justify-content-center rounded-circle mb-3" style="width:56px;height:56px;background-color:#fee2e2;color:#991b1b;">
        <i class="bi bi-shield-lock-fill fs-4" aria-hidden="true"></i>
      </div>
      <h1 class="h4 fw-bold mb-2">Access Denied</h1>
      <p class="small text-secondary mx-auto mb-3" style="max-width: 440px;">
        Administrative pages and actions require the authorized MySQL owner account.
      </p>
      <button type="button" class="btn btn-jh-navy btn-sm" data-action="go-home">
        Return to Dashboard
      </button>
    </div>
  `;
}

function renderAdminSubnav(activeScreen) {
  const tabs = [
    { id: 'admin-dashboard', label: 'Analytics Overview' },
    { id: 'admin-assignment', label: 'Case Assignment' },
    { id: 'admin-lawyers', label: 'Lawyer Verification' },
    { id: 'admin-records', label: 'Records & Officials' }
  ];
  return `
    <div class="d-flex flex-wrap gap-2 mb-4" role="navigation" aria-label="Admin sections">
      ${tabs
        .map(
          (t) => `
        <button
          type="button"
          class="btn btn-sm ${activeScreen === t.id ? 'btn-jh-navy' : 'btn-outline-secondary'}"
          data-action="navigate"
          data-screen="${t.id}"
        >
          ${escapeHtml(t.label)}
        </button>
      `
        )
        .join('')}
    </div>
  `;
}

export function renderAdminDashboard(state) {
  if (!state.auth?.isOwnerAdmin) return renderAdminAccessDenied();

  const totalCases = state.cases.length;
  const unassignedCases = state.cases.filter((c) => !c.officialId).length;
  const solvedCases = state.cases.filter((c) => c.status === 'Solved' || c.status === 'Closed').length;
  const verifiedLawyers = state.users.filter((u) => u.role === 'Lawyer' && u.verified).length;
  const pendingLawyers = state.users.filter((u) => u.role === 'Lawyer' && !u.verified).length;

  return `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
      <div>
        <h1 class="h3 fw-bold mb-1">Admin Control Center</h1>
        <p class="text-secondary small mb-0">
          Live MySQL oversight across Bangladesh districts, lawyer verification, and official case assignments.
        </p>
      </div>
    </div>

    ${renderAdminSubnav('admin-dashboard')}

    <!-- Summary Counts -->
    <div class="row g-3 mb-4">
      <div class="col-6 col-lg-3">
        <div class="jh-card p-3 h-100">
          <div class="small text-secondary fw-medium">Total Reported Cases</div>
          <div class="h3 fw-bold mt-1 mb-0 tabular-nums">${totalCases}</div>
          <div class="small text-secondary mt-1">${unassignedCases} awaiting official assignment</div>
        </div>
      </div>
      <div class="col-6 col-lg-3">
        <div class="jh-card p-3 h-100">
          <div class="small text-secondary fw-medium">Active Investigations</div>
          <div class="h3 fw-bold mt-1 mb-0 tabular-nums" style="color:var(--jh-teal-hover);">${totalCases - solvedCases}</div>
          <div class="small text-secondary mt-1">Across ${new Set(state.cases.map((c) => c.district)).size} districts</div>
        </div>
      </div>
      <div class="col-6 col-lg-3">
        <div class="jh-card p-3 h-100">
          <div class="small text-secondary fw-medium">Solved / Closed</div>
          <div class="h3 fw-bold mt-1 mb-0 tabular-nums text-success">${solvedCases}</div>
          <div class="small text-secondary mt-1">Resolved with audit trail</div>
        </div>
      </div>
      <div class="col-6 col-lg-3">
        <div class="jh-card p-3 h-100">
          <div class="small text-secondary fw-medium">Verified Lawyers</div>
          <div class="h3 fw-bold mt-1 mb-0 tabular-nums">${verifiedLawyers}</div>
          <div class="small text-secondary mt-1">${pendingLawyers} pending Bar verification</div>
        </div>
      </div>
    </div>

    ${
      totalCases === 0
        ? `<div class="jh-card p-4">${renderEmptyState({
            icon: 'bi-bar-chart',
            title: 'No Cases Reported Yet',
            message: 'District distribution, case status, and monthly trend charts will populate automatically as real citizens file cases.'
          })}</div>`
        : `
      <!-- Chart.js Visualizations -->
      <div class="row g-4">
        <div class="col-12 col-lg-6">
          <section class="jh-card p-3 h-100">
            <h2 class="h6 fw-bold mb-3">Cases by District</h2>
            <div class="jh-chart-container">
              <canvas id="adminDistrictChart" aria-label="Bar chart of cases by district"></canvas>
            </div>
          </section>
        </div>
        <div class="col-12 col-lg-6">
          <section class="jh-card p-3 h-100">
            <h2 class="h6 fw-bold mb-3">Case Status Distribution</h2>
            <div class="jh-chart-container">
              <canvas id="adminStatusChart" aria-label="Chart of case status distribution"></canvas>
            </div>
          </section>
        </div>
        <div class="col-12">
          <section class="jh-card p-3">
            <h2 class="h6 fw-bold mb-3">Monthly Case Filing &amp; Resolution Trend</h2>
            <div class="jh-chart-container">
              <canvas id="adminTrendChart" aria-label="Line chart of monthly case trends"></canvas>
            </div>
          </section>
        </div>
      </div>
    `
    }
  `;
}

export function renderAdminAssignmentView(state) {
  if (!state.auth?.isOwnerAdmin) return renderAdminAccessDenied();

  const selectedCaseId =
    state.navigation.selectedCaseId || state.cases.find((c) => !c.officialId)?.id || state.cases[0]?.id;
  const selectedCase = state.cases.find((c) => c.id === selectedCaseId) || state.cases[0];
  const districtOfficials = selectedCase ? getOfficialsByDistrict(selectedCase.district) : [];

  return `
    <div class="mb-3">
      <h1 class="h3 fw-bold mb-1">Case Assignment</h1>
      <p class="text-secondary small mb-0">
        Assign a district official to any reported case. Only officials serving the case's Bangladesh district are listed.
      </p>
    </div>

    ${renderAdminSubnav('admin-assignment')}

    <div class="row g-4">
      <!-- Assignment Form -->
      <div class="col-12 col-lg-5">
        <section class="jh-card p-4">
          <h2 class="h5 fw-bold mb-3">Assign District Official</h2>
          ${
            !selectedCase
              ? renderEmptyState({
                  icon: 'bi-folder-x',
                  title: 'No Cases Available',
                  message: 'There are no cases in MySQL yet.'
                })
              : `
            <form id="adminAssignForm" novalidate>
              <div class="mb-3">
                <label for="assignCaseSelect" class="form-label small fw-semibold">Select Case</label>
                <select id="assignCaseSelect" name="caseId" class="form-select" data-action="admin-pick-assign-case">
                  ${state.cases
                    .map(
                      (c) =>
                        `<option value="${c.id}" ${c.id === selectedCase.id ? 'selected' : ''}>${escapeHtml(c.trackingCode)} (${escapeHtml(c.district)}) — ${escapeHtml(c.title.slice(0, 32))}</option>`
                    )
                    .join('')}
                </select>
              </div>

              <div class="jh-card-muted p-3 small mb-3">
                <div><strong>Case District:</strong> ${escapeHtml(selectedCase.district)}</div>
                <div><strong>Current Status:</strong> ${escapeHtml(selectedCase.status)}</div>
                <div>
                  <strong>Current Official:</strong>
                  ${
                    selectedCase.officialId
                      ? escapeHtml(getUserById(selectedCase.officialId)?.name || 'Assigned')
                      : 'Unassigned'
                  }
                </div>
              </div>

              <div class="mb-3">
                <label for="assignOfficialSelect" class="form-label small fw-semibold">
                  Officials in ${escapeHtml(selectedCase.district)} District <span class="text-danger">*</span>
                </label>
                <select id="assignOfficialSelect" name="officialId" class="form-select" required>
                  <option value="">Choose official from ${escapeHtml(selectedCase.district)}...</option>
                  ${districtOfficials
                    .map(
                      (o) =>
                        `<option value="${o.id}" ${selectedCase.officialId === o.id ? 'selected' : ''}>${escapeHtml(o.name)} — ${escapeHtml(o.designation || 'District Official')}</option>`
                    )
                    .join('')}
                </select>
                ${
                  districtOfficials.length === 0
                    ? `<div class="form-text text-warning">No Official accounts registered for ${escapeHtml(selectedCase.district)}. Assign an Official role in Records &amp; Officials first.</div>`
                    : `<div class="form-text">Showing ${districtOfficials.length} official(s) assigned to ${escapeHtml(selectedCase.district)}.</div>`
                }
                <div class="invalid-feedback">Please select an official from the case's district.</div>
              </div>

              <div class="mb-3">
                <label for="assignNoteInput" class="form-label small fw-semibold">Assignment Instructions (Optional)</label>
                <textarea
                  id="assignNoteInput"
                  name="note"
                  rows="2"
                  class="form-control"
                  placeholder="Instructions for initial district verification..."
                ></textarea>
              </div>

              <button type="submit" class="btn btn-jh-primary w-100" ${districtOfficials.length === 0 ? 'disabled' : ''}>
                <i class="bi bi-person-check me-1" aria-hidden="true"></i>Assign Official
              </button>
            </form>
          `
          }
        </section>
      </div>

      <!-- Cases Table -->
      <div class="col-12 col-lg-7">
        <section class="jh-card">
          <div class="p-3 border-bottom">
            <h2 class="h6 fw-bold mb-0">All Cases &amp; Official Assignments</h2>
          </div>
          ${
            state.cases.length === 0
              ? renderEmptyState({
                  icon: 'bi-inbox',
                  title: 'No Cases Found',
                  message: 'Reported cases will appear here once citizens submit grievances.'
                })
              : `
            <div class="table-responsive">
              <table class="table jh-table mb-0">
                <thead>
                  <tr>
                    <th scope="col">Tracking Code</th>
                    <th scope="col">District</th>
                    <th scope="col">Status</th>
                    <th scope="col">Assigned Official</th>
                    <th scope="col" class="text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.cases
                    .map((c) => {
                      const off = c.officialId ? getUserById(c.officialId) : null;
                      return `
                        <tr class="${c.id === selectedCase?.id ? 'table-active' : ''}">
                          <td class="jh-tracking-code small fw-semibold text-nowrap">${escapeHtml(c.trackingCode)}</td>
                          <td class="small">${escapeHtml(c.district)}</td>
                          <td>${renderStatusBadge(c.status)}</td>
                          <td class="small">${off ? escapeHtml(off.name) : '<span class="text-danger fw-semibold">Unassigned</span>'}</td>
                          <td class="text-end">
                            <div class="d-inline-flex gap-1">
                              <button
                                type="button"
                                class="btn btn-sm btn-outline-secondary"
                                data-action="admin-select-case"
                                data-case-id="${c.id}"
                              >
                                Select
                              </button>
                              <button
                                type="button"
                                class="btn btn-sm btn-outline-primary"
                                data-action="open-case"
                                data-case-id="${c.id}"
                              >
                                Open
                              </button>
                            </div>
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
    </div>
  `;
}

export function renderAdminLawyersView(state) {
  if (!state.auth?.isOwnerAdmin) return renderAdminAccessDenied();

  const lawyers = state.users.filter((u) => u.role === 'Lawyer');

  return `
    <div class="mb-3">
      <h1 class="h3 fw-bold mb-1">Lawyer Verification</h1>
      <p class="text-secondary small mb-0">
        Verify Bangladesh Bar Council credentials before allowing advocates to express interest in public cases.
      </p>
    </div>

    ${renderAdminSubnav('admin-lawyers')}

    <section class="jh-card">
      <div class="p-3 border-bottom d-flex justify-content-between align-items-center">
        <h2 class="h6 fw-bold mb-0">Registered Advocates (${lawyers.length})</h2>
        <span class="small text-secondary">
          ${lawyers.filter((l) => !l.verified).length} pending approval
        </span>
      </div>
      ${
        lawyers.length === 0
          ? renderEmptyState({
              icon: 'bi-patch-check',
              title: 'No Registered Lawyers Yet',
              message: 'Advocate accounts created through Create Account or Google Sign-In will appear here for verification.'
            })
          : `
        <div class="table-responsive">
          <table class="table jh-table mb-0">
            <thead>
              <tr>
                <th scope="col">Advocate Name</th>
                <th scope="col">Bar Council ID</th>
                <th scope="col">District &amp; Practice</th>
                <th scope="col">Rating</th>
                <th scope="col">Verification Status</th>
                <th scope="col" class="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              ${lawyers
                .map((lw) => {
                  const stats = getLawyerRatingStats(lw.id);
                  const avg = stats.count > 0 ? `${stats.avg} (${stats.count})` : 'No ratings';
                  return `
                    <tr>
                      <td>
                        <div class="fw-semibold" style="color:var(--jh-navy);">${escapeHtml(lw.name)}</div>
                        <div class="small text-secondary jh-mono">${escapeHtml(lw.id)}</div>
                      </td>
                      <td class="jh-mono small">${escapeHtml(lw.barCouncilId || '—')}</td>
                      <td class="small">
                        <div>${escapeHtml(lw.district)}</div>
                        <div class="text-secondary">${escapeHtml(lw.specialization || 'General Practice')}</div>
                      </td>
                      <td class="small tabular-nums">${escapeHtml(avg)}</td>
                      <td>
                        <span class="jh-badge ${lw.verified ? 'jh-status-solved' : 'jh-status-under-review'}">
                          <i class="bi ${lw.verified ? 'bi-patch-check-fill' : 'bi-hourglass-split'}" aria-hidden="true"></i>
                          <span>${lw.verified ? 'Verified' : 'Pending Review'}</span>
                        </span>
                      </td>
                      <td class="text-end">
                        <button
                          type="button"
                          class="btn btn-sm ${lw.verified ? 'btn-outline-danger' : 'btn-jh-primary'}"
                          data-action="confirm-verify-lawyer"
                          data-lawyer-id="${lw.id}"
                          data-lawyer-name="${escapeHtml(lw.name)}"
                          data-next-verified="${lw.verified ? 'false' : 'true'}"
                        >
                          ${lw.verified ? 'Revoke Verification' : 'Verify Lawyer'}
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
  `;
}

export function renderAdminRecordsView(state) {
  if (!state.auth?.isOwnerAdmin) return renderAdminAccessDenied();

  const nonAdminUsers = state.users.filter((u) => u.role !== 'Admin');
  const lastDelete = state.adminAudit?.lastDeleteResult;

  return `
    <div class="mb-3">
      <h1 class="h3 fw-bold mb-1">Records &amp; Officials Management</h1>
      <p class="text-secondary small mb-0">
        Provision district Officials from registered user accounts and review MySQL case records.
      </p>
    </div>

    ${renderAdminSubnav('admin-records')}

    <div class="row g-4">
      <!-- Provision Official from Registered Users -->
      <div class="col-12 col-xl-5">
        <section class="jh-card p-4 h-100" aria-labelledby="promoteOfficialHeading">
          <h2 class="h5 fw-bold mb-2" id="promoteOfficialHeading">Provision District Official</h2>
          <p class="small text-secondary mb-3">
            Officials cannot self-register. Select a registered account to assign Official responsibilities for a Bangladesh district.
          </p>

          ${
            nonAdminUsers.length === 0
              ? renderEmptyState({
                  icon: 'bi-people',
                  title: 'No Registered Users Yet',
                  message: 'Registered Litigant or Lawyer accounts will appear here when created.'
                })
              : `
            <form id="promoteOfficialForm" class="d-flex flex-column gap-3" novalidate>
              <div>
                <label for="promoteUserSelect" class="form-label small fw-semibold">Registered User <span class="text-danger">*</span></label>
                <select id="promoteUserSelect" name="userUid" class="form-select form-select-sm" required>
                  <option value="">Choose user...</option>
                  ${nonAdminUsers
                    .map(
                      (u) =>
                        `<option value="${u.id}">${escapeHtml(u.name)} (${escapeHtml(u.role)} · ${escapeHtml(u.district)})</option>`
                    )
                    .join('')}
                </select>
                <div class="invalid-feedback">Please select a user.</div>
              </div>

              <div>
                <label for="promoteDistrictSelect" class="form-label small fw-semibold">Assigned District <span class="text-danger">*</span></label>
                <select id="promoteDistrictSelect" name="district" class="form-select form-select-sm" required>
                  ${DISTRICTS.map(
                    (d) => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`
                  ).join('')}
                </select>
              </div>

              <div>
                <label for="promoteDesignationInput" class="form-label small fw-semibold">Official Designation</label>
                <input
                  type="text"
                  id="promoteDesignationInput"
                  name="designation"
                  class="form-control form-control-sm"
                  placeholder="e.g., District Legal Aid Officer"
                  maxlength="120"
                />
              </div>

              <button type="submit" class="btn btn-jh-navy btn-sm">
                <i class="bi bi-person-badge me-1" aria-hidden="true"></i>Assign Official Role
              </button>
            </form>
          `
          }
        </section>
      </div>

      <!-- Review & Cascade Delete Cases -->
      <div class="col-12 col-xl-7">
        <section class="jh-card p-4 h-100" aria-labelledby="recordReviewHeading">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <h2 class="h5 fw-bold mb-0" id="recordReviewHeading">MySQL Case Records (${state.cases.length})</h2>
          </div>
          <p class="small text-secondary mb-3">
            Inspect case records and tracking codes. Only unassigned cases in Filed status may be deleted by the filer; owner deletion is recorded in the audit log.
          </p>

          ${
            lastDelete
              ? `<div class="alert alert-success small py-2 px-3 mb-3">
                   Deleted <strong>${escapeHtml(lastDelete.trackingCode)}</strong> (${escapeHtml(lastDelete.title)}) at ${escapeHtml(lastDelete.executedAt)}:
                   removed ${lastDelete.counts.evidence} evidence, ${lastDelete.counts.timeline} timeline, ${lastDelete.counts.messages} message, and ${lastDelete.counts.lawyerInterests} interest doc(s).
                 </div>`
              : ''
          }

          ${
            state.cases.length === 0
              ? renderEmptyState({
                  icon: 'bi-database-check',
                  title: 'No Case Records Yet',
                  message: 'The MySQL cases table is ready for real submissions.'
                })
              : `
            <div class="table-responsive">
              <table class="table jh-table mb-0">
                <thead>
                  <tr>
                    <th scope="col">Tracking Code</th>
                    <th scope="col">Title &amp; District</th>
                    <th scope="col">Status</th>
                    <th scope="col">Filed</th>
                    <th scope="col" class="text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.cases
                    .map(
                      (c) => `
                    <tr>
                      <td class="jh-tracking-code small fw-semibold text-nowrap">${escapeHtml(c.trackingCode)}</td>
                      <td>
                        <div class="fw-semibold small" style="color:var(--jh-navy);">${escapeHtml(c.title)}</div>
                        <div class="small text-secondary">${escapeHtml(c.district)}</div>
                      </td>
                      <td>${renderStatusBadge(c.status)}</td>
                      <td class="small text-secondary tabular-nums text-nowrap">${formatDate(c.createdAt)}</td>
                      <td class="text-end">
                        <div class="d-inline-flex gap-1">
                          <button type="button" class="btn btn-sm btn-outline-primary" data-action="open-case" data-case-id="${c.id}">Open</button>
                          <button
                            type="button"
                            class="btn btn-sm btn-outline-danger"
                            data-action="confirm-delete-case"
                            data-case-id="${c.id}"
                            data-tracking-code="${escapeHtml(c.trackingCode)}"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          `
          }
        </section>
      </div>
    </div>
  `;
}

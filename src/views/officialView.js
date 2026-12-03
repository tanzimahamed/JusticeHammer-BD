import { CASE_STATUSES } from '../data/referenceData.js';
import { getActiveUser, getCaseById, getUserById } from '../state/appState.js';
import {
  escapeHtml,
  formatDate,
  renderEmptyState,
  renderPriorityBadge,
  renderStatusBadge
} from '../ui/components.js';

export function renderOfficialDashboard(state) {
  const official = getActiveUser();
  const statusFilter = state.filters.officialStatus || 'All';
  const search = (state.filters.officialSearch || '').trim().toLowerCase();

  const assignedCases = state.cases.filter((c) => c.officialId === official.id);
  const filteredCases = assignedCases.filter((c) => {
    const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
    const matchesSearch =
      !search ||
      c.trackingCode.toLowerCase().includes(search) ||
      c.title.toLowerCase().includes(search);
    return matchesStatus && matchesSearch;
  });

  const selectedCase =
    filteredCases.find((c) => c.id === state.filters.officialSelectedCaseId) ||
    filteredCases[0] ||
    null;

  return `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
      <div>
        <h1 class="h3 fw-bold mb-1">Official District Desk</h1>
        <p class="text-secondary small mb-0">
          ${escapeHtml(official.name)} · ${escapeHtml(official.designation || 'District Official')} · ${escapeHtml(official.district)}
        </p>
      </div>
    </div>

    <div class="row g-4">
      <!-- Assigned District Case List -->
      <div class="col-12 col-xl-7">
        <section class="jh-card">
          <div class="p-3 border-bottom d-flex flex-wrap align-items-center justify-content-between gap-2">
            <h2 class="h5 fw-bold mb-0">Assigned Cases (${assignedCases.length})</h2>
            <div class="d-flex flex-wrap gap-2">
              <input
                type="search"
                class="form-control form-control-sm"
                style="width:190px;"
                placeholder="Search tracking code..."
                aria-label="Search assigned cases"
                value="${escapeHtml(state.filters.officialSearch)}"
                data-filter="officialSearch"
              />
              <select class="form-select form-select-sm" style="width:160px;" aria-label="Filter assigned cases by status" data-filter="officialStatus">
                <option value="All" ${statusFilter === 'All' ? 'selected' : ''}>All Statuses</option>
                ${CASE_STATUSES.map(
                  (s) => `<option value="${s}" ${statusFilter === s ? 'selected' : ''}>${s}</option>`
                ).join('')}
              </select>
            </div>
          </div>

          ${
            filteredCases.length === 0
              ? renderEmptyState({
                  icon: 'bi-building-check',
                  title: assignedCases.length === 0 ? 'No cases assigned yet' : 'No matching assigned cases',
                  message:
                    assignedCases.length === 0
                      ? 'Cases assigned to you by the Admin for your district will appear here.'
                      : 'Adjust your status or tracking code filters to see assigned cases.'
                })
              : `
            <div class="table-responsive">
              <table class="table jh-table mb-0">
                <thead>
                  <tr>
                    <th scope="col">Tracking Code</th>
                    <th scope="col">Title</th>
                    <th scope="col">Priority</th>
                    <th scope="col">Status</th>
                    <th scope="col" class="text-end">Select</th>
                  </tr>
                </thead>
                <tbody>
                  ${filteredCases
                    .map((c) => {
                      const isSel = selectedCase && selectedCase.id === c.id;
                      return `
                        <tr class="${isSel ? 'table-active' : ''}">
                          <td class="jh-tracking-code fw-semibold small text-nowrap">${escapeHtml(c.trackingCode)}</td>
                          <td>
                            <div class="fw-semibold" style="color:var(--jh-navy);">${escapeHtml(c.title)}</div>
                            <div class="small text-secondary">${escapeHtml(c.district)} · Updated ${formatDate(c.updatedAt)}</div>
                          </td>
                          <td>${renderPriorityBadge(c.priority)}</td>
                          <td>${renderStatusBadge(c.status)}</td>
                          <td class="text-end">
                            <button
                              type="button"
                              class="btn btn-sm ${isSel ? 'btn-jh-navy' : 'btn-outline-secondary'}"
                              data-action="select-official-case"
                              data-case-id="${c.id}"
                            >
                              ${isSel ? 'Selected' : 'Inspect'}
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

      <!-- Case Details & Status Update Form -->
      <div class="col-12 col-xl-5">
        ${
          !selectedCase
            ? `<div class="jh-card p-4">${renderEmptyState({
                icon: 'bi-file-earmark-text',
                title: 'No Case Selected',
                message: 'Select an assigned case from the list to inspect details and update status.'
              })}</div>`
            : (() => {
                const c = getCaseById(selectedCase.id);
                const lit = getUserById(c.litigantId);
                const lw = c.lawyerId ? getUserById(c.lawyerId) : null;
                const off = c.officialId ? getUserById(c.officialId) : null;
                return `
                  <section class="jh-card p-4">
                    <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <span class="jh-tracking-code fw-semibold small" style="color:var(--jh-teal-hover);">${escapeHtml(c.trackingCode)}</span>
                      ${renderStatusBadge(c.status)}
                    </div>
                    <h2 class="h5 fw-bold mb-2">${escapeHtml(c.title)}</h2>
                    <p class="small text-secondary mb-3">${escapeHtml(c.description)}</p>

                    <div class="jh-card-muted p-3 small mb-4">
                      <div><strong>Litigant:</strong> ${escapeHtml(lit ? lit.name : 'Citizen')}</div>
                      <div><strong>Assigned Official:</strong> ${escapeHtml(off ? off.name : official.name)}</div>
                      <div><strong>Selected Lawyer:</strong> ${escapeHtml(lw ? lw.name : 'Not selected')}</div>
                    </div>

                    <form id="officialStatusForm" data-case-id="${c.id}" class="border-top pt-3">
                      <h3 class="h6 fw-bold mb-2">Update Case Status</h3>
                      <div class="mb-3">
                        <label for="officialStatusSelect" class="form-label small fw-semibold">New Status</label>
                        <select id="officialStatusSelect" name="status" class="form-select">
                          ${CASE_STATUSES.map(
                            (s) => `<option value="${s}" ${c.status === s ? 'selected' : ''}>${s}</option>`
                          ).join('')}
                        </select>
                      </div>
                      <div class="mb-3">
                        <label for="officialRemarkInput" class="form-label small fw-semibold">Official Remark</label>
                        <textarea
                          id="officialRemarkInput"
                          name="remark"
                          rows="2"
                          class="form-control"
                          placeholder="Add an inspection note or hearing update..."
                        ></textarea>
                      </div>
                      <div class="d-flex flex-wrap gap-2">
                        <button type="submit" class="btn btn-jh-primary">Save Status Update</button>
                        <button type="button" class="btn btn-outline-secondary" data-action="open-case" data-case-id="${c.id}">
                          Open Full Case View
                        </button>
                      </div>
                    </form>
                  </section>
                `;
              })()
        }
      </div>
    </div>
  `;
}

import { CASE_PRIORITIES, CASE_STATUSES, DISTRICTS } from '../data/referenceData.js';
import { getActiveUser, getLawyerRatingStats, getUserById } from '../state/appState.js';
import {
  escapeHtml,
  formatDate,
  renderEmptyState,
  renderPriorityBadge,
  renderStatusBadge
} from '../ui/components.js';

export function renderLawyerDashboard(state) {
  const lawyer = getActiveUser();
  const activeTab = state.filters.lawyerTab || 'open';
  const districtFilter = state.filters.lawyerDistrict;
  const statusFilter = state.filters.lawyerStatus;
  const priorityFilter = state.filters.lawyerPriority;

  const openCases = state.cases.filter(
    (c) => !c.lawyerId && c.status !== 'Solved' && c.status !== 'Closed'
  );
  const myCases = state.cases.filter((c) => c.lawyerId === lawyer.id);

  const sourceList = activeTab === 'open' ? openCases : myCases;
  const filtered = sourceList.filter((c) => {
    const matchDistrict = districtFilter === 'All' || c.district === districtFilter;
    const matchStatus = statusFilter === 'All' || c.status === statusFilter;
    const matchPriority = priorityFilter === 'All' || c.priority === priorityFilter;
    return matchDistrict && matchStatus && matchPriority;
  });

  const ratingStats = getLawyerRatingStats(lawyer.id);
  const avgRating = ratingStats.avg || '—';

  return `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
      <div>
        <h1 class="h3 fw-bold mb-1">Lawyer Workspace</h1>
        <p class="text-secondary small mb-0">
          ${escapeHtml(lawyer.name)} · <span class="jh-mono">${escapeHtml(lawyer.barCouncilId || 'Bar ID')}</span> ·
          ${
            lawyer.verified
              ? '<span class="text-success fw-semibold">Verified Advocate</span>'
              : '<span class="text-warning fw-semibold">Pending Admin Verification</span>'
          }
        </p>
      </div>
      <div class="jh-card px-3 py-2 d-flex align-items-center gap-3">
        <div>
          <div class="small text-secondary">Client Rating</div>
          <div class="fw-bold tabular-nums">${avgRating} <span class="small text-secondary fw-normal">(${ratingStats.count})</span></div>
        </div>
        <div class="vr"></div>
        <div>
          <div class="small text-secondary">My Cases</div>
          <div class="fw-bold tabular-nums">${myCases.length}</div>
        </div>
      </div>
    </div>

    ${
      !lawyer.verified
        ? `
      <div class="alert alert-warning d-flex align-items-center gap-2 mb-4" role="alert">
        <i class="bi bi-shield-exclamation fs-5" aria-hidden="true"></i>
        <div class="small">
          Your advocate profile is currently <strong>Pending Verification</strong>. A verified administrator must approve your Bangladesh Bar Council credentials before you can express interest in cases.
        </div>
      </div>
    `
        : ''
    }

    <section class="jh-card">
      <!-- Tabs & Filters -->
      <div class="p-3 border-bottom d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div class="btn-group" role="group" aria-label="Lawyer case views">
          <button
            type="button"
            class="btn btn-sm ${activeTab === 'open' ? 'btn-jh-navy' : 'btn-outline-secondary'}"
            data-filter-click="lawyerTab"
            data-value="open"
          >
            Open Cases (${openCases.length})
          </button>
          <button
            type="button"
            class="btn btn-sm ${activeTab === 'mine' ? 'btn-jh-navy' : 'btn-outline-secondary'}"
            data-filter-click="lawyerTab"
            data-value="mine"
          >
            My Cases (${myCases.length})
          </button>
        </div>

        <div class="d-flex flex-wrap gap-2">
          <select class="form-select form-select-sm" style="width:150px;" aria-label="Filter by district" data-filter="lawyerDistrict">
            <option value="All" ${districtFilter === 'All' ? 'selected' : ''}>All Districts</option>
            ${DISTRICTS.map(
              (d) => `<option value="${d.name}" ${districtFilter === d.name ? 'selected' : ''}>${d.name}</option>`
            ).join('')}
          </select>
          <select class="form-select form-select-sm" style="width:155px;" aria-label="Filter by status" data-filter="lawyerStatus">
            <option value="All" ${statusFilter === 'All' ? 'selected' : ''}>All Statuses</option>
            ${CASE_STATUSES.map(
              (s) => `<option value="${s}" ${statusFilter === s ? 'selected' : ''}>${s}</option>`
            ).join('')}
          </select>
          <select class="form-select form-select-sm" style="width:140px;" aria-label="Filter by priority" data-filter="lawyerPriority">
            <option value="All" ${priorityFilter === 'All' ? 'selected' : ''}>All Priorities</option>
            ${CASE_PRIORITIES.map(
              (p) => `<option value="${p}" ${priorityFilter === p ? 'selected' : ''}>${p}</option>`
            ).join('')}
          </select>
        </div>
      </div>

      ${
        filtered.length === 0
          ? sourceList.length === 0
            ? renderEmptyState({
                icon: 'bi-briefcase',
                title: activeTab === 'open' ? 'No open cases available' : 'No assigned cases yet',
                message:
                  activeTab === 'open'
                    ? 'When citizens file new cases seeking legal representation, they will appear here.'
                    : 'Cases where a litigant selects you as counsel will appear under My Cases.'
              })
            : renderEmptyState({
                icon: 'bi-briefcase',
                title: activeTab === 'open' ? 'No open cases match your filters' : 'No assigned cases match your filters',
                message: 'Try clearing the district, status, or priority filters.',
                actionLabel: 'Reset Filters',
                actionAttr: 'data-action="reset-lawyer-filters"'
              })
          : `
        <div class="table-responsive">
          <table class="table jh-table mb-0">
            <thead>
              <tr>
                <th scope="col">Tracking Code</th>
                <th scope="col">Case Details</th>
                <th scope="col">District</th>
                <th scope="col">Priority</th>
                <th scope="col">Status</th>
                <th scope="col">Updated</th>
                <th scope="col" class="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${filtered
                .map((c) => {
                  const litigant = getUserById(c.litigantId);
                  return `
                    <tr>
                      <td class="jh-tracking-code fw-semibold small text-nowrap">${escapeHtml(c.trackingCode)}</td>
                      <td>
                        <div class="fw-semibold" style="color:var(--jh-navy);">${escapeHtml(c.title)}</div>
                        <div class="small text-secondary">${litigant ? `Litigant: ${escapeHtml(litigant.name)}` : 'Reported Case'}</div>
                      </td>
                      <td class="small">${escapeHtml(c.district)}</td>
                      <td>${renderPriorityBadge(c.priority)}</td>
                      <td>${renderStatusBadge(c.status)}</td>
                      <td class="small text-secondary tabular-nums text-nowrap">${formatDate(c.updatedAt)}</td>
                      <td class="text-end">
                        <div class="d-inline-flex flex-wrap justify-content-end gap-1">
                          <button
                            type="button"
                            class="btn btn-sm btn-outline-secondary"
                            data-action="open-case"
                            data-case-id="${c.id}"
                          >
                            View
                          </button>
                          ${
                            activeTab === 'open'
                              ? `<button
                                   type="button"
                                   class="btn btn-sm btn-jh-primary"
                                   data-action="open-case"
                                   data-case-id="${c.id}"
                                   data-tab="lawyers"
                                 >
                                   Review / Interest
                                 </button>`
                              : `
                                <button
                                  type="button"
                                  class="btn btn-sm btn-outline-primary"
                                  data-action="open-case"
                                  data-case-id="${c.id}"
                                  data-tab="chat"
                                >
                                  Chat
                                </button>
                                ${
                                  c.status !== 'Solved' && c.status !== 'Closed'
                                    ? `<button
                                         type="button"
                                         class="btn btn-sm btn-jh-primary"
                                         data-action="confirm-mark-solved"
                                         data-case-id="${c.id}"
                                         data-tracking-code="${escapeHtml(c.trackingCode)}"
                                       >
                                         Mark as Solved
                                       </button>`
                                    : ''
                                }
                              `
                          }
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
  `;
}

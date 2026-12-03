import {
  getActiveUser,
  getNotificationsForActiveRole,
  getUnreadNotificationsForActiveRole
} from '../state/appState.js';

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDate(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function formatDateTime(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function renderStatusBadge(status) {
  const map = {
    Filed: { cls: 'jh-status-filed', icon: 'bi-file-earmark-text' },
    Assigned: { cls: 'jh-status-assigned', icon: 'bi-person-check' },
    'Under Review': { cls: 'jh-status-under-review', icon: 'bi-search' },
    'In Progress': { cls: 'jh-status-in-progress', icon: 'bi-arrow-repeat' },
    'Hearing Scheduled': { cls: 'jh-status-hearing-scheduled', icon: 'bi-calendar-event' },
    Solved: { cls: 'jh-status-solved', icon: 'bi-check-circle-fill' },
    Closed: { cls: 'jh-status-closed', icon: 'bi-archive' }
  };
  const cfg = map[status] || { cls: 'jh-status-filed', icon: 'bi-info-circle' };
  return `<span class="jh-badge ${cfg.cls}"><i class="bi ${cfg.icon}" aria-hidden="true"></i><span>${escapeHtml(status)}</span></span>`;
}

export function renderPriorityBadge(priority) {
  const map = {
    Low: { cls: 'jh-priority-low', icon: 'bi-arrow-down' },
    Medium: { cls: 'jh-priority-medium', icon: 'bi-dash-lg' },
    High: { cls: 'jh-priority-high', icon: 'bi-exclamation-triangle' },
    Urgent: { cls: 'jh-priority-urgent', icon: 'bi-exclamation-octagon-fill' }
  };
  const cfg = map[priority] || { cls: 'jh-priority-medium', icon: 'bi-dash-lg' };
  return `<span class="jh-badge ${cfg.cls}"><i class="bi ${cfg.icon}" aria-hidden="true"></i><span>${escapeHtml(priority)}</span></span>`;
}

export function renderInfoBanner(text) {
  return `
    <div class="jh-sim-banner d-flex align-items-start gap-2" role="note">
      <i class="bi bi-info-circle-fill mt-1 flex-shrink-0" aria-hidden="true"></i>
      <div>${escapeHtml(text)}</div>
    </div>
  `;
}

export function renderEmptyState({ icon = 'bi-inbox', title, message, actionLabel = '', actionAttr = '' }) {
  return `
    <div class="text-center py-5 px-3">
      <div class="d-inline-flex align-items-center justify-content-center rounded-circle mb-3" style="width:52px;height:52px;background-color:var(--jh-surface-muted);color:var(--jh-navy);">
        <i class="bi ${escapeHtml(icon)} fs-4" aria-hidden="true"></i>
      </div>
      <h3 class="h6 fw-bold mb-1">${escapeHtml(title)}</h3>
      <p class="text-secondary small mb-3 mx-auto" style="max-width: 420px;">${escapeHtml(message)}</p>
      ${
        actionLabel
          ? `<button type="button" class="btn btn-sm btn-outline-secondary" ${actionAttr}>${escapeHtml(actionLabel)}</button>`
          : ''
      }
    </div>
  `;
}

export function getNavItemsForRole(role, isOwnerAdmin) {
  if (isOwnerAdmin) {
    return [
      { id: 'admin-dashboard', label: 'Admin Overview', icon: 'bi-bar-chart-line' },
      { id: 'admin-assignment', label: 'Case Assignment', icon: 'bi-person-lines-fill' },
      { id: 'admin-lawyers', label: 'Lawyer Verification', icon: 'bi-patch-check' },
      { id: 'admin-records', label: 'Records & Officials', icon: 'bi-database-gear' },
      { id: 'case-details', label: 'Case Details', icon: 'bi-folder2-open' }
    ];
  }
  if (role === 'Lawyer') {
    return [
      { id: 'lawyer-dashboard', label: 'Lawyer Workspace', icon: 'bi-briefcase' },
      { id: 'case-details', label: 'Case Details', icon: 'bi-folder2-open' }
    ];
  }
  if (role === 'Official') {
    return [
      { id: 'official-dashboard', label: 'Assigned Cases', icon: 'bi-building' },
      { id: 'case-details', label: 'Case Details', icon: 'bi-folder2-open' }
    ];
  }
  return [
    { id: 'litigant-dashboard', label: 'My Dashboard', icon: 'bi-grid-1x2' },
    { id: 'file-case', label: 'File a Case', icon: 'bi-plus-square' },
    { id: 'case-details', label: 'Case Details', icon: 'bi-folder2-open' }
  ];
}

function renderSidebarContent(state, isMobile = false) {
  const user = getActiveUser();
  const isOwnerAdmin = Boolean(state.auth?.isOwnerAdmin);
  const effectiveRole = isOwnerAdmin ? 'Admin' : user.role;
  const navItems = getNavItemsForRole(effectiveRole, isOwnerAdmin);
  const currentScreen = state.navigation.screen;
  const closeAttr = isMobile ? 'data-bs-dismiss="offcanvas"' : '';

  return `
    <div class="jh-sidebar-brand">
      <a href="#top" class="jh-brand-mark" data-action="go-home" ${closeAttr}>
        <span class="jh-brand-icon" aria-hidden="true">
          <i class="bi bi-hammer"></i>
        </span>
        <span>JusticeHammer-BD</span>
      </a>
      <div class="small mt-2" style="color:#9db2cc;font-size:0.78rem;">
        Bangladesh Case &amp; Legal Aid Portal
      </div>
    </div>

    <div class="flex-grow-1 overflow-auto">
      <div class="jh-nav-section-label">${escapeHtml(effectiveRole)} Navigation</div>
      <ul class="jh-nav-list">
        ${navItems
          .map(
            (item) => `
          <li>
            <button
              type="button"
              class="jh-nav-btn ${currentScreen === item.id ? 'active' : ''}"
              data-action="navigate"
              data-screen="${item.id}"
              ${closeAttr}
            >
              <i class="bi ${item.icon}" aria-hidden="true"></i>
              <span>${escapeHtml(item.label)}</span>
            </button>
          </li>
        `
          )
          .join('')}
      </ul>

      <div class="jh-nav-section-label">Account</div>
      <ul class="jh-nav-list">
        <li>
          <button
            type="button"
            class="jh-nav-btn ${currentScreen === 'profile' ? 'active' : ''}"
            data-action="navigate"
            data-screen="profile"
            ${closeAttr}
          >
            <i class="bi bi-person-gear" aria-hidden="true"></i>
            <span>Profile &amp; Sign-In Methods</span>
          </button>
        </li>
        <li>
          <button
            type="button"
            class="jh-nav-btn"
            data-action="signout"
            ${closeAttr}
          >
            <i class="bi bi-box-arrow-right" aria-hidden="true"></i>
            <span>Sign Out</span>
          </button>
        </li>
      </ul>
    </div>

    <div class="p-3 border-top" style="border-color: rgba(255,255,255,0.12) !important;">
      <div class="small fw-semibold text-white text-truncate">${escapeHtml(user.name)}</div>
      <div class="small" style="color:#9db2cc;font-size:0.78rem;">
        ${escapeHtml(effectiveRole)} · ${escapeHtml(user.district || 'Dhaka')}
      </div>
    </div>
  `;
}

function renderToastAlert(toast) {
  if (!toast) return '';
  const typeMap = {
    success: { cls: 'alert-success', icon: 'bi-check-circle-fill' },
    info: { cls: 'alert-info', icon: 'bi-info-circle-fill' },
    warning: { cls: 'alert-warning', icon: 'bi-exclamation-triangle-fill' },
    danger: { cls: 'alert-danger', icon: 'bi-exclamation-octagon-fill' }
  };
  const cfg = typeMap[toast.type] || typeMap.info;
  return `
    <div class="alert ${cfg.cls} alert-dismissible d-flex align-items-center gap-2 mb-3 py-2 px-3 shadow-sm" role="status" aria-live="polite">
      <i class="bi ${cfg.icon} flex-shrink-0" aria-hidden="true"></i>
      <div class="small fw-medium flex-grow-1">${escapeHtml(toast.message)}</div>
      <button type="button" class="btn-close position-static p-1 ms-2" aria-label="Close notification" data-action="dismiss-toast"></button>
    </div>
  `;
}

function renderAuthOnlyShell({ state, contentHtml }) {
  const isAdminLogin = state.navigation.screen === 'admin-login';
  const isOnboarding = state.navigation.screen === 'complete-profile';

  return `
    <div class="min-vh-100 d-flex flex-column" style="background-color: var(--jh-warm-bg);" id="top">
      <header class="jh-topbar">
        <div class="d-flex align-items-center gap-2">
          <span class="jh-brand-icon" aria-hidden="true"><i class="bi bi-hammer"></i></span>
          <div>
            <div class="fw-bold" style="color:var(--jh-navy);font-size:1.05rem;">JusticeHammer-BD</div>
            <div class="small text-secondary" style="font-size:0.76rem;">Bangladesh Case Reporting &amp; Legal Assistance</div>
          </div>
        </div>
        <div class="d-flex align-items-center gap-2">
          ${
            isOnboarding
              ? `<button type="button" class="btn btn-outline-danger btn-sm" data-action="signout">
                   <i class="bi bi-box-arrow-right me-1" aria-hidden="true"></i>Sign Out
                 </button>`
              : isAdminLogin
              ? `<button type="button" class="btn btn-outline-secondary btn-sm" data-action="set-auth-mode" data-mode="signin">
                   <i class="bi bi-arrow-left me-1" aria-hidden="true"></i>Public Sign In
                 </button>`
              : `<button type="button" class="btn btn-outline-secondary btn-sm" data-action="set-auth-mode" data-mode="admin-login">
                   <i class="bi bi-shield-lock me-1" aria-hidden="true"></i>Admin Sign In
                 </button>`
          }
        </div>
      </header>

      <main class="jh-content d-flex flex-column justify-content-center" style="max-width: 1040px;">
        ${
          state.database?.offline
            ? `<div class="alert alert-warning d-flex align-items-center gap-2 mb-3 py-2 px-3" role="alert">
                 <i class="bi bi-wifi-off" aria-hidden="true"></i>
                 <div class="small">The MySQL service is unavailable. Check the database connection.</div>
               </div>`
            : ''
        }
        ${renderToastAlert(state.toast)}
        ${contentHtml}
      </main>
    </div>
  `;
}

export function renderAppShell({ state, contentHtml }) {
  if (!state.auth?.ready) {
    return `
      <div class="min-vh-100 d-flex flex-column align-items-center justify-content-center p-4" style="background-color: var(--jh-warm-bg);">
        <div class="spinner-border text-secondary mb-3" role="status" aria-hidden="true"></div>
        <div class="fw-semibold" style="color: var(--jh-navy);">Connecting to JusticeHammer-BD...</div>
      </div>
    `;
  }

  if (
    !state.auth.user ||
    state.auth.needsOnboarding ||
    state.navigation.screen === 'auth' ||
    state.navigation.screen === 'admin-login' ||
    state.navigation.screen === 'complete-profile'
  ) {
    return renderAuthOnlyShell({ state, contentHtml });
  }

  const user = getActiveUser();
  const isOwnerAdmin = Boolean(state.auth.isOwnerAdmin);
  const role = isOwnerAdmin ? 'Admin' : user.role;
  const allNotifs = getNotificationsForActiveRole();
  const unreadNotifs = getUnreadNotificationsForActiveRole();

  const screenTitles = {
    'litigant-dashboard': 'Litigant Dashboard',
    'file-case': 'File a Case',
    'case-details': 'Case Details',
    'lawyer-dashboard': 'Lawyer Dashboard',
    'official-dashboard': 'Official Dashboard',
    'admin-dashboard': 'Admin Dashboard',
    'admin-assignment': 'Admin · Case Assignment',
    'admin-lawyers': 'Admin · Lawyer Verification',
    'admin-records': 'Admin · Records & Officials',
    profile: 'Profile & Sign-In Methods'
  };
  const currentTitle = screenTitles[state.navigation.screen] || 'JusticeHammer-BD';

  return `
    <div class="jh-shell" id="top">
      <!-- Desktop Sidebar -->
      <aside class="jh-sidebar d-none d-lg-flex" aria-label="Primary sidebar navigation">
        ${renderSidebarContent(state, false)}
      </aside>

      <!-- Mobile Navigation Drawer (Bootstrap Offcanvas) -->
      <div
        class="offcanvas offcanvas-start text-bg-dark"
        tabindex="-1"
        id="jhMobileNav"
        aria-labelledby="jhMobileNavLabel"
        style="background-color: var(--jh-navy) !important; width: 280px;"
      >
        <div class="offcanvas-header border-bottom" style="border-color: rgba(255,255,255,0.12) !important;">
          <h2 class="offcanvas-title h6 text-white mb-0" id="jhMobileNavLabel">Navigation Menu</h2>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas" aria-label="Close navigation"></button>
        </div>
        <div class="offcanvas-body p-0 d-flex flex-column">
          ${renderSidebarContent(state, true)}
        </div>
      </div>

      <!-- Main Workspace -->
      <div class="jh-main">
        <header class="jh-topbar">
          <div class="d-flex align-items-center gap-2 min-w-0">
            <button
              type="button"
              class="btn btn-outline-secondary btn-sm d-lg-none"
              data-bs-toggle="offcanvas"
              data-bs-target="#jhMobileNav"
              aria-controls="jhMobileNav"
              aria-label="Open navigation menu"
            >
              <i class="bi bi-list fs-5" aria-hidden="true"></i>
            </button>
            <div class="min-w-0">
              <div class="fw-bold text-truncate" style="color:var(--jh-navy);font-size:1rem;">
                ${escapeHtml(currentTitle)}
              </div>
            </div>
          </div>

          <div class="d-flex align-items-center gap-2 gap-md-3 flex-wrap justify-content-end">
            <span class="jh-badge jh-status-assigned d-none d-md-inline-flex">
              <i class="bi bi-shield-check" aria-hidden="true"></i>
              <span>${escapeHtml(role)}</span>
            </span>

            <!-- Notification Bell -->
            <div class="dropdown">
              <button
                type="button"
                class="btn btn-outline-secondary btn-sm position-relative"
                id="notifDropdownBtn"
                data-bs-toggle="dropdown"
                aria-expanded="false"
                aria-label="Notifications (${unreadNotifs.length} unread)"
              >
                <i class="bi bi-bell" aria-hidden="true"></i>
                ${
                  unreadNotifs.length > 0
                    ? `<span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger tabular-nums">${unreadNotifs.length}</span>`
                    : ''
                }
              </button>
              <div class="dropdown-menu dropdown-menu-end p-0 shadow-sm jh-notif-dropdown" aria-labelledby="notifDropdownBtn">
                <div class="d-flex align-items-center justify-content-between px-3 py-2 border-bottom bg-light">
                  <span class="fw-semibold small">Notifications</span>
                  ${
                    unreadNotifs.length > 0
                      ? `<button type="button" class="btn btn-link btn-sm p-0 text-decoration-none small" data-action="mark-all-read">Mark all read</button>`
                      : '<span class="small text-secondary">All caught up</span>'
                  }
                </div>
                <div style="max-height: 300px; overflow-y: auto;">
                  ${
                    allNotifs.length === 0
                      ? '<div class="p-3 text-center small text-secondary">No notifications yet.</div>'
                      : allNotifs
                          .slice(0, 8)
                          .map(
                            (n) => `
                        <button
                          type="button"
                          class="dropdown-item text-wrap py-2 px-3 jh-notif-item ${n.read ? '' : 'unread'}"
                          data-action="open-notif"
                          data-notif-id="${n.id}"
                          data-case-id="${n.caseId || ''}"
                        >
                          <div class="d-flex justify-content-between align-items-start gap-2">
                            <span class="fw-semibold small text-dark">${escapeHtml(n.title)}</span>
                            ${
                              n.read
                                ? ''
                                : '<span class="badge text-white" style="background-color:var(--jh-teal);font-size:0.65rem;">New</span>'
                            }
                          </div>
                          <div class="small text-secondary mt-1">${escapeHtml(n.message)}</div>
                          <div class="text-muted mt-1" style="font-size:0.72rem;">${formatDateTime(n.createdAt)}</div>
                        </button>
                      `
                          )
                          .join('')
                  }
                </div>
              </div>
            </div>

            <!-- Profile Menu -->
            <div class="dropdown">
              <button
                type="button"
                class="btn btn-outline-secondary btn-sm dropdown-toggle d-inline-flex align-items-center gap-2"
                id="profileMenuBtn"
                data-bs-toggle="dropdown"
                aria-expanded="false"
              >
                <i class="bi bi-person-circle" aria-hidden="true"></i>
                <span class="d-none d-md-inline text-truncate" style="max-width: 140px;">${escapeHtml(user.name)}</span>
              </button>
              <ul class="dropdown-menu dropdown-menu-end shadow-sm" aria-labelledby="profileMenuBtn">
                <li class="px-3 py-2 border-bottom">
                  <div class="fw-semibold small">${escapeHtml(user.name)}</div>
                  <div class="small text-secondary">${escapeHtml(role)} · ${escapeHtml(user.district || 'Dhaka')}</div>
                  <div class="small text-secondary text-truncate" style="max-width: 220px;">${escapeHtml(state.auth.user.email || '')}</div>
                  ${
                    role === 'Lawyer'
                      ? `<div class="small mt-1 ${user.verified ? 'text-success' : 'text-warning'} fw-semibold">${
                          user.verified ? 'Verified Advocate' : 'Pending Verification'
                        }</div>`
                      : ''
                  }
                </li>
                <li>
                  <button type="button" class="dropdown-item small" data-action="navigate" data-screen="profile">
                    <i class="bi bi-person-gear me-2" aria-hidden="true"></i>Profile &amp; Sign-In Methods
                  </button>
                </li>
                <li><hr class="dropdown-divider" /></li>
                <li>
                  <button type="button" class="dropdown-item small text-danger" data-action="signout">
                    <i class="bi bi-box-arrow-right me-2" aria-hidden="true"></i>Sign Out
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </header>

        <main class="jh-content">
          ${
            state.database?.offline
              ? `<div class="alert alert-warning d-flex align-items-center gap-2 mb-3 py-2 px-3" role="alert">
                   <i class="bi bi-wifi-off" aria-hidden="true"></i>
                   <div class="small">The MySQL service is unavailable. Check the database connection.</div>
                 </div>`
              : ''
          }
          ${
            state.database?.error
              ? `<div class="alert alert-danger alert-dismissible d-flex align-items-start gap-2 mb-3 py-2 px-3" role="alert">
                   <i class="bi bi-shield-exclamation mt-1" aria-hidden="true"></i>
                   <div class="small flex-grow-1">
                     <strong>Database/API Error:</strong>
                     <div class="jh-mono mt-1" style="font-size:0.75rem;word-break:break-word;">${escapeHtml(state.database.error)}</div>
                   </div>
                   <button type="button" class="btn-close position-static p-1 ms-2" aria-label="Dismiss error" data-action="dismiss-database-error"></button>
                 </div>`
              : ''
          }
          ${renderToastAlert(state.toast)}
          ${contentHtml}
        </main>
      </div>
    </div>

    <!-- Reusable Confirmation Modal -->
    <div class="modal fade" id="jhConfirmModal" tabindex="-1" aria-labelledby="jhConfirmModalTitle" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h2 class="modal-title h5 mb-0" id="jhConfirmModalTitle">Confirm Action</h2>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body" id="jhConfirmModalBody">
            Are you sure you want to proceed?
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
            <button type="button" class="btn btn-jh-primary" id="jhConfirmModalOkBtn">Confirm</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

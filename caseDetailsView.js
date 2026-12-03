import { CASE_STATUSES, DISTRICTS } from '../data/referenceData.js';
import {
  getActiveUser,
  getCaseById,
  getLawyerRatingStats,
  getOfficialsByDistrict,
  getUserById
} from '../state/appState.js';
import {
  escapeHtml,
  formatBytes,
  formatDateTime,
  renderEmptyState,
  renderInfoBanner,
  renderPriorityBadge,
  renderStatusBadge
} from '../ui/components.js';

function renderRoleActionPanel(state, c, user) {
  const isOwnerAdmin = Boolean(state.auth?.isOwnerAdmin);
  const role = isOwnerAdmin ? 'Admin' : user.role;
  const interests = state.lawyerInterests.filter((i) => i.caseId === c.id);
  const districtOfficials = getOfficialsByDistrict(c.district);

  if (isOwnerAdmin) {
    return `
      <div class="jh-card p-3 mb-4">
        <h3 class="h6 fw-bold mb-2">Admin Official Assignment (${escapeHtml(c.district)} District)</h3>
        <form id="inlineAssignOfficialForm" data-case-id="${c.id}" class="row g-2 align-items-end" novalidate>
          <div class="col-12 col-md-5">
            <label for="inlineOfficialSelect" class="form-label small fw-semibold">Official in ${escapeHtml(c.district)}</label>
            <select id="inlineOfficialSelect" name="officialId" class="form-select form-select-sm" required>
              <option value="">Select district official...</option>
              ${districtOfficials
                .map(
                  (o) =>
                    `<option value="${o.id}" ${c.officialId === o.id ? 'selected' : ''}>${escapeHtml(o.name)} — ${escapeHtml(o.designation || 'District Official')}</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="col-12 col-md-5">
            <label for="inlineAssignNote" class="form-label small fw-semibold">Assignment Note</label>
            <input
              type="text"
              id="inlineAssignNote"
              name="note"
              class="form-control form-control-sm"
              placeholder="Optional instructions for the district official..."
            />
          </div>
          <div class="col-12 col-md-2">
            <button type="submit" class="btn btn-jh-navy btn-sm w-100" ${districtOfficials.length === 0 ? 'disabled' : ''}>Assign</button>
          </div>
        </form>
        ${
          districtOfficials.length === 0
            ? `<div class="form-text text-warning mt-2">No Official accounts exist in ${escapeHtml(c.district)} yet. Promote a registered user in Records &amp; Officials.</div>`
            : ''
        }
      </div>
    `;
  }

  if (role === 'Litigant' && c.litigantUid === user.id) {
    if (c.status === 'Solved' && c.lawyerId) {
      const lawyer = getUserById(c.lawyerId);
      return `
        <div class="jh-card p-3 mb-4">
          <h3 class="h6 fw-bold mb-2">
            ${c.rating ? 'Your Lawyer Rating' : 'Rate Your Selected Lawyer'}
          </h3>
          <p class="small text-secondary mb-3">
            Case marked as <strong>Solved</strong>. Share a 1–5 star rating for ${escapeHtml(lawyer ? lawyer.name : 'your lawyer')}.
          </p>
          <form id="caseRatingForm" data-case-id="${c.id}" novalidate>
            <div class="mb-3">
              <label class="form-label small fw-semibold d-block">Rating (1–5 Stars)</label>
              <div class="d-flex flex-wrap gap-2" role="radiogroup" aria-label="Lawyer rating stars">
                ${[1, 2, 3, 4, 5]
                  .map(
                    (star) => `
                  <label class="jh-star-btn ${(c.rating || 5) >= star ? 'active' : ''}" style="cursor:pointer;">
                    <input
                      type="radio"
                      name="stars"
                      value="${star}"
                      class="visually-hidden"
                      ${(c.rating || 5) === star ? 'checked' : ''}
                    />
                    <i class="bi bi-star-fill" aria-hidden="true"></i>
                    <span class="small fw-semibold ms-1">${star}</span>
                  </label>
                `
                  )
                  .join('')}
              </div>
            </div>
            <div class="mb-3">
              <label for="ratingCommentInput" class="form-label small fw-semibold">Feedback Comment</label>
              <textarea
                id="ratingCommentInput"
                name="comment"
                rows="2"
                class="form-control form-control-sm"
                placeholder="Share how the lawyer assisted with your case..."
              >${escapeHtml(c.ratingComment || '')}</textarea>
            </div>
            <button type="submit" class="btn btn-jh-primary btn-sm">
              <i class="bi bi-star me-1" aria-hidden="true"></i>${c.rating ? 'Update Rating' : 'Submit Rating'}
            </button>
          </form>
        </div>
      `;
    }

    if (!c.lawyerId && interests.length > 0 && c.status !== 'Closed') {
      return `
        <div class="jh-card p-3 mb-4">
          <h3 class="h6 fw-bold mb-1">Next Step: Select an Interested Lawyer</h3>
          <p class="small text-secondary mb-2">
            ${interests.length} verified advocate(s) expressed interest in this case. Open the <strong>Interested Lawyers</strong> tab to select your counsel.
          </p>
          <button type="button" class="btn btn-jh-primary btn-sm" data-action="set-case-tab" data-tab="lawyers">
            Review Interested Lawyers (${interests.length})
          </button>
        </div>
      `;
    }

    return `
      <div class="jh-card-muted p-3 mb-4">
        <div class="fw-semibold small">Litigant Actions</div>
        <p class="small text-secondary mb-0 mt-1">
          ${
            c.lawyerId
              ? 'Your lawyer is actively assigned. Use the Chat tab to communicate or upload extra evidence.'
              : 'Wait for an Admin to assign a district Official and for verified Lawyers to express interest.'
          }
        </p>
      </div>
    `;
  }

  if (role === 'Lawyer') {
    const myInterest = interests.find((i) => i.lawyerUid === user.id || i.id === user.id);
    const isMySelectedCase = c.lawyerId === user.id;

    if (isMySelectedCase && c.status !== 'Solved' && c.status !== 'Closed') {
      return `
        <div class="jh-card p-3 mb-4">
          <h3 class="h6 fw-bold mb-1">Selected Counsel Actions</h3>
          <p class="small text-secondary mb-3">
            You are the selected lawyer for this case. When resolution is complete, mark the case as Solved.
          </p>
          <div class="d-flex flex-wrap gap-2">
            <button type="button" class="btn btn-outline-secondary btn-sm" data-action="set-case-tab" data-tab="chat">
              <i class="bi bi-chat-dots me-1" aria-hidden="true"></i>Open Chat
            </button>
            <button
              type="button"
              class="btn btn-jh-primary btn-sm"
              data-action="confirm-mark-solved"
              data-case-id="${c.id}"
              data-tracking-code="${escapeHtml(c.trackingCode)}"
            >
              <i class="bi bi-check-circle me-1" aria-hidden="true"></i>Mark as Solved
            </button>
          </div>
        </div>
      `;
    }

    if (!c.lawyerId && c.status !== 'Solved' && c.status !== 'Closed') {
      if (!user.verified) {
        return `
          <div class="alert alert-warning small mb-4" role="alert">
            <i class="bi bi-shield-exclamation me-1" aria-hidden="true"></i>
            Your lawyer account is pending Admin verification. Only verified advocates can express interest.
          </div>
        `;
      }
      if (myInterest) {
        return `
          <div class="jh-card p-3 mb-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div>
              <div class="fw-bold small">You expressed interest in this case</div>
              <div class="small text-secondary">Waiting for the litigant to select legal counsel.</div>
            </div>
            <button type="button" class="btn btn-outline-danger btn-sm" data-action="withdraw-interest" data-case-id="${c.id}">
              Withdraw Interest
            </button>
          </div>
        `;
      }
      return `
        <div class="jh-card p-3 mb-4">
          <h3 class="h6 fw-bold mb-2">Express Interest in Representing This Case</h3>
          <form id="expressInterestForm" data-case-id="${c.id}" class="d-flex flex-column gap-2">
            <label for="lawyerPitchNote" class="form-label small fw-semibold mb-0">Brief Note to Litigant (Optional)</label>
            <input
              type="text"
              id="lawyerPitchNote"
              name="note"
              class="form-control form-control-sm"
              placeholder="Mention relevant district court or practice experience..."
            />
            <div>
              <button type="submit" class="btn btn-jh-primary btn-sm">
                <i class="bi bi-hand-thumbs-up me-1" aria-hidden="true"></i>Express Interest
              </button>
            </div>
          </form>
        </div>
      `;
    }
  }

  if (role === 'Official' && c.officialId === user.id) {
    return `
      <div class="jh-card p-3 mb-4">
        <h3 class="h6 fw-bold mb-2">Official Status Update</h3>
        <form id="officialStatusForm" data-case-id="${c.id}" class="row g-2 align-items-end">
          <div class="col-12 col-md-4">
            <label for="officialStatusSelect" class="form-label small fw-semibold">Case Status</label>
            <select id="officialStatusSelect" name="status" class="form-select form-select-sm">
              ${CASE_STATUSES.map(
                (s) => `<option value="${s}" ${c.status === s ? 'selected' : ''}>${s}</option>`
              ).join('')}
            </select>
          </div>
          <div class="col-12 col-md-6">
            <label for="officialRemarkInput" class="form-label small fw-semibold">Official Remark</label>
            <input
              type="text"
              id="officialRemarkInput"
              name="remark"
              class="form-control form-control-sm"
              placeholder="e.g., Hearing date confirmed or documents verified"
            />
          </div>
          <div class="col-12 col-md-2">
            <button type="submit" class="btn btn-jh-primary btn-sm w-100">Update</button>
          </div>
        </form>
      </div>
    `;
  }

  return '';
}

export function renderCaseDetailsView(state) {
  const c = getCaseById(state.navigation.selectedCaseId) || state.cases[0];
  if (!c) {
    return renderEmptyState({
      icon: 'bi-folder-x',
      title: 'No Case Selected',
      message: 'Select a case from your dashboard or file a new case to inspect details.',
      actionLabel: 'Go to Dashboard',
      actionAttr: 'data-action="go-home"'
    });
  }

  const user = getActiveUser();
  const isOwnerAdmin = Boolean(state.auth?.isOwnerAdmin);
  const isParticipant =
    c.litigantUid === user.id ||
    c.officialUid === user.id ||
    c.lawyerUid === user.id;
  const canEditOwnFiledCase = user.role === 'Litigant' && c.litigantUid === user.id &&
    c.status === 'Filed' && !c.lawyerUid && !c.officialUid;

  const litigant = getUserById(c.litigantId);
  const official = c.officialId ? getUserById(c.officialId) : null;
  const lawyer = c.lawyerId ? getUserById(c.lawyerId) : null;
  const tab = state.navigation.caseTab || 'overview';

  const caseTimeline = state.timeline
    .filter((t) => t.caseId === c.id)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const caseEvidence = state.evidence.filter((e) => e.caseId === c.id);
  const caseMessages = state.messages.filter((m) => m.caseId === c.id);
  const caseInterests = state.lawyerInterests.filter((i) => i.caseId === c.id);

  let tabBody = '';

  if (tab === 'overview') {
    tabBody = `
      <div class="row g-4">
        <div class="col-12 col-lg-8">
          <h3 class="h6 fw-bold mb-2">Case Summary</h3>
          <p class="text-body mb-4">${escapeHtml(c.description)}</p>

          ${
            c.rating
              ? `
            <div class="jh-card-muted p-3">
              <div class="fw-bold small mb-1">
                Litigant Service Rating: ${c.rating}/5
                <span class="text-warning ms-1">${'★'.repeat(c.rating)}${'☆'.repeat(5 - c.rating)}</span>
              </div>
              <div class="small text-secondary">${escapeHtml(c.ratingComment || 'No additional comment provided.')}</div>
            </div>
          `
              : ''
          }
        </div>
        <div class="col-12 col-lg-4">
          <div class="jh-card-muted p-3">
            <h3 class="h6 fw-bold mb-3">Assigned People</h3>
            <dl class="small mb-0 d-flex flex-column gap-2">
              <div>
                <dt class="text-secondary fw-medium">Litigant</dt>
                <dd class="fw-semibold mb-0">${escapeHtml(litigant ? litigant.name : 'Citizen Litigant')}</dd>
              </div>
              <div>
                <dt class="text-secondary fw-medium">District Official</dt>
                <dd class="fw-semibold mb-0">
                  ${official ? `${escapeHtml(official.name)} (${escapeHtml(official.district)})` : '<span class="text-muted">Not yet assigned</span>'}
                </dd>
              </div>
              <div>
                <dt class="text-secondary fw-medium">Selected Lawyer</dt>
                <dd class="fw-semibold mb-0">
                  ${lawyer ? `${escapeHtml(lawyer.name)} (${escapeHtml(lawyer.barCouncilId || '')})` : '<span class="text-muted">Not yet selected</span>'}
                </dd>
              </div>
              <div>
                <dt class="text-secondary fw-medium">Filed On</dt>
                <dd class="mb-0 tabular-nums">${formatDateTime(c.createdAt)}</dd>
              </div>
              <div>
                <dt class="text-secondary fw-medium">Last Updated</dt>
                <dd class="mb-0 tabular-nums">${formatDateTime(c.updatedAt)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    `;
  } else if (tab === 'timeline') {
    tabBody = !isParticipant
      ? renderEmptyState({
          icon: 'bi-lock',
          title: 'Private Case Timeline',
          message: 'Timeline history is visible to the litigant, assigned district official, and selected lawyer.'
        })
      : caseTimeline.length === 0
      ? renderEmptyState({
          icon: 'bi-clock-history',
          title: 'No Timeline Events',
          message: 'Timeline updates will appear as actions occur on this case.'
        })
      : `
        <div class="mt-2">
          ${caseTimeline
            .map(
              (t) => `
            <div class="jh-timeline-item">
              <span class="jh-timeline-marker" aria-hidden="true"></span>
              <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div class="fw-bold small" style="color:var(--jh-navy);">
                  ${escapeHtml(t.action)}
                  <span class="fw-normal text-secondary">· ${escapeHtml(t.actorName)} (${escapeHtml(t.actorRole)})</span>
                </div>
                <div class="small text-secondary tabular-nums">${formatDateTime(t.timestamp)}</div>
              </div>
              <div class="small text-secondary mt-1">${escapeHtml(t.note)}</div>
            </div>
          `
            )
            .join('')}
        </div>
      `;
  } else if (tab === 'evidence') {
    tabBody = !isParticipant
      ? renderEmptyState({
          icon: 'bi-lock',
          title: 'Private Case Evidence',
          message: 'Supporting documents are visible to the litigant, assigned district official, and selected lawyer.'
        })
      : `
      <div class="mb-3">
        ${renderInfoBanner(
          'Evidence files are stored securely in MySQL (PDF, JPG, PNG up to 5 MB).'
        )}
      </div>

      <form id="caseEvidenceUploadForm" data-case-id="${c.id}" class="jh-card-muted p-3 mb-3">
        <div class="row g-2 align-items-end">
          <div class="col-12 col-md-8">
            <label for="extraEvidenceFile" class="form-label small fw-semibold">Attach Additional Evidence</label>
            <input
              type="file"
              id="extraEvidenceFile"
              name="evidence"
              class="form-control form-control-sm"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              required
            />
            <div id="extraEvidenceError" class="text-danger small mt-1 d-none" role="alert"></div>
          </div>
          <div class="col-12 col-md-4">
            <button type="submit" class="btn btn-jh-primary btn-sm w-100">
              <i class="bi bi-upload me-1" aria-hidden="true"></i>Attach Evidence
            </button>
          </div>
        </div>
      </form>

      ${
        caseEvidence.length === 0
          ? renderEmptyState({
              icon: 'bi-paperclip',
              title: 'No Evidence Attached',
              message: 'Supporting PDF, JPG, or PNG files attached to this case will appear here.'
            })
          : `
        <div class="table-responsive">
          <table class="table jh-table mb-0">
            <thead>
              <tr>
                <th scope="col">File Name</th>
                <th scope="col">Format / Size</th>
                <th scope="col">Uploaded By</th>
                <th scope="col" class="text-end">Download</th>
              </tr>
            </thead>
            <tbody>
              ${caseEvidence
                .map(
                  (ev) => `
                <tr>
                  <td class="fw-semibold jh-mono small">${escapeHtml(ev.fileName)}</td>
                  <td class="small text-secondary tabular-nums">${escapeHtml(ev.fileType)} · ${formatBytes(ev.fileSizeBytes)}</td>
                  <td class="small">${escapeHtml(ev.uploadedBy)}</td>
                  <td class="text-end">
                    <button
                      type="button"
                      class="btn btn-sm btn-outline-primary"
                      data-action="download-evidence"
                      data-case-id="${c.id}"
                      data-evidence-id="${ev.id}"
                      data-file-name="${escapeHtml(ev.fileName)}"
                    >Download</button>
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
    `;
  } else if (tab === 'chat') {
    tabBody = !isParticipant
      ? renderEmptyState({
          icon: 'bi-lock',
          title: 'Private Case Chat',
          message: 'Case chat is restricted to the litigant, assigned official, and selected lawyer.'
        })
      : `
      <div class="d-flex flex-column gap-2 mb-3" style="max-height: 320px; overflow-y: auto;">
        ${
          caseMessages.length === 0
            ? renderEmptyState({
                icon: 'bi-chat-left-text',
                title: 'No Messages Yet',
                message: 'Start a conversation between the litigant, selected lawyer, and assigned official.'
              })
            : caseMessages
                .map(
                  (m) => `
              <div class="p-3 rounded border ${
                m.senderUid === user.id ? 'bg-light border-secondary-subtle' : 'bg-white'
              }">
                <div class="d-flex justify-content-between align-items-center gap-2 mb-1">
                  <span class="fw-bold small" style="color:var(--jh-navy);">
                    ${escapeHtml(m.senderName)}
                    <span class="fw-normal text-secondary">(${escapeHtml(m.senderRole)})</span>
                  </span>
                  <span class="text-muted small tabular-nums">${formatDateTime(m.timestamp)}</span>
                </div>
                <div class="small">${escapeHtml(m.text)}</div>
              </div>
            `
                )
                .join('')
        }
      </div>

      <form id="caseChatForm" data-case-id="${c.id}" class="d-flex gap-2">
        <label for="chatMessageInput" class="visually-hidden">Message</label>
        <input
          type="text"
          id="chatMessageInput"
          name="message"
          class="form-control"
          placeholder="Write a case update or question..."
          required
        />
        <button type="submit" class="btn btn-jh-primary px-3">
          <i class="bi bi-send me-1" aria-hidden="true"></i>Send
        </button>
      </form>
    `;
  } else if (tab === 'lawyers') {
    tabBody =
      caseInterests.length === 0
        ? renderEmptyState({
            icon: 'bi-briefcase',
            title: 'No Interested Lawyers Yet',
            message: 'Verified advocates who express interest in this case will appear here for litigant selection.'
          })
        : `
          <div class="d-flex flex-column gap-3">
            ${caseInterests
              .map((interest) => {
                const lw = getUserById(interest.lawyerUid);
                const lwName = interest.lawyerName || lw?.name || 'Advocate';
                const lwBarId = interest.barCouncilId || lw?.barCouncilId || '';
                const lwDistrict = interest.district || lw?.district || '';
                const lwSpec = interest.specialization || lw?.specialization || 'General Practice';
                const ratingStats = getLawyerRatingStats(interest.lawyerUid);
                const avg = ratingStats.avg || 'New';
                const isSelected = c.lawyerUid === interest.lawyerUid;
                return `
                  <div class="jh-card-muted p-3 d-flex flex-wrap align-items-center justify-content-between gap-3">
                    <div>
                      <div class="d-flex flex-wrap align-items-center gap-2">
                        <span class="fw-bold" style="color:var(--jh-navy);">${escapeHtml(lwName)}</span>
                        <span class="jh-badge jh-status-assigned">
                          <i class="bi bi-patch-check-fill" aria-hidden="true"></i>
                          <span>${lw?.verified !== false ? 'Verified Advocate' : 'Pending'}</span>
                        </span>
                        ${
                          isSelected
                            ? `<span class="jh-badge jh-status-solved"><i class="bi bi-check-lg" aria-hidden="true"></i><span>Selected Counsel</span></span>`
                            : ''
                        }
                      </div>
                      <div class="small text-secondary mt-1">
                        <span class="jh-mono">${escapeHtml(lwBarId)}</span> ·
                        ${escapeHtml(lwDistrict)} ·
                        ${escapeHtml(lwSpec)} ·
                        Rating: <strong class="tabular-nums">${avg}</strong>${ratingStats.count > 0 ? ` (${ratingStats.count})` : ''}
                      </div>
                      <div class="small mt-2">${escapeHtml(interest.note)}</div>
                    </div>
                    <div>
                      ${
                        c.litigantUid === user.id && !c.lawyerUid && c.status !== 'Solved' && c.status !== 'Closed'
                          ? `<button
                               type="button"
                               class="btn btn-jh-primary btn-sm"
                               data-action="select-lawyer"
                               data-case-id="${c.id}"
                               data-lawyer-id="${interest.lawyerUid}"
                             >
                               Select Lawyer
                             </button>`
                          : ''
                      }
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        `;
  }

  const displayRole = isOwnerAdmin ? 'Admin' : user.role;

  return `
    <!-- Case Selector + Back -->
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
      <button type="button" class="btn btn-outline-secondary btn-sm" data-action="go-home">
        <i class="bi bi-arrow-left me-1" aria-hidden="true"></i>Back to ${escapeHtml(displayRole)} Dashboard
      </button>
      <div class="d-flex align-items-center gap-2">
        <label for="quickCaseSwitch" class="small text-secondary fw-semibold text-nowrap">Switch case:</label>
        <select id="quickCaseSwitch" class="form-select form-select-sm" style="max-width: 280px;" data-action="quick-switch-case">
          ${state.cases
            .map(
              (item) =>
                `<option value="${item.id}" ${item.id === c.id ? 'selected' : ''}>${escapeHtml(item.trackingCode)} — ${escapeHtml(item.title.slice(0, 34))}</option>`
            )
            .join('')}
        </select>
      </div>
    </div>

    <!-- Case Header Card -->
    <section class="jh-card p-4 mb-4" aria-labelledby="caseDetailTitle">
      <div class="d-flex flex-wrap align-items-start justify-content-between gap-3">
        <div>
          <div class="jh-tracking-code fw-semibold small mb-1" style="color:var(--jh-teal-hover);">
            ${escapeHtml(c.trackingCode)} · ${escapeHtml(c.district)} District
          </div>
          <h1 class="h4 fw-bold mb-2" id="caseDetailTitle">${escapeHtml(c.title)}</h1>
          <div class="small text-secondary">
            Litigant: <strong>${escapeHtml(litigant ? litigant.name : 'Citizen Litigant')}</strong> ·
            Official: <strong>${escapeHtml(official ? official.name : 'Unassigned')}</strong> ·
            Lawyer: <strong>${escapeHtml(lawyer ? lawyer.name : 'Unassigned')}</strong>
          </div>
        </div>
        <div class="d-flex flex-wrap align-items-center gap-2">
          ${renderPriorityBadge(c.priority)}
          ${renderStatusBadge(c.status)}
        </div>
      </div>
    </section>

    <!-- Role-Specific Action Box -->
    ${renderRoleActionPanel(state, c, user)}

    ${
      canEditOwnFiledCase
        ? `<section class="jh-card p-3 mb-4">
             <h2 class="h6 fw-bold mb-2">Edit Filed Case</h2>
             <p class="small text-secondary">Only your own case may be edited before it is assigned. Filed cases may be deleted before assignment.</p>
             <form id="editCaseForm" data-case-id="${c.id}" class="row g-2">
               <div class="col-12">
                 <label class="form-label small fw-semibold" for="editCaseTitle">Title</label>
                 <input class="form-control" id="editCaseTitle" name="title" value="${escapeHtml(c.title)}" minlength="6" maxlength="160" required />
               </div>
               <div class="col-12 col-md-6">
                 <label class="form-label small fw-semibold" for="editCaseDistrict">District</label>
                 <select class="form-select" id="editCaseDistrict" name="district" required>
                   ${DISTRICTS.map((d) => `<option value="${escapeHtml(d.name)}" ${c.district === d.name ? 'selected' : ''}>${escapeHtml(d.name)}</option>`).join('')}
                 </select>
               </div>
               <div class="col-12">
                 <label class="form-label small fw-semibold" for="editCaseDescription">Description</label>
                 <textarea class="form-control" id="editCaseDescription" name="description" rows="3" minlength="20" maxlength="4000" required>${escapeHtml(c.description)}</textarea>
               </div>
               <div class="col-12 d-flex flex-wrap gap-2">
                 <button class="btn btn-jh-primary btn-sm" type="submit">Save Changes</button>
                 <button class="btn btn-outline-danger btn-sm" type="button" data-action="confirm-delete-own-case" data-case-id="${c.id}" data-tracking-code="${escapeHtml(c.trackingCode)}">Delete Filed Case</button>
               </div>
             </form>
           </section>`
        : ''
    }

    <!-- Tabs Container -->
    <section class="jh-card">
      <ul class="nav nav-tabs jh-tabs px-3 pt-2 overflow-auto flex-nowrap" role="tablist">
        <li class="nav-item" role="presentation">
          <button type="button" class="nav-link ${tab === 'overview' ? 'active' : ''}" data-action="set-case-tab" data-tab="overview">
            Overview
          </button>
        </li>
        <li class="nav-item" role="presentation">
          <button type="button" class="nav-link ${tab === 'timeline' ? 'active' : ''}" data-action="set-case-tab" data-tab="timeline">
            Timeline (${caseTimeline.length})
          </button>
        </li>
        <li class="nav-item" role="presentation">
          <button type="button" class="nav-link ${tab === 'evidence' ? 'active' : ''}" data-action="set-case-tab" data-tab="evidence">
            Evidence (${caseEvidence.length})
          </button>
        </li>
        <li class="nav-item" role="presentation">
          <button type="button" class="nav-link ${tab === 'chat' ? 'active' : ''}" data-action="set-case-tab" data-tab="chat">
            Chat (${caseMessages.length})
          </button>
        </li>
        <li class="nav-item" role="presentation">
          <button type="button" class="nav-link ${tab === 'lawyers' ? 'active' : ''}" data-action="set-case-tab" data-tab="lawyers">
            Interested Lawyers (${caseInterests.length})
          </button>
        </li>
      </ul>
      <div class="p-4">
        ${tabBody}
      </div>
    </section>
  `;
}

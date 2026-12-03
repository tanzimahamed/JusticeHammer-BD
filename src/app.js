import * as bootstrap from 'bootstrap';
import {
  addCaseEvidence,
  assignOfficial,
  cancelAccountLinkConflict,
  clearDatabaseError,
  clearToast,
  continueWithGoogle,
  deleteCaseWithCascade,
  expressInterest,
  fileCase,
  getActiveUser,
  getState,
  initApiIntegration,
  linkGoogleToAccount,
  linkPasswordToAccount,
  markAllNotificationsRead,
  markCaseSolved,
  markNotificationRead,
  navigate,
  openCase,
  promoteOfficial,
  resetLawyerFilters,
  resetLitigantFilters,
  selectLawyer,
  sendCaseMessage,
  setAuthViewMode,
  setCaseTab,
  setToast,
  signOutSession,
  submitAccountLinkVerification,
  submitCompleteGoogleProfile,
  submitEmailLogin,
  submitEmailRegister,
  submitForgotPassword,
  submitResendVerificationEmail,
  submitOwnerAdminLogin,
  submitRating,
  subscribe,
  downloadEvidence,
  updateCaseDetails,
  updateCaseStatus,
  updateFilter,
  updateOwnProfile,
  validateEvidenceFile,
  verifyLawyer,
  withdrawInterest
} from './state/appState.js';
import { destroyAdminCharts, renderAdminCharts } from './ui/charts.js';
import { escapeHtml, renderAppShell } from './ui/components.js';
import {
  renderAdminLoginView,
  renderAuthView,
  renderCompleteProfileView,
  renderProfileView
} from './views/authView.js';
import { renderFileCaseView, renderLitigantDashboard } from './views/litigantViews.js';
import { renderCaseDetailsView } from './views/caseDetailsView.js';
import { renderLawyerDashboard } from './views/lawyerView.js';
import { renderOfficialDashboard } from './views/officialView.js';
import {
  renderAdminAssignmentView,
  renderAdminDashboard,
  renderAdminLawyersView,
  renderAdminRecordsView
} from './views/adminViews.js';

let rootEl = null;
let pendingConfirmHandler = null;

function openConfirmModal({ title, bodyHtml, confirmLabel = 'Confirm', confirmClass = 'btn-jh-primary', onConfirm }) {
  const modalEl = document.getElementById('jhConfirmModal');
  if (!modalEl) return;
  const titleEl = document.getElementById('jhConfirmModalTitle');
  const bodyEl = document.getElementById('jhConfirmModalBody');
  const okBtn = document.getElementById('jhConfirmModalOkBtn');

  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  okBtn.textContent = confirmLabel;
  okBtn.className = `btn ${confirmClass}`;

  pendingConfirmHandler = onConfirm;
  const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
  modal.show();
}

function renderScreenContent(state) {
  if (!state.auth.user) {
    if (state.navigation.screen === 'admin-login') {
      return renderAdminLoginView(state);
    }
    return renderAuthView(state);
  }

  if (state.auth.needsOnboarding && !state.auth.isOwnerAdmin) {
    return renderCompleteProfileView(state);
  }

  const isOwnerAdmin = Boolean(state.auth.isOwnerAdmin);
  const role = isOwnerAdmin ? 'Admin' : getActiveUser().role;

  switch (state.navigation.screen) {
    case 'admin-login':
      return isOwnerAdmin ? renderAdminDashboard(state) : renderAdminLoginView(state);
    case 'profile':
      return renderProfileView(state);
    case 'litigant-dashboard':
      return renderLitigantDashboard(state);
    case 'file-case':
      return renderFileCaseView(state);
    case 'case-details':
      return renderCaseDetailsView(state);
    case 'lawyer-dashboard':
      return renderLawyerDashboard(state);
    case 'official-dashboard':
      return renderOfficialDashboard(state);
    case 'admin-dashboard':
      return renderAdminDashboard(state);
    case 'admin-assignment':
      return renderAdminAssignmentView(state);
    case 'admin-lawyers':
      return renderAdminLawyersView(state);
    case 'admin-records':
      return renderAdminRecordsView(state);
    default:
      if (role === 'Admin') return renderAdminDashboard(state);
      if (role === 'Lawyer') return renderLawyerDashboard(state);
      if (role === 'Official') return renderOfficialDashboard(state);
      return renderLitigantDashboard(state);
  }
}

function resetFormAfterSuccess(form, submission, isSuccess = (result) => result?.ok) {
  Promise.resolve(submission).then((result) => {
    if (!isSuccess(result)) return;
    form.reset();
    form.classList.remove('was-validated');
    form.querySelectorAll('input, textarea, select').forEach((control) => control.setCustomValidity(''));
  });
}

function nodeKey(node) {
  if (node.nodeType !== Node.ELEMENT_NODE) return null;
  return node.id ? `#${node.id}` : node.getAttribute('data-key');
}

function canMorph(current, desired) {
  return current.nodeType === desired.nodeType &&
    (current.nodeType !== Node.ELEMENT_NODE ||
      (current.nodeName === desired.nodeName && current.namespaceURI === desired.namespaceURI));
}

function syncAttributes(current, desired) {
  for (const attribute of Array.from(current.attributes)) {
    if (!desired.hasAttribute(attribute.name)) current.removeAttribute(attribute.name);
  }
  for (const attribute of Array.from(desired.attributes)) {
    if (current.getAttribute(attribute.name) !== attribute.value) {
      current.setAttribute(attribute.name, attribute.value);
    }
  }
}

function morphChildren(currentParent, desiredParent) {
  let currentIndex = 0;
  for (const desired of Array.from(desiredParent.childNodes)) {
    const remaining = Array.from(currentParent.childNodes).slice(currentIndex);
    const desiredKey = nodeKey(desired);
    let match = desiredKey
      ? remaining.find((node) => nodeKey(node) === desiredKey && canMorph(node, desired))
      : remaining.find((node) => !nodeKey(node) && canMorph(node, desired));

    if (match) {
      const currentAtIndex = currentParent.childNodes[currentIndex];
      if (match !== currentAtIndex) currentParent.insertBefore(match, currentAtIndex || null);
      morphNode(match, desired);
    } else {
      currentParent.insertBefore(desired.cloneNode(true), currentParent.childNodes[currentIndex] || null);
    }
    currentIndex += 1;
  }

  while (currentParent.childNodes.length > currentIndex) {
    currentParent.lastChild.remove();
  }
}

function morphNode(current, desired) {
  if (current.nodeType === Node.TEXT_NODE || current.nodeType === Node.COMMENT_NODE) {
    if (current.nodeValue !== desired.nodeValue) current.nodeValue = desired.nodeValue;
    return;
  }
  if (!canMorph(current, desired)) return;

  const selectedValues = current instanceof HTMLSelectElement
    ? Array.from(current.selectedOptions, (option) => option.value)
    : null;
  syncAttributes(current, desired);
  morphChildren(current, desired);

  if (selectedValues) {
    const availableValues = new Set(Array.from(current.options, (option) => option.value));
    const retainedValues = selectedValues.filter((value) => availableValues.has(value));
    if (retainedValues.length) {
      for (const option of Array.from(current.options)) {
        option.selected = retainedValues.includes(option.value);
      }
    }
  }
}

function renderApp() {
  if (!rootEl) return;
  const state = getState();

  const activeEl = document.activeElement;
  let selectionStart = null;
  let selectionEnd = null;
  if (activeEl instanceof HTMLInputElement || activeEl instanceof HTMLTextAreaElement) {
    selectionStart = activeEl.selectionStart;
    selectionEnd = activeEl.selectionEnd;
  }

  destroyAdminCharts();

  const contentHtml = renderScreenContent(state);
  const template = document.createElement('template');
  template.innerHTML = renderAppShell({ state, contentHtml });
  morphChildren(rootEl, template.content);

  if (activeEl instanceof HTMLElement && activeEl.isConnected && document.activeElement !== activeEl) {
    activeEl.focus();
    if (selectionStart !== null && selectionEnd !== null &&
        typeof activeEl.setSelectionRange === 'function') {
      activeEl.setSelectionRange(selectionStart, selectionEnd);
    }
  }

  if (state.navigation.screen === 'admin-dashboard' && state.auth.isOwnerAdmin && state.cases.length > 0) {
    renderAdminCharts(state);
  }
}

function handleClick(e) {
  const target = e.target.closest('[data-action], [data-filter-click], #jhConfirmModalOkBtn');
  if (!target) return;

  if (target.id === 'jhConfirmModalOkBtn') {
    const modalEl = document.getElementById('jhConfirmModal');
    const modal = modalEl ? bootstrap.Modal.getInstance(modalEl) : null;
    if (modal) modal.hide();
    if (typeof pendingConfirmHandler === 'function') {
      const fn = pendingConfirmHandler;
      pendingConfirmHandler = null;
      fn();
    }
    return;
  }

  const filterClickKey = target.dataset.filterClick;
  if (filterClickKey) {
    updateFilter(filterClickKey, target.dataset.value);
    return;
  }

  const action = target.dataset.action;
  if (!action) return;

  switch (action) {
    case 'go-home': {
      e.preventDefault();
      const st = getState();
      if (!st.auth.user) {
        navigate('auth');
        return;
      }
      if (st.auth.isOwnerAdmin) {
        navigate('admin-dashboard');
        return;
      }
      const role = getActiveUser().role;
      const homeMap = {
        Litigant: 'litigant-dashboard',
        Lawyer: 'lawyer-dashboard',
        Official: 'official-dashboard'
      };
      navigate(homeMap[role] || 'litigant-dashboard');
      break;
    }
    case 'navigate':
      navigate(target.dataset.screen);
      break;
    case 'set-auth-mode':
      setAuthViewMode(target.dataset.mode || 'signin');
      break;
    case 'continue-google':
      continueWithGoogle();
      break;
    case 'resend-verification': {
      const emailInput = document.getElementById('loginEmail');
      if (emailInput instanceof HTMLInputElement && emailInput.reportValidity()) {
        submitResendVerificationEmail(emailInput.value);
      }
      break;
    }
    case 'cancel-link-conflict':
      cancelAccountLinkConflict();
      break;
    case 'link-google-provider':
      linkGoogleToAccount();
      break;
    case 'signout':
      signOutSession();
      break;
    case 'open-case':
      openCase(target.dataset.caseId, target.dataset.tab || 'overview');
      break;
    case 'download-evidence':
      downloadEvidence(target.dataset.caseId, target.dataset.evidenceId, target.dataset.fileName);
      break;
    case 'set-case-tab':
      setCaseTab(target.dataset.tab);
      break;
    case 'dismiss-toast':
      clearToast();
      break;
    case 'dismiss-database-error':
      clearDatabaseError();
      break;
    case 'mark-all-read':
      markAllNotificationsRead();
      break;
    case 'open-notif': {
      markNotificationRead(target.dataset.notifId);
      if (target.dataset.caseId) {
        openCase(target.dataset.caseId);
      }
      break;
    }
    case 'reset-litigant-filters':
      resetLitigantFilters();
      break;
    case 'reset-lawyer-filters':
      resetLawyerFilters();
      break;
    case 'withdraw-interest':
      withdrawInterest(target.dataset.caseId);
      break;
    case 'select-lawyer':
      selectLawyer(target.dataset.caseId, target.dataset.lawyerId);
      break;
    case 'select-official-case':
      updateFilter('officialSelectedCaseId', target.dataset.caseId);
      break;
    case 'admin-select-case':
      navigate('admin-assignment', { caseId: target.dataset.caseId });
      break;
    case 'confirm-mark-solved': {
      const caseId = target.dataset.caseId;
      const trackingCode = target.dataset.trackingCode;
      openConfirmModal({
        title: 'Mark Case as Solved',
        bodyHtml: `<p class="mb-2">Confirm marking case <span class="jh-mono fw-bold">${escapeHtml(trackingCode)}</span> as <strong>Solved</strong>?</p><p class="small text-secondary mb-0">The litigant will be notified and invited to submit a 1–5 star rating.</p>`,
        confirmLabel: 'Mark as Solved',
        confirmClass: 'btn-jh-primary',
        onConfirm: () => markCaseSolved(caseId)
      });
      break;
    }
    case 'confirm-verify-lawyer': {
      const lawyerId = target.dataset.lawyerId;
      const lawyerName = target.dataset.lawyerName;
      const nextVerified = target.dataset.nextVerified === 'true';
      openConfirmModal({
        title: nextVerified ? 'Verify Advocate Account' : 'Revoke Verification',
        bodyHtml: nextVerified
          ? `<p class="mb-0">Approve Bangladesh Bar Council verification for <strong>${escapeHtml(lawyerName)}</strong>? They will be able to express interest in open cases.</p>`
          : `<p class="mb-0">Revoke verification status for <strong>${escapeHtml(lawyerName)}</strong>?</p>`,
        confirmLabel: nextVerified ? 'Approve Verification' : 'Revoke Verification',
        confirmClass: nextVerified ? 'btn-jh-primary' : 'btn-danger',
        onConfirm: () => verifyLawyer(lawyerId, nextVerified)
      });
      break;
    }
    case 'confirm-delete-case': {
      const caseId = target.dataset.caseId;
      const trackingCode = target.dataset.trackingCode;
      openConfirmModal({
        title: 'Delete Case & Linked Records',
        bodyHtml: `<p class="mb-2">Permanently delete <span class="jh-mono fw-bold">${escapeHtml(trackingCode)}</span> from MySQL?</p><p class="small text-danger mb-0">This will remove the case and its linked records. Filer deletion is limited to unassigned cases in Filed status.</p>`,
        confirmLabel: 'Delete Permanently',
        confirmClass: 'btn-danger',
        onConfirm: () => deleteCaseWithCascade(caseId)
      });
      break;
    }
    case 'confirm-delete-own-case': {
      const caseId = target.dataset.caseId;
      const trackingCode = target.dataset.trackingCode;
      openConfirmModal({
        title: 'Delete Filed Case',
        bodyHtml: `<p class="mb-2">Permanently delete <span class="jh-mono fw-bold">${escapeHtml(trackingCode)}</span>?</p><p class="small text-danger mb-0">You can delete only your own unassigned case while it is still Filed. Linked case records will be removed.</p>`,
        confirmLabel: 'Delete Case',
        confirmClass: 'btn-danger',
        onConfirm: () => deleteCaseWithCascade(caseId).then((result) => {
          if (result.ok) navigate('litigant-dashboard');
        })
      });
      break;
    }
    default:
      break;
  }
}

function handleChange(e) {
  const target = e.target;

  if (target.dataset.action === 'quick-switch-case') {
    openCase(target.value, getState().navigation.caseTab);
    return;
  }

  if (target.dataset.action === 'admin-pick-assign-case') {
    navigate('admin-assignment', { caseId: target.value });
    return;
  }

  if (target.dataset.filter && target.tagName === 'SELECT') {
    updateFilter(target.dataset.filter, target.value);
    return;
  }

  // Toggle lawyer conditional fields on registration & onboarding forms
  if (target.id === 'regRole') {
    const isLawyer = target.value === 'Lawyer';
    const barWrap = document.getElementById('regLawyerFields');
    const specWrap = document.getElementById('regLawyerSpecWrap');
    const barInput = document.getElementById('regBarId');
    if (barWrap && specWrap && barInput) {
      barWrap.classList.toggle('d-none', !isLawyer);
      specWrap.classList.toggle('d-none', !isLawyer);
      barInput.required = isLawyer;
    }
    return;
  }

  // Validate file input immediately on selection
  if (target.id === 'caseEvidence' || target.id === 'extraEvidenceFile') {
    const file = target.files?.[0];
    const errorEl = document.getElementById(
      target.id === 'caseEvidence' ? 'evidenceValidationError' : 'extraEvidenceError'
    );
    if (errorEl) {
      const check = validateEvidenceFile(file);
      if (!check.ok) {
        errorEl.textContent = check.error;
        errorEl.classList.remove('d-none');
        target.setCustomValidity(check.error);
      } else {
        errorEl.textContent = '';
        errorEl.classList.add('d-none');
        target.setCustomValidity('');
      }
    }
    return;
  }

  // Update visual star highlight on rating radio change
  if (target.name === 'stars' && target.closest('#caseRatingForm')) {
    const val = Number(target.value);
    const labels = target.closest('#caseRatingForm').querySelectorAll('.jh-star-btn');
    labels.forEach((lbl, idx) => {
      lbl.classList.toggle('active', idx + 1 <= val);
    });
  }
}

function handleInput(e) {
  const target = e.target;
  if (target.dataset.filter && target.tagName === 'INPUT') {
    updateFilter(target.dataset.filter, target.value);
  }
}

function handleSubmit(e) {
  const form = e.target;
  if (!(form instanceof HTMLFormElement)) return;
  e.preventDefault();

  if (form.id === 'loginForm') {
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, submitEmailLogin({
      email: String(fd.get('email') || ''),
      password: String(fd.get('password') || '')
    }));
    return;
  }

  if (form.id === 'registerForm') {
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, submitEmailRegister({
      name: String(fd.get('name') || ''),
      phone: String(fd.get('phone') || ''),
      email: String(fd.get('email') || ''),
      password: String(fd.get('password') || ''),
      role: String(fd.get('role') || 'Litigant'),
      district: String(fd.get('district') || 'Dhaka'),
      barCouncilId: String(fd.get('barCouncilId') || ''),
      specialization: String(fd.get('specialization') || '')
    }));
    return;
  }

  if (form.id === 'forgotPasswordForm') {
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, submitForgotPassword({ email: String(fd.get('email') || '') }));
    return;
  }

  if (form.id === 'linkConflictForm') {
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, submitAccountLinkVerification({ password: String(fd.get('password') || '') }));
    return;
  }

  if (form.id === 'completeProfileForm') {
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, submitCompleteGoogleProfile({
      name: String(fd.get('name') || ''),
      phone: String(fd.get('phone') || ''),
      role: String(fd.get('role') || 'Litigant'),
      district: String(fd.get('district') || 'Dhaka'),
      barCouncilId: String(fd.get('barCouncilId') || ''),
      specialization: String(fd.get('specialization') || '')
    }));
    return;
  }

  if (form.id === 'adminLoginForm') {
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, submitOwnerAdminLogin({
      email: String(fd.get('email') || ''),
      password: String(fd.get('password') || '')
    }));
    return;
  }

  if (form.id === 'updateProfileForm') {
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, updateOwnProfile({
      name: String(fd.get('name') || ''),
      phone: String(fd.get('phone') || ''),
      district: String(fd.get('district') || 'Dhaka'),
      barCouncilId: String(fd.get('barCouncilId') || ''),
      specialization: String(fd.get('specialization') || '')
    }));
    return;
  }

  if (form.id === 'linkPasswordForm') {
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, linkPasswordToAccount(String(fd.get('password') || '')));
    return;
  }

  if (form.id === 'editCaseForm') {
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, updateCaseDetails(form.dataset.caseId, {
      title: String(fd.get('title') || ''),
      description: String(fd.get('description') || ''),
      district: String(fd.get('district') || '')
    }));
    return;
  }

  if (form.id === 'fileCaseForm') {
    const fileInput = document.getElementById('caseEvidence');
    const file = fileInput?.files?.[0] || null;
    const fileCheck = validateEvidenceFile(file);
    const errorEl = document.getElementById('evidenceValidationError');
    if (!fileCheck.ok) {
      if (errorEl) {
        errorEl.textContent = fileCheck.error;
        errorEl.classList.remove('d-none');
      }

      fileInput?.setCustomValidity(fileCheck.error);
    } else {
      fileInput?.setCustomValidity('');
    }

    form.classList.add('was-validated');
    if (!form.checkValidity()) return;

    const fd = new FormData(form);
    const submission = fileCase({
      title: String(fd.get('title') || ''),
      description: String(fd.get('description') || ''),
      district: String(fd.get('district') || ''),
      priority: String(fd.get('priority') || 'Medium'),
      evidenceFile: file
    });
    resetFormAfterSuccess(form, submission, (created) => Boolean(created));
    submission.then(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    return;
  }

  if (form.id === 'caseEvidenceUploadForm') {
    const caseId = form.dataset.caseId;
    const fileInput = document.getElementById('extraEvidenceFile');
    const file = fileInput?.files?.[0] || null;
    if (!file) return;
    const submission = addCaseEvidence(caseId, file);
    resetFormAfterSuccess(form, submission);
    submission.then((res) => {
      if (res && !res.ok) {
        const errEl = document.getElementById('extraEvidenceError');
        if (errEl) {
          errEl.textContent = res.error;
          errEl.classList.remove('d-none');
        }
      }
    });
    return;
  }

  if (form.id === 'caseChatForm') {
    const caseId = form.dataset.caseId;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, sendCaseMessage(caseId, String(fd.get('message') || '')));
    return;
  }

  if (form.id === 'expressInterestForm') {
    const caseId = form.dataset.caseId;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, expressInterest(caseId, String(fd.get('note') || '')));
    return;
  }

  if (form.id === 'caseRatingForm') {
    const caseId = form.dataset.caseId;
    const fd = new FormData(form);
    const submission = submitRating(caseId, fd.get('stars'), String(fd.get('comment') || ''));
    resetFormAfterSuccess(form, submission);
    submission.then((res) => {
      if (res && !res.ok) setToast('danger', res.error);
    });
    return;
  }

  if (form.id === 'officialStatusForm') {
    const caseId = form.dataset.caseId;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, updateCaseStatus(caseId, String(fd.get('status') || ''), String(fd.get('remark') || '')));
    return;
  }

  if (form.id === 'inlineAssignOfficialForm') {
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;
    const caseId = form.dataset.caseId;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, assignOfficial(caseId, String(fd.get('officialId') || ''), String(fd.get('note') || '')));
    return;
  }

  if (form.id === 'adminAssignForm') {
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, assignOfficial(
      String(fd.get('caseId') || ''),
      String(fd.get('officialId') || ''),
      String(fd.get('note') || '')
    ));
    return;
  }

  if (form.id === 'promoteOfficialForm') {
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;
    const fd = new FormData(form);
    resetFormAfterSuccess(form, promoteOfficial({
      userUid: String(fd.get('userUid') || ''),
      district: String(fd.get('district') || 'Dhaka'),
      designation: String(fd.get('designation') || '')
    }));
  }
}

export function mountJusticeHammerApp(container) {
  rootEl = container;
  subscribe(renderApp);
  renderApp();
  initApiIntegration();

  rootEl.addEventListener('click', handleClick);
  rootEl.addEventListener('change', handleChange);
  rootEl.addEventListener('input', handleInput);
  rootEl.addEventListener('submit', handleSubmit);
}

import {
  ACCEPTED_EVIDENCE_EXTENSIONS,
  ACCEPTED_EVIDENCE_TYPES,
  DISTRICTS,
  MAX_EVIDENCE_SIZE_BYTES
} from '../data/referenceData.js';
import { apiRequest, resetCsrfToken, setCsrfToken } from '../api/client.js';

const ROLE_DEFAULT_SCREEN = {
  Litigant: 'litigant-dashboard',
  Lawyer: 'lawyer-dashboard',
  Official: 'official-dashboard',
  Admin: 'admin-dashboard'
};
const ADMIN_SCREENS = new Set([
  'admin-dashboard', 'admin-assignment', 'admin-lawyers', 'admin-records'
]);

function createInitialState() {
  const initialAuthMode = typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('auth') === 'forgot'
    ? 'forgot'
    : 'signin';
  return {
    auth: {
      ready: false, busy: false, user: null, isOwnerAdmin: false,
      needsOnboarding: false, authViewMode: initialAuthMode, pendingLinkConflict: null,
      passwordResetFeedback: null, adminLoginError: null
    },
    database: { connectionChecked: false, offline: false, error: null },
    profile: null,
    privateInfo: null,
    users: [],
    userBuckets: { all: [], lawyers: [], officials: [] },
    cases: [],
    caseBuckets: { all: [], mine: [], open: [], lawyerAssigned: [], officialAssigned: [] },
    timeline: [],
    evidence: [],
    messages: [],
    lawyerInterests: [],
    notifications: [],
    ratingStats: [],
    districts: DISTRICTS,
    navigation: { screen: 'auth', selectedCaseId: null, caseTab: 'overview', lastFiledCaseId: null },
    filters: {
      litigantSearch: '', litigantStatus: 'All', lawyerTab: 'open',
      lawyerDistrict: 'All', lawyerStatus: 'All', lawyerPriority: 'All',
      officialSearch: '', officialStatus: 'All', officialSelectedCaseId: null
    },
    adminAudit: { lastDeleteResult: null },
    toast: null
  };
}

let state = createInitialState();
const listeners = new Set();
let refreshTimer = null;
let refreshInProgress = false;

export function getState() { return state; }
export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function notify() { listeners.forEach((listener) => listener(state)); }
export function setToast(type, message) {
  state.toast = { id: Date.now(), type, message };
  notify();
}
export function clearToast() { state.toast = null; notify(); }
export function clearDatabaseError() { state.database.error = null; notify(); }

function clearSessionData() {
  state.auth.user = null;
  state.auth.isOwnerAdmin = false;
  state.auth.needsOnboarding = false;
  state.profile = null;
  state.privateInfo = null;
  state.users = [];
  state.userBuckets = { all: [], lawyers: [], officials: [] };
  state.cases = [];
  state.caseBuckets = { all: [], mine: [], open: [], lawyerAssigned: [], officialAssigned: [] };
  state.timeline = [];
  state.evidence = [];
  state.messages = [];
  state.lawyerInterests = [];
  state.notifications = [];
  state.ratingStats = [];
  state.navigation.selectedCaseId = null;
  state.navigation.lastFiledCaseId = null;
}

function applyPayload(payload) {
  state.profile = payload.profile || null;
  state.privateInfo = payload.privateInfo || null;
  state.users = payload.users || [];
  state.userBuckets = {
    all: state.auth.isOwnerAdmin ? state.users : [],
    lawyers: state.users.filter((user) => user.role === 'Lawyer'),
    officials: state.users.filter((user) => user.role === 'Official')
  };
  state.cases = (payload.cases || []).map((item) => ({
    ...item,
    litigantId: item.litigantUid || '',
    officialId: item.officialUid || '',
    lawyerId: item.lawyerUid || '',
    rating: Number(item.rating) > 0 ? Number(item.rating) : null
  }));
  state.caseBuckets = {
    all: state.auth.isOwnerAdmin ? state.cases : [],
    mine: state.cases.filter((item) => item.litigantUid === state.auth.user?.uid),
    open: state.cases.filter((item) => !item.lawyerUid && !['Solved', 'Closed'].includes(item.status)),
    lawyerAssigned: state.cases.filter((item) => item.lawyerUid === state.auth.user?.uid),
    officialAssigned: state.cases.filter((item) => item.officialUid === state.auth.user?.uid)
  };
  state.timeline = payload.timeline || [];
  state.evidence = payload.evidence || [];
  state.messages = payload.messages || [];
  state.lawyerInterests = payload.lawyerInterests || [];
  state.notifications = payload.notifications || [];
  state.ratingStats = payload.ratingStats || [];
  state.districts = payload.districts?.length ? payload.districts : DISTRICTS;
  state.auth.needsOnboarding = Boolean(payload.needsOnboarding);
  state.auth.isOwnerAdmin = state.profile?.role === 'Admin';

  if (state.navigation.selectedCaseId &&
      !state.cases.some((item) => item.id === state.navigation.selectedCaseId)) {
    state.navigation.selectedCaseId = state.cases[0]?.id || null;
  }
  if (!state.navigation.selectedCaseId && state.cases.length) {
    state.navigation.selectedCaseId = state.cases[0].id;
  }
  if (state.auth.needsOnboarding) {
    state.auth.authViewMode = 'complete-profile';
    state.navigation.screen = 'complete-profile';
  } else if (state.auth.user) {
    const role = state.auth.isOwnerAdmin ? 'Admin' : state.profile?.role || 'Litigant';
    if (state.navigation.screen === 'auth' || state.navigation.screen === 'admin-login' ||
        state.navigation.screen === 'complete-profile' ||
        (!state.auth.isOwnerAdmin && ADMIN_SCREENS.has(state.navigation.screen))) {
      state.navigation.screen = ROLE_DEFAULT_SCREEN[role] || 'litigant-dashboard';
    }
  }
}

function refreshedDataSnapshot() {
  return JSON.stringify({
    profile: state.profile,
    privateInfo: state.privateInfo,
    users: state.users,
    userBuckets: state.userBuckets,
    cases: state.cases,
    caseBuckets: state.caseBuckets,
    timeline: state.timeline,
    evidence: state.evidence,
    messages: state.messages,
    lawyerInterests: state.lawyerInterests,
    notifications: state.notifications,
    ratingStats: state.ratingStats,
    districts: state.districts,
    needsOnboarding: state.auth.needsOnboarding,
    isOwnerAdmin: state.auth.isOwnerAdmin,
    screen: state.navigation.screen,
    selectedCaseId: state.navigation.selectedCaseId,
    offline: state.database.offline,
    error: state.database.error
  });
}

async function refreshState(showErrors = false) {
  if (!state.auth.user || refreshInProgress) return;
  refreshInProgress = true;
  const previousSnapshot = refreshedDataSnapshot();
  try {
    applyPayload(await apiRequest('/api/state'));
    state.database.error = null;
    state.database.offline = false;
    if (previousSnapshot !== refreshedDataSnapshot()) notify();
  } catch (error) {
    if (error?.status === 401) {
      if (refreshTimer) window.clearInterval(refreshTimer);
      refreshTimer = null;
      clearSessionData();
      state.navigation.screen = 'auth';
    }
    state.database.error = error instanceof Error ? error.message : String(error);
    state.database.offline = true;
    if (showErrors) setToast('danger', state.database.error);
    else if (previousSnapshot !== refreshedDataSnapshot()) notify();
  } finally {
    refreshInProgress = false;
  }
}

export async function initApiIntegration() {
  try {
    const health = await apiRequest('/api/health');
    state.database.connectionChecked = true;
    state.database.offline = !health.ok;
    const session = await apiRequest('/api/auth/session');
    if (session.user) {
      state.auth.user = {
        uid: session.user.id,
        email: session.user.email || '',
        displayName: session.user.name || '',
        emailVerified: true,
        providerIds: session.user.providerIds || []
      };
      await refreshState();
      refreshTimer = window.setInterval(() => refreshState(), 5000);
    } else {
      clearSessionData();
    }
  } catch (error) {
    state.database.connectionChecked = true;
    state.database.offline = true;
    state.database.error = error instanceof Error ? error.message : String(error);
  }
  state.auth.ready = true;
  notify();
}
export function getActiveUser() {
  if (state.profile) return state.profile;
  if (state.auth.user) {
    return {
      id: state.auth.user.uid,
      uid: state.auth.user.uid,
      name: state.auth.user.displayName || state.auth.user.email || 'User',
      role: 'Litigant',
      district: 'Dhaka',
      verified: false
    };
  }
  return { id: '', name: 'Guest', role: 'Litigant', district: 'Dhaka', verified: false };
}
export function getUserById(userId) {
  return state.users.find((user) => user.id === userId) ||
    (state.profile?.id === userId ? state.profile : null);
}
export function getCaseById(caseId) { return state.cases.find((item) => item.id === caseId) || null; }
export function getOfficialsByDistrict(district) {
  return state.userBuckets.officials.filter((official) => official.district === district);
}
export function getLawyerRatingStats(uid) {
  const saved = state.ratingStats.find((rating) => rating.lawyerUid === uid);
  if (!saved) return { avg: null, count: 0 };
  const avg = Number(saved.avg);
  return { avg: Number.isFinite(avg) && avg ? avg.toFixed(1) : null, count: Number(saved.count) || 0 };
}
export function getNotificationsForActiveRole() { return state.notifications; }
export function getUnreadNotificationsForActiveRole() {
  return state.notifications.filter((notification) => !notification.read);
}

export function setAuthViewMode(mode) {
  state.auth.authViewMode = mode;
  if (mode !== 'forgot') state.auth.passwordResetFeedback = null;
  state.navigation.screen = mode === 'admin-login' ? 'admin-login' : 'auth';
  notify();
}
export function navigate(screen, params = {}) {
  if (ADMIN_SCREENS.has(screen) && !state.auth.isOwnerAdmin) {
    setToast('danger', 'Administrative access is restricted.');
    return;
  }
  state.navigation.screen = screen;
  if (params.caseId) state.navigation.selectedCaseId = params.caseId;
  notify();
}
export function openCase(caseId, tab = 'overview') {
  state.navigation.selectedCaseId = caseId;
  state.navigation.caseTab = tab;
  state.navigation.screen = 'case-details';
  notify();
}
export function setCaseTab(tab) { state.navigation.caseTab = tab; notify(); }
export function updateFilter(key, value) { state.filters[key] = value; notify(); }
export function resetLitigantFilters() {
  state.filters.litigantSearch = '';
  state.filters.litigantStatus = 'All';
  notify();
}
export function resetLawyerFilters() {
  state.filters.lawyerDistrict = 'All';
  state.filters.lawyerStatus = 'All';
  state.filters.lawyerPriority = 'All';
  notify();
}

function toUserShape(user) {
  return {
    uid: user.id,
    id: user.id,
    email: user.email,
    displayName: user.name,
    emailVerified: true,
    providerIds: user.providerIds || []
  };
}
async function authenticate(path, credentials) {
  state.auth.busy = true;
  state.database.error = null;
  notify();
  try {
    const response = await apiRequest(path, {
      method: 'POST',
      body: JSON.stringify(credentials)
    });
    setCsrfToken(response.csrfToken);
    state.auth.user = toUserShape(response.user);
    state.auth.isOwnerAdmin = response.user.role === 'Admin';
    await refreshState();
    if (refreshTimer) window.clearInterval(refreshTimer);
    refreshTimer = window.setInterval(() => refreshState(), 5000);
    return { ok: true, user: response.user };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  } finally {
    state.auth.busy = false;
    notify();
  }
}

export async function continueWithGoogle() {
  window.location.assign('/api/auth/google/start');
  return { ok: true };
}
export async function submitAccountLinkVerification() {
  return { ok: false, error: 'Account linking is not available. Sign in with the method already registered.' };
}
export function cancelAccountLinkConflict() {
  state.auth.pendingLinkConflict = null;
  state.auth.authViewMode = 'signin';
  notify();
}
export async function submitCompleteGoogleProfile(payload) {
  return updateOwnProfile(payload);
}
export async function submitEmailRegister(payload) {
  state.auth.busy = true;
  notify();
  try {
    await apiRequest('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) });
    setToast('success', 'Account created. Verify your email before signing in; the local verification link is printed in the server terminal.');
    state.auth.authViewMode = 'signin';
    return { ok: true };
  } catch (error) {
    setToast('danger', error instanceof Error ? error.message : String(error));
    return { ok: false };
  } finally {
    state.auth.busy = false;
    notify();
  }
}
export async function submitEmailLogin(credentials) {
  const result = await authenticate('/api/auth/login', credentials);
  if (result.ok) setToast('success', `Signed in as ${result.user.email}.`);
  else setToast('danger', result.error);
  return result;
}
export async function submitResendVerificationEmail(email) {
  state.auth.busy = true;
  notify();
  try {
    await apiRequest('/api/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
    setToast('info', 'If an unverified account exists for that email, a verification link has been sent.');
    return { ok: true };
  } catch (error) {
    setToast('danger', error instanceof Error ? error.message : String(error));
    return { ok: false };
  } finally {
    state.auth.busy = false;
    notify();
  }
}
export async function submitForgotPassword({ email }) {
  state.auth.busy = true;
  state.auth.passwordResetFeedback = null;
  notify();
  try {
    await apiRequest('/api/auth/password-reset', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
    state.auth.passwordResetFeedback = {
      type: 'success',
      message: 'If an account exists for that email, reset instructions have been sent. Check your inbox and spam folder.'
    };
    setToast('success', 'If an account exists for that email, reset instructions have been sent.');
    return { ok: true };
  } catch (error) {
    state.auth.passwordResetFeedback = {
      type: 'error',
      message: error instanceof Error ? error.message : 'We could not send the reset request. Please try again.'
    };
    setToast('danger', error instanceof Error ? error.message : String(error));
    return { ok: false };
  } finally {
    state.auth.busy = false;
    notify();
  }
}
export async function submitOwnerAdminLogin(credentials) {
  const result = await authenticate('/api/auth/login', credentials);
  if (!result.ok || result.user?.role !== 'Admin') {
    if (result.ok) await signOutSession();
    state.auth.adminLoginError = result.error || 'Only the owner administrator may sign in here.';
    notify();
    return { ok: false, error: state.auth.adminLoginError };
  }
  state.navigation.screen = 'admin-dashboard';
  setToast('success', 'Owner administrator authenticated.');
  notify();
  return result;
}
export async function signOutSession() {
  if (refreshTimer) window.clearInterval(refreshTimer);
  refreshTimer = null;
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    resetCsrfToken();
    clearSessionData();
    state.auth.authViewMode = 'signin';
    state.navigation.screen = 'auth';
    setToast('info', 'Signed out successfully.');
  } catch (error) {
    setToast('danger', error instanceof Error ? error.message : 'Sign out failed.');
  }
}
export async function linkGoogleToAccount() {
  setToast('danger', 'Account linking is not currently supported.');
  return { ok: false };
}
export async function linkPasswordToAccount() {
  setToast('danger', 'Account linking is not currently supported.');
  return { ok: false };
}
export async function updateOwnProfile(payload) {
  state.auth.busy = true;
  try {
    await apiRequest('/api/profile', { method: 'PUT', body: JSON.stringify(payload) });
    await refreshState();
    setToast('success', 'Profile details saved to MySQL.');
    return { ok: true };
  } catch (error) {
    setToast('danger', error instanceof Error ? error.message : 'Unable to update profile.');
    return { ok: false };
  } finally { state.auth.busy = false; notify(); }
}

export function validateEvidenceFile(file) {
  if (!file) return { ok: true };
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!ACCEPTED_EVIDENCE_TYPES.includes(file.type) &&
      !ACCEPTED_EVIDENCE_EXTENSIONS.includes(ext)) {
    return { ok: false, error: `Unsupported file format "${file.name}". Only PDF, JPG, and PNG files are accepted.` };
  }
  if (file.size < 1 || file.size > MAX_EVIDENCE_SIZE_BYTES) {
    return { ok: false, error: `File "${file.name}" must be no larger than 5 MB.` };
  }
  return { ok: true };
}
function evidenceForm(file) {
  const form = new FormData();
  form.append('evidence', file);
  return form;
}
export async function fileCase(payload) {
  try {
    const form = new FormData();
    form.append('title', payload.title);
    form.append('description', payload.description);
    form.append('district', payload.district);
    form.append('priority', payload.priority);
    if (payload.evidenceFile) form.append('evidence', payload.evidenceFile);
    const created = await apiRequest('/api/cases', { method: 'POST', body: form });
    state.navigation.lastFiledCaseId = created.id;
    await refreshState();
    setToast('success', `Case filed! Tracking code ${created.trackingCode} saved to MySQL.`);
    return created;
  } catch (error) {
    setToast('danger', error instanceof Error ? error.message : 'Failed to file case.');
    return null;
  }
}
async function mutate(path, method, body, successMessage) {
  try {
    await apiRequest(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
    await refreshState();
    if (successMessage) setToast('success', successMessage);
    return { ok: true };
  } catch (error) {
    setToast('danger', error instanceof Error ? error.message : 'The operation failed.');
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
export function assignOfficial(caseId, officialId, note = '') {
  return mutate(`/api/admin/cases/${encodeURIComponent(caseId)}/assign-official`, 'POST',
    { officialId, note }, 'District Official assigned.');
}
export function expressInterest(caseId, note = '') {
  return mutate(`/api/cases/${encodeURIComponent(caseId)}/interests`, 'POST', { note }, 'Interest submitted.');
}
export function withdrawInterest(caseId) {
  return mutate(`/api/cases/${encodeURIComponent(caseId)}/interests`, 'DELETE');
}
export function selectLawyer(caseId, lawyerId) {
  return mutate(`/api/cases/${encodeURIComponent(caseId)}/select-lawyer`, 'POST',
    { lawyerId }, 'Lawyer selected.');
}
export function markCaseSolved(caseId, note = '') {
  return updateCaseStatus(caseId, 'Solved', note || 'Case resolution completed and marked as Solved.');
}
export async function submitRating(caseId, stars, comment = '') {
  return mutate(`/api/cases/${encodeURIComponent(caseId)}/ratings`, 'POST',
    { rating: Number(stars), comment }, 'Rating saved.');
}
export function updateCaseStatus(caseId, status, remark = '') {
  return mutate(`/api/cases/${encodeURIComponent(caseId)}/status`, 'PATCH', { status, remark }, 'Case status updated.');
}
export async function addCaseEvidence(caseId, file) {
  const check = validateEvidenceFile(file);
  if (!check.ok) return check;
  try {
    await apiRequest(`/api/cases/${encodeURIComponent(caseId)}/evidence`, {
      method: 'POST', body: evidenceForm(file)
    });
    await refreshState();
    setToast('success', `Evidence file stored in MySQL: ${file.name}.`);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Evidence upload failed.' };
  }
}
export function updateCaseDetails(caseId, details) {
  return mutate(`/api/cases/${encodeURIComponent(caseId)}`, 'PATCH', details, 'Case details updated.');
}
export async function downloadEvidence(caseId, evidenceId, fileName) {
  try {
    const response = await fetch(`/api/cases/${encodeURIComponent(caseId)}/evidence/${encodeURIComponent(evidenceId)}`, {
      credentials: 'same-origin'
    });
    if (!response.ok) throw new Error('Evidence download was denied.');
    const url = URL.createObjectURL(await response.blob());
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
    return { ok: true };
  } catch (error) {
    setToast('danger', error instanceof Error ? error.message : String(error));
    return { ok: false };
  }
}
export function sendCaseMessage(caseId, message) {
  return mutate(`/api/cases/${encodeURIComponent(caseId)}/messages`, 'POST', { message });
}
export function markNotificationRead(id) {
  return mutate(`/api/notifications/${encodeURIComponent(id)}/read`, 'PATCH');
}
export function markAllNotificationsRead() {
  return mutate('/api/notifications/read-all', 'POST');
}
export function verifyLawyer(uid, verified) {
  return mutate(`/api/admin/lawyers/${encodeURIComponent(uid)}/verify`, 'POST', { verified });
}
export function promoteOfficial({ userUid, district, designation }) {
  return mutate(`/api/admin/officials/${encodeURIComponent(userUid)}/promote`, 'POST', { district, designation });
}
export async function deleteCaseWithCascade(caseId) {
  const result = await mutate(`/api/cases/${encodeURIComponent(caseId)}`, 'DELETE');
  if (result.ok) {
    state.adminAudit.lastDeleteResult = { executedAt: new Date().toLocaleTimeString() };
    notify();
  }
  return result;
}


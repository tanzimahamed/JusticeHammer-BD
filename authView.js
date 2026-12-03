import { DISTRICTS } from '../data/referenceData.js';
import { getActiveUser } from '../state/appState.js';
import { escapeHtml } from '../ui/components.js';

export function renderAuthView(state) {
  const mode = state.auth.authViewMode || 'signin';
  const busy = state.auth.busy;

  if (mode === 'link-conflict' && state.auth.pendingLinkConflict) {
    const conflict = state.auth.pendingLinkConflict;
    return `
      <div class="row justify-content-center">
        <div class="col-12 col-md-8 col-lg-6">
          <section class="jh-card p-4" aria-labelledby="linkAccountHeading">
            <div class="d-flex align-items-center gap-2 mb-2">
              <i class="bi bi-link-45deg fs-4" style="color:var(--jh-teal);" aria-hidden="true"></i>
              <h1 class="h4 fw-bold mb-0" id="linkAccountHeading">Verify &amp; Link Existing Account</h1>
            </div>
            <p class="small text-secondary mb-3">
              An account already exists for <strong>${escapeHtml(conflict.email)}</strong> using Email &amp; Password.
              Enter your password once to verify ownership and link Google Sign-In without losing your saved profile or cases.
            </p>

            <form id="linkConflictForm" novalidate>
              <div class="mb-3">
                <label class="form-label fw-semibold small">Account Email</label>
                <input type="email" class="form-control bg-light" value="${escapeHtml(conflict.email)}" readonly />
              </div>

              <div class="mb-3">
                <label for="linkVerifyPassword" class="form-label fw-semibold small">Existing Password <span class="text-danger">*</span></label>
                <input
                  type="password"
                  class="form-control"
                  id="linkVerifyPassword"
                  name="password"
                  placeholder="Enter your existing password"
                  minlength="6"
                  required
                />
                <div class="invalid-feedback">Please enter your existing account password.</div>
              </div>

              <div class="d-flex flex-wrap gap-2">
                <button type="submit" class="btn btn-jh-primary flex-grow-1 py-2" ${busy ? 'disabled' : ''}>
                  ${busy ? 'Verifying & Linking...' : 'Verify Password & Link Google'}
                </button>
                <button type="button" class="btn btn-outline-secondary" data-action="cancel-link-conflict" ${busy ? 'disabled' : ''}>
                  Cancel
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    `;
  }

  return `
    <div class="row justify-content-center">
      <div class="col-12 col-lg-10">
        <div class="jh-card overflow-hidden">
          <div class="row g-0">
            <!-- Left Civic Information Panel -->
            <div class="col-12 col-md-5 p-4 text-white d-flex flex-column justify-content-between" style="background-color: var(--jh-navy);">
              <div>
                <div class="jh-badge mb-3" style="background-color: rgba(13,148,136,0.22); color: #99f6e4; border-color: rgba(153,246,228,0.3);">
                  <i class="bi bi-shield-check" aria-hidden="true"></i>
                  <span>Verified Civic Access</span>
                </div>
                <h1 class="h3 fw-bold text-white mb-2">JusticeHammer-BD</h1>
                <p class="small mb-4" style="color: #cbd5e1;">
                  Report legal grievances, attach supporting documents, connect with Bar Council verified advocates, and track district case progress across Bangladesh.
                </p>

                <ul class="list-unstyled small d-flex flex-column gap-2 mb-0" style="color: #e2e8f0;">
                  <li class="d-flex align-items-start gap-2">
                    <i class="bi bi-check-circle-fill mt-1" style="color: #2dd4bf;" aria-hidden="true"></i>
                    <span>Unique tracking codes for every submitted case</span>
                  </li>
                  <li class="d-flex align-items-start gap-2">
                    <i class="bi bi-check-circle-fill mt-1" style="color: #2dd4bf;" aria-hidden="true"></i>
                    <span>Direct case timeline &amp; messaging with assigned counsel</span>
                  </li>
                  <li class="d-flex align-items-start gap-2">
                    <i class="bi bi-check-circle-fill mt-1" style="color: #2dd4bf;" aria-hidden="true"></i>
                    <span>Litigant and Lawyer public access only</span>
                  </li>
                </ul>
              </div>

              <div class="pt-4 mt-4 border-top" style="border-color: rgba(255,255,255,0.14) !important;">
                <div class="small" style="color: #94a3b8;">
                  Official &amp; Owner Admin accounts are provisioned separately and are not eligible for public registration.
                </div>
              </div>
            </div>

            <!-- Right Auth Forms -->
            <div class="col-12 col-md-7 p-4">
              <div class="btn-group w-100 mb-4" role="tablist" aria-label="Authentication mode">
                <button
                  type="button"
                  class="btn ${mode === 'signin' ? 'btn-jh-navy' : 'btn-outline-secondary'}"
                  data-action="set-auth-mode"
                  data-mode="signin"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  class="btn ${mode === 'register' ? 'btn-jh-navy' : 'btn-outline-secondary'}"
                  data-action="set-auth-mode"
                  data-mode="register"
                >
                  Create Account
                </button>
              </div>

              ${
                mode === 'forgot'
                  ? `
                <section aria-labelledby="forgotHeading" aria-busy="${busy}">
                  <h2 class="h5 fw-bold mb-1" id="forgotHeading">Forgot your password?</h2>
                  <p class="small text-secondary mb-3">
                    Enter your account email and we will send a secure password reset link if an account is registered with it.
                  </p>
                  ${
                    state.auth.passwordResetFeedback
                      ? `<div class="alert ${state.auth.passwordResetFeedback.type === 'success' ? 'alert-success' : 'alert-danger'} small py-2 mb-3" role="${state.auth.passwordResetFeedback.type === 'success' ? 'status' : 'alert'}" aria-live="polite">
                           ${escapeHtml(state.auth.passwordResetFeedback.message)}
                         </div>`
                      : ''
                  }
                  <form id="forgotPasswordForm" novalidate>
                    <div class="mb-3">
                      <label for="forgotEmail" class="form-label fw-semibold small">Email Address <span class="text-danger">*</span></label>
                      <input
                        type="email"
                        class="form-control"
                        id="forgotEmail"
                        name="email"
                        placeholder="you@example.com"
                        required
                      />
                      <div class="invalid-feedback">Please enter a valid email address.</div>
                    </div>
                    <div class="d-flex flex-wrap gap-2">
                      <button type="submit" class="btn btn-jh-primary flex-grow-1 py-2" ${busy ? 'disabled' : ''}>
                        ${busy ? '<span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Sending...' : 'Send Reset Link'}
                      </button>
                      <button type="button" class="btn btn-outline-secondary" data-action="set-auth-mode" data-mode="signin" ${busy ? 'disabled' : ''}>
                        Back to Sign In
                      </button>
                    </div>
                  </form>
                </section>
              `
                  : mode === 'register'
                  ? `
                <section aria-labelledby="registerHeading">
                  <h2 class="h5 fw-bold mb-1" id="registerHeading">Create a Public Account</h2>
                  <p class="small text-secondary mb-3">
                    Register as a Litigant or Lawyer using Google or your email and password.
                  </p>

                  <button
                    type="button"
                    class="btn btn-outline-dark w-100 py-2 mb-3 d-flex align-items-center justify-content-center gap-2 fw-semibold"
                    data-action="continue-google"
                    ${busy ? 'disabled' : ''}
                  >
                    <i class="bi bi-google" aria-hidden="true"></i>
                    <span>Continue with Google</span>
                  </button>

                  <div class="d-flex align-items-center gap-2 my-3">
                    <hr class="flex-grow-1 m-0" />
                    <span class="small text-secondary">or register with email</span>
                    <hr class="flex-grow-1 m-0" />
                  </div>

                  <form id="registerForm" novalidate>
                    <div class="row g-3">
                      <div class="col-12 col-sm-6">
                        <label for="regRole" class="form-label fw-semibold small">Account Type <span class="text-danger">*</span></label>
                        <select id="regRole" name="role" class="form-select" required>
                          <option value="Litigant">Litigant (Citizen)</option>
                          <option value="Lawyer">Lawyer (Advocate)</option>
                        </select>
                      </div>

                      <div class="col-12 col-sm-6">
                        <label for="regDistrict" class="form-label fw-semibold small">District <span class="text-danger">*</span></label>
                        <select id="regDistrict" name="district" class="form-select" required>
                          <option value="">Select district...</option>
                          ${DISTRICTS.map(
                            (d) => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`
                          ).join('')}
                        </select>
                        <div class="invalid-feedback">Please select your district.</div>
                      </div>

                      <div class="col-12 col-sm-6">
                        <label for="regName" class="form-label fw-semibold small">Full Name <span class="text-danger">*</span></label>
                        <input
                          type="text"
                          class="form-control"
                          id="regName"
                          name="name"
                          placeholder="e.g., Nafisa Tabassum"
                          minlength="2"
                          maxlength="120"
                          required
                        />
                        <div class="invalid-feedback">Enter your full name (at least 2 characters).</div>
                      </div>

                      <div class="col-12 col-sm-6">
                        <label for="regPhone" class="form-label fw-semibold small">Phone Number <span class="text-danger">*</span></label>
                        <input
                          type="tel"
                          class="form-control"
                          id="regPhone"
                          name="phone"
                          placeholder="+880 17XX-XXXXXX"
                          minlength="6"
                          maxlength="32"
                          required
                        />
                        <div class="invalid-feedback">Enter a valid phone number.</div>
                      </div>

                      <div class="col-12 col-sm-6">
                        <label for="regEmail" class="form-label fw-semibold small">Email <span class="text-danger">*</span></label>
                        <input
                          type="email"
                          class="form-control"
                          id="regEmail"
                          name="email"
                          placeholder="name@example.com"
                          required
                        />
                        <div class="invalid-feedback">Please enter a valid email address.</div>
                      </div>

                      <div class="col-12 col-sm-6">
                        <label for="regPassword" class="form-label fw-semibold small">Password <span class="text-danger">*</span></label>
                        <input
                          type="password"
                          class="form-control"
                          id="regPassword"
                          name="password"
                          placeholder="Minimum 12 characters"
                          minlength="12"
                          required
                        />
                        <div class="invalid-feedback">Password must be at least 12 characters.</div>
                      </div>

                      <!-- Lawyer-only conditional fields -->
                      <div class="col-12 col-sm-6 d-none" id="regLawyerFields">
                        <label for="regBarId" class="form-label fw-semibold small">Bar Council ID <span class="text-danger">*</span></label>
                        <input
                          type="text"
                          class="form-control jh-mono"
                          id="regBarId"
                          name="barCouncilId"
                          placeholder="e.g., BD-BAR-2024-1180"
                          maxlength="60"
                        />
                        <div class="invalid-feedback">Bar Council ID is required for lawyers.</div>
                      </div>

                      <div class="col-12 col-sm-6 d-none" id="regLawyerSpecWrap">
                        <label for="regSpecialization" class="form-label fw-semibold small">Practice Area</label>
                        <input
                          type="text"
                          class="form-control"
                          id="regSpecialization"
                          name="specialization"
                          placeholder="e.g., Civil & Property Law"
                          maxlength="120"
                        />
                      </div>
                    </div>

                    <div class="form-text mt-2">
                      Lawyer accounts require owner-admin verification before expressing interest in cases.
                    </div>

                    <button type="submit" class="btn btn-jh-primary w-100 py-2 mt-3" ${busy ? 'disabled' : ''}>
                      ${busy ? 'Creating Account...' : 'Create Account'}
                    </button>
                  </form>
                </section>
              `
                  : `
                <section aria-labelledby="loginHeading">
                  <h2 class="h5 fw-bold mb-1" id="loginHeading">Sign In to Your Account</h2>
                  <p class="small text-secondary mb-3">
                    Continue with Google or sign in with your registered Email and Password.
                  </p>

                  <button
                    type="button"
                    class="btn btn-outline-dark w-100 py-2 mb-3 d-flex align-items-center justify-content-center gap-2 fw-semibold"
                    data-action="continue-google"
                    ${busy ? 'disabled' : ''}
                  >
                    <i class="bi bi-google" aria-hidden="true"></i>
                    <span>Continue with Google</span>
                  </button>

                  <div class="d-flex align-items-center gap-2 my-3">
                    <hr class="flex-grow-1 m-0" />
                    <span class="small text-secondary">or sign in with email</span>
                    <hr class="flex-grow-1 m-0" />
                  </div>

                  <form id="loginForm" novalidate>
                    <div class="mb-3">
                      <label for="loginEmail" class="form-label fw-semibold small">Email Address <span class="text-danger">*</span></label>
                      <input
                        type="email"
                        class="form-control"
                        id="loginEmail"
                        name="email"
                        placeholder="you@example.com"
                        required
                      />
                      <div class="invalid-feedback">Please enter a valid email address.</div>
                    </div>

                    <div class="mb-2">
                      <div class="d-flex justify-content-between align-items-center">
                        <label for="loginPassword" class="form-label fw-semibold small mb-1">Password <span class="text-danger">*</span></label>
                        <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none small" data-action="set-auth-mode" data-mode="forgot">
                          Forgot password?
                        </button>
                      </div>
                      <input
                        type="password"
                        class="form-control"
                        id="loginPassword"
                        name="password"
                        placeholder="Enter your password"
                        minlength="6"
                        required
                      />
                      <div class="invalid-feedback">Password must be at least 6 characters.</div>
                    </div>

                    <button type="submit" class="btn btn-jh-primary w-100 py-2 mt-3" ${busy ? 'disabled' : ''}>
                      <i class="bi bi-box-arrow-in-right me-1" aria-hidden="true"></i>
                      ${busy ? 'Signing In...' : 'Sign In'}
                    </button>
                    <button type="button" class="btn btn-outline-secondary w-100 py-2 mt-2" data-action="resend-verification" ${busy ? 'disabled' : ''}>
                      Resend Verification Email
                    </button>
                  </form>
                </section>
              `
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderCompleteProfileView(state) {
  const signedInUser = state.auth.user || {};
  const existingProfile = state.profile || {};
  const existingPrivate = state.privateInfo || {};
  const busy = state.auth.busy;

  return `
    <div class="row justify-content-center">
      <div class="col-12 col-md-9 col-lg-7">
        <section class="jh-card p-4" aria-labelledby="onboardingHeading">
          <h1 class="h4 fw-bold mb-1" id="onboardingHeading">Complete Your Profile</h1>
          <p class="small text-secondary mb-4">
            Welcome${signedInUser.email ? `, ${escapeHtml(signedInUser.email)}` : ''}. Please provide the remaining required details once so we can open your dashboard.
          </p>

          <form id="completeProfileForm" novalidate>
            <div class="row g-3">
              <div class="col-12 col-sm-6">
                <label for="onboardName" class="form-label fw-semibold small">Full Name <span class="text-danger">*</span></label>
                <input
                  type="text"
                  class="form-control"
                  id="onboardName"
                  name="name"
                  value="${escapeHtml(existingProfile.name || signedInUser.displayName || '')}"
                  placeholder="Enter your full name"
                  minlength="2"
                  maxlength="120"
                  required
                />
                <div class="invalid-feedback">Please enter your full name (at least 2 characters).</div>
              </div>

              <div class="col-12 col-sm-6">
                <label for="onboardPhone" class="form-label fw-semibold small">Phone Number <span class="text-danger">*</span></label>
                <input
                  type="tel"
                  class="form-control"
                  id="onboardPhone"
                  name="phone"
                  value="${escapeHtml(existingPrivate.phone || '')}"
                  placeholder="+880 17XX-XXXXXX"
                  minlength="6"
                  maxlength="32"
                  required
                />
                <div class="invalid-feedback">Please enter your phone number.</div>
              </div>

              <div class="col-12 col-sm-6">
                <label for="regRole" class="form-label fw-semibold small">Account Type <span class="text-danger">*</span></label>
                <select id="regRole" name="role" class="form-select" required ${existingProfile.role ? 'disabled' : ''}>
                  <option value="Litigant" ${existingProfile.role === 'Litigant' ? 'selected' : ''}>Litigant (Citizen)</option>
                  <option value="Lawyer" ${existingProfile.role === 'Lawyer' ? 'selected' : ''}>Lawyer (Advocate)</option>
                </select>
                ${
                  existingProfile.role
                    ? `<input type="hidden" name="role" value="${escapeHtml(existingProfile.role)}" />`
                    : ''
                }
              </div>

              <div class="col-12 col-sm-6">
                <label for="onboardDistrict" class="form-label fw-semibold small">District <span class="text-danger">*</span></label>
                <select id="onboardDistrict" name="district" class="form-select" required>
                  <option value="">Select district...</option>
                  ${DISTRICTS.map(
                    (d) =>
                      `<option value="${escapeHtml(d.name)}" ${
                        (existingProfile.district || 'Dhaka') === d.name ? 'selected' : ''
                      }>${escapeHtml(d.name)}</option>`
                  ).join('')}
                </select>
                <div class="invalid-feedback">Please select your district.</div>
              </div>

              <div class="col-12 col-sm-6 ${existingProfile.role === 'Lawyer' ? '' : 'd-none'}" id="regLawyerFields">
                <label for="regBarId" class="form-label fw-semibold small">Bar Council ID <span class="text-danger">*</span></label>
                <input
                  type="text"
                  class="form-control jh-mono"
                  id="regBarId"
                  name="barCouncilId"
                  value="${escapeHtml(existingProfile.barCouncilId || '')}"
                  placeholder="e.g., BD-BAR-2024-1180"
                  maxlength="60"
                />
                <div class="invalid-feedback">Bar Council ID is required for lawyers.</div>
              </div>

              <div class="col-12 col-sm-6 ${existingProfile.role === 'Lawyer' ? '' : 'd-none'}" id="regLawyerSpecWrap">
                <label for="regSpecialization" class="form-label fw-semibold small">Practice Area</label>
                <input
                  type="text"
                  class="form-control"
                  id="regSpecialization"
                  name="specialization"
                  value="${escapeHtml(existingProfile.specialization || '')}"
                  placeholder="e.g., Civil & Property Law"
                  maxlength="120"
                />
              </div>
            </div>

            <button type="submit" class="btn btn-jh-primary w-100 py-2 mt-4" ${busy ? 'disabled' : ''}>
              ${busy ? 'Saving Profile...' : 'Save Profile & Continue'}
            </button>
          </form>
        </section>
      </div>
    </div>
  `;
}

export function renderAdminLoginView(state) {
  const busy = state.auth.busy;
  const err = state.auth.adminLoginError;

  return `
    <div class="row justify-content-center">
      <div class="col-12 col-md-7 col-lg-5">
        <section class="jh-card p-4" aria-labelledby="adminLoginHeading">
          <div class="d-flex align-items-center gap-2 mb-2">
            <span class="jh-brand-icon" style="background-color: var(--jh-navy);" aria-hidden="true">
              <i class="bi bi-shield-lock"></i>
            </span>
            <div>
              <h1 class="h4 fw-bold mb-0" id="adminLoginHeading">Admin Sign In</h1>
              <div class="small text-secondary">Restricted Owner Access Only</div>
            </div>
          </div>

          <p class="small text-secondary mb-4">
            Sign in using the owner Email and Password credentials. Privileged access requires a verified owner UID, an Admin custom claim, and Email/Password authentication.
          </p>

          ${
            err
              ? `<div class="alert alert-danger small py-2 mb-3" role="alert">
                   <i class="bi bi-exclamation-octagon-fill me-1" aria-hidden="true"></i>${escapeHtml(err)}
                 </div>`
              : ''
          }

          <form id="adminLoginForm" novalidate>
            <div class="mb-3">
              <label for="adminEmail" class="form-label fw-semibold small">Owner Email <span class="text-danger">*</span></label>
              <input
                type="email"
                class="form-control"
                id="adminEmail"
                name="email"
                placeholder="Enter owner email"
                autocomplete="username"
                required
              />
              <div class="invalid-feedback">Please enter a valid email address.</div>
            </div>

            <div class="mb-4">
              <label for="adminPassword" class="form-label fw-semibold small">Password <span class="text-danger">*</span></label>
              <input
                type="password"
                class="form-control"
                id="adminPassword"
                name="password"
                placeholder="Enter password"
                autocomplete="current-password"
                minlength="6"
                required
              />
              <div class="invalid-feedback">Password is required.</div>
            </div>

            <button type="submit" class="btn btn-jh-navy w-100 py-2" ${busy ? 'disabled' : ''}>
              <i class="bi bi-lock-fill me-1" aria-hidden="true"></i>
              ${busy ? 'Verifying Credentials...' : 'Sign In as Owner Admin'}
            </button>
          </form>
        </section>
      </div>
    </div>
  `;
}

export function renderProfileView(state) {
  const user = getActiveUser();
  const signedInUser = state.auth.user || {};
  const priv = state.privateInfo || {};
  const providers = signedInUser.providerIds || [];
  const hasGoogle = providers.includes('google');
  const hasPassword = providers.includes('password');
  const isOwnerAdmin = Boolean(state.auth.isOwnerAdmin);

  return `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
      <div>
        <h1 class="h3 fw-bold mb-1">Profile &amp; Sign-In Methods</h1>
        <p class="text-secondary small mb-0">
          Your profile and cases are keyed by your account ID (<span class="jh-mono">${escapeHtml(signedInUser.uid || '')}</span>).
        </p>
      </div>
      <button type="button" class="btn btn-outline-secondary btn-sm" data-action="go-home">
        <i class="bi bi-arrow-left me-1" aria-hidden="true"></i>Back to Dashboard
      </button>
    </div>

    <div class="row g-4">
      <div class="col-12 col-lg-7">
        <section class="jh-card p-4" aria-labelledby="profileDetailsHeading">
          <h2 class="h5 fw-bold mb-3" id="profileDetailsHeading">Account Profile</h2>
          <form id="updateProfileForm" novalidate>
            <div class="row g-3">
              <div class="col-12 col-sm-6">
                <label class="form-label fw-semibold small">Account Type</label>
                <input type="text" class="form-control bg-light" value="${escapeHtml(isOwnerAdmin ? 'Admin (Owner)' : user.role)}" readonly />
              </div>
              <div class="col-12 col-sm-6">
                <label class="form-label fw-semibold small">Email</label>
                <input type="email" class="form-control bg-light" value="${escapeHtml(signedInUser.email || priv.email || '')}" readonly />
              </div>
              <div class="col-12 col-sm-6">
                <label for="profileName" class="form-label fw-semibold small">Full Name <span class="text-danger">*</span></label>
                <input
                  type="text"
                  class="form-control"
                  id="profileName"
                  name="name"
                  value="${escapeHtml(user.name || '')}"
                  minlength="2"
                  maxlength="120"
                  required
                />
              </div>
              <div class="col-12 col-sm-6">
                <label for="profilePhone" class="form-label fw-semibold small">Phone Number <span class="text-danger">*</span></label>
                <input
                  type="tel"
                  class="form-control"
                  id="profilePhone"
                  name="phone"
                  value="${escapeHtml(priv.phone || '')}"
                  minlength="6"
                  maxlength="32"
                  required
                />
              </div>
              <div class="col-12 col-sm-6">
                <label for="profileDistrict" class="form-label fw-semibold small">District</label>
                <select id="profileDistrict" name="district" class="form-select" required>
                  ${DISTRICTS.map(
                    (d) =>
                      `<option value="${escapeHtml(d.name)}" ${user.district === d.name ? 'selected' : ''}>${escapeHtml(d.name)}</option>`
                  ).join('')}
                </select>
              </div>
              ${
                user.role === 'Lawyer'
                  ? `
                <div class="col-12 col-sm-6">
                  <label for="profileBarId" class="form-label fw-semibold small">Bar Council ID</label>
                  <input type="text" class="form-control jh-mono" id="profileBarId" name="barCouncilId" value="${escapeHtml(user.barCouncilId || '')}" maxlength="60" />
                </div>
                <div class="col-12">
                  <label for="profileSpec" class="form-label fw-semibold small">Practice Area</label>
                  <input type="text" class="form-control" id="profileSpec" name="specialization" value="${escapeHtml(user.specialization || '')}" maxlength="120" />
                </div>
              `
                  : ''
              }
            </div>
            <button type="submit" class="btn btn-jh-primary mt-4 px-4">Save Profile Changes</button>
          </form>
        </section>
      </div>

      <div class="col-12 col-lg-5">
        <section class="jh-card p-4" aria-labelledby="linkedProvidersHeading">
          <h2 class="h5 fw-bold mb-2" id="linkedProvidersHeading">Sign-In Methods</h2>
          <p class="small text-secondary mb-3">
            Authentication is managed by the JusticeHammer-BD backend and MySQL sessions.
          </p>

          <div class="d-flex flex-column gap-3">
            <div class="jh-card-muted p-3 d-flex align-items-center justify-content-between gap-2">
              <div>
                <div class="fw-semibold small"><i class="bi bi-google me-1" aria-hidden="true"></i>Google Sign-In</div>
                <div class="small ${hasGoogle ? 'text-success' : 'text-secondary'}">${hasGoogle ? 'Linked' : 'Not linked'}</div>
              </div>
              ${
                hasGoogle || isOwnerAdmin
                  ? `<span class="jh-badge ${hasGoogle ? 'jh-status-solved' : 'jh-status-closed'}">${hasGoogle ? 'Active' : 'Unavailable for Admin'}</span>`
                  : `<button type="button" class="btn btn-sm btn-outline-dark" data-action="continue-google">Continue with Google</button>`
              }
            </div>

            <div class="jh-card-muted p-3">
              <div class="d-flex align-items-center justify-content-between gap-2 mb-2">
                <div>
                  <div class="fw-semibold small"><i class="bi bi-key me-1" aria-hidden="true"></i>Email &amp; Password</div>
                  <div class="small ${hasPassword ? 'text-success' : 'text-secondary'}">${hasPassword ? 'Linked' : 'Not linked'}</div>
                </div>
                <span class="jh-badge ${hasPassword ? 'jh-status-solved' : 'jh-status-filed'}">${hasPassword ? 'Active' : 'Not configured'}</span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  `;
}

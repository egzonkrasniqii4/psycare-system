export const PATIENT_LOGIN = "/login";
export const STAFF_LOGIN = "/staff/login";

const KEY = "psycare_login_path";

// Migrate older per-tab value so new tabs still open staff login, not patient login.
if (!localStorage.getItem(KEY) && sessionStorage.getItem(KEY)) {
  localStorage.setItem(KEY, sessionStorage.getItem(KEY));
}

export function isStaffRole(role) {
  return role === "admin" || role === "therapist";
}

export function loginPathFor(role) {
  return role === "patient" ? PATIENT_LOGIN : STAFF_LOGIN;
}

export function rememberLogin(role) {
  // Shared across tabs so "Shiko raportin" in a new tab still knows staff vs patient.
  localStorage.setItem(KEY, loginPathFor(role));
}

/** Where to send someone whose session ended: the login page they used last. */
export function lastLoginPath() {
  return localStorage.getItem(KEY) === STAFF_LOGIN ? STAFF_LOGIN : PATIENT_LOGIN;
}

export function isLoginPath(pathname) {
  return pathname.startsWith(PATIENT_LOGIN) || pathname.startsWith(STAFF_LOGIN);
}

export const PATIENT_LOGIN = "/login";
export const STAFF_LOGIN = "/staff/login";

const KEY = "psycare_login_path";

export function isStaffRole(role) {
  return role === "admin" || role === "therapist";
}

export function loginPathFor(role) {
  return role === "patient" ? PATIENT_LOGIN : STAFF_LOGIN;
}

export function rememberLogin(role) {
  // Per tab, so each portal remembers its own login page.
  sessionStorage.setItem(KEY, loginPathFor(role));
}

/** Where to send someone whose session ended: the login page they used last in this tab. */
export function lastLoginPath() {
  return sessionStorage.getItem(KEY) === STAFF_LOGIN ? STAFF_LOGIN : PATIENT_LOGIN;
}

export function isLoginPath(pathname) {
  return pathname.startsWith(PATIENT_LOGIN) || pathname.startsWith(STAFF_LOGIN);
}

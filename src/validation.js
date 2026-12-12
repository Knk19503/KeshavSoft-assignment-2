// Input cleaning + validation. kschema validates again on insert/update
// (schema file), this layer exists to give friendly, field-level messages.
import { validationError } from './errors.js';

export const STATUSES = ['Waiting', 'Called', 'Completed'];

const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u;
const MOBILE_RE = /^[6-9][0-9]{9}$/;

export function normaliseName(raw) {
  return String(raw ?? '').trim().replace(/\s+/g, ' ');
}

/** Accepts "98765 43210", "+91-98765-43210", "09876543210" -> "9876543210" */
export function normaliseMobile(raw) {
  let d = String(raw ?? '').replace(/[\s()-]/g, '');
  if (d.startsWith('+91')) d = d.slice(3);
  else if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d;
}

export function validatePatient(input) {
  const body = input && typeof input === 'object' ? input : {};
  const name = normaliseName(body.name);
  const mobile = normaliseMobile(body.mobile);
  const fields = {};
  if (name.length < 2 || name.length > 60 || !NAME_RE.test(name)) {
    fields.name = 'Enter the patient name (2-60 letters; spaces . \' - allowed).';
  }
  if (!MOBILE_RE.test(mobile)) {
    fields.mobile = 'Enter a valid 10-digit mobile number (starts with 6-9).';
  }
  if (Object.keys(fields).length) throw validationError(fields);
  return { name, mobile };
}

export function validateStatus(status) {
  if (!STATUSES.includes(status)) {
    throw validationError({ status: `Status must be one of: ${STATUSES.join(', ')}.` });
  }
  return status;
}

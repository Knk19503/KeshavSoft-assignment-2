// Pure: state snapshot in, json-to-tag specs out.
import { timeOf } from '/shared/format.js';

export function nowSpec(current) {
  if (!current) {
    return [
      { tagName: 'div', classList: 'label', textContent: 'NO APPOINTMENT CALLED YET' },
      { tagName: 'div', classList: 'meta', textContent: 'Please wait — your number will appear here.' },
    ];
  }
  const called = current.status === 'Called';
  return [
    { tagName: 'div', classList: 'label', textContent: called ? 'NOW CALLING' : 'LAST CALLED' },
    { tagName: 'div', classList: 'token', textContent: current.appointmentNo },
    { tagName: 'div', classList: 'patient', textContent: current.name },
    { tagName: 'span', classList: `badge badge-${current.status.toLowerCase()}`, textContent: called ? 'Called — please proceed to the doctor' : current.status },
    { tagName: 'div', classList: 'meta', textContent: `Called at ${timeOf(current.calledAt)}${current.completedAt ? ` · Completed at ${timeOf(current.completedAt)}` : ''}` },
  ];
}

export const queueSpec = (upcoming) =>
  upcoming.map((u) => ({ tagName: 'li', textContent: u.appointmentNo }));

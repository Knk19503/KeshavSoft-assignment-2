// Pure functions: data in, json-to-tag JSON specification out. No DOM access here.
import { timeOf } from '/shared/format.js';

export const STATUSES = ['Waiting', 'Called', 'Completed'];
export const FILTERS = ['All', ...STATUSES];

const cell = (child, classList) => ({ tagName: 'td', classList, children: [].concat(child) });

export function rowSpec(a) {
  const isCalled = a.status === 'Called';
  return {
    tagName: 'tr',
    classList: isCalled ? 'is-called' : '',
    attributes: { 'data-pk': a.pk },
    children: [
      cell({ tagName: 'span', classList: 'no', textContent: a.appointmentNo }),
      cell({ tagName: 'span', textContent: a.name }),
      cell({ tagName: 'span', textContent: a.mobile }),
      cell({ tagName: 'span', classList: `badge badge-${a.status.toLowerCase()}`, textContent: a.status }),
      cell({ tagName: 'span', textContent: timeOf(a.createdAt) }),
      cell({
        tagName: 'div', classList: 'actions',
        children: [
          {
            tagName: 'button', classList: 'btn btn-sm', textContent: isCalled ? 'Call again' : 'Call',
            attributes: { type: 'button', 'data-action': 'call', 'aria-label': `Call ${a.appointmentNo} ${a.name}`, disabled: a.status === 'Completed' },
          },
          {
            tagName: 'select', attributes: { 'data-action': 'status', 'aria-label': `Status of ${a.appointmentNo}` },
            children: STATUSES.map((s) => ({ tagName: 'option', textContent: s, attributes: { value: s, selected: s === a.status } })),
          },
          { tagName: 'button', classList: 'btn btn-ghost btn-sm', textContent: 'Edit', attributes: { type: 'button', 'data-action': 'edit', 'aria-label': `Edit ${a.appointmentNo}` } },
          { tagName: 'button', classList: 'btn btn-danger btn-sm', textContent: 'Delete', attributes: { type: 'button', 'data-action': 'delete', 'aria-label': `Delete ${a.appointmentNo}` } },
        ],
      }, 'actions-cell'),
    ],
  };
}

export const statsSpec = (rows) => {
  const n = (s) => rows.filter((r) => r.status === s).length;
  return [
    { tagName: 'span', classList: 'chip chip-total', textContent: `Total ${rows.length}` },
    { tagName: 'span', classList: 'chip chip-waiting', textContent: `Waiting ${n('Waiting')}` },
    { tagName: 'span', classList: 'chip chip-called', textContent: `Called ${n('Called')}` },
    { tagName: 'span', classList: 'chip chip-completed', textContent: `Completed ${n('Completed')}` },
  ];
};

export const tabsSpec = (active) =>
  FILTERS.map((f) => ({
    tagName: 'button', classList: 'tab', textContent: f,
    attributes: { type: 'button', 'data-action': 'filter', 'data-filter': f, 'aria-pressed': String(f === active) },
  }));

export function visibleRows(rows, filter, query) {
  const q = query.trim().toLowerCase();
  return rows.filter((r) =>
    (filter === 'All' || r.status === filter) &&
    (!q || `${r.appointmentNo} ${r.name} ${r.mobile}`.toLowerCase().includes(q)));
}

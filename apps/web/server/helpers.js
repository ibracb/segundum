import { createRequire } from 'node:module';
import { CONDITIONS, SALE_STATUS } from './config.js';

// handlebars-helpers is CommonJS: it is imported with createRequire and only the needed groups are loaded
const require = createRequire(import.meta.url);
const hbsHelpers = require('handlebars-helpers');
const thirdParty = hbsHelpers(['comparison', 'math', 'string', 'array']);

const eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const dateFmt = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'long', year: 'numeric' });

/** Custom helpers, available in every template. */
const own = {
  formatPrice: (n) => (n === undefined || n === null || n === '' ? '—' : eur.format(Number(n))),
  formatDate: (d) => {
    if (!d) return '—';
    const date = new Date(d);
    return Number.isNaN(date.getTime()) ? d : dateFmt.format(date);
  },
  conditionLabel: (c) => CONDITIONS[c] || c || '—',
  statusLabel: (s) => SALE_STATUS[s] || s || '—',
  currentYear: () => new Date().getFullYear(),
  json: (ctx) => JSON.stringify(ctx),
  initial: (name) => (name ? String(name).trim().charAt(0).toUpperCase() : '?'),
  // Selected <option>: {{{selected value current}}}
  selected: (value, current) => (String(value) === String(current) ? 'selected' : ''),
  // Page numbers [0..totalPages-1] with their state, for the pagination partial
  pages: (page) => {
    if (!page) return [];
    const { number, totalPages } = page;
    const out = [];
    for (let i = 0; i < totalPages; i++) {
      // window around the current page + first and last pages
      if (i === 0 || i === totalPages - 1 || Math.abs(i - number) <= 2) {
        out.push({ index: i, label: i + 1, active: i === number });
      } else if (out.length && out[out.length - 1].gap !== true) {
        out.push({ gap: true });
      }
    }
    return out;
  },
  // Custom block helper: repeats its content n times (e.g. rating stars)
  times(n, options) {
    let out = '';
    for (let i = 0; i < n; i++) out += options.fn(i);
    return out;
  },
};

export const helpers = { ...thirdParty, ...own };

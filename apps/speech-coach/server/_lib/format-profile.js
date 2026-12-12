// Format profiles: a structural fingerprint of a document, with no words, names or figures kept.
// The app stores profiles, never the document itself. Arithmetic checks run here in code,
// not in the language model, so a wrong total is caught even when the model would miss it.

export const PROFILE_VERSION = 1;

// Fixed document kinds. The kind is a label chosen from keywords, not content that gets stored.
const KIND_RULES = [
  ['draft-expense', /기안|지출|정산|품의/],
  ['public-notice', /공고|모집|접수|입주자/],
  ['report', /보고|결과|실적/],
  ['plan', /계획|일정|추진/],
  ['proposal', /제안|제언|의견/],
];

// Line shapes, tried in order. The first match gives the token.
const SHAPES = [
  ['TOTAL', /^(계|합계|총계|소계)(\s|$)/],
  ['NUM_HEAD', /^\d+\.\s*\S/],
  ['KO_HEAD', /^[가-하]\.\s*\S/],
  ['ROMAN_HEAD', /^[IVX]+\.\s*\S/],
  ['NOTE', /^(※|\*\s|주\s*:|비고)/],
  ['DATE', /\d{4}\s*[.\-/]\s*\d{1,2}\s*[.\-/]\s*\d{1,2}/],
  ['AMOUNT', /^\d{1,3}(,\d{3})+$/],
  ['PLACEHOLDER', /[OX○]{2,}|[가-힣][OX]{1,2}(?![가-힣A-Za-z])/],
  ['BULLET', /^[-•▪■□◦]\s*\S/],
  ['LABEL', /^[^.,;:!?]{1,14}$/],
];

export function shapeOf(line) {
  const t = line.trim();
  if (!t) return null;
  for (const [token, re] of SHAPES) if (re.test(t)) return token;
  return 'TEXT';
}

export function guessKind(text) {
  for (const [kind, re] of KIND_RULES) if (re.test(text)) return kind;
  return 'general';
}

function bucketLines(n) {
  if (n <= 20) return 'short';
  if (n <= 80) return 'medium';
  if (n <= 300) return 'long';
  return 'very-long';
}

/** Build a text-free structural profile. Contains counts, token order and style flags only. */
export function buildFormatProfile(raw) {
  const text = String(raw ?? '').replace(/\r\n/g, '\n');
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const counts = {};
  const tokens = [];
  for (const line of lines) {
    const token = shapeOf(line);
    counts[token] = (counts[token] || 0) + 1;
    if (tokens[tokens.length - 1] !== token) tokens.push(token);
  }
  const dateMatch = text.match(/\d{4}\s*([.\-/])\s*\d{1,2}\s*\1\s*\d{1,2}/);
  return {
    v: PROFILE_VERSION,
    kind: guessKind(text),
    lineBucket: bucketLines(lines.length),
    counts,
    // Run-length collapsed token order, capped so the profile stays small.
    sequence: tokens.slice(0, 40),
    numbering: counts.NUM_HEAD ? 'arabic' : counts.KO_HEAD ? 'korean' : counts.ROMAN_HEAD ? 'roman' : 'none',
    hasTotalRow: Boolean(counts.TOTAL),
    amountStyle: counts.AMOUNT ? 'comma-grouped' : 'none',
    dateStyle: dateMatch ? (dateMatch[1] === '.' ? 'dotted' : dateMatch[1] === '-' ? 'hyphen' : 'slash') : 'none',
    hasPlaceholders: Boolean(counts.PLACEHOLDER),
  };
}

/** Stable fingerprint for grouping profiles. FNV-1a over the canonical JSON. Not a security hash. */
export function fingerprintOf(profile) {
  const s = JSON.stringify(profile);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

const toNum = (s) => Number(String(s).replace(/,/g, ''));

/**
 * Arithmetic checks, all in code.
 * 1) Totals: comma-grouped amounts that stand alone on a line are summed within a block (a block resets
 *    at each numbered or lettered heading). A TOTAL line is compared with that sum.
 * 2) Products: "A원(B*C)*D" style lines are checked as B*C*D against A. Rate formulas like
 *    "시간당X원*H시간*D일" are not checked because the stated amount is on another line.
 */
export function checkAmounts(raw) {
  const lines = String(raw ?? '').replace(/\r\n/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean);
  const totals = [];
  const products = [];
  let block = [];
  let pending = null; // computed sum waiting for a stated total on the next amount line
  for (const line of lines) {
    const token = shapeOf(line);
    if (token === 'NUM_HEAD' || token === 'KO_HEAD' || token === 'ROMAN_HEAD') {
      block = [];
      pending = null;
    } else if (token === 'AMOUNT') {
      if (pending !== null) {
        const stated = toNum(line);
        totals.push({ stated, computed: pending, ok: stated === pending });
        pending = null;
      } else {
        block.push(toNum(line));
      }
    } else if (token === 'TOTAL') {
      const computed = block.reduce((a, b) => a + b, 0);
      const inline = line.match(/\d[\d,]*/);
      if (block.length && inline) {
        totals.push({ stated: toNum(inline[0]), computed, ok: toNum(inline[0]) === computed });
      } else if (block.length) {
        pending = computed; // the stated total is on the next amount line
      }
      block = [];
    }
    const three = line.match(/([\d,]+)\s*원\s*\(\s*([\d,]+)\s*\*\s*([\d,]+)\s*\)\s*\*\s*([\d,]+)/);
    if (three) {
      const stated = toNum(three[1]);
      const computed = toNum(three[2]) * toNum(three[3]) * toNum(three[4]);
      products.push({ stated, computed, ok: stated === computed });
      continue;
    }
    const two = line.match(/([\d,]+)\s*원\s*\(\s*([\d,]+)\s*\*\s*([\d,]+)\s*\)/);
    if (two) {
      const stated = toNum(two[1]);
      const computed = toNum(two[2]) * toNum(two[3]);
      products.push({ stated, computed, ok: stated === computed });
    }
  }
  const mismatches = [...totals, ...products].filter((c) => !c.ok).length;
  return { totals, products, mismatches };
}

/** Everything the app stores or returns about the format of one document. */
export function analyzeFormat(raw) {
  const profile = buildFormatProfile(raw);
  return { fingerprint: fingerprintOf(profile), profile, checks: checkAmounts(raw) };
}

/** Short English fact list for the prep prompt. Structure only, no content. */
export function describeFormat(format) {
  const p = format.profile;
  const bad = format.checks.mismatches;
  return [
    `kind=${p.kind}`,
    `numbering=${p.numbering}`,
    `total row=${p.hasTotalRow ? 'yes' : 'no'}`,
    `amounts=${p.amountStyle}`,
    `arithmetic mismatches=${bad}`,
  ].join('; ');
}

/* Reset password: 6-digit code, live strength + match checks */
const $ = id => document.getElementById(id);
const pw = $('password'), cf = $('confirm'), code = $('code'), hint = $('pwHint'), mh = $('matchHint'), ch = $('codeHint');
const strong = v => v.length >= 12 && /\d/.test(v) && /[^\w\s]/.test(v);
code.addEventListener('input', () => { code.value = code.value.replace(/[^\d ]/g, ''); });
pw.addEventListener('input', () => { hint.style.color = !pw.value ? '' : strong(pw.value) ? 'var(--green)' : 'var(--red)'; check(); });
function check() { mh.textContent = !cf.value ? '' : cf.value === pw.value ? 'Passwords match.' : 'Passwords do not match.'; mh.style.color = cf.value === pw.value ? 'var(--green)' : 'var(--red)'; }
cf.addEventListener('input', check);
$('resetForm').addEventListener('submit', e => {
  let bad = false;
  if (!/^\d{6}$/.test(code.value.replace(/\s/g, ''))) { ch.textContent = 'The code is 6 digits.'; ch.style.color = 'var(--red)'; bad = true; }
  if (!strong(pw.value) || pw.value !== cf.value) { hint.style.color = 'var(--red)'; check(); bad = true; }
  if (bad) e.preventDefault();
});

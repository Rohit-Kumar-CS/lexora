/* ask before dangerous actions (kept in a file because the page forbids inline scripts) */
document.querySelectorAll('[data-confirm]').forEach(b => b.addEventListener('click', e => { if (!confirm(b.dataset.confirm)) e.preventDefault(); }));

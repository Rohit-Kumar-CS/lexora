/* Dashboards: clickable table rows */
document.querySelectorAll('tr[data-href]').forEach(r => r.addEventListener('click', () => location.href = r.dataset.href));

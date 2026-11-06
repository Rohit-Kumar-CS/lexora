/* Lawyer directory: live search + filters from /api/lawyers. Profile and Contact open real pages. */
const $ = id => document.getElementById(id); let timer;
async function load() {
  const p = new URLSearchParams({q: $('q').value, exp: $('exp').value, lang: $('lang').value, city: $('city').value,
    verified: $('verified').checked ? 1 : 0, spec: [...document.querySelectorAll('.spec:checked')].map(c => c.value).join(',')});
  const d = await LX.json('/api/lawyers?' + p);
  $('count').textContent = `${d.total} lawyer${d.total === 1 ? '' : 's'} match your search`;
  $('list').innerHTML = d.items.map(l => `<div class="lw"><div class="head"><div class="av">${l.avatar ? `<img src="${LX.esc(l.avatar)}" alt="">` : LX.esc(l.initials)}</div><div>
    <h5>${LX.esc(l.name)} ${l.verified ? '<i class="bi bi-patch-check-fill" title="Verified"></i>' : '<span class="pill pill-amber" style="font-size:10px;padding:2px 8px">Pending verification</span>'}
      ${l.is_me ? '<span class="pill pill-green" style="font-size:10px;padding:2px 8px">You</span>' : ''}</h5>
    <div class="sp">${LX.esc(l.spec || 'Lawyer')}</div><div class="loc"><i class="bi bi-geo-alt"></i> ${LX.esc(l.city || 'Location not set')}</div></div></div>
    <p>${LX.esc(l.bio || 'This lawyer has not added a bio yet.')}</p>
    <div class="meta"><span><i class="bi bi-briefcase"></i> ${l.exp} years experience</span>
      <span class="star">${l.count ? `<i class="bi bi-star-fill"></i> ${l.rating} (${l.count})` : 'New'}</span></div>
    <div class="small muted">${LX.esc(l.languages)}</div>
    <div class="btns"><a class="lx-btn lx-btn-sm" href="/profile/${l.id}">View profile</a>
      ${l.is_me ? '<a class="lx-btn lx-btn-primary lx-btn-sm" href="/profile">Edit profile</a>'
                : `<a class="lx-btn lx-btn-primary lx-btn-sm" href="/messages?to=${l.id}"><i class="bi bi-chat-square"></i> Contact</a>`}</div></div>`).join('')
    || '<p class="muted">No lawyers found. Try removing a filter.</p>';
}
const debounced = () => { clearTimeout(timer); timer = setTimeout(load, 250); };
$('q').addEventListener('input', debounced);
['exp', 'lang', 'city', 'verified'].forEach(id => $(id).addEventListener('change', load));
document.querySelectorAll('.spec').forEach(c => c.addEventListener('change', load));
$('searchBtn').addEventListener('click', load);
$('reset').addEventListener('click', e => { e.preventDefault(); $('q').value = ''; $('exp').value = 0; $('lang').value = ''; $('city').value = ''; $('verified').checked = false; document.querySelectorAll('.spec').forEach(c => c.checked = false); load(); });
$('filterToggle')?.addEventListener('click', () => $('filterCard').classList.toggle('show'));
load();

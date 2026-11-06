/* Home: highlight nav link of the section in view + smooth scroll */
document.documentElement.style.scrollBehavior = 'smooth';
const links = [...document.querySelectorAll('.pub-links a[href^="#"]')];
const sections = links.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
addEventListener('scroll', () => {
  let current = links[0];
  sections.forEach((s, i) => { if (s.getBoundingClientRect().top < 140) current = links.find(a => a.getAttribute('href') === '#' + s.id) || current; });
  links.forEach(a => a.classList.toggle('active', a === current));
}, {passive: true});

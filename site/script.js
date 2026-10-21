const button = document.querySelector('.menu-btn');
const navigation = document.getElementById('nav-links');
function closeMenu() { navigation?.classList.remove('open'); button?.setAttribute('aria-expanded', 'false'); }
button?.addEventListener('click', () => { const open = navigation.classList.toggle('open'); button.setAttribute('aria-expanded', String(open)); });
navigation?.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && navigation?.classList.contains('open')) { closeMenu(); button?.focus(); } });
// ===== MOBILE NAV =====
const navToggle = document.getElementById('navToggle');
const nav = document.getElementById('nav');

navToggle.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  navToggle.setAttribute('aria-expanded', open);
});

// Sticky header shadow
window.addEventListener('scroll', () => {
  document.getElementById('header').classList.toggle('scrolled', window.scrollY > 20);
});

// Mobile dropdown
document.querySelectorAll('.has-dropdown').forEach(item => {
  item.querySelector('.nav__link').addEventListener('click', (e) => {
    if (window.innerWidth <= 768) {
      e.preventDefault();
      item.classList.toggle('open');
    }
  });
});

document.addEventListener('click', (e) => {
  if (!nav.contains(e.target) && !navToggle.contains(e.target)) {
    nav.classList.remove('open');
  }
});

// ===== SMOOTH SCROLL =====
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', (e) => {
    const id = link.getAttribute('href');
    if (id === '#') return;
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    nav.classList.remove('open');
    const offset = document.getElementById('header').offsetHeight;
    const top = target.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top, behavior: 'smooth' });
  });
});

// ===== FORM → N8N WEBHOOK =====
const WEBHOOK = '/api/devis';

const devisForm = document.getElementById('devisForm');
if (devisForm) devisForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const btnText = document.getElementById('btnText');
  const btnLoading = document.getElementById('btnLoading');
  const successEl = document.getElementById('formSuccess');
  const errorEl = document.getElementById('formError');

  successEl.style.display = 'none';
  errorEl.style.display = 'none';

  if (!form.checkValidity()) { form.reportValidity(); return; }

  // Anti-spam : champ invisible rempli = robot, on ignore sans rien envoyer
  if (form.website && form.website.value) { successEl.style.display = 'block'; form.reset(); return; }

  btnText.style.display = 'none';
  btnLoading.style.display = 'inline';
  document.getElementById('submitBtn').disabled = true;

  const payload = {
    prenom: form.prenom.value.trim(),
    nom: form.nom.value.trim(),
    nom_complet: `${form.prenom.value.trim()} ${form.nom.value.trim()}`,
    email: form.email.value.trim(),
    telephone: form.telephone.value.trim(),
    service: form.service.value,
    message: form.message.value.trim(),
    page: window.location.pathname,
    source: window.location.hostname || 'ldnettoyage',
    consentement_rgpd: form.rgpd ? form.rgpd.checked : false,
    date: new Date().toISOString(),
  };

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    const res = await fetch(WEBHOOK, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    clearTimeout(timer);
    if (res.ok) {
      successEl.style.display = 'block';
      form.reset();
    } else {
      throw new Error(res.status);
    }
  } catch {
    errorEl.style.display = 'block';
  } finally {
    btnText.style.display = 'inline';
    btnLoading.style.display = 'none';
    document.getElementById('submitBtn').disabled = false;
  }
});

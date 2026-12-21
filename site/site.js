{
  // ---- Contact links: email when set in config.js, contact form otherwise ----
  const email = String(window.SEARCHFLUX?.contactEmail || '').trim();
  if (/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(email)) {
    document.querySelectorAll('[data-contact]').forEach(a => {
      a.href = 'mailto:' + email;
      a.textContent = email;
    });
    document.querySelectorAll('[data-contact-alt]').forEach(el => {
      el.hidden = false;
      const a = el.querySelector('a');
      if (a) { a.href = 'mailto:' + email; a.textContent = email; }
    });
  }

  // ---- Forms: validate, then send to the host's form service ------------------
  // Works on the live Netlify site. In a preview it explains that nothing was sent.
  const live = /(^|\.)netlify\.app$/i.test(location.hostname) || window.SEARCHFLUX?.formsLive === true;
  const checks = {
    email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || 'Enter a valid email address.',
    domain: v => /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(v) || 'Enter your website, like company.com.',
    required: v => v.length > 0 || 'Please fill in this field.',
  };
  document.querySelectorAll('form[data-netlify]').forEach(form => {
    const msg = form.querySelector('.form-msg');
    const btn = form.querySelector('button[type="submit"]');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      for (const el of form.querySelectorAll('[data-check]')) {
        const res = checks[el.dataset.check](el.value.trim());
        el.setAttribute('aria-invalid', res !== true);
        if (res !== true) {
          msg.className = 'form-msg err';
          msg.textContent = res;
          el.focus();
          return;
        }
      }
      if (!live) {
        msg.className = 'form-msg';
        msg.textContent = 'This is a preview, so nothing was sent. The form works once the site is live.';
        return;
      }
      btn.disabled = true;
      msg.className = 'form-msg';
      msg.textContent = 'Sending…';
      try {
        const body = new URLSearchParams(new FormData(form)).toString();
        const r = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
        if (!r.ok) throw new Error(r.status);
        form.reset();
        msg.textContent = form.dataset.done || 'Thanks. We got it and will reply by email.';
      } catch {
        msg.className = 'form-msg err';
        msg.textContent = 'That did not go through. Please try again in a minute.';
      } finally {
        btn.disabled = false;
      }
    });
  });
}

{
  // ---- Highlight the nav link (or legal contents link) for the section in view ----
  const links = [...document.querySelectorAll('.nav a[href*="#"], .toc a[href^="#"]')]
    .map(a => ({ a, el: document.getElementById(a.hash.slice(1)) }))
    .filter(x => x.el && location.pathname.split('/').pop() === (a => a.pathname.split('/').pop())(x.a));
  if (links.length && 'IntersectionObserver' in window) {
    const seen = new Map();
    const spy = new IntersectionObserver(entries => {
      entries.forEach(e => seen.set(e.target, e.isIntersecting));
      const cur = links.find(x => seen.get(x.el));
      if (!cur) return;
      links.forEach(x => x.a.removeAttribute('aria-current'));
      cur.a.setAttribute('aria-current', 'true');
    }, { rootMargin: '-35% 0px -60% 0px' });
    links.forEach(x => spy.observe(x.el));
  }
}

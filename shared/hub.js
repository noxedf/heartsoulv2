/* Shared navigation. Resolve from this file so subdirectory hosting works. */
(() => {
  'use strict';
  const script = document.currentScript;
  const base = new URL('../', script.src);
  const system = document.documentElement.dataset.system || 'portal';
  const url = path => new URL(path, base).href;
  const systems = [
    ['heartsoul', 'HeartSoul', 'minhas-fichas.html'],
    ['shinigamis', 'Shinigamis & Hollows', 'shinigamis-hollows/index.html'],
    ['murim', 'Murim Login', 'murim/index.html']
  ];
  const nav = document.createElement('header');
  nav.className = 'hub-header';
  nav.innerHTML = `<a class="hub-brand" href="${url('index.html')}" aria-label="HeartSoul — início dos três universos"><span class="hub-symbol" aria-hidden="true"><svg viewBox="0 0 40 40" width="24" height="24" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="17" stroke="currentColor" stroke-width="1.4" opacity=".45"/><path d="M20 7.5 30 20 20 32.5 10 20Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="20" cy="20" r="2.6" fill="currentColor"/></svg></span><span class="hub-name">HEARTSOUL<small>Três universos · um portal</small></span></a><nav class="hub-worlds" aria-label="Universos de RPG">${systems.map(([id,label,path])=>`<a href="${url(path)}" ${id===system?'aria-current="page"':''}>${label}</a>`).join('')}</nav><label class="hub-picker"><span class="hub-sr">Escolher universo</span><select aria-label="Escolher universo"><option value="index.html">Todos os universos</option>${systems.map(([id,label,path])=>`<option value="${path}" ${id===system?'selected':''}>${label}</option>`).join('')}</select></label><a class="hub-library" href="${url('biblioteca.html')}" ${location.pathname.endsWith('/biblioteca.html')?'aria-current="page"':''}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/></svg><span>Biblioteca</span></a>`;
  document.body.prepend(nav);
  nav.querySelector('select').addEventListener('change', e => { location.href = url(e.target.value); });
  const measure = () => document.documentElement.style.setProperty('--hub-height', nav.offsetHeight + 'px');
  measure();
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(nav);
  window.addEventListener('resize', measure);
  const onScroll = () => { const h = document.documentElement.scrollHeight - innerHeight; nav.classList.toggle('is-scrolled', scrollY > 8); nav.style.setProperty('--scroll', h > 0 ? Math.min(1, scrollY / h).toFixed(3) : 0); };
  onScroll(); addEventListener('scroll', onScroll, { passive: true });
  // Record only the chosen RPG, never a private sheet or table URL.
  try { if (systems.some(([id])=>id===system)) localStorage.setItem('heartsoul-last-system',system); } catch {}
  const resume = document.getElementById('hubResume');
  if(resume) {
    let last; try { last = localStorage.getItem('heartsoul-last-system'); } catch {}
    const entry=systems.find(([id])=>id===last);
    if(entry){resume.href=url(entry[2]);resume.textContent='Continuar em '+entry[1]+' →';resume.hidden=false;}
  }
  // Murim originally only read the hash at load; support the common library and Back.
  if(system==='murim') {
    window.addEventListener('hashchange',()=>{
      const target={ '#sistema':'sis','#materiais':'mat','#destinos':'dest','':'dest' }[location.hash];
      if(target) document.querySelector(`.tab[data-t="${target}"]`)?.click();
    });
  }
})();

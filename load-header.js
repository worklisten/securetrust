// Simple client-side include: load header-fragment.html and inject into document.body
(async function() {
  try {
    const res = await fetch('header-fragment.html', {cache: 'no-store'});
    if (!res.ok) return; // fail silently
    const html = await res.text();
    // insert at top of body
    document.addEventListener('DOMContentLoaded', () => {
      const wrapper = document.createElement('div');
      wrapper.innerHTML = html;
      // remove any existing header to avoid duplicates
      const existing = document.querySelector('header');
      if (existing) existing.remove();
      const headerEl = wrapper.firstElementChild;
      document.body.insertBefore(headerEl, document.body.firstChild);
      // apply a small class to body so CSS can offset page content
      document.body.classList.add('has-site-header');
      // If the shared initServiceSearch exists, wire the header search to it
      try {
        if (window.initServiceSearch) {
          // selectors inside header-fragment
          window.initServiceSearch({ inputSelector: '#site-search-input', buttonSelector: '#site-search-btn', clearSelector: '#site-search-clear', noResultsSelector: '#site-search-no-results' });
          // show clear button behavior: toggle visibility when input has value
          const inp = document.getElementById('site-search-input');
          const clearBtn = document.getElementById('site-search-clear');
          if (inp && clearBtn) {
            inp.addEventListener('input', () => { clearBtn.style.display = inp.value ? 'inline-block' : 'none'; });
          }
        }
      } catch (e) { console.warn('initServiceSearch not available yet', e); }
    });
  } catch (err) {
    // ignore failures — pages keep their inline headers
    console.warn('Header include failed', err);
  }
})();

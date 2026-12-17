/* Beauty Alley London — shared shop behaviour for the three storefront concepts.
   Each concept supplies its own card markup and styling; this file wires up
   product grids, filter chips, search, the bag drawer, toasts and reveals. */
(function () {
  var P = window.BA_PRODUCTS || [];
  var byId = {};
  P.forEach(function (p) { byId[p.id] = p; });

  var money = function (n) { return '£' + n.toFixed(2); };
  var save = function (p) { return p.rrp ? Math.round((1 - p.price / p.rrp) * 100) : 0; };
  var img = function (p) { return 'assets/p/' + p.id + '.webp'; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var CAT = { skin: 'Skincare', makeup: 'Make-up', hair: 'Hair', body: 'Body', sets: 'Gift sets' };

  function select(filter) {
    if (!filter || filter === 'all') return P.slice();
    if (filter === 'deals') return P.filter(function (p) { return p.rrp; }).sort(function (a, b) { return save(b) - save(a); });
    if (filter.indexOf('under-') === 0) { var cap = +filter.slice(6); return P.filter(function (p) { return p.price <= cap; }).sort(function (a, b) { return a.price - b.price; }); }
    if (filter.indexOf('ids:') === 0) return filter.slice(4).split(',').map(function (id) { return byId[id]; }).filter(Boolean);
    if (filter === 'hairbody') return P.filter(function (p) { return p.cat === 'hair' || p.cat === 'body'; });
    return P.filter(function (p) { return p.cat === filter; });
  }

  function init(opts) {
    var key = 'ba-shop:' + opts.key;
    var bag = new window.BABag(opts.key + '-v2', P);
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- grids ---------- */
    function renderGrid(el) {
      var list = select(el.getAttribute('data-filter'));
      var limit = +el.getAttribute('data-limit') || list.length;
      var tpl = (el.getAttribute('data-card') && opts.cards && opts.cards[el.getAttribute('data-card')]) || opts.card;
      el.innerHTML = list.slice(0, limit).map(function (p, i) { return tpl(p, i, helpers); }).join('');
      if (!list.length) el.innerHTML = '<p class="ba-empty">Nothing here yet — try another shelf.</p>';
      reveal(el.children);
    }
    var helpers = { money: money, save: save, img: img, esc: esc, CAT: CAT };
    document.querySelectorAll('[data-grid]').forEach(renderGrid);

    document.querySelectorAll('[data-chips-for]').forEach(function (group) {
      var grid = document.getElementById(group.getAttribute('data-chips-for'));
      group.addEventListener('click', function (e) {
        var chip = e.target.closest('[data-chip]');
        if (!chip) return;
        group.querySelectorAll('[data-chip]').forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
        grid.setAttribute('data-filter', chip.getAttribute('data-chip'));
        renderGrid(grid);
      });
    });

    /* ---------- bag ---------- */
    var drawer = document.getElementById('bag');
    var lastFocus = null;
    function openBag() {
      if (!drawer) return;
      lastFocus = document.activeElement;
      drawer.hidden = false;
      requestAnimationFrame(function () { drawer.classList.add('is-open'); });
      document.body.style.overflow = 'hidden';
      var f = drawer.querySelector('.bag__close'); if (f) f.focus();
    }
    function closeBag() {
      if (!drawer || drawer.hidden) return;
      drawer.classList.remove('is-open');
      document.body.style.overflow = '';
      setTimeout(function () { drawer.hidden = true; }, reduce ? 0 : 320);
      if (lastFocus) lastFocus.focus();
    }
    var FREE = opts.freeDelivery || 30;
    function drawBag() {
      var n = bag.count(), t = bag.total();
      document.querySelectorAll('[data-bag-count]').forEach(function (el) { el.textContent = n; el.classList.toggle('is-empty', !n); });
      if (!drawer) return;
      var lines = bag.items();
      var body = drawer.querySelector('.bag__lines');
      // remember which bag control had focus so a re-render doesn't drop keyboard users
      var act = document.activeElement, keep = null;
      if (act && body.contains(act)) keep = act.hasAttribute('data-dec') ? '[data-dec="' + act.getAttribute('data-dec') + '"]' : act.hasAttribute('data-add') ? '[data-add="' + act.getAttribute('data-add') + '"]' : null;
      body.innerHTML = lines.length ? lines.map(function (l) {
        var p = l.p;
        return '<li class="bag__line"><img src="' + img(p) + '" alt="" width="64" height="80" loading="lazy">' +
          '<div class="bag__meta"><span class="bag__brand">' + esc(p.brand) + '</span><span class="bag__name">' + esc(p.name) + '</span>' +
          '<div class="bag__qty"><button type="button" data-dec="' + p.id + '" aria-label="One fewer ' + esc(p.name) + '">−</button><span aria-live="polite">' + l.qty + '</span>' +
          '<button type="button" data-add="' + p.id + '" data-quiet aria-label="One more ' + esc(p.name) + '">+</button>' +
          '<button type="button" class="bag__remove" data-remove="' + p.id + '">Remove</button></div></div>' +
          '<span class="bag__price">' + money(p.price * l.qty) + '</span></li>';
      }).join('') : '<li class="bag__empty">' + (opts.emptyText || 'Your bag is empty.') + '</li>';
      if (keep) { var again = body.querySelector(keep); (again || drawer.querySelector('.bag__close')).focus(); }
      else if (act && act !== document.body && !document.contains(act)) drawer.querySelector('.bag__close').focus();
      drawer.querySelector('.bag__total').textContent = money(t);
      var left = Math.max(0, FREE - t);
      var bar = drawer.querySelector('.bag__progress');
      if (bar) {
        bar.querySelector('span').style.width = Math.min(100, (t / FREE) * 100) + '%';
        drawer.querySelector('.bag__free').textContent = left > 0 ? money(left) + ' away from free UK delivery' : 'Free UK delivery unlocked';
      }
      var co = drawer.querySelector('.bag__checkout'); if (co) co.disabled = !n;
    }
    bag.on(drawBag);

    var toast = document.createElement('div');
    toast.className = 'ba-toast'; toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
    var tt;
    function say(msg) {
      toast.textContent = msg; toast.classList.add('is-on');
      clearTimeout(tt); tt = setTimeout(function () { toast.classList.remove('is-on'); }, 2200);
    }

    document.addEventListener('click', function (e) {
      var a = e.target.closest('[data-add]');
      if (a) {
        e.preventDefault();
        var p = byId[a.getAttribute('data-add')]; if (!p) return;
        bag.add(p.id);
        if (!a.hasAttribute('data-quiet')) {
          say(p.brand + ' added to your bag');
          a.classList.add('is-added'); setTimeout(function () { a.classList.remove('is-added'); }, 900);
          document.querySelectorAll('[data-bag-count]').forEach(function (el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); });
        }
        return;
      }
      var d = e.target.closest('[data-dec]'); if (d) { bag.dec(d.getAttribute('data-dec')); return; }
      var r = e.target.closest('[data-remove]'); if (r) { bag.remove(r.getAttribute('data-remove')); return; }
      var w = e.target.closest('[data-wish]');
      if (w) { var on = w.getAttribute('aria-pressed') !== 'true'; w.setAttribute('aria-pressed', on); say(on ? 'Saved to your wishlist' : 'Removed from wishlist'); return; }
      if (e.target.closest('[data-open-bag]')) { e.preventDefault(); openBag(); return; }
      if (e.target.closest('[data-close-bag]')) { closeBag(); return; }
      if (e.target.closest('.bag__checkout')) { say('Checkout connects to the live store — concept preview'); return; }
      var m = e.target.closest('[data-menu-toggle]');
      if (m) { var open = document.documentElement.classList.toggle('menu-open'); m.setAttribute('aria-expanded', open); return; }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeBag(); closeSearch(); document.documentElement.classList.remove('menu-open'); }
      if (e.key === 'Tab' && drawer && !drawer.hidden) {
        var f = drawer.querySelectorAll('button:not([disabled]), a[href]');
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });

    /* ---------- search ---------- */
    var sInput = document.querySelector('[data-search]');
    var sOut = document.querySelector('[data-search-results]');
    function closeSearch() { if (sOut) { sOut.hidden = true; if (sInput) sInput.setAttribute('aria-expanded', 'false'); } }
    if (sInput && sOut) {
      sInput.addEventListener('input', function () {
        var q = sInput.value.trim().toLowerCase();
        if (q.length < 2) return closeSearch();
        var hits = P.filter(function (p) { return (p.brand + ' ' + p.name + ' ' + CAT[p.cat]).toLowerCase().indexOf(q) > -1; }).slice(0, 6);
        sOut.innerHTML = hits.length ? hits.map(function (p) {
          return '<li><img src="' + img(p) + '" alt="" width="40" height="50"><span><b>' + esc(p.brand) + '</b>' + esc(p.name) + '</span><em>' + money(p.price) + '</em>' +
            '<button type="button" data-add="' + p.id + '" aria-label="Add ' + esc(p.name) + ' to bag">Add</button></li>';
        }).join('') : '<li class="ba-nohit">No match for “' + esc(sInput.value) + '”</li>';
        sOut.hidden = false; sInput.setAttribute('aria-expanded', 'true');
      });
      document.addEventListener('click', function (e) { if (!e.target.closest('.ba-search')) closeSearch(); });
    }

    /* ---------- newsletter (concept: no network) ---------- */
    document.querySelectorAll('[data-newsletter]').forEach(function (f) {
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var input = f.querySelector('input[type=email]');
        if (!input.checkValidity()) { input.reportValidity(); return; }
        f.classList.add('is-done');
        var msg = f.parentElement.querySelector('[data-done]'); if (msg) msg.hidden = false;
        var btn = f.querySelector('button'); if (btn) btn.disabled = true;
      });
    });

    /* ---------- tabs (generic) ---------- */
    document.querySelectorAll('[role=tablist][data-tabs-for]').forEach(function (list) {
      var grid = document.getElementById(list.getAttribute('data-tabs-for'));
      list.addEventListener('click', function (e) {
        var t = e.target.closest('[role=tab]'); if (!t) return;
        list.querySelectorAll('[role=tab]').forEach(function (x) { x.setAttribute('aria-selected', x === t); x.tabIndex = x === t ? 0 : -1; });
        grid.setAttribute('data-filter', t.getAttribute('data-filter'));
        var copy = document.querySelector('[data-tab-copy]'); if (copy && t.dataset.copy) copy.textContent = t.dataset.copy;
        renderGrid(grid);
      });
    });

    /* ---------- carousels ---------- */
    document.querySelectorAll('[data-rail]').forEach(function (rail) {
      var id = rail.id;
      document.querySelectorAll('[data-rail-prev="' + id + '"],[data-rail-next="' + id + '"]').forEach(function (b) {
        b.addEventListener('click', function () {
          var dir = b.hasAttribute('data-rail-next') ? 1 : -1;
          rail.scrollBy({ left: dir * rail.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' });
        });
      });
    });

    /* ---------- header state ---------- */
    var head = document.querySelector('[data-header]');
    if (head) {
      var onScroll = function () { head.classList.toggle('is-scrolled', window.scrollY > 24); };
      window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    }

    /* ---------- reveals ---------- */
    var io = ('IntersectionObserver' in window && !reduce) ? new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' }) : null;
    function reveal(nodes) {
      Array.prototype.forEach.call(nodes, function (n, i) {
        if (!io) { n.classList.add('is-in'); return; }
        n.style.setProperty('--i', i % 8);
        io.observe(n);
      });
    }
    reveal(document.querySelectorAll('[data-reveal]'));

    /* ---------- counters ---------- */
    document.querySelectorAll('[data-count]').forEach(function (el) {
      var end = +el.getAttribute('data-count'), dec = +(el.getAttribute('data-dec') || 0), pre = el.getAttribute('data-pre') || '', suf = el.getAttribute('data-suf') || '';
      var fmt = function (v) { return pre + v.toFixed(dec) + suf; };
      if (reduce || !('IntersectionObserver' in window)) { el.textContent = fmt(end); return; }
      var o = new IntersectionObserver(function (en) {
        if (!en[0].isIntersecting) return; o.disconnect();
        el.textContent = fmt(0);
        var t0 = performance.now();
        (function tick(now) { var k = Math.min(1, (now - t0) / 1400); el.textContent = fmt(end * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); })(t0);
      }, { threshold: .5 });
      o.observe(el);
    });

    return { bag: bag, say: say };
  }

  window.BAShop = { init: init, money: money, save: save, img: img, esc: esc, CAT: CAT, products: P, byId: byId };
})();

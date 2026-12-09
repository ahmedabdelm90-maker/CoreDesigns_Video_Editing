/* App shell: state, render loop, event dispatch, preview bar, overlays */
(function () {
  const e = ST.esc;
  ST.store.load();
  const hashMode = () => { try { return location.hash === '#admin' ? 'admin' : 'public'; } catch (x) { return 'public'; } };
  ST.S = {
    mode: hashMode(), pub: ST.pub.fresh(), modal: null, drawer: null,
    adm: { auth: null, page: 'overview', F: ST.A.defaultFilters(), filtersOpen: false, col: false, mobileSide: false,
      resp: { q: '', sort: 'at', dir: -1, page: 1, sel: [], status: '', consent: '', hideContact: false }, aud: { seg: '' }, beta: { view: 'kanban', q: '', stage: '' },
      rep: { type: 'full', scope: 'filtered', contact: false, resp: '' }, builder: { tab: 'questions', open: null }, utm: { base: (function () { try { return location.href.split('#')[0]; } catch (x) { return ''; } })(), channel: 'fb_groups', campaign: 'validation_wave1', content: '', term: '' } },
  };
  const root = document.getElementById('root');

  ST.toast = (msg, bad) => { const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), bad ? 6000 : 3500); };

  function bar() {
    const S = ST.S; const sim = ST.CHANNELS.map((c) => '<option value="' + c[0] + '" ' + (S.pub.simSource === c[0] ? 'selected' : '') + '>' + c[1] + '</option>').join('');
    return '<div class="pv"><div class="seg" role="tablist"><button class="' + (S.mode === 'public' ? 'on' : '') + '" data-act="mode" data-a="public">Public Survey Preview</button><button class="' + (S.mode === 'admin' ? 'on' : '') + '" data-act="mode" data-a="admin">Admin Dashboard Preview</button></div><div class="note"><span>للمعاينة فقط</span>' +
      (S.mode === 'public' && S.pub.screen === 'landing' ? '<label>محاكاة مصدر الزيارة: <select data-change="srcSim">' + sim + '</select></label>' : '') + '<span>' + (ST.store.persistent ? 'حفظ محلي: localStorage' : 'In-Memory: قد تختفي البيانات عند إعادة التحميل') + '</span></div></div>';
  }
  function overlays() {
    const S = ST.S; let h = '';
    if (S.drawer) { const b = S.drawer.type === 'lead' ? ST.adm.leadDrawer(S.drawer.id) : ST.adm.respDrawer(S.drawer.id); h += '<div class="ov" data-ov="drawer"><div class="drawer" role="dialog" aria-modal="true">' + b + '</div></div>'; }
    const m = S.modal;
    if (m) {
      let b = '';
      if (m.type === 'confirm') b = '<h2 style="color:var(--p);font-size:19px">' + e(m.title) + '</h2><p style="margin:10px 0 18px;color:var(--mute)">' + e(m.body) + '</p><div class="tools" style="justify-content:flex-end"><button class="btn sec" data-act="closeModal">إلغاء</button><button class="btn ' + (m.danger ? 'dan' : 'pri') + '" data-act="adm.modalOk">' + e(m.okLabel || 'تأكيد') + '</button></div>';
      else if (m.type === 'privacy') b = '<div class="dh"><h2>سياسة الخصوصية</h2><button class="btn sec sm" data-act="closeModal">إغلاق</button></div><p style="white-space:pre-wrap">' + e(ST.store.state.settings.privacy) + '</p>';
      else if (m.type === 'qprev') b = ST.adm.qprev();
      h += '<div class="ov mc" data-ov="modal"><div class="modal ' + (m.type === 'qprev' ? 'wide' : '') + '" role="dialog" aria-modal="true">' + b + '</div></div>';
    }
    return h;
  }
  ST.render = function () {
    const ae = document.activeElement; const fid = ae && ae.id; const ss = ae && ae.selectionStart, se = ae && ae.selectionEnd; const y = window.scrollY;
    const S = ST.S; const view = S.mode === 'public' ? ST.pub.view() : ST.adm.view();
    root.innerHTML = bar() + view + overlays();
    if (window.lucide) { try { lucide.createIcons(); } catch (x) {} }
    if (fid) { const n = document.getElementById(fid); if (n) { n.focus(); try { if (ss != null) n.setSelectionRange(ss, se); } catch (x) {} } }
    window.scrollTo(0, y);
  };
  ST.rerender = () => ST.render();

  const resolve = (name, kind) => { const [ns, fn] = name.split('.'); const m = ns === 'pub' ? ST.pub : ns === 'adm' ? ST.adm : null; return m && m[kind] && m[kind][fn]; };
  const core = {
    mode: (el) => { ST.S.mode = el.dataset.a; ST.S.modal = null; ST.S.drawer = null; try { location.hash = el.dataset.a === 'admin' ? 'admin' : 'survey'; } catch (x) {} ST.render(); window.scrollTo(0, 0); },
    closeModal: () => { ST.S.modal = null; ST.render(); },
    closeDrawer: () => { ST.S.drawer = null; ST.render(); },
  };
  document.addEventListener('click', (ev) => {
    const t = ev.target; if (t.dataset && t.dataset.ov) { if (t.dataset.ov === 'drawer') core.closeDrawer(); else core.closeModal(); return; }
    const el = t.closest && t.closest('[data-act]'); if (!el) return; const name = el.dataset.act;
    if (el.tagName === 'A' && el.getAttribute('href') === '#') ev.preventDefault();
    if (el.disabled) return;
    const fn = core[name] || resolve(name, 'acts'); if (fn) { try { fn(el, ev); } catch (x) { console.error(x); ST.toast('حدث خطأ غير متوقع: ' + x.message, true); } }
  });
  document.addEventListener('input', (ev) => { const el = ev.target.closest && ev.target.closest('[data-input]'); if (!el) return; const fn = resolve(el.dataset.input, 'inputs'); if (fn) { try { fn(el); } catch (x) { console.error(x); } } });
  document.addEventListener('change', (ev) => {
    const el = ev.target.closest && ev.target.closest('[data-change]'); if (!el) return;
    if (el.dataset.change === 'srcSim') { ST.S.pub.simSource = el.value; return; }
    const fn = resolve(el.dataset.change, 'inputs'); if (fn) { try { fn(el); } catch (x) { console.error(x); ST.toast('حدث خطأ غير متوقع: ' + x.message, true); } }
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && (ST.S.modal || ST.S.drawer)) { ST.S.modal = null; ST.S.drawer = null; ST.render(); } });
  window.addEventListener('hashchange', () => { const m = hashMode(); if (m !== ST.S.mode) { ST.S.mode = m; ST.render(); } });
  ST.render();
})();

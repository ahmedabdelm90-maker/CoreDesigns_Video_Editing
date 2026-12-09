/* Data adapter. Demo mode = localStorage / memory. Production mode = Supabase (same interface, see README). */
(function () {
  const KEY = 'smarttools_validation_v1';
  const DKEY = 'smarttools_validation_draft_v1';
  let mem = null, persistent = true;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { persistent = false; return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { persistent = false; return false; } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

  function fresh() {
    const cfg = ST.clone(ST.DEFAULT_CONFIG);
    return {
      mode: 'demo', versions: [{ id: 'v1', n: 1, publishedAt: Date.now() - 50 * 86400000, config: ST.clone(cfg) }], draft: cfg, draftDirty: false,
      responses: ST.makeSeed(), priorities: {}, audit: [],
      settings: { hideDemo: false, privacy: ST.PRIVACY_DEFAULT, retentionMonths: 24, owners: ['فريق المنتج (تجريبي)', 'مدير النسخة التجريبية (تجريبي)'] },
    };
  }

  const S = {
    state: null,
    get persistent() { return persistent; },
    load() {
      const raw = lsGet(KEY);
      if (raw) { try { this.state = JSON.parse(raw); } catch (e) { this.state = null; } }
      if (!this.state) { this.state = fresh(); this.save(); }
      // migration: Q4 max choices 3 → 5 (stored configs from earlier previews)
      let ch = false; const D = ST.DEFAULT_CONFIG.texts;
      this.configs().forEach((c) => {
        const q = c.questions.find((x) => x.id === 'q4'); if (q && (q.max === 3 || q.max === 5)) { q.max = 7; ch = true; }
        if (c.texts.headline === 'مهارتك التسويقية بنت شغلك… النظام هو اللي هيساعدك تكبّره.') { ['headline', 'description', 'supporting'].forEach((k) => { c.texts[k] = D[k]; }); ch = true; }
      }); if (ch) this.save();
      return this.state;
    },
    save() { const s = JSON.stringify(this.state); mem = s; if (!lsSet(KEY, s)) persistent = false; },
    reset() { lsDel(KEY); lsDel(DKEY); this.state = fresh(); this.save(); },
    published() { const v = this.state.versions; return v[v.length - 1]; },
    versionById(id) { return this.state.versions.find((v) => v.id === id); },
    log(action, detail, who) { this.state.audit.unshift({ t: Date.now(), action, detail: detail || '', who: who || '' }); this.state.audit = this.state.audit.slice(0, 200); },
    // responses
    addResponse(r) { this.state.responses.push(r); this.save(); },
    getResponse(id) { return this.state.responses.find((r) => r.id === id); },
    updateResponse(id, fn) { const r = this.getResponse(id); if (r) { fn(r); this.save(); } return r; },
    deleteResponses(ids, who) { const set = new Set(ids); this.state.responses = this.state.responses.filter((r) => !set.has(r.id)); this.log('delete_responses', ids.length + ' response(s): ' + ids.slice(0, 5).join(','), who); this.save(); },
    nextId() { const n = this.state.responses.reduce((m, r) => Math.max(m, parseInt(String(r.id).replace(/\D/g, ''), 10) || 0), 0) + 1; return 'R-' + String(n).padStart(4, '0'); },
    // survey versions
    publishDraft(who) {
      const n = this.state.versions.length + 1; const v = { id: 'v' + n, n, publishedAt: Date.now(), config: ST.clone(this.state.draft) };
      this.state.versions.push(v); this.state.draftDirty = false; this.log('publish_survey', 'v' + n, who); this.save(); return v;
    },
    setDraft(fn) { fn(this.state.draft); this.state.draftDirty = true; this.save(); },
    setStatus(open, who) { this.state.draft.status = open ? 'open' : 'closed'; this.published().config.status = open ? 'open' : 'closed'; this.log(open ? 'survey_reopen' : 'survey_close', '', who); this.save(); },
    // local participant draft (resume later on same device)
    loadDraft() { const raw = lsGet(DKEY); if (!raw) return null; try { return JSON.parse(raw); } catch (e) { return null; } },
    saveDraft(d) { lsSet(DKEY, JSON.stringify(d)); },
    clearDraft() { lsDel(DKEY); },
    // label lookup across all versions (answers store option ids → meaning never changes)
    configs() { return this.state.versions.slice().reverse().map((v) => v.config).concat([this.state.draft]); },
    qLabel(qid) { for (const c of this.configs()) { const q = c.questions.find((x) => x.id === qid); if (q) return q.label; } return qid; },
    optLabel(qid, oid) { for (const c of this.configs()) { const q = c.questions.find((x) => x.id === qid); const op = q && q.options.find((x) => x.id === oid); if (op) return op.label; } return oid; },
  };
  ST.store = S;
})();

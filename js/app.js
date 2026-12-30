/* js/app.js — التطبيق الرئيسي My English Hub */
(function () {
  const { icon, PICKER_ICONS } = window.Icons;
  const { t, setLang, catName } = window.I18n;
  const Store = window.Store;
  const UI = window.UI;
  const { esc } = UI;

  /* ---------- حالة الواجهة ---------- */
  const ui = {
    page: 'home',         // home | resources | category | progress | settings
    activeCatId: null,
    search: '',
    resTab: 'all',        // all | fav | active | completed | nourl | popular
    filterCat: 'all',
    filterType: 'all',
    filterLevel: 'all',
    reorder: false,
    vocabFilter: 'all',   // all | learning | mastered
    showDeck: true,
    deckIdx: 0,
    deckFlipped: false,
    /* مؤقت التركيز */
    timerPreset: 25,
    timerSec: 25 * 60,
    timerRunning: false,
    timerInterval: null,
    timerElapsedSec: 0,
    /* PWA */
    deferredPrompt: null
  };

  function applyThemeAndLang() {
    const s = Store.getState().settings;
    setLang(s.lang);
    const d = document.documentElement;
    const theme = s.theme === 'auto'
      ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
      : (s.theme === 'light' ? 'light' : 'dark');
    d.dataset.theme = theme;
    d.lang = s.lang === 'en' ? 'en' : 'ar';
    d.dir = s.lang === 'en' ? 'ltr' : 'rtl';
    if (s.accent) d.style.setProperty('--accent', s.accent);
    if (s.accent2) d.style.setProperty('--accent2', s.accent2);
    const meta = document.getElementById('themeColorMeta');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#F6F8FB' : '#0B1120');
  }

  function getCategory(id) {
    return Store.getState().categories.find(c => c.id === id);
  }

  function formatDate(ts) {
    try {
      const locale = Store.getState().settings.lang === 'en' ? 'en-US' : 'ar-EG';
      return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ts));
    } catch {
      return new Date(ts).toLocaleString();
    }
  }

  function formatTime(totalSec) {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  /* ---------- تصفية المصادر ---------- */
  function getFilteredResources(overrideCatId = null) {
    const state = Store.getState();
    let list = [...state.resources];
    const q = ui.search.trim().toLowerCase();

    if (overrideCatId) {
      list = list.filter(r => r.catId === overrideCatId);
    } else if (ui.filterCat !== 'all') {
      list = list.filter(r => r.catId === ui.filterCat);
    }

    if (!overrideCatId && ui.page === 'resources') {
      if (ui.resTab === 'fav') list = list.filter(r => r.favorite);
      else if (ui.resTab === 'active') list = list.filter(r => r.status === 'active');
      else if (ui.resTab === 'completed') list = list.filter(r => r.status === 'completed');
      else if (ui.resTab === 'nourl') list = list.filter(r => !r.url);
      else if (ui.resTab === 'popular') list.sort((a, b) => (b.visits || 0) - (a.visits || 0));
    }

    if (ui.filterType !== 'all') list = list.filter(r => r.type === ui.filterType);
    if (ui.filterLevel !== 'all') list = list.filter(r => r.level === ui.filterLevel || r.level === 'all');

    if (q) {
      list = list.filter(r => {
        const cat = getCategory(r.catId);
        return [r.name, r.desc, r.url, catName(cat), t('type_' + r.type), r.level]
          .some(val => String(val || '').toLowerCase().includes(q));
      });
    }
    return list;
  }

  /* ---------- مكونات البطاقات ---------- */
  function logoSvg(size = 34) {
    return `<div class="logo" style="--s:${size}px">${icon('book', Math.round(size * 0.56))}</div>`;
  }

  function resourceCardHtml(r, { showReorder = false, idx = 0, total = 0 } = {}) {
    const s = Store.getState().settings;
    const cat = getCategory(r.catId);
    const color = cat?.color || 'var(--accent)';
    const noUrl = !r.url;
    const visual = r.image
      ? `<img src="${esc(r.image)}" alt="">`
      : icon(r.icon || cat?.icon || 'globe', 21);

    const statusBadge = r.status === 'completed'
      ? `<span class="chip ok">${icon('check', 12)} ${esc(t('status_completed'))}</span>`
      : r.status === 'active'
        ? `<span class="chip" style="--c:var(--accent)">${esc(t('status_active'))}</span>`
        : '';

    return `
      <article class="card res ${noUrl ? 'nourl' : ''}" data-res-card data-id="${esc(r.id)}" style="--c:${esc(color)}">
        <div class="res-ic">${visual}</div>
        <div class="res-body">
          <div class="res-title-row">
            <h3 class="res-name">${esc(r.name)}</h3>
            ${!noUrl && !showReorder ? `<span class="muted" aria-hidden="true">${icon('external', 13)}</span>` : ''}
          </div>
          ${s.showUrl && r.url ? `<div class="res-url">${esc(Store.shortDomain(r.url))}</div>` : ''}
          ${r.desc ? `<p class="res-desc">${esc(r.desc)}</p>` : ''}
          <div class="res-meta">
            ${cat ? `<span class="chip"><i class="dot" style="--c:${esc(color)}"></i>${esc(catName(cat))}</span>` : ''}
            <span class="chip ghost">${esc(t('type_' + r.type))}</span>
            ${r.level && r.level !== 'all' ? `<span class="chip ghost en-num">${esc(r.level)}</span>` : ''}
            ${noUrl ? `<span class="chip warn">${esc(t('needsUrlHint'))}</span>` : statusBadge}
            ${(r.visits || 0) > 0 ? `<span class="chip ghost en-num">${esc(t('visitCount', { n: r.visits }))}</span>` : ''}
          </div>
        </div>
        <div class="res-actions" data-stop-card>
          ${showReorder ? `
            <button type="button" class="iconbtn sm grip" data-drag-handle aria-label="Drag">${icon('grip', 18)}</button>
            <button type="button" class="iconbtn sm" data-move-res="${esc(r.id)}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} aria-label="Up">${icon('chevronUp', 16)}</button>
            <button type="button" class="iconbtn sm" data-move-res="${esc(r.id)}" data-dir="1" ${idx === total - 1 ? 'disabled' : ''} aria-label="Down">${icon('chevronDown', 16)}</button>
          ` : `
            <button type="button" class="iconbtn sm fav ${r.favorite ? 'on' : ''}" data-fav="${esc(r.id)}" aria-label="${esc(t('favorites'))}">
              ${icon('star', 17)}
            </button>
            <button type="button" class="iconbtn sm" data-edit-res="${esc(r.id)}" aria-label="${esc(t('edit'))}">
              ${icon('edit', 16)}
            </button>
          `}
        </div>
      </article>
    `;
  }

  function categoryCardHtml(cat) {
    const count = Store.getState().resources.filter(r => r.catId === cat.id).length;
    return `
      <button type="button" class="card catcard" data-open-cat="${esc(cat.id)}" style="--c:${esc(cat.color)};text-align:start">
        <div class="cat-ic">${icon(cat.icon, 22)}</div>
        <span class="cat-name">${esc(catName(cat))}</span>
        <span class="cat-count en-num">${esc(t('resourcesCount', { n: count }))}</span>
      </button>
    `;
  }

  /* ---------- الصفحات ---------- */
  function renderHome() {
    const state = Store.getState();
    const s = state.settings;
    const todayMins = Store.getTodayMinutes();
    const goalPct = Math.min(100, Math.round((todayMins / s.dailyGoal) * 100));
    const streak = Store.getStreak();
    const favs = state.resources.filter(r => r.favorite);
    const lvlIdx = Math.max(0, Store.LEVELS.indexOf(s.level));
    const cefrInfo = t('cefr')[s.level] || { title: s.level, desc: '' };
    const noUrlCount = state.resources.filter(r => !r.url).length;
    const searchResults = ui.search.trim() ? getFilteredResources() : null;

    return `
      <div class="enter">
        <section class="hero">
          <div class="hero-top">
            ${logoSvg(48)}
            <div class="hero-copy">
              <h1>${esc(t('heroTitle'))}</h1>
              <p>${esc(t('heroDesc'))}</p>
            </div>
          </div>
          <div class="hero-actions">
            <button type="button" class="btn primary" data-add-res>${icon('plus', 18)} ${esc(t('addResource'))}</button>
            <button type="button" class="btn ghost" data-nav="progress">${icon('chart', 18)} ${esc(t('navProgress'))}</button>
          </div>
        </section>

        <section class="stats-strip">
          <button type="button" class="card stat-tile" data-nav="resources" data-res-tab="all" style="--c:var(--accent)">
            <div class="stat-ic">${icon('library', 20)}</div>
            <div><div class="stat-val">${state.resources.length}</div><div class="stat-lbl">${esc(t('totalResources'))}</div></div>
          </button>
          <button type="button" class="card stat-tile" data-nav="progress" style="--c:var(--warn)">
            <div class="stat-ic">${icon('flame', 20)}</div>
            <div><div class="stat-val">${streak}</div><div class="stat-lbl">${esc(t('streak'))} (${esc(t('days'))})</div></div>
          </button>
          <button type="button" class="card stat-tile" data-nav="progress" style="--c:var(--accent2)">
            <div class="stat-ic">${icon('cards', 20)}</div>
            <div><div class="stat-val">${state.vocab.length}</div><div class="stat-lbl">${esc(t('vocabCount'))}</div></div>
          </button>
          <button type="button" class="card stat-tile" data-nav="resources" data-res-tab="${noUrlCount > 0 ? 'nourl' : 'fav'}" style="--c:${noUrlCount > 0 ? 'var(--warn)' : 'var(--success)'}">
            <div class="stat-ic">${icon(noUrlCount > 0 ? 'link' : 'star', 20)}</div>
            <div><div class="stat-val">${noUrlCount > 0 ? noUrlCount : favs.length}</div><div class="stat-lbl">${esc(noUrlCount > 0 ? t('noUrl') : t('favorites'))}</div></div>
          </button>
        </section>

        <div class="searchbox">
          ${icon('search', 18)}
          <input type="search" class="input" id="globalSearch" value="${esc(ui.search)}" placeholder="${esc(t('searchPlaceholder'))}" autocomplete="off">
          ${ui.search
            ? `<button type="button" class="iconbtn sm clear-btn" data-clear-search aria-label="${esc(t('clear'))}">${icon('close', 16)}</button>`
            : `<kbd class="kbd-hint">/</kbd>`}
        </div>

        ${searchResults ? `
          <section class="sec">
            <div class="sec-head">
              <h2>${esc(t('resultsCount', { n: searchResults.length }))}</h2>
              <button type="button" class="link" data-clear-search>${esc(t('clear'))}</button>
            </div>
            ${searchResults.length
              ? `<div class="grid ${s.viewMode === 'list' ? 'list' : ''}">${searchResults.map(r => resourceCardHtml(r)).join('')}</div>`
              : `<div class="empty"><div class="empty-ic">${icon('search', 26)}</div><h3>${esc(t('emptyResTitle'))}</h3><p>${esc(t('emptyResDesc'))}</p></div>`}
          </section>
        ` : `
          <div class="home-split">
            <div class="card level-card">
              <div class="lvl-badge">${esc(s.level)}</div>
              <div class="lvl-info">
                <div class="small muted">${esc(t('levelTitle'))}</div>
                <strong>${esc(cefrInfo.title)} — ${esc(s.level)}</strong>
                <div class="lvl-bar">${Store.LEVELS.map((_, i) => `<i class="${i <= lvlIdx ? 'on' : ''}"></i>`).join('')}</div>
              </div>
              <button type="button" class="btn sm ghost" data-nav="progress">${esc(t('changeLevel'))}</button>
            </div>

            <div class="card goal-card">
              ${UI.progressRing(goalPct)}
              <div class="lvl-info">
                <div class="small muted">${esc(t('dailyGoal'))}: ${todayMins} / ${s.dailyGoal} ${esc(t('minutes'))}</div>
                <strong>${todayMins >= s.dailyGoal ? esc(t('goalDone')) : esc(t('goalLeft', { n: s.dailyGoal - todayMins }))}</strong>
              </div>
              <button type="button" class="btn sm soft" data-quick-checkin="${10}">${esc(t('quickCheckIn'))}</button>
            </div>
          </div>

          <section class="sec">
            <div class="sec-head">
              <h2>${esc(t('favorites'))}</h2>
              <button type="button" class="link" data-nav="resources" data-res-tab="fav">
                ${esc(t('viewAll'))} <span class="flip">${icon('chevronRight', 16)}</span>
              </button>
            </div>
            ${favs.length
              ? `<div class="grid ${s.viewMode === 'list' ? 'list' : ''}">${favs.slice(0, 6).map(r => resourceCardHtml(r)).join('')}</div>`
              : `<div class="empty"><div class="empty-ic">${icon('star', 24)}</div><h3>${esc(t('emptyHomeFavTitle'))}</h3><p>${esc(t('emptyHomeFavDesc'))}</p></div>`}
          </section>

          <section class="sec">
            <div class="sec-head">
              <h2>${esc(t('categories'))}</h2>
              <button type="button" class="link" data-nav="resources" data-res-tab="all">
                ${esc(t('viewAll'))} <span class="flip">${icon('chevronRight', 16)}</span>
              </button>
            </div>
            <div class="grid cat-grid">${state.categories.map(categoryCardHtml).join('')}</div>
          </section>
        `}
      </div>
    `;
  }

  function renderResources() {
    const state = Store.getState();
    const s = state.settings;
    const list = getFilteredResources();
    const tabs = [
      { id: 'all', label: t('allTypes').replace('كل الأنواع', 'الكل').replace('All types', 'All'), cnt: state.resources.length },
      { id: 'fav', label: t('favorites'), cnt: state.resources.filter(r => r.favorite).length },
      { id: 'active', label: t('activeTab'), cnt: state.resources.filter(r => r.status === 'active').length },
      { id: 'completed', label: t('doneTab'), cnt: state.resources.filter(r => r.status === 'completed').length },
      { id: 'nourl', label: t('noUrl'), cnt: state.resources.filter(r => !r.url).length },
      { id: 'popular', label: t('mostVisited'), cnt: null }
    ];

    return `
      <div class="enter">
        <div class="page-head">
          <div>
            <h1>${esc(t('navResources'))}</h1>
            <p class="muted small">${esc(t('resourcesCount', { n: state.resources.length }))}</p>
          </div>
          <div class="head-actions">
            <button type="button" class="btn ghost sm ${ui.reorder ? 'active' : ''}" data-toggle-reorder>
              ${icon('sort', 16)} ${esc(ui.reorder ? t('doneReorder') : t('reorder'))}
            </button>
            <button type="button" class="btn primary sm" data-add-res>
              ${icon('plus', 17)} ${esc(t('addResource'))}
            </button>
          </div>
        </div>

        <div class="tabs">
          ${tabs.map(tab => `
            <button type="button" data-res-tab="${tab.id}" aria-pressed="${ui.resTab === tab.id}">
              <span>${esc(tab.label)}</span>
              ${tab.cnt !== null ? `<span class="tab-cnt">${tab.cnt}</span>` : ''}
            </button>
          `).join('')}
        </div>

        <div class="chips">
          <button type="button" class="chip-btn" data-filter-cat="all" aria-pressed="${ui.filterCat === 'all'}">${esc(t('allCategories'))}</button>
          ${state.categories.map(c => `
            <button type="button" class="chip-btn" data-filter-cat="${esc(c.id)}" style="--c:${esc(c.color)}" aria-pressed="${ui.filterCat === c.id}">
              <i class="dot" style="--c:${esc(c.color)}"></i>${esc(catName(c))}
            </button>
          `).join('')}
        </div>

        <div class="searchbox">
          ${icon('search', 18)}
          <input type="search" class="input" id="globalSearch" value="${esc(ui.search)}" placeholder="${esc(t('searchPlaceholder'))}" autocomplete="off">
          ${ui.search ? `<button type="button" class="iconbtn sm clear-btn" data-clear-search aria-label="${esc(t('clear'))}">${icon('close', 16)}</button>` : ''}
        </div>

        <div class="filter-bar">
          <select class="input" id="filterType" aria-label="${esc(t('fieldType'))}">
            <option value="all">${esc(t('allTypes'))}</option>
            ${Store.TYPES.map(tp => `<option value="${tp}" ${ui.filterType === tp ? 'selected' : ''}>${esc(t('type_' + tp))}</option>`).join('')}
          </select>
          <select class="input" id="filterLevel" aria-label="${esc(t('fieldLevel'))}">
            <option value="all">${esc(t('allLevels'))}</option>
            ${Store.LEVELS.map(lv => `<option value="${lv}" ${ui.filterLevel === lv ? 'selected' : ''}>${lv}</option>`).join('')}
          </select>
          <span class="spacer"></span>
          <div class="seg" role="group">
            <button type="button" data-view-mode="grid" aria-pressed="${s.viewMode === 'grid'}" aria-label="${esc(t('viewGrid'))}">${icon('grid', 16)}</button>
            <button type="button" data-view-mode="list" aria-pressed="${s.viewMode === 'list'}" aria-label="${esc(t('viewList'))}">${icon('list', 16)}</button>
          </div>
        </div>

        <div class="count-line small muted">
          <span>${esc(t('resultsCount', { n: list.length }))}</span>
        </div>

        ${list.length
          ? `<div class="grid ${s.viewMode === 'list' ? 'list' : ''} ${ui.reorder ? 'reorder' : ''}" id="resourcesGrid">
              ${list.map((r, i) => resourceCardHtml(r, { showReorder: ui.reorder, idx: i, total: list.length })).join('')}
            </div>`
          : `<div class="empty">
              <div class="empty-ic">${icon('library', 26)}</div>
              <h3>${esc(t('emptyResTitle'))}</h3>
              <p>${esc(t('emptyResDesc'))}</p>
              <button type="button" class="btn primary sm" data-add-res>${icon('plus', 17)} ${esc(t('addResource'))}</button>
            </div>`}
      </div>
    `;
  }

  function renderCategory() {
    const cat = getCategory(ui.activeCatId);
    if (!cat) { ui.page = 'resources'; return renderResources(); }
    const s = Store.getState().settings;
    const list = getFilteredResources(cat.id);

    return `
      <div class="enter">
        <button type="button" class="link back" data-nav="resources">
          <span class="rev">${icon('arrowRight', 16)}</span> ${esc(t('back'))}
        </button>

        <div class="card cat-hero sec" style="--c:${esc(cat.color)}">
          <div class="cat-ic big">${icon(cat.icon, 28)}</div>
          <div class="cat-hero-text">
            <h1>${esc(catName(cat))}</h1>
            <span class="muted small en-num">${esc(t('resourcesCount', { n: list.length }))}</span>
          </div>
          <div class="head-actions">
            <button type="button" class="btn ghost sm" data-edit-cat="${esc(cat.id)}">${icon('edit', 16)} ${esc(t('edit'))}</button>
            <button type="button" class="btn primary sm" data-add-res data-preset-cat="${esc(cat.id)}">${icon('plus', 17)} ${esc(t('addShort'))}</button>
          </div>
        </div>

        <div class="searchbox">
          ${icon('search', 18)}
          <input type="search" class="input" id="globalSearch" value="${esc(ui.search)}" placeholder="${esc(t('searchPlaceholder'))}" autocomplete="off">
          ${ui.search ? `<button type="button" class="iconbtn sm clear-btn" data-clear-search aria-label="${esc(t('clear'))}">${icon('close', 16)}</button>` : ''}
        </div>

        ${list.length
          ? `<div class="grid ${s.viewMode === 'list' ? 'list' : ''}" id="resourcesGrid">
              ${list.map(r => resourceCardHtml(r)).join('')}
            </div>`
          : `<div class="empty">
              <div class="empty-ic">${icon(cat.icon, 26)}</div>
              <h3>${esc(t('emptyCatTitle'))}</h3>
              <p>${esc(t('emptyCatDesc'))}</p>
              <button type="button" class="btn primary sm" data-add-res data-preset-cat="${esc(cat.id)}">${icon('plus', 17)} ${esc(t('addResource'))}</button>
            </div>`}
      </div>
    `;
  }

  function renderHeatmap() {
    const activity = Store.getState().activity || {};
    const goal = Store.getState().settings.dailyGoal || 30;
    const cells = [];
    const today = new Date();
    for (let i = 27; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = Store.todayKey(d);
      const mins = Number(activity[key]) || 0;
      const lvl = mins === 0 ? '' : mins >= goal ? 'l3' : mins >= goal / 2 ? 'l2' : 'l1';
      cells.push(`<div class="hm-cell ${lvl} ${i === 0 ? 'today' : ''}" title="${esc(key)}: ${mins} ${esc(t('minutes'))}">${d.getDate()}</div>`);
    }
    return cells.join('');
  }

  function getDeckWords() {
    return Store.getState().vocab.filter(v => !v.mastered);
  }

  function renderProgress() {
    const state = Store.getState();
    const s = state.settings;
    const todayMins = Store.getTodayMinutes();
    const streak = Store.getStreak();
    const currentLvlIdx = Math.max(0, Store.LEVELS.indexOf(s.level));

    const filteredVocab = state.vocab.filter(v => {
      if (ui.vocabFilter === 'learning') return !v.mastered;
      if (ui.vocabFilter === 'mastered') return v.mastered;
      return true;
    });

    const deckWords = getDeckWords();
    if (ui.deckIdx >= deckWords.length) ui.deckIdx = 0;
    const currentCard = deckWords[ui.deckIdx];

    return `
      <div class="enter">
        <div class="page-head">
          <div>
            <h1>${esc(t('progressTitle'))}</h1>
            <p class="muted small">${esc(t('progressSub'))}</p>
          </div>
          <div class="head-actions">
            <button type="button" class="btn soft sm" data-quick-checkin="10">${icon('plus', 16)} ${esc(t('quickCheckIn'))}</button>
            <button type="button" class="btn primary sm" data-add-word>${icon('plus', 17)} ${esc(t('addWord'))}</button>
          </div>
        </div>

        <div class="progress-grid">
          <div class="card timer-card">
            <div class="sec-head" style="margin-bottom:0">
              <h2>${icon('clock', 18)} ${esc(t('focusTimer'))}</h2>
              <span class="chip ghost en-num">${todayMins} / ${s.dailyGoal} ${esc(t('minShort'))}</span>
            </div>
            <div class="timer-display" id="timerDisplay">${formatTime(ui.timerSec)}</div>
            <div class="timer-presets">
              ${[10, 15, 25, 45].map(m => `
                <button type="button" class="btn xs ${ui.timerPreset === m ? 'soft' : 'ghost'}" data-timer-preset="${m}">${m} ${esc(t('minShort'))}</button>
              `).join('')}
            </div>
            <div class="timer-controls">
              <button type="button" class="btn primary sm" data-timer-toggle>
                ${icon(ui.timerRunning ? 'pause' : 'play', 16)} ${esc(ui.timerRunning ? t('timerPause') : t('timerStart'))}
              </button>
              <button type="button" class="btn ghost sm" data-timer-reset>${icon('rotate', 16)} ${esc(t('timerReset'))}</button>
              ${ui.timerElapsedSec >= 60 ? `<button type="button" class="btn soft sm" data-timer-log>${esc(t('timerLogNow'))}</button>` : ''}
            </div>
          </div>

          <div class="card heatmap-card">
            <div class="sec-head" style="margin-bottom:0">
              <h2>${esc(t('activityTitle'))}</h2>
              <span class="chip ok en-num">${icon('flame', 13)} ${streak} ${esc(t('days'))}</span>
            </div>
            <div class="heatmap-grid">${renderHeatmap()}</div>
            <div class="hm-legend">
              <span>${esc(t('dailyGoal'))}: ${s.dailyGoal} ${esc(t('minutes'))}</span>
              <span class="hm-legend-dots">${esc(t('less'))} <i></i><i class="l1"></i><i class="l2"></i><i class="l3"></i> ${esc(t('more'))}</span>
            </div>
          </div>
        </div>

        <section class="sec">
          <div class="sec-head">
            <h2>${esc(t('roadmapTitle'))}</h2>
            <span class="small muted">${esc(t('levelTitle'))}: <strong>${esc(s.level)}</strong></span>
          </div>
          <div class="cefr-grid">
            ${Store.LEVELS.map((lv, idx) => {
              const info = t('cefr')[lv];
              const isCur = idx === currentLvlIdx;
              const isPassed = idx < currentLvlIdx;
              return `
                <button type="button" class="card cefr-card ${isCur ? 'current' : isPassed ? 'passed' : ''}" data-set-level="${lv}">
                  <div class="cefr-code">
                    <span>${lv}</span>
                    ${isCur ? `<span class="chip" style="--c:var(--accent)">${esc(t('currentBadge'))}</span>`
                      : isPassed ? `<span class="chip ok">${esc(t('passedBadge'))}</span>` : ''}
                  </div>
                  <strong class="small">${esc(info.title)}</strong>
                  <span class="xs muted">${esc(info.desc)}</span>
                </button>
              `;
            }).join('')}
          </div>
        </section>

        <section class="sec">
          <div class="sec-head">
            <h2>${esc(t('vocabTitle'))} (${state.vocab.length})</h2>
            <div class="head-actions">
              <button type="button" class="btn ghost sm" data-toggle-deck>${esc(ui.showDeck ? t('hideDeck') : t('reviewDeck'))}</button>
              <button type="button" class="btn primary sm" data-add-word>${icon('plus', 16)} ${esc(t('addWord'))}</button>
            </div>
          </div>

          ${ui.showDeck ? `
            <div class="card vocab-deck">
              ${currentCard ? `
                <div class="small muted" style="display:flex;justify-content:space-between;align-items:center">
                  <span>${ui.deckIdx + 1} / ${deckWords.length} — ${esc(t('pos_' + currentCard.pos))}</span>
                  <button type="button" class="btn xs ghost" data-speak="${esc(currentCard.word)}">${icon('volume', 14)} ${esc(t('pronounce'))}</button>
                </div>
                <div class="flashcard-wrap">
                  <div class="flashcard ${ui.deckFlipped ? 'flipped' : ''}" data-flip-card>
                    <div class="fc-face fc-front">
                      <div class="fc-word">${esc(currentCard.word)}</div>
                      <span class="xs muted">${esc(t('tapToFlip'))}</span>
                    </div>
                    <div class="fc-face fc-back">
                      <div class="fc-meaning">${esc(currentCard.meaning)}</div>
                      ${currentCard.example ? `<div class="fc-example">"${esc(currentCard.example)}"</div>` : ''}
                    </div>
                  </div>
                </div>
                <div class="timer-controls">
                  <button type="button" class="btn ghost sm" data-deck-prev>${esc(t('prevCard'))}</button>
                  <button type="button" class="btn ghost sm" data-deck-mark="${esc(currentCard.id)}" data-mastered="0">${esc(t('needsReview'))}</button>
                  <button type="button" class="btn primary sm" data-deck-mark="${esc(currentCard.id)}" data-mastered="1">${icon('check', 16)} ${esc(t('mastered'))}</button>
                  <button type="button" class="btn ghost sm" data-deck-next>${esc(t('nextCard'))}</button>
                </div>
              ` : `
                <div class="empty" style="border:0;padding:18px">
                  <div class="empty-ic">${icon('checkCircle', 24)}</div>
                  <p>${esc(t('deckEmpty'))}</p>
                </div>
              `}
            </div>
          ` : ''}

          <div class="tabs">
            <button type="button" data-vocab-filter="all" aria-pressed="${ui.vocabFilter === 'all'}">${esc(t('allWords'))} <span class="tab-cnt">${state.vocab.length}</span></button>
            <button type="button" data-vocab-filter="learning" aria-pressed="${ui.vocabFilter === 'learning'}">${esc(t('learningWords'))} <span class="tab-cnt">${deckWords.length}</span></button>
            <button type="button" data-vocab-filter="mastered" aria-pressed="${ui.vocabFilter === 'mastered'}">${esc(t('masteredWords'))} <span class="tab-cnt">${state.vocab.length - deckWords.length}</span></button>
          </div>

          ${filteredVocab.length
            ? `<div class="vocab-list">
                ${filteredVocab.map(v => `
                  <article class="card vocab-item ${v.mastered ? 'mastered' : ''}">
                    <div style="min-width:0;flex:1">
                      <div class="vocab-word">${esc(v.word)}</div>
                      <div class="vocab-ar">${esc(v.meaning)}</div>
                      ${v.example ? `<div class="vocab-ex">${esc(v.example)}</div>` : ''}
                      <div class="res-meta" style="margin-top:6px">
                        <span class="chip ghost">${esc(t('pos_' + v.pos))}</span>
                        ${v.mastered ? `<span class="chip ok">${esc(t('mastered'))}</span>` : ''}
                      </div>
                    </div>
                    <div style="display:flex;flex-direction:column;gap:2px">
                      <button type="button" class="iconbtn sm" data-speak="${esc(v.word)}" aria-label="${esc(t('pronounce'))}">${icon('volume', 16)}</button>
                      <button type="button" class="iconbtn sm ${v.mastered ? 'on' : ''}" data-toggle-mastered="${esc(v.id)}" aria-label="${esc(t('mastered'))}">${icon('check', 16)}</button>
                      <button type="button" class="iconbtn sm danger" data-del-word="${esc(v.id)}" aria-label="${esc(t('delete'))}">${icon('trash', 15)}</button>
                    </div>
                  </article>
                `).join('')}
              </div>`
            : `<div class="empty"><div class="empty-ic">${icon('cards', 26)}</div><h3>${esc(t('emptyVocabTitle'))}</h3><p>${esc(t('emptyVocabDesc'))}</p></div>`}
        </section>
      </div>
    `;
  }

  function renderSettings() {
    const state = Store.getState();
    const s = state.settings;
    const snap = Store.getSnapshotInfo();
    const kb = Store.getStorageKB();
    const meterPct = Math.min(100, Math.round((parseFloat(kb) / 5120) * 100));

    return `
      <div class="enter">
        <div class="page-head">
          <div>
            <h1>${esc(t('settingsTitle'))}</h1>
            <p class="muted small">${esc(t('settingsSub'))}</p>
          </div>
        </div>

        <div class="settings">
          <section class="card group">
            <div class="group-head"><h2>${esc(t('appearance'))}</h2></div>
            <div class="row tight">
              <div class="row-text"><span class="row-label">${esc(t('language'))}</span></div>
              <div class="row-ctl">
                <div class="seg">
                  <button type="button" data-set-lang="ar" aria-pressed="${s.lang === 'ar'}">العربية</button>
                  <button type="button" data-set-lang="en" aria-pressed="${s.lang === 'en'}">English</button>
                </div>
              </div>
            </div>
            <div class="row">
              <div class="row-text"><span class="row-label">${esc(t('theme'))}</span></div>
              <div class="row-ctl">
                <div class="seg">
                  <button type="button" data-set-theme="dark" aria-pressed="${s.theme === 'dark'}">${esc(t('themeDark'))}</button>
                  <button type="button" data-set-theme="light" aria-pressed="${s.theme === 'light'}">${esc(t('themeLight'))}</button>
                  <button type="button" data-set-theme="auto" aria-pressed="${s.theme === 'auto'}">${esc(t('themeAuto'))}</button>
                </div>
              </div>
            </div>
            <div class="row">
              <div class="row-text"><span class="row-label">${esc(t('defaultView'))}</span></div>
              <div class="row-ctl">
                <div class="seg">
                  <button type="button" data-view-mode="grid" aria-pressed="${s.viewMode === 'grid'}">${icon('grid', 15)} ${esc(t('viewGrid'))}</button>
                  <button type="button" data-view-mode="list" aria-pressed="${s.viewMode === 'list'}">${icon('list', 15)} ${esc(t('viewList'))}</button>
                </div>
              </div>
            </div>
          </section>

          <section class="card group">
            <div class="group-head">
              <h2>${esc(t('colors'))}</h2>
              <button type="button" class="link small" data-reset-colors>${esc(t('resetColors'))}</button>
            </div>
            <div class="preset-grid">
              ${Store.PALETTES.map(p => {
                const active = s.accent.toLowerCase() === p.accent.toLowerCase() && s.accent2.toLowerCase() === p.accent2.toLowerCase();
                return `
                  <button type="button" class="preset-btn ${active ? 'sel' : ''}" data-palette="${p.id}">
                    <span class="preset-dot" style="background:linear-gradient(135deg,${p.accent},${p.accent2})"></span>
                    <span>${esc(t('palettes')[p.id])}</span>
                  </button>
                `;
              }).join('')}
            </div>
            <div class="row">
              <div class="row-text"><span class="row-label">${esc(t('primaryColor'))}</span></div>
              <div class="row-ctl"><input type="color" class="color-input" id="accentPicker" value="${esc(s.accent)}"></div>
            </div>
            <div class="row">
              <div class="row-text"><span class="row-label">${esc(t('secondaryColor'))}</span></div>
              <div class="row-ctl"><input type="color" class="color-input" id="accent2Picker" value="${esc(s.accent2)}"></div>
            </div>
          </section>

          <section class="card group">
            <div class="group-head"><h2>${esc(t('preferences'))}</h2></div>
            <div class="row tight">
              <div class="row-text"><span class="row-label">${esc(t('dailyGoalSetting'))}</span></div>
              <div class="row-ctl">
                <select class="input" id="dailyGoalSelect" style="min-height:38px;width:110px">
                  ${[10, 15, 20, 30, 45, 60, 90, 120].map(m => `<option value="${m}" ${s.dailyGoal === m ? 'selected' : ''}>${m} ${esc(t('minutes'))}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="row">
              <div class="row-text"><span class="row-label">${esc(t('confirmDeleteSetting'))}</span></div>
              <div class="row-ctl">
                <label class="switch"><input type="checkbox" id="toggleConfirmDel" ${s.confirmDelete ? 'checked' : ''}><span class="track"></span></label>
              </div>
            </div>
            <div class="row">
              <div class="row-text"><span class="row-label">${esc(t('showUrlSetting'))}</span></div>
              <div class="row-ctl">
                <label class="switch"><input type="checkbox" id="toggleShowUrl" ${s.showUrl ? 'checked' : ''}><span class="track"></span></label>
              </div>
            </div>
            <div class="row">
              <div class="row-text"><span class="row-label">${esc(t('openNewTabSetting'))}</span></div>
              <div class="row-ctl">
                <label class="switch"><input type="checkbox" id="toggleOpenNewTab" ${s.openNewTab ? 'checked' : ''}><span class="track"></span></label>
              </div>
            </div>
          </section>

          <section class="card group">
            <div class="group-head">
              <h2>${esc(t('manageCategories'))}</h2>
              <button type="button" class="btn soft sm" data-add-cat>${icon('plus', 16)} ${esc(t('addCategory'))}</button>
            </div>
            <div class="cat-list" id="settingsCatList">
              ${state.categories.map((c, idx) => {
                const cnt = state.resources.filter(r => r.catId === c.id).length;
                return `
                  <div class="cat-row" data-cat-row data-id="${esc(c.id)}">
                    <button type="button" class="iconbtn sm grip" data-cat-drag aria-label="Drag">${icon('grip', 16)}</button>
                    <div class="cat-ic sm" style="--c:${esc(c.color)}">${icon(c.icon, 18)}</div>
                    <div class="cat-row-text">
                      <strong>${esc(catName(c))}</strong>
                      <span class="xs muted en-num">${esc(t('resourcesCount', { n: cnt }))}</span>
                    </div>
                    <div class="row-ctl">
                      <button type="button" class="iconbtn sm" data-move-cat="${esc(c.id)}" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>${icon('chevronUp', 16)}</button>
                      <button type="button" class="iconbtn sm" data-move-cat="${esc(c.id)}" data-dir="1" ${idx === state.categories.length - 1 ? 'disabled' : ''}>${icon('chevronDown', 16)}</button>
                      <button type="button" class="iconbtn sm" data-edit-cat="${esc(c.id)}">${icon('edit', 15)}</button>
                      <button type="button" class="iconbtn sm danger" data-del-cat="${esc(c.id)}">${icon('trash', 15)}</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </section>

          <section class="card group">
            <div class="group-head"><h2>${esc(t('dataBackup'))}</h2></div>
            <div class="btn-grid">
              <button type="button" class="btn ghost sm" data-export>${icon('download', 16)} ${esc(t('exportJson'))}</button>
              <button type="button" class="btn ghost sm" data-import>${icon('upload', 16)} ${esc(t('importJson'))}</button>
              <button type="button" class="btn ghost sm" data-save-snap>${esc(t('saveSnapshot'))}</button>
              <button type="button" class="btn ghost sm" data-restore-snap ${snap ? '' : 'disabled'}>${esc(t('restoreSnapshot'))}</button>
            </div>
            <p class="small muted">${snap ? esc(t('snapshotHint', { date: formatDate(snap.savedAt) })) : esc(t('noSnapshot'))}</p>
            <div class="meter"><i style="width:${Math.max(2, meterPct)}%"></i></div>
            <p class="xs muted">${esc(t('storageUsed', { kb }))}</p>
            <button type="button" class="btn danger-ghost sm" style="margin-top:12px" data-reset-all>${icon('rotate', 15)} ${esc(t('resetAll'))}</button>
          </section>

          <section class="card group">
            <div class="group-head"><h2>${esc(t('pwaTitle'))}</h2></div>
            <p class="small muted">${esc(t('pwaDesc'))}</p>
            <div style="margin-top:10px">
              ${ui.deferredPrompt
                ? `<button type="button" class="btn primary sm" data-install-pwa>${icon('install', 16)} ${esc(t('installApp'))}</button>`
                : `<span class="chip ok">${icon('checkCircle', 14)} ${esc(t('pwaInstalled'))}</span>`}
            </div>
          </section>
        </div>
      </div>
    `;
  }

  /* ---------- الهيكل العام ---------- */
  function render() {
    applyThemeAndLang();
    const s = Store.getState().settings;
    const todayMins = Store.getTodayMinutes();
    const goalPct = Math.min(100, Math.round((todayMins / s.dailyGoal) * 100));
    const isLight = document.documentElement.dataset.theme === 'light';
    const noUrlCount = Store.getState().resources.filter(r => !r.url).length;

    const navItems = [
      { id: 'home', icon: 'home', label: t('navHome') },
      { id: 'resources', icon: 'library', label: t('navResources'), badge: noUrlCount || 0 },
      { id: 'progress', icon: 'chart', label: t('navProgress') },
      { id: 'settings', icon: 'settings', label: t('navSettings') }
    ];

    const isActive = id => ui.page === id || (id === 'resources' && ui.page === 'category');

    let pageHtml = '';
    if (ui.page === 'home') pageHtml = renderHome();
    else if (ui.page === 'resources') pageHtml = renderResources();
    else if (ui.page === 'category') pageHtml = renderCategory();
    else if (ui.page === 'progress') pageHtml = renderProgress();
    else if (ui.page === 'settings') pageHtml = renderSettings();

    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="app">
        <aside class="sidebar">
          <div class="brand">
            ${logoSvg(36)}
            <div class="brand-text">
              <span>${esc(t('appName'))}</span>
              <small>${esc(t('appSub'))}</small>
            </div>
          </div>

          <button type="button" class="btn primary block side-cta" data-add-res>
            ${icon('plus', 18)} ${esc(t('addResource'))}
          </button>

          <nav class="side-nav" aria-label="Main">
            ${navItems.map(n => `
              <button type="button" class="nav-item ${isActive(n.id) ? 'active' : ''}" data-nav="${n.id}">
                ${icon(n.icon, 20)}
                <span>${esc(n.label)}</span>
                ${n.badge ? `<span class="nav-badge">${n.badge}</span>` : ''}
              </button>
            `).join('')}
          </nav>

          <div class="side-mini">
            <div class="side-mini-head">
              <span>${esc(t('dailyGoal'))}</span>
              <span class="en-num">${todayMins}/${s.dailyGoal} ${esc(t('minShort'))}</span>
            </div>
            <div class="side-bar"><i style="width:${goalPct}%"></i></div>
            <div class="side-foot">
              <button type="button" class="iconbtn sm" data-toggle-theme aria-label="Theme">${icon(isLight ? 'moon' : 'sun', 18)}</button>
              <button type="button" class="iconbtn sm lang-btn" data-toggle-lang>${s.lang === 'ar' ? 'EN' : 'AR'}</button>
              <span class="chip ghost en-num">${esc(s.level)}</span>
            </div>
          </div>
        </aside>

        <div class="content">
          <header class="topbar">
            <div class="brand">
              ${logoSvg(32)}
              <span>${esc(t('appName'))}</span>
            </div>
            <div class="top-actions">
              <button type="button" class="iconbtn sm" data-toggle-theme aria-label="Theme">${icon(isLight ? 'moon' : 'sun', 18)}</button>
              <button type="button" class="iconbtn sm lang-btn" data-toggle-lang>${s.lang === 'ar' ? 'EN' : 'AR'}</button>
            </div>
          </header>

          <main class="main">${pageHtml}</main>
        </div>

        <nav class="bottomnav" aria-label="Mobile">
          <button type="button" class="nav-item ${isActive('home') ? 'active' : ''}" data-nav="home">${icon('home', 20)}<span>${esc(t('navHome'))}</span></button>
          <button type="button" class="nav-item ${isActive('resources') ? 'active' : ''}" data-nav="resources">${icon('library', 20)}<span>${esc(t('navResources'))}</span></button>
          <button type="button" class="fab" data-add-res aria-label="${esc(t('addResource'))}">${icon('plus', 24)}</button>
          <button type="button" class="nav-item ${isActive('progress') ? 'active' : ''}" data-nav="progress">${icon('chart', 20)}<span>${esc(t('navProgress'))}</span></button>
          <button type="button" class="nav-item ${isActive('settings') ? 'active' : ''}" data-nav="settings">${icon('settings', 20)}<span>${esc(t('navSettings'))}</span></button>
        </nav>
      </div>
    `;

    bindPostRender();
  }

  function bindPostRender() {
    /* سحب وإفلات المصادر عند تفعيل وضع الترتيب */
    if (ui.page === 'resources' && ui.reorder) {
      const grid = document.getElementById('resourcesGrid');
      UI.enableDragReorder(grid, '[data-res-card]', '[data-drag-handle]', ids => {
        const res = Store.getState().resources;
        const map = new Map(res.map(r => [r.id, r]));
        const reordered = ids.map(id => map.get(id)).filter(Boolean);
        const rest = res.filter(r => !ids.includes(r.id));
        Store.getState().resources = [...reordered, ...rest];
        Store.save();
        render();
      });
    }

    /* سحب وإفلات التصنيفات في الإعدادات */
    if (ui.page === 'settings') {
      const list = document.getElementById('settingsCatList');
      UI.enableDragReorder(list, '[data-cat-row]', '[data-cat-drag]', ids => {
        const cats = Store.getState().categories;
        const map = new Map(cats.map(c => [c.id, c]));
        Store.getState().categories = ids.map(id => map.get(id)).filter(Boolean);
        Store.save();
        render();
      });
    }
  }

  /* ---------- نوافذ الإضافة والتعديل ---------- */
  function openResourceModal(res = null, presetCatId = null, focusUrl = false) {
    const state = Store.getState();
    const isEdit = Boolean(res);
    const data = res ? { ...res } : {
      name: '', url: '', catId: presetCatId || state.categories[0]?.id || '',
      type: 'website', level: state.settings.level, status: 'saved',
      favorite: false, desc: '', icon: 'globe', image: ''
    };
    let chosenIcon = data.icon || 'globe';
    let chosenImage = data.image || '';

    const bodyHtml = `
      <form data-form="resource" novalidate>
        <div class="modal-body">
          <div class="field">
            <label>${esc(t('fieldName'))} <span class="req">*</span></label>
            <input class="input" name="name" value="${esc(data.name)}" required>
            <span class="err" data-err="name" hidden></span>
          </div>
          <div class="field">
            <label>${esc(t('fieldUrl'))}</label>
            <input class="input" name="url" type="url" dir="ltr" value="${esc(data.url)}" placeholder="https://example.com">
            <span class="hint">${esc(t('fieldUrlHint'))}</span>
            <span class="err" data-err="url" hidden></span>
          </div>
          <div class="field-row">
            <div class="field">
              <label>${esc(t('fieldCategory'))}</label>
              <select class="input" name="catId">
                ${state.categories.map(c => `<option value="${esc(c.id)}" ${data.catId === c.id ? 'selected' : ''}>${esc(catName(c))}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label>${esc(t('fieldType'))}</label>
              <select class="input" name="type">
                ${Store.TYPES.map(tp => `<option value="${tp}" ${data.type === tp ? 'selected' : ''}>${esc(t('type_' + tp))}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field-row">
            <div class="field">
              <label>${esc(t('fieldLevel'))}</label>
              <select class="input" name="level">
                <option value="all" ${data.level === 'all' ? 'selected' : ''}>${esc(t('allLevels'))}</option>
                ${Store.LEVELS.map(lv => `<option value="${lv}" ${data.level === lv ? 'selected' : ''}>${lv}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label>${esc(t('fieldStatus'))}</label>
              <select class="input" name="status">
                ${Store.STATUSES.map(st => `<option value="${st}" ${data.status === st ? 'selected' : ''}>${esc(t('status_' + st))}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field">
            <label>${esc(t('fieldDesc'))}</label>
            <textarea class="input" name="desc">${esc(data.desc)}</textarea>
          </div>
          <div class="row" style="border-top:0;padding:4px 0 12px">
            <span class="row-label">${esc(t('fieldFav'))}</span>
            <label class="switch"><input type="checkbox" name="favorite" ${data.favorite ? 'checked' : ''}><span class="track"></span></label>
          </div>
          <div class="field">
            <label>${esc(t('fieldIcon'))}</label>
            <div class="icon-area">
              <div class="icon-preview" id="resIconPreview">${chosenImage ? `<img src="${esc(chosenImage)}" alt="">` : icon(chosenIcon, 26)}</div>
              <div class="icon-actions">
                <button type="button" class="btn ghost sm" id="btnUploadImg">${icon('image', 16)} ${esc(t('uploadImage'))}</button>
                <button type="button" class="btn danger-ghost sm" id="btnRemoveImg" ${chosenImage ? '' : 'hidden'}>${esc(t('removeImage'))}</button>
              </div>
            </div>
            <div class="icon-grid" id="resIconGrid">
              ${PICKER_ICONS.map(ic => `<button type="button" class="icon-opt ${!chosenImage && chosenIcon === ic ? 'sel' : ''}" data-pick-ic="${ic}">${icon(ic, 19)}</button>`).join('')}
            </div>
          </div>
        </div>
        <div class="modal-foot">
          ${isEdit ? `<button type="button" class="btn danger-ghost sm" id="btnDelRes">${icon('trash', 16)} ${esc(t('delete'))}</button>` : ''}
          <span class="spacer"></span>
          <button type="button" class="btn ghost sm" data-close-modal>${esc(t('cancel'))}</button>
          <button type="submit" class="btn primary sm">${esc(t('save'))}</button>
        </div>
      </form>
    `;

    UI.openModal({
      title: isEdit ? t('editResourceTitle') : t('newResourceTitle'),
      bodyHtml,
      onMount: (overlay, close) => {
        const form = overlay.querySelector('form');
        const urlInput = form.querySelector('[name="url"]');
        const typeSelect = form.querySelector('[name="type"]');
        const preview = overlay.querySelector('#resIconPreview');
        const rmBtn = overlay.querySelector('#btnRemoveImg');

        if (focusUrl && urlInput) setTimeout(() => urlInput.focus(), 60);

        urlInput.addEventListener('blur', () => {
          const detected = Store.detectTypeFromUrl(urlInput.value);
          if (detected && !isEdit) typeSelect.value = detected;
        });

        overlay.querySelector('#resIconGrid').addEventListener('click', e => {
          const btn = e.target.closest('[data-pick-ic]');
          if (!btn) return;
          chosenIcon = btn.dataset.pickIc;
          chosenImage = '';
          preview.innerHTML = icon(chosenIcon, 26);
          rmBtn.hidden = true;
          overlay.querySelectorAll('[data-pick-ic]').forEach(b => b.classList.toggle('sel', b === btn));
        });

        overlay.querySelector('#btnUploadImg').addEventListener('click', () => {
          const fileInput = document.getElementById('imgFile');
          fileInput.value = '';
          fileInput.onchange = async () => {
            const file = fileInput.files?.[0];
            if (!file) return;
            try {
              chosenImage = await UI.compressImage(file, 160);
              preview.innerHTML = `<img src="${esc(chosenImage)}" alt="">`;
              rmBtn.hidden = false;
              overlay.querySelectorAll('[data-pick-ic]').forEach(b => b.classList.remove('sel'));
            } catch {
              UI.toast(t('imgTooLarge'), 'error');
            }
          };
          fileInput.click();
        });

        rmBtn.addEventListener('click', () => {
          chosenImage = '';
          preview.innerHTML = icon(chosenIcon, 26);
          rmBtn.hidden = true;
          overlay.querySelector(`[data-pick-ic="${chosenIcon}"]`)?.classList.add('sel');
        });

        const delBtn = overlay.querySelector('#btnDelRes');
        if (delBtn) {
          delBtn.addEventListener('click', async () => {
            if (state.settings.confirmDelete) {
              const ok = await UI.confirmDialog({
                title: t('delete'),
                message: t('deleteResConfirm', { name: res.name }),
                confirmText: t('delete'),
                danger: true
              });
              if (!ok) return;
            }
            state.resources = state.resources.filter(x => x.id !== res.id);
            Store.save();
            close();
            UI.toast(t('deletedToast'), 'info');
            render();
          });
        }

        form.addEventListener('submit', e => {
          e.preventDefault();
          const name = form.name.value.trim();
          const rawUrl = form.url.value.trim();
          const errName = form.querySelector('[data-err="name"]');
          const errUrl = form.querySelector('[data-err="url"]');
          errName.hidden = true; errUrl.hidden = true;
          form.name.classList.remove('invalid'); form.url.classList.remove('invalid');

          if (!name) {
            errName.textContent = t('errRequired'); errName.hidden = false;
            form.name.classList.add('invalid'); form.name.focus(); return;
          }
          if (rawUrl && !Store.isValidUrl(rawUrl)) {
            errUrl.textContent = t('errUrl'); errUrl.hidden = false;
            form.url.classList.add('invalid'); form.url.focus(); return;
          }

          const payload = {
            name,
            url: Store.normalizeUrl(rawUrl),
            catId: form.catId.value,
            type: form.type.value,
            level: form.level.value,
            status: form.status.value,
            desc: form.desc.value.trim(),
            favorite: form.favorite.checked,
            icon: chosenIcon,
            image: chosenImage
          };

          if (isEdit) {
            Object.assign(res, payload);
          } else {
            state.resources.unshift({ id: Store.uid('res'), visits: 0, lastVisited: null, ...payload });
          }
          Store.save();
          close();
          UI.toast(t('savedToast'), 'ok');
          render();
        });
      }
    });
  }

  function openCategoryModal(cat = null) {
    const state = Store.getState();
    const isEdit = Boolean(cat);
    let chosenIcon = cat?.icon || 'folder';
    let chosenColor = cat?.color || '#0EA5E9';

    const bodyHtml = `
      <form data-form="category" style="--c:${esc(chosenColor)}" novalidate>
        <div class="modal-body">
          <div class="field">
            <label>${esc(t('fieldCatName'))} <span class="req">*</span></label>
            <input class="input" name="name" value="${esc(cat?.name || '')}" required>
          </div>
          <div class="field">
            <label>${esc(t('fieldCatNameEn'))}</label>
            <input class="input" name="nameEn" dir="ltr" value="${esc(cat?.nameEn || '')}">
          </div>
          <div class="field">
            <div class="color-head"><label>${esc(t('fieldColor'))}</label><input type="color" class="color-input" id="catColorPick" value="${esc(chosenColor)}"></div>
            <div class="swatches">
              ${Store.CAT_COLORS.map(c => `<button type="button" class="swatch ${c.toLowerCase() === chosenColor.toLowerCase() ? 'sel' : ''}" data-cat-color="${c}" style="background:${c}"></button>`).join('')}
            </div>
          </div>
          <div class="field">
            <label>${esc(t('fieldIcon'))}</label>
            <div class="icon-grid">
              ${PICKER_ICONS.map(ic => `<button type="button" class="icon-opt ${chosenIcon === ic ? 'sel' : ''}" data-pick-ic="${ic}">${icon(ic, 19)}</button>`).join('')}
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <span class="spacer"></span>
          <button type="button" class="btn ghost sm" data-close-modal>${esc(t('cancel'))}</button>
          <button type="submit" class="btn primary sm">${esc(t('save'))}</button>
        </div>
      </form>
    `;

    UI.openModal({
      title: isEdit ? t('editCategoryTitle') : t('newCategoryTitle'),
      bodyHtml,
      onMount: (overlay, close) => {
        const form = overlay.querySelector('form');
        const picker = overlay.querySelector('#catColorPick');
        const setColor = col => {
          chosenColor = col;
          picker.value = col;
          form.style.setProperty('--c', col);
          overlay.querySelectorAll('[data-cat-color]').forEach(b => b.classList.toggle('sel', b.dataset.catColor.toLowerCase() === col.toLowerCase()));
        };
        picker.addEventListener('input', () => setColor(picker.value));
        overlay.querySelectorAll('[data-cat-color]').forEach(b => b.addEventListener('click', () => setColor(b.dataset.catColor)));
        overlay.querySelectorAll('[data-pick-ic]').forEach(b => b.addEventListener('click', () => {
          chosenIcon = b.dataset.pickIc;
          overlay.querySelectorAll('[data-pick-ic]').forEach(x => x.classList.toggle('sel', x === b));
        }));

        form.addEventListener('submit', e => {
          e.preventDefault();
          const name = form.name.value.trim();
          if (!name) return form.name.focus();
          const nameEn = form.nameEn.value.trim();
          if (isEdit) {
            cat.name = name; cat.nameEn = nameEn; cat.icon = chosenIcon; cat.color = chosenColor;
          } else {
            state.categories.push({ id: Store.uid('cat'), name, nameEn, icon: chosenIcon, color: chosenColor });
          }
          Store.save();
          close();
          UI.toast(t('savedToast'), 'ok');
          render();
        });
      }
    });
  }

  function openWordModal() {
    const bodyHtml = `
      <form data-form="word" novalidate>
        <div class="modal-body">
          <div class="field">
            <label>${esc(t('fieldWord'))} <span class="req">*</span></label>
            <input class="input" name="word" dir="ltr" placeholder="e.g. breakthrough" required>
          </div>
          <div class="field">
            <label>${esc(t('fieldMeaning'))} <span class="req">*</span></label>
            <input class="input" name="meaning" placeholder="مثال: إنجاز / نقلة نوعية" required>
          </div>
          <div class="field">
            <label>${esc(t('fieldPos'))}</label>
            <select class="input" name="pos">
              ${Store.POS_LIST.map(p => `<option value="${p}">${esc(t('pos_' + p))}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>${esc(t('fieldExample'))}</label>
            <textarea class="input" name="example" dir="ltr" placeholder="Example sentence using this word..."></textarea>
          </div>
        </div>
        <div class="modal-foot">
          <span class="spacer"></span>
          <button type="button" class="btn ghost sm" data-close-modal>${esc(t('cancel'))}</button>
          <button type="submit" class="btn primary sm">${esc(t('save'))}</button>
        </div>
      </form>
    `;
    UI.openModal({
      title: t('newWordTitle'),
      bodyHtml,
      onMount: (overlay, close) => {
        overlay.querySelector('form').addEventListener('submit', e => {
          e.preventDefault();
          const f = e.target;
          const word = f.word.value.trim();
          const meaning = f.meaning.value.trim();
          if (!word) return f.word.focus();
          if (!meaning) return f.meaning.focus();
          Store.getState().vocab.unshift({
            id: Store.uid('v'),
            word, meaning,
            pos: f.pos.value,
            example: f.example.value.trim(),
            mastered: false,
            createdAt: Date.now()
          });
          Store.save();
          close();
          UI.toast(t('savedToast'), 'ok');
          render();
        });
      }
    });
  }

  /* ---------- مؤقت التركيز ---------- */
  function startTimer() {
    if (ui.timerRunning) return;
    ui.timerRunning = true;
    ui.timerInterval = setInterval(() => {
      if (ui.timerSec > 0) {
        ui.timerSec--;
        ui.timerElapsedSec++;
        const disp = document.getElementById('timerDisplay');
        if (disp) disp.textContent = formatTime(ui.timerSec);
      } else {
        stopTimer();
        const mins = Math.max(1, Math.round(ui.timerElapsedSec / 60) || ui.timerPreset);
        Store.addStudyMinutes(mins);
        ui.timerElapsedSec = 0;
        ui.timerSec = ui.timerPreset * 60;
        UI.toast(t('timerFinished', { n: mins }), 'ok', 4000);
        render();
      }
    }, 1000);
    render();
  }

  function stopTimer() {
    ui.timerRunning = false;
    if (ui.timerInterval) {
      clearInterval(ui.timerInterval);
      ui.timerInterval = null;
    }
  }

  /* ---------- تصدير واستيراد JSON ---------- */
  function exportJson() {
    const blob = new Blob([JSON.stringify(Store.getState(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-english-hub-backup-${Store.todayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    UI.toast(t('exportedToast'), 'ok');
  }

  function triggerImport() {
    const input = document.getElementById('importFile');
    input.value = '';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object') throw new Error('bad');
        const choice = await UI.confirmDialog({
          title: t('importModeTitle'),
          message: t('importModeMsg'),
          confirmText: t('importMerge'),
          extraBtnText: t('importReplace'),
          cancelText: t('cancel')
        });
        if (!choice) return;
        Store.importData(parsed, choice === 'extra' ? 'replace' : 'merge');
        UI.toast(t('importedToast'), 'ok');
        render();
      } catch {
        UI.toast(t('importError'), 'error', 4000);
      }
    };
    input.click();
  }

  /* ---------- معالجة الأحداث المركزية ---------- */
  function setupEvents() {
    const app = document.getElementById('app');

    app.addEventListener('click', async e => {
      const state = Store.getState();
      const s = state.settings;

      /* تنقل */
      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        ui.page = navBtn.dataset.nav;
        if (navBtn.dataset.resTab) ui.resTab = navBtn.dataset.resTab;
        if (ui.page !== 'resources') ui.reorder = false;
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return render();
      }

      const openCat = e.target.closest('[data-open-cat]');
      if (openCat) {
        ui.activeCatId = openCat.dataset.openCat;
        ui.page = 'category';
        ui.search = '';
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return render();
      }

      /* إضافة / تعديل مصادر */
      const addRes = e.target.closest('[data-add-res]');
      if (addRes) return openResourceModal(null, addRes.dataset.presetCat || null);

      const editResBtn = e.target.closest('[data-edit-res]');
      if (editResBtn) {
        e.stopPropagation();
        const r = state.resources.find(x => x.id === editResBtn.dataset.editRes);
        if (r) openResourceModal(r);
        return;
      }

      const favBtn = e.target.closest('[data-fav]');
      if (favBtn) {
        e.stopPropagation();
        const r = state.resources.find(x => x.id === favBtn.dataset.fav);
        if (r) { r.favorite = !r.favorite; Store.save(); render(); }
        return;
      }

      const moveResBtn = e.target.closest('[data-move-res]');
      if (moveResBtn) {
        e.stopPropagation();
        const id = moveResBtn.dataset.moveRes;
        const dir = Number(moveResBtn.dataset.dir);
        const idx = state.resources.findIndex(r => r.id === id);
        const target = idx + dir;
        if (idx >= 0 && target >= 0 && target < state.resources.length) {
          [state.resources[idx], state.resources[target]] = [state.resources[target], state.resources[idx]];
          Store.save(); render();
        }
        return;
      }

      /* فتح بطاقة المصدر */
      const card = e.target.closest('[data-res-card]');
      if (card && !e.target.closest('[data-stop-card]') && !ui.reorder) {
        const r = state.resources.find(x => x.id === card.dataset.id);
        if (!r) return;
        if (!r.url) return openResourceModal(r, null, true);
        r.visits = (r.visits || 0) + 1;
        r.lastVisited = Date.now();
        Store.save();
        if (s.openNewTab) window.open(r.url, '_blank', 'noopener,noreferrer');
        else location.href = r.url;
        render();
        return;
      }

      /* تصفية */
      const resTab = e.target.closest('[data-res-tab]');
      if (resTab && !resTab.hasAttribute('data-nav')) {
        ui.resTab = resTab.dataset.resTab;
        return render();
      }
      const fCat = e.target.closest('[data-filter-cat]');
      if (fCat) { ui.filterCat = fCat.dataset.filterCat; return render(); }

      if (e.target.closest('[data-clear-search]')) { ui.search = ''; return render(); }
      if (e.target.closest('[data-toggle-reorder]')) { ui.reorder = !ui.reorder; return render(); }

      const viewBtn = e.target.closest('[data-view-mode]');
      if (viewBtn) { s.viewMode = viewBtn.dataset.viewMode; Store.save(); return render(); }

      /* تسجيل سريع لليوم */
      const checkIn = e.target.closest('[data-quick-checkin]');
      if (checkIn) {
        const mins = Number(checkIn.dataset.quickCheckin) || 10;
        Store.addStudyMinutes(mins);
        UI.toast(t('checkedIn', { n: mins }), 'ok');
        return render();
      }

      /* اللغة والسمة */
      if (e.target.closest('[data-toggle-lang]')) {
        s.lang = s.lang === 'ar' ? 'en' : 'ar';
        Store.save(); return render();
      }
      const setLangBtn = e.target.closest('[data-set-lang]');
      if (setLangBtn) { s.lang = setLangBtn.dataset.setLang; Store.save(); return render(); }

      if (e.target.closest('[data-toggle-theme]')) {
        const curLight = document.documentElement.dataset.theme === 'light';
        s.theme = curLight ? 'dark' : 'light';
        Store.save(); return render();
      }
      const setThemeBtn = e.target.closest('[data-set-theme]');
      if (setThemeBtn) { s.theme = setThemeBtn.dataset.setTheme; Store.save(); return render(); }

      /* الألوان */
      const palBtn = e.target.closest('[data-palette]');
      if (palBtn) {
        const p = Store.PALETTES.find(x => x.id === palBtn.dataset.palette);
        if (p) { s.accent = p.accent; s.accent2 = p.accent2; Store.save(); render(); }
        return;
      }
      if (e.target.closest('[data-reset-colors]')) {
        s.accent = '#0EA5E9'; s.accent2 = '#14B8A6'; Store.save(); return render();
      }

      /* التصنيفات */
      if (e.target.closest('[data-add-cat]')) return openCategoryModal(null);
      const editCatBtn = e.target.closest('[data-edit-cat]');
      if (editCatBtn) {
        const cat = getCategory(editCatBtn.dataset.editCat);
        if (cat) openCategoryModal(cat);
        return;
      }
      const delCatBtn = e.target.closest('[data-del-cat]');
      if (delCatBtn) {
        if (state.categories.length <= 1) return UI.toast(t('cannotDeleteLastCat'), 'error');
        const ok = s.confirmDelete
          ? await UI.confirmDialog({ title: t('delete'), message: t('deleteCatConfirm'), confirmText: t('delete'), danger: true })
          : true;
        if (!ok) return;
        const delId = delCatBtn.dataset.delCat;
        state.categories = state.categories.filter(c => c.id !== delId);
        const fallback = state.categories[0].id;
        state.resources.forEach(r => { if (r.catId === delId) r.catId = fallback; });
        Store.save();
        UI.toast(t('deletedToast'), 'info');
        return render();
      }
      const moveCatBtn = e.target.closest('[data-move-cat]');
      if (moveCatBtn) {
        const id = moveCatBtn.dataset.moveCat;
        const dir = Number(moveCatBtn.dataset.dir);
        const idx = state.categories.findIndex(c => c.id === id);
        const target = idx + dir;
        if (idx >= 0 && target >= 0 && target < state.categories.length) {
          [state.categories[idx], state.categories[target]] = [state.categories[target], state.categories[idx]];
          Store.save(); render();
        }
        return;
      }

      /* صفحة التقدّم والمفردات */
      const lvlBtn = e.target.closest('[data-set-level]');
      if (lvlBtn) { s.level = lvlBtn.dataset.setLevel; Store.save(); UI.toast(`${t('levelTitle')}: ${s.level}`, 'ok'); return render(); }

      const timerPreset = e.target.closest('[data-timer-preset]');
      if (timerPreset) {
        stopTimer();
        ui.timerPreset = Number(timerPreset.dataset.timerPreset);
        ui.timerSec = ui.timerPreset * 60;
        ui.timerElapsedSec = 0;
        return render();
      }
      if (e.target.closest('[data-timer-toggle]')) {
        if (ui.timerRunning) { stopTimer(); render(); } else startTimer();
        return;
      }
      if (e.target.closest('[data-timer-reset]')) {
        stopTimer(); ui.timerSec = ui.timerPreset * 60; ui.timerElapsedSec = 0; return render();
      }
      if (e.target.closest('[data-timer-log]')) {
        stopTimer();
        const mins = Math.max(1, Math.round(ui.timerElapsedSec / 60));
        Store.addStudyMinutes(mins);
        ui.timerElapsedSec = 0; ui.timerSec = ui.timerPreset * 60;
        UI.toast(t('checkedIn', { n: mins }), 'ok');
        return render();
      }

      if (e.target.closest('[data-add-word]')) return openWordModal();
      if (e.target.closest('[data-toggle-deck]')) { ui.showDeck = !ui.showDeck; return render(); }
      if (e.target.closest('[data-flip-card]')) { ui.deckFlipped = !ui.deckFlipped; return render(); }

      const speakBtn = e.target.closest('[data-speak]');
      if (speakBtn) { e.stopPropagation(); return UI.speak(speakBtn.dataset.speak); }

      if (e.target.closest('[data-deck-next]')) { ui.deckIdx++; ui.deckFlipped = false; return render(); }
      if (e.target.closest('[data-deck-prev]')) {
        const len = getDeckWords().length;
        ui.deckIdx = len ? (ui.deckIdx - 1 + len) % len : 0;
        ui.deckFlipped = false; return render();
      }
      const deckMark = e.target.closest('[data-deck-mark]');
      if (deckMark) {
        const v = state.vocab.find(x => x.id === deckMark.dataset.deckMark);
        if (v) {
          v.mastered = deckMark.dataset.mastered === '1';
          if (!v.mastered) ui.deckIdx++;
          ui.deckFlipped = false;
          Store.save(); UI.toast(t('markedStudied'), 'ok'); render();
        }
        return;
      }

      const vFilter = e.target.closest('[data-vocab-filter]');
      if (vFilter) { ui.vocabFilter = vFilter.dataset.vocabFilter; return render(); }

      const toggleMast = e.target.closest('[data-toggle-mastered]');
      if (toggleMast) {
        const v = state.vocab.find(x => x.id === toggleMast.dataset.toggleMastered);
        if (v) { v.mastered = !v.mastered; Store.save(); render(); }
        return;
      }
      const delWord = e.target.closest('[data-del-word]');
      if (delWord) {
        state.vocab = state.vocab.filter(x => x.id !== delWord.dataset.delWord);
        Store.save(); UI.toast(t('deletedToast'), 'info'); return render();
      }

      /* النسخ الاحتياطي والبيانات */
      if (e.target.closest('[data-export]')) return exportJson();
      if (e.target.closest('[data-import]')) return triggerImport();
      if (e.target.closest('[data-save-snap]')) {
        Store.saveSnapshot(); UI.toast(t('snapshotSaved'), 'ok'); return render();
      }
      if (e.target.closest('[data-restore-snap]')) {
        const snap = Store.getSnapshotInfo();
        if (!snap) return;
        const ok = await UI.confirmDialog({
          title: t('restoreSnapshot'),
          message: t('restoreConfirmMsg', { date: formatDate(snap.savedAt) }),
          confirmText: t('confirm')
        });
        if (!ok) return;
        Store.restoreSnapshot();
        UI.toast(t('snapshotRestored'), 'ok');
        return render();
      }
      if (e.target.closest('[data-reset-all]')) {
        const ok = await UI.confirmDialog({
          title: t('resetConfirmTitle'),
          message: t('resetConfirmMsg'),
          confirmText: t('resetAll'),
          danger: true
        });
        if (!ok) return;
        Store.resetAll();
        UI.toast(t('resetDone'), 'info');
        return render();
      }

      if (e.target.closest('[data-install-pwa]') && ui.deferredPrompt) {
        ui.deferredPrompt.prompt();
        await ui.deferredPrompt.userChoice;
        ui.deferredPrompt = null;
        return render();
      }
    });

    /* إدخال البحث */
    app.addEventListener('input', e => {
      const s = Store.getState().settings;
      if (e.target.id === 'globalSearch') {
        const pos = e.target.selectionStart;
        ui.search = e.target.value;
        render();
        const input = document.getElementById('globalSearch');
        if (input) {
          input.focus();
          try { input.setSelectionRange(pos, pos); } catch {}
        }
      } else if (e.target.id === 'accentPicker') {
        s.accent = e.target.value;
        document.documentElement.style.setProperty('--accent', s.accent);
        Store.save();
      } else if (e.target.id === 'accent2Picker') {
        s.accent2 = e.target.value;
        document.documentElement.style.setProperty('--accent2', s.accent2);
        Store.save();
      }
    });

    app.addEventListener('change', e => {
      const s = Store.getState().settings;
      if (e.target.id === 'filterType') { ui.filterType = e.target.value; render(); }
      else if (e.target.id === 'filterLevel') { ui.filterLevel = e.target.value; render(); }
      else if (e.target.id === 'dailyGoalSelect') { s.dailyGoal = Number(e.target.value) || 30; Store.save(); render(); }
      else if (e.target.id === 'toggleConfirmDel') { s.confirmDelete = e.target.checked; Store.save(); }
      else if (e.target.id === 'toggleShowUrl') { s.showUrl = e.target.checked; Store.save(); }
      else if (e.target.id === 'toggleOpenNewTab') { s.openNewTab = e.target.checked; Store.save(); }
    });

    /* اختصار لوحة المفاتيح: / للبحث */
    window.addEventListener('keydown', e => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        const search = document.getElementById('globalSearch');
        if (search) { e.preventDefault(); search.focus(); }
      }
    });

    /* مزامنة الثيم التلقائي عند تغيّر النظام */
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
      if (Store.getState().settings.theme === 'auto') applyThemeAndLang();
    });

    /* PWA Install Prompt */
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      ui.deferredPrompt = e;
      if (ui.page === 'settings') render();
    });
  }

  function registerSW() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    setupEvents();
    render();
    registerSW();
  });
})();

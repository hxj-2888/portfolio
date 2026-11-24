/* ============================================================
   site.js — 现代精装画册版作品集交互（零依赖 / 严格 CSP）

   数据源：projects.json（唯一真相），构建时由 tools/inline-projects.cjs
   内联到 index.html 的 #projects-data，fetch 仅作兜底。
   ============================================================ */

let PROJECTS = [];
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const el = (tag, cls, html) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html != null) node.innerHTML = html;
  return node;
};
const escapeHtml = (s = '') => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));
const setText = (node, text) => { if (node) node.textContent = text; };

const safeUrl = (u) => {
  if (!u) return null;
  const s = String(u).trim();
  if (/^(javascript|data|vbscript|file):/i.test(s)) return null;
  return s;
};
const isExternal = (u) => /^https?:/i.test(u);

const STATE_TEXT = { live: '在线', local: '待接入', collection: '在合集里' };
const STATE_CLASS = { live: 'chip--live', local: 'chip--pending', collection: 'chip--collection' };

function linkEl(url, label, cls) {
  const u = safeUrl(url);
  if (!u) return null;
  const a = el('a', cls);
  a.href = u;
  if (isExternal(u)) { a.target = '_blank'; a.rel = 'noopener'; }
  a.appendChild(document.createTextNode(label));
  return a;
}

/* ---------- 首屏实机放映台 ---------- */
function renderSampleTabs() {
  const mount = $('[data-rail]');
  if (!mount) return;
  const panes = $$('.showcase__pane');
  mount.innerHTML = '';
  panes.forEach((pane) => {
    const p = PROJECTS.find((x) => x.id === pane.dataset.mock);
    if (!p) return;
    const btn = el('button', 'showcase__tab');
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.dataset.mock = p.id;
    btn.dataset.status = p.status || 'live';
    btn.setAttribute('aria-selected', String(pane.classList.contains('is-on')));
    btn.setAttribute('aria-label', p.name + '，切换到放映台');
    btn.appendChild(el('span', 'showcase__dot'));
    btn.appendChild(document.createTextNode(p.name));
    mount.appendChild(btn);
  });
}

function bindStage() {
  const panes = $$('.showcase__pane');
  if (!panes.length) return;
  const tabs = $$('.showcase__tab');
  const nameEl = $('[data-stage-name]');
  const tagEl = $('[data-stage-tagline]');
  const proofEl = $('[data-artifact-proof]');
  const visitEl = $('[data-stage-link]');
  const videos = $$('[data-stage-video]');

  const syncVideo = (key) => {
    videos.forEach((v) => {
      const pane = v.closest('.showcase__pane');
      const active = pane && pane.dataset.mock === key;
      if (active && !reduceMotion()) {
        const pr = v.play();
        if (pr && typeof pr.catch === 'function') pr.catch(() => {});
      } else {
        v.pause();
        if (v.readyState > 0) { try { v.currentTime = 0; } catch (_) {} }
      }
    });
  };

  const show = (key) => {
    panes.forEach((p) => p.classList.toggle('is-on', p.dataset.mock === key));
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.mock === key)));
    const p = PROJECTS.find((x) => x.id === key);
    if (p) {
      setText(nameEl, p.name);
      setText(tagEl, p.tagline || '');
      if (proofEl) {
        proofEl.innerHTML = '';
        const u = safeUrl(p.proofUrl);
        const label = p.proof || p.name;
        const a = u ? linkEl(u, label, '') : null;
        if (a) proofEl.appendChild(a);
        else proofEl.appendChild(document.createTextNode(label));
      }
      if (visitEl) {
        const u = safeUrl(p.liveUrl);
        if (u) {
          visitEl.href = u;
          visitEl.hidden = false;
        } else {
          visitEl.hidden = true;
        }
      }
    }
    syncVideo(key);
  };

  tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.mock)));
  tabs.forEach((t, i) => t.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = tabs[(i + d + tabs.length) % tabs.length];
    next.focus();
    show(next.dataset.mock);
  }));

  const active = $('.showcase__pane.is-on');
  if (tabs[0]) show(active ? active.dataset.mock : tabs[0].dataset.mock);

  document.addEventListener('visibilitychange', () => {
    const on = $('.showcase__pane.is-on');
    if (!on) return;
    syncVideo(document.hidden ? '' : on.dataset.mock);
  });
}

/* ---------- 通用零件 ---------- */
function tagsEl(tags) {
  if (!tags || !tags.length) return null;
  const wrap = el('div', 'tag-list');
  tags.slice(0, 3).forEach((t) => wrap.appendChild(el('span', 'tag', escapeHtml(t))));
  return wrap;
}

function actionsEl(p) {
  const box = el('div', 'actions');
  if (p.entry && p.source) {
    const a = el('a', 'btn btn--solid');
    a.href = '#preview';
    a.dataset.preview = p.id;
    a.appendChild(document.createTextNode('在线预览'));
    box.appendChild(a);
  }
  const live = linkEl(p.liveUrl, '打开站点', p.entry && p.source ? 'btn btn--line' : 'btn btn--solid');
  if (live) box.appendChild(live);
  if (p.qr && p.qr.src) {
    const q = el('button', 'btn btn--line');
    q.type = 'button';
    q.dataset.qr = p.qr.src;
    q.dataset.qrTitle = p.qr.title || (p.name + ' 扫码');
    q.setAttribute('aria-label', (p.qr.title || p.name) + '，扫码打开');
    q.appendChild(document.createTextNode('扫码下载'));
    box.appendChild(q);
  }
  return box;
}

function linksEl(p) {
  const box = el('div', 'links');
  (p.links || []).forEach((l) => {
    const a = linkEl(l.url, l.label, '');
    if (a) box.appendChild(a);
  });
  return box.childElementCount ? box : null;
}

function plateTopEl(indexStr, status, proof, proofUrl) {
  const top = el('div', 'plate__top');
  const badges = el('div', 'plate__badges');
  badges.appendChild(el('span', 'plate__num', 'PLATE ' + indexStr));
  badges.appendChild(el('span', 'chip ' + (STATE_CLASS[status] || 'chip--collection'), STATE_TEXT[status] || ''));
  top.appendChild(badges);

  if (proof) {
    const pr = el('span', 'plate__proof');
    const u = safeUrl(proofUrl);
    const a = u ? linkEl(u, proof, '') : null;
    if (a) pr.appendChild(a);
    else pr.appendChild(document.createTextNode(proof));
    top.appendChild(pr);
  }
  return top;
}

function specEl(rows, asGrid = false) {
  if (!rows || !rows.length) return null;
  const wrap = el('div', asGrid ? 'spec spec--grid' : 'spec');
  rows.forEach((r) => {
    const row = el('div', 'spec__row');
    row.appendChild(el('span', 'spec__k', escapeHtml(r.k)));
    const v = el('span', 'spec__v');
    v.appendChild(r.mono ? el('em', '', escapeHtml(r.v)) : document.createTextNode(r.v));
    row.appendChild(v);
    wrap.appendChild(row);
  });
  return wrap;
}

function figuresEl(rows) {
  if (!rows || !rows.length) return null;
  const wrap = el('div', 'figures');
  rows.forEach((r) => {
    const card = el('div', 'figure-card');
    card.appendChild(el('span', 'figure-card__val', escapeHtml(r.value)));
    card.appendChild(el('span', 'figure-card__cap', escapeHtml(r.cap)));
    wrap.appendChild(card);
  });
  return wrap;
}

function mediaEl(p) {
  if (p.demoViews && p.demoViews.length) {
    const fig = el('figure', 'media media-viewer');
    const stage = el('div', 'media-viewer__stage');
    p.demoViews.forEach((view, i) => {
      const src = safeUrl(view.src);
      if (!src) return;
      const v = el('video', i === 0 ? 'is-on' : '');
      v.src = src;
      const poster = safeUrl(view.poster);
      if (poster) v.poster = poster;
      v.muted = true; v.loop = true; v.playsInline = true;
      v.preload = 'metadata';
      v.dataset.demoViewVideo = '1';
      v.setAttribute('aria-label', p.name + ' ' + view.label + ' 演示');
      stage.appendChild(v);
    });
    fig.appendChild(stage);

    const tabs = el('div', 'media-viewer__tabs');
    tabs.setAttribute('role', 'tablist');
    p.demoViews.forEach((view, i) => {
      const b = el('button', 'media-viewer__tab');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.dataset.demoView = String(i);
      b.setAttribute('aria-selected', String(i === 0));
      b.appendChild(document.createTextNode(view.label || ('视角 ' + (i + 1))));
      tabs.appendChild(b);
    });
    fig.appendChild(tabs);
    fig.appendChild(el('figcaption', '', escapeHtml(p.name + ' · 同一场连续对局，三条视角逐帧对齐')));
    return fig;
  }

  const fig = el('figure', 'media');
  if (p.demo) {
    const src = safeUrl(p.demo.src);
    if (!src) return null;
    const v = el('video', '');
    v.src = src;
    const poster = safeUrl(p.demo.poster);
    if (poster) v.poster = poster;
    v.muted = true; v.loop = true; v.playsInline = true;
    v.preload = 'none';
    v.setAttribute('aria-label', p.name + ' 实机演示');
    v.dataset.demoVideo = '1';
    fig.appendChild(v);
    fig.appendChild(el('figcaption', '', escapeHtml(p.name + ' 实机演示，静音循环')));
    return fig;
  }
  if (p.thumbnail) {
    const webp = safeUrl(p.thumbnail.replace(/\.png$/, '.webp'));
    const small = safeUrl(p.thumbnail.replace(/\.png$/, '-640.webp'));
    const pic = document.createElement('picture');
    if (webp && small) {
      const s = el('source');
      s.type = 'image/webp';
      s.srcset = `${small} 640w, ${webp} 1200w`;
      s.sizes = '(max-width: 760px) 100vw, 960px';
      pic.appendChild(s);
    }
    const img = el('img');
    img.src = safeUrl(p.thumbnail) || '';
    img.alt = p.name + ' 界面';
    img.loading = 'lazy'; img.decoding = 'async';
    img.width = 960; img.height = 600;
    pic.appendChild(img);
    fig.appendChild(pic);
    fig.appendChild(el('figcaption', '', escapeHtml(p.name + ' 界面样张')));
    return fig;
  }
  return null;
}

function demoSlotEl() {
  const fig = el('figure', 'demo-slot');
  fig.setAttribute('aria-label', '返航录 3D 版 Demo 档位预留');
  fig.appendChild(el('strong', '', 'Demo 档位预留'));
  fig.appendChild(el('span', '', '3D 版 Web 导出后接入'));
  fig.appendChild(el('small', '', 'Godot 垂直切片 · 暂无网页产物'));
  return fig;
}

/* ---------- 展板渲染 ---------- */
function featurePlates(p, nextIdx) {
  const versions = p.versions || [];
  const v2d = versions.find((v) => v.name.includes('2.5D')) || versions[0];
  const v3d = versions.find((v) => v.name.includes('3D'));
  const vAlt = versions.find((v) => v.status === 'collection');
  const plates = [];

  if (v2d) {
    const art = el('article', 'plate');
    art.id = 'case-returnlog';
    art.dataset.group = p.group || 'play';
    art.appendChild(plateTopEl(nextIdx(), v2d.status || 'live', v2d.proof || p.proof, v2d.proofUrl || p.proofUrl));

    const header = el('div', 'plate__header');
    const titleBox = el('div');
    titleBox.appendChild(el('h3', 'plate__title', '新返航录 · 2.5D'));
    titleBox.appendChild(el('p', 'plate__tagline', escapeHtml(p.tagline || '')));
    header.appendChild(titleBox);
    const tg = tagsEl(p.tags); if (tg) header.appendChild(tg);
    art.appendChild(header);

    art.appendChild(el('p', 'plate__lead', escapeHtml(p.lead || '')));
    const m = mediaEl(p); if (m) art.appendChild(m);
    const s = specEl(p.spec, true); if (s) art.appendChild(s);

    const foot = el('div', 'plate__foot');
    foot.appendChild(actionsEl(p));
    const ls = linksEl(p); if (ls) foot.appendChild(ls);
    art.appendChild(foot);

    if (vAlt) {
      const alt = el('p', 'plate__alt');
      alt.appendChild(document.createTextNode('过渡式表单版（' + (vAlt.proof || 'V1preview') + '）：'));
      const altLink = linkEl(vAlt.url, '在合集里打开', '');
      if (altLink) alt.appendChild(altLink);
      art.appendChild(alt);
    }
    plates.push(art);
  }

  if (v3d) {
    const isLive = v3d.status === 'live';
    const art = el('article', 'plate plate--compact');
    art.id = 'case-returnlog-3d';
    art.dataset.group = p.group || 'play';
    art.appendChild(plateTopEl(nextIdx(), v3d.status || 'local', v3d.proof, v3d.proofUrl));

    const header = el('div', 'plate__header');
    const titleBox = el('div');
    titleBox.appendChild(el('h3', 'plate__title', '新返航录 · 3D'));
    titleBox.appendChild(el('p', 'plate__tagline', '与 2.5D 共用规则与数据真源的 3D 延伸版。'));
    header.appendChild(titleBox);
    art.appendChild(header);

    art.appendChild(el('p', 'plate__lead', escapeHtml(v3d.desc || '')));
    if (!isLive) {
      art.appendChild(demoSlotEl());
    } else {
      const foot = el('div', 'plate__foot');
      const acts = el('div', 'actions');
      const liveBtn = linkEl(v3d.url, '打开 3D Web 预览', 'btn btn--solid');
      if (liveBtn) acts.appendChild(liveBtn);
      foot.appendChild(acts);
      if (v3d.proofUrl) {
        const ls = el('div', 'links');
        const repo = linkEl(v3d.proofUrl, 'GitHub 3D 分支', '');
        if (repo) ls.appendChild(repo);
        foot.appendChild(ls);
      }
      art.appendChild(foot);
    }
    plates.push(art);
  }
  return plates;
}

function casePlate(p, nextIdx) {
  const art = el('article', 'plate');
  art.id = 'case-' + p.id;
  art.dataset.group = p.group || 'tools';
  art.appendChild(plateTopEl(nextIdx(), p.status || 'live', p.proof, p.proofUrl));

  const header = el('div', 'plate__header');
  const titleBox = el('div');
  titleBox.appendChild(el('h3', 'plate__title', escapeHtml(p.name)));
  titleBox.appendChild(el('p', 'plate__tagline', escapeHtml(p.tagline || '')));
  header.appendChild(titleBox);
  const tg = tagsEl(p.tags); if (tg) header.appendChild(tg);
  art.appendChild(header);

  if (p.lead) art.appendChild(el('p', 'plate__lead', escapeHtml(p.lead)));

  if (p.layout === 'split') {
    const split = el('div', 'plate__split');
    const m = mediaEl(p); if (m) split.appendChild(m);
    const s = specEl(p.spec, false); if (s) split.appendChild(s);
    if (split.childElementCount) art.appendChild(split);
  } else if (p.layout === 'data') {
    const f = figuresEl(p.figures); if (f) art.appendChild(f);
    const m = mediaEl(p); if (m) art.appendChild(m);
  }

  const foot = el('div', 'plate__foot');
  const acts = actionsEl(p); if (acts.childElementCount) foot.appendChild(acts);
  const ls = linksEl(p); if (ls) foot.appendChild(ls);
  if (foot.childElementCount) art.appendChild(foot);

  return art;
}

function collectionBannerEl(p) {
  const box = el('article', 'collection-banner');
  box.id = 'case-' + p.id;
  box.dataset.group = p.group || 'play';
  const info = el('div');
  info.appendChild(el('h3', '', escapeHtml(p.name)));
  info.appendChild(el('p', '', escapeHtml(p.tagline || '')));
  box.appendChild(info);

  const acts = actionsEl(p);
  if (acts.childElementCount) box.appendChild(acts);
  return box;
}

function archiveCardEl(p) {
  const card = el('article', 'archive-card');
  const top = el('div');
  const head = el('div', 'archive-card__head');
  head.appendChild(el('h3', '', escapeHtml(p.name)));
  if (p.proof) {
    const pr = el('span', 'plate__proof');
    const u = safeUrl(p.proofUrl);
    const a = u ? linkEl(u, p.proof, '') : null;
    if (a) pr.appendChild(a);
    else pr.appendChild(document.createTextNode(p.proof));
    head.appendChild(pr);
  }
  top.appendChild(head);
  top.appendChild(el('p', '', escapeHtml(p.tagline || p.lead || '')));
  card.appendChild(top);

  const foot = el('div', 'archive-card__foot');
  const acts = actionsEl(p); if (acts.childElementCount) foot.appendChild(acts);
  const ls = linksEl(p); if (ls) foot.appendChild(ls);
  card.appendChild(foot);
  return card;
}

function renderCases() {
  const works = $('[data-cases]:not([data-cases="process"])');
  const proc = $('[data-cases="process"]');
  const ordered = PROJECTS.slice().sort((a, b) => {
    if (a.band !== b.band) return a.band ? -1 : 1;
    return (a.order ?? 99) - (b.order ?? 99);
  });

  let idx = 0;
  const nextIdx = () => String(++idx).padStart(2, '0');

  if (works) {
    works.innerHTML = '';
    ordered.filter((p) => p.group !== 'process' && p.layout !== 'note')
      .forEach((p) => {
        if (p.layout === 'versions') {
          featurePlates(p, nextIdx).forEach((plate) => works.appendChild(plate));
        } else {
          works.appendChild(casePlate(p, nextIdx));
        }
      });
    ordered.filter((p) => p.group !== 'process' && p.layout === 'note')
      .forEach((p) => works.appendChild(collectionBannerEl(p)));
  }

  if (proc) {
    proc.innerHTML = '';
    ordered.filter((p) => p.group === 'process')
      .forEach((p) => proc.appendChild(archiveCardEl(p)));
  }
}

/* ---------- 类别筛选 ---------- */
function bindFilters() {
  const bar = $('[data-filters]');
  if (!bar) return;
  const btns = $$('[data-filter]', bar);
  btns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.filter;
      btns.forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      $$('.plates > article').forEach((node) => {
        const match = target === 'all' || node.dataset.group === target;
        node.classList.toggle('is-hidden', !match);
      });
    });
  });
}

/* ---------- 核对记录：全部数字由数据实时计算 ---------- */
function renderRecord() {
  const mount = $('[data-record]');
  const full = PROJECTS.filter((p) => p.group !== 'process' && p.layout !== 'note');
  const live = full.filter((p) => (p.status || 'live') === 'live').length;
  const games = PROJECTS.filter((p) => p.group === 'play' && p.countsAsGame).length;
  const tools = PROJECTS.filter((p) => p.group === 'tools').length;

  $$('[data-count="live"]').forEach((n) => setText(n, String(live)));
  $$('[data-count="games"]').forEach((n) => setText(n, String(games)));

  if (!mount) return;
  mount.innerHTML = '';
  const rows = [
    { v: live, k: '在线独立作品', label: '查看展板', url: '#work' },
    { v: games, k: '可玩网页游戏', label: '含 2.5D / 3D / 物理对打', url: '#work' },
    { v: tools, k: '在线数据与行情工具', label: '落幕查与实盘终端', url: '#case-delta-force' },
    { v: 0, k: '运行时外部依赖', label: '查看本站源码', url: 'https://github.com/hxj-2888/portfolio' },
  ];
  rows.forEach((r) => {
    const item = el('div', 'ledger-item');
    item.appendChild(el('span', 'ledger-item__v', String(r.v)));
    item.appendChild(el('span', 'ledger-item__k', r.k));
    const a = linkEl(r.url, r.label + ' →', 'ledger-item__link');
    if (a) item.appendChild(a);
    mount.appendChild(item);
  });
}

/* ---------- 预览与二维码弹窗 ---------- */
function openPreview(id) {
  const p = PROJECTS.find((x) => x.id === id);
  if (!p || !p.entry) return;
  const modal = $('#previewModal');
  setText($('#pmTitle'), p.name);
  setText($('#pmSub'), (p.tags || []).join(' / '));
  $('#pmFrame').src = 'projects/' + p.id + '/' + p.entry;
  const live = $('#pmLive');
  if (p.liveUrl) { live.href = p.liveUrl; live.hidden = false; } else { live.hidden = true; }
  modal.dataset.open = 'true';
  modal.setAttribute('aria-hidden', 'false');
  document.body.dataset.modalOpen = 'true';
  $('.modal__close', modal)?.focus();
}
function closePreview() {
  const modal = $('#previewModal');
  if (modal.dataset.open !== 'true') return;
  modal.dataset.open = 'false';
  modal.setAttribute('aria-hidden', 'true');
  $('#pmFrame').src = 'about:blank';
  delete document.body.dataset.modalOpen;
}

function showQr(src, title) {
  const modal = $('#qrModal');
  setText($('#qrTitle'), title);
  $('#qrImg').src = src;
  modal.dataset.open = 'true';
  modal.setAttribute('aria-hidden', 'false');
  document.body.dataset.modalOpen = 'true';
  $('.modal__close', modal)?.focus();
}
function closeQr() {
  const modal = $('#qrModal');
  if (modal.dataset.open !== 'true') return;
  modal.dataset.open = 'false';
  modal.setAttribute('aria-hidden', 'true');
  $('#qrImg').src = '';
  delete document.body.dataset.modalOpen;
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closePreview(); closeQr(); }
});
document.addEventListener('click', (e) => {
  const closer = e.target.closest('[data-close]');
  if (closer) { e.preventDefault(); closer.dataset.close === 'qr' ? closeQr() : closePreview(); return; }
  const preview = e.target.closest('[data-preview]');
  if (preview) { e.preventDefault(); openPreview(preview.dataset.preview); return; }
  const qr = e.target.closest('[data-qr]');
  if (qr) { e.preventDefault(); showQr(qr.dataset.qr, qr.dataset.qrTitle || ''); return; }
  const copy = e.target.closest('[data-copy-mail]');
  if (copy) copyMail(copy);
});
$$('.modal').forEach((m) => {
  m.addEventListener('click', (e) => { if (e.target === m) m.querySelector('[data-close]')?.click(); });
});

async function copyMail(btn) {
  const text = btn.dataset.copyMail || '';
  try {
    await navigator.clipboard.writeText(text);
    setText(btn, '已复制');
    setTimeout(() => setText(btn, '复制邮箱'), 1600);
  } catch (_) {
    setText(btn, '复制失败');
    setTimeout(() => setText(btn, '复制邮箱'), 1600);
  }
}

/* ---------- 导航高亮 ---------- */
function bindNav() {
  const nav = $('[data-section-nav]');
  if (!nav) return;
  const links = $$('a', nav);
  const sections = links
    .map((a) => document.getElementById(a.getAttribute('href').slice(1)))
    .filter(Boolean);
  if (!sections.length || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + entry.target.id)));
    });
  }, { rootMargin: '-40% 0px -52% 0px' });
  sections.forEach((s) => io.observe(s));
}

/* ---------- 多视角演示与视口视频控制 ---------- */
function bindDemoViews() {
  const viewer = $('.media-viewer');
  if (!viewer) return;
  const videos = $$('video[data-demo-view-video]', viewer);
  const tabs = $$('.media-viewer__tab', viewer);
  if (!videos.length) return;

  const show = (index) => {
    videos.forEach((v, i) => {
      const on = i === index;
      v.classList.toggle('is-on', on);
      if (on && !reduceMotion()) {
        const pr = v.play();
        if (pr && typeof pr.catch === 'function') pr.catch(() => {});
      } else {
        v.pause();
        if (v.readyState > 0) { try { v.currentTime = 0; } catch (_) {} }
      }
    });
    tabs.forEach((t, i) => t.setAttribute('aria-selected', String(i === index)));
  };

  tabs.forEach((t, i) => t.addEventListener('click', () => show(i)));
  tabs.forEach((t, i) => t.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = tabs[(i + d + tabs.length) % tabs.length];
    next.focus();
    show(Number(next.dataset.demoView));
  }));
  show(0);
}

function bindDemoVideos() {
  const vids = $$('video[data-demo-video]');
  if (!vids.length) return;
  const play = (v) => {
    v.preload = 'auto';
    const p = v.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  };
  if (reduceMotion()) return;
  if (!('IntersectionObserver' in window)) { vids.forEach(play); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { e.isIntersecting ? play(e.target) : e.target.pause(); });
  }, { threshold: 0.3 });
  vids.forEach((v) => io.observe(v));
}

/* ---------- 数据加载 ---------- */
function applyData(data) {
  PROJECTS = (data.projects || []).slice().sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  renderSampleTabs();
  renderCases();
  renderRecord();
  bindStage();
  bindFilters();
  bindDemoVideos();
  bindDemoViews();
}

function readInlineData() {
  const node = document.getElementById('projects-data');
  if (!node) return null;
  try {
    const parsed = JSON.parse(node.textContent);
    return parsed && Array.isArray(parsed.projects) ? parsed : null;
  } catch (err) {
    console.warn('[site] projects-data 内联块解析失败', err);
    return null;
  }
}

function fetchProjects() {
  return fetch('projects.json', { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error('projects.json ' + r.status);
    return r.json();
  });
}

function fetchWithRetry(attempts = 2) {
  return fetchProjects().catch((err) => {
    if (attempts <= 1) throw err;
    return new Promise((resolve) => setTimeout(resolve, 600)).then(() => fetchWithRetry(attempts - 1));
  });
}

function showDataError(err) {
  console.error('[site] 作品数据加载失败：', err);
  const mount = $('[data-cases]:not([data-cases="process"])');
  if (!mount) return;
  mount.innerHTML = '';
  const p = el('p', 'data-error');
  p.appendChild(document.createTextNode('作品数据没有加载出来，请检查网络后重试。'));
  const b = el('button');
  b.type = 'button';
  b.appendChild(document.createTextNode('重新加载'));
  b.addEventListener('click', () => location.reload());
  p.appendChild(b);
  mount.appendChild(p);
}

bindNav();
const inlineData = readInlineData();
if (inlineData) applyData(inlineData);
else fetchWithRetry(2).then(applyData).catch(showDataError);

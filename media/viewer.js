(function () {
  'use strict';
  const vscode = acquireVsCodeApi();
  const app = document.getElementById('app');
  const state = { summary: null, pageSize: 100, from: 0, total: 0, rows: [], tab: 'items', req: 0, selected: null };

  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fmtBytes = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);

  function send(msg) {
    state.req += 1;
    vscode.postMessage({ ...msg, req: state.req });
  }

  function renderShell() {
    const s = state.summary;
    const m = s.meta || {};
    app.innerHTML = `
      <div class="top">
        <div class="bar">
          <div class="title">${esc(s.name)}</div>
          <div class="meta">
            <span>${m.blockCount || 0} blocks</span>
            <span>${m.criticalCount || 0} critical (E/F)</span>
            <span>${m.highCount || 0} high (D)</span>
            <span>avg CC ${m.avgComplexity || 0}</span>
            <span>max CC ${m.maxComplexity || 0}</span>
            <span>${m.moduleCount || 0} modules</span>
            <span>${fmtBytes(s.fileSize || 0)}</span>
          </div>
          <button id="openRaw" type="button">Raw JSON</button>
        </div>
        <div class="controls">
          <input id="search" type="search" placeholder="Filter by symbol, Python file, rank (A-F), or block type..." />
          <select id="kind">
            <option value="">All Blocks</option>
            <option value="hotspot">Hotspots (D/E/F)</option>
            <option value="critical">Critical (E/F)</option>
            <option value="high">High (D)</option>
            <option value="moderate">Moderate (C)</option>
            <option value="closures">With Closures</option>
          </select>
          <button id="filterBtn" type="button">Filter</button>
          <span class="sep"></span>
          <div id="protools"></div>
        </div>
        <div class="tabs">
          <button class="tab on" data-tab="items" type="button">Blocks (${s.rowCount})</button>
          <button class="tab" data-tab="hotspots" type="button">Hotspots (${s.hotspotCount})</button>
          <button class="tab" data-tab="categories" type="button">Modules (${s.categoryCount})</button>
          <button class="tab" data-tab="findings" type="button">Findings (${(s.findings || []).length})</button>
        </div>
        <div id="hint" class="hint"></div>
      </div>
      <div class="split">
        <div class="left">
          <div id="leftPane"></div>
          <div class="pager">
            <button id="prev" type="button">Previous</button>
            <span id="pageInfo" class="muted"></span>
            <button id="next" type="button">Next</button>
          </div>
        </div>
        <div id="detail" class="right"><p class="muted pad">Select a Python block to inspect cyclomatic complexity, rank, line span, closures, and module metrics.</p></div>
      </div>
    `;
    document.getElementById('openRaw').addEventListener('click', () => send({ type: 'openRaw' }));
    const runFilter = () => send({ type: 'filter', text: document.getElementById('search').value, kind: document.getElementById('kind').value, n: state.pageSize });
    document.getElementById('filterBtn').addEventListener('click', runFilter);
    document.getElementById('search').addEventListener('keydown', (e) => { if (e.key === 'Enter') runFilter(); });
    document.getElementById('kind').addEventListener('change', runFilter);
    document.getElementById('prev').addEventListener('click', () => {
      const nextFrom = Math.max(0, state.from - state.pageSize);
      send({ type: 'page', from: nextFrom, n: state.pageSize });
    });
    document.getElementById('next').addEventListener('click', () => {
      if (state.from + state.pageSize < state.total) send({ type: 'page', from: state.from + state.pageSize, n: state.pageSize });
    });
    document.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tab = btn.dataset.tab;
        document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b === btn));
        renderLeft();
      });
    });
    renderLeft();
  }

  function renderRows(list) {
    if (!list.length) return '<p class="muted pad">No matching blocks.</p>';
    return `<table><thead><tr><th>Badge</th><th>Rank</th><th>CC</th><th>Symbol</th><th>Type</th><th>File</th><th>Lines</th></tr></thead><tbody>${
      list.map((r) => `<tr data-idx="${r.index}" class="${state.selected === r.index ? 'sel' : ''}">
        <td><span class="badge b-${esc(r.badge.toLowerCase())}">${esc(r.badge)}</span></td>
        <td class="mono">${esc(r.rank)}</td>
        <td class="mono">${esc(r.complexity)}</td>
        <td class="mono">${esc(r.name)}</td>
        <td class="mono">${esc(r.blockType)}</td>
        <td class="mono">${esc(r.path)}</td>
        <td class="mono">${esc(r.lineno)}-${esc(r.endline)}</td>
      </tr>`).join('')
    }</tbody></table>`;
  }

  function renderLeft() {
    const pane = document.getElementById('leftPane');
    const pager = document.querySelector('.pager');
    if (state.tab === 'items') {
      pane.innerHTML = renderRows(state.rows);
      pager.style.display = 'flex';
      const end = Math.min(state.total, state.from + state.rows.length);
      document.getElementById('pageInfo').textContent = state.total ? `${state.from + 1}-${end} of ${state.total}` : '0 of 0';
      document.getElementById('prev').disabled = state.from <= 0;
      document.getElementById('next').disabled = end >= state.total;
    } else if (state.tab === 'hotspots') {
      pane.innerHTML = renderRows(state.summary.hotspots || []);
      pager.style.display = 'none';
    } else if (state.tab === 'categories') {
      const cats = state.summary.categories || [];
      pane.innerHTML = cats.length ? `<table><thead><tr><th>Module</th><th>Blocks</th><th>Hotspots</th><th>Max CC</th><th>Avg CC</th></tr></thead><tbody>${
        cats.map((c) => `<tr><td class="mono">${esc(c.name)}</td><td>${c.count}</td><td>${c.critical}</td><td>${c.maxCc}</td><td>${c.avgCc}</td></tr>`).join('')
      }</tbody></table>` : '<p class="muted pad">No modules.</p>';
      pager.style.display = 'none';
    } else if (state.tab === 'findings') {
      const f = state.summary.findings || [];
      pane.innerHTML = f.length ? `<ul class="findings">${f.map((x) => `<li class="f-${esc(x.severity)}"><strong>${esc(x.code)}</strong> ${esc(x.message)}</li>`).join('')}</ul>` : '<p class="muted pad">No audit findings.</p>';
      pager.style.display = 'none';
    }
    pane.querySelectorAll('tr[data-idx]').forEach((tr) => {
      tr.addEventListener('click', () => {
        state.selected = Number(tr.dataset.idx);
        pane.querySelectorAll('tr.sel').forEach((el) => el.classList.remove('sel'));
        tr.classList.add('sel');
        send({ type: 'detail', index: state.selected });
      });
    });
  }

  function renderDetail(r) {
    const el = document.getElementById('detail');
    if (!r) { el.innerHTML = '<p class="muted pad">No details.</p>'; return; }
    el.innerHTML = `
      <div class="dhead"><span class="badge b-${esc(r.badge.toLowerCase())}">${esc(r.badge)}</span> <strong>${esc(r.name)}</strong></div>
      <dl class="kv">
        <dt>Radon Rank</dt><dd class="mono">${esc(r.rank)} (CC ${esc(r.complexity)})</dd>
        <dt>Block Type</dt><dd class="mono">${esc(r.blockType)}</dd>
        <dt>File</dt><dd class="mono">${esc(r.path)}</dd>
        <dt>Line Span</dt><dd class="mono">${esc(r.lineno)}-${esc(r.endline)} (${esc(r.span)} lines)</dd>
        <dt>Nested Closures</dt><dd class="mono">${esc(r.closuresCount)}</dd>
        ${r.mi != null ? `<dt>Module MI</dt><dd class="mono">${esc(r.mi)}</dd>` : ''}
      </dl>
      <h4>Block Summary</h4>
      <pre class="code">${esc(r.details)}</pre>
    `;
  }

  window.addEventListener('message', (e) => {
    const m = e.data;
    if (!m || typeof m !== 'object') return;
    if (m.type === 'init') {
      if (m.error) { app.innerHTML = `<p class="err pad">${esc(m.error)}</p>`; return; }
      state.summary = m.summary;
      state.pageSize = m.pageSize || 100;
      state.from = 0;
      state.total = m.total || 0;
      state.rows = m.rows || [];
      renderShell();
    } else if (m.type === 'page') {
      state.from = m.from || 0;
      state.total = m.total || 0;
      state.rows = m.rows || [];
      renderLeft();
    } else if (m.type === 'detail') {
      renderDetail(m.row);
    } else if (m.type === 'hint') {
      const h = document.getElementById('hint');
      if (h) h.textContent = m.text || '';
    }
  });

  send({ type: 'ready' });
})();

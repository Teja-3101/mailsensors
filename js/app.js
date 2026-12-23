/* ==========================================================================
   Email Intelligence — Main Application Controller
   State persistence (localStorage), routing, views, live stream & shortcuts
   ========================================================================== */
(function () {
  const MP = window.MailPulse;
  const STORAGE_KEY = 'mailpulse_ai_state_v3';

  const VIEW_META = {
    dashboard: { title: 'Command Center', sub: 'Real-time email intelligence, priority prediction & automated workflow execution' },
    inbox: { title: 'Smart Inbox', sub: 'AI-ranked queue with explainable scoring, entities, drafts & workflow trace' },
    analyze: { title: 'Send & Route Mail', sub: 'Enter single or multiple emails to predict priority & assign the right department instantly' },
    departments: { title: 'Departments', sub: 'Live email assignment board across all 8 departments based on email content' },
    workflows: { title: 'Workflow Orchestrator', sub: 'Design IF/THEN automation pipelines that route, tag, ticket & alert automatically' },
    logs: { title: 'Orchestration Log', sub: 'Full audit trail of rule runs, tickets, channel escalations & webhook payloads' },
    analytics: { title: 'Analytics & VIPs', sub: 'Model calibration, SLA compliance, priority heatmap & VIP sender weighting' }
  };

  let state = null;
  let liveTimer = null;
  let streamCursor = 0;

  // Ephemeral UI state
  const ui = {
    view: 'dashboard',
    selectedEmailId: null,
    inboxFilter: 'all',
    inboxCategory: 'all',
    inboxUrgency: 'all',
    inboxSort: 'score',
    inboxSearch: '',
    replyTone: 'executive',
    logTab: 'audit',
    analyzeTab: 'single',
    analyzeForm: {
      senderName: '',
      senderEmail: '',
      subject: '',
      body: ''
    },
    batchText: `From: customer1@example.com
Subject: Invoice discrepancy #INV-2026-456 — double charged $450
Hello, I was double charged $450 on my credit card for invoice INV-2026-456. Please issue a refund urgently.
---
From: newhire@company.com
Subject: New hire onboarding, payroll bank form & offer letter
Hi HR team, I am joining next Monday as an analyst. Please share my onboarding schedule, benefits enrollment, and payroll tax form.
---
From: grace@brightretail.com
Subject: Account locked — need password reset & MFA unlock for Okta SSO
My account is locked and I cannot log in with MFA. Please reset my password and restore admin role access.
---
From: dev@client.io
Subject: CRITICAL 502 errors & API server timeout crash
Production API gateway keeps throwing 502 errors and server timeouts blocking our users on ticket #SUP-55412.`,
    batchResults: [],
    lastRoutedEmailId: null,
    lastSentIds: [],
    deptHighlightIds: [],
    lastRoutingNotice: '',
    editingWfId: null,
    draftWf: null,
    currentPayloadJson: ''
  };

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function timeAgo(iso) {
    const diff = Math.max(0, Date.now() - new Date(iso).getTime());
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'Just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24);
    return `${d}d ago`;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) { /* ignore storage quota errors */ }
  }

  function createFreshState() {
    return {
      theme: localStorage.getItem('mailpulse_theme') || 'light',
      emails: JSON.parse(JSON.stringify(MP.SEED_EMAILS)),
      vips: JSON.parse(JSON.stringify(MP.DEFAULT_VIPS)),
      workflows: JSON.parse(JSON.stringify(MP.DEFAULT_WORKFLOWS)),
      learningBias: {},
      checkedActions: {},
      sentReplies: {},
      overridesCount: 0,
      logs: [],
      tickets: [],
      alerts: [],
      webhooks: []
    };
  }

  function recomputeAll(rebuildLogs = false) {
    const newLogs = [];
    const newTickets = [];
    const newAlerts = [];
    const newWebhooks = [];
    const wfRunCount = {};

    state.emails.forEach((email, idx) => {
      email.analysis = MP.analyzeEmail(email, state.vips, state.learningBias);
      email.orchestration = MP.orchestrateEmail(email, email.analysis, state.workflows, idx);

      email.orchestration.triggered.forEach((t) => {
        wfRunCount[t.ruleId] = (wfRunCount[t.ruleId] || 0) + 1;
      });
      if (rebuildLogs) {
        newLogs.push(...email.orchestration.logs);
        newTickets.push(...email.orchestration.tickets);
        newAlerts.push(...email.orchestration.alerts);
        newWebhooks.push(...email.orchestration.webhooks);
      }
    });

    state.workflows.forEach((wf) => {
      wf.runs = wfRunCount[wf.id] || 0;
    });

    if (rebuildLogs) {
      state.logs = newLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      state.tickets = newTickets.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      state.alerts = newAlerts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      state.webhooks = newWebhooks.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    if (!ui.selectedEmailId && state.emails.length) {
      const top = [...state.emails].sort((a, b) => b.analysis.score - a.analysis.score)[0];
      ui.selectedEmailId = top.id;
    }
    updateSidebarBadges();
    saveState();
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        state = JSON.parse(raw);
        if (!state || !Array.isArray(state.emails) || !Array.isArray(state.workflows)) {
          throw new Error('bad state');
        }
      } else {
        state = createFreshState();
      }
    } catch (_) {
      state = createFreshState();
    }
    applyTheme(state.theme || 'light');
    recomputeAll(state.logs.length === 0);
  }

  function applyTheme(theme) {
    state && (state.theme = theme);
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('mailpulse_theme', theme);
    const icon = document.getElementById('themeIcon');
    if (icon) {
      icon.innerHTML = theme === 'dark'
        ? '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>'
        : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    }
  }

  function updateSidebarBadges() {
    const p0Open = state.emails.filter((e) => e.status === 'open' && e.analysis && e.analysis.tier === 'P0').length;
    const wfOn = state.workflows.filter((w) => w.enabled).length;
    document.getElementById('badgeP0').textContent = p0Open;
    document.getElementById('badgeP0').className = p0Open > 0 ? 'nav-badge danger' : 'nav-badge';
    document.getElementById('badgeWf').textContent = `${wfOn}/${state.workflows.length}`;
    document.getElementById('badgeLogs').textContent = state.logs.length;
  }

  function toast(title, msg, borderColor = 'var(--primary)') {
    const c = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.style.borderLeftColor = borderColor;
    el.innerHTML = `<div><div class="toast-title">${esc(title)}</div><div class="toast-msg">${esc(msg)}</div></div>`;
    c.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(16px)';
      el.style.transition = '0.25s';
      setTimeout(() => el.remove(), 260);
    }, 3600);
  }

  function navigate(view) {
    ui.view = view;
    document.querySelectorAll('.nav-item').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === view);
    });
    const meta = VIEW_META[view] || VIEW_META.dashboard;
    document.getElementById('pageTitle').textContent = meta.title;
    document.getElementById('pageSubtitle').textContent = meta.sub;
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('open');
    render();
  }

  function openEmailInInbox(emailId) {
    ui.selectedEmailId = emailId;
    ui.inboxFilter = 'all';
    navigate('inbox');
  }

  function tierBadge(tier) {
    const map = { P0: 'badge-p0', P1: 'badge-p1', P2: 'badge-p2', P3: 'badge-p3' };
    return `<span class="badge ${map[tier] || 'badge-p3'}">${tier}</span>`;
  }

  function sentimentBadge(label) {
    const cls = label === 'Negative' ? 'badge-neg' : label === 'Positive' ? 'badge-pos' : 'badge-neu';
    return `<span class="badge ${cls}">${esc(label)}</span>`;
  }

  function openModal(id) { document.getElementById(id).classList.add('open'); }
  function closeModal(id) { document.getElementById(id).classList.remove('open'); }

  function ingestEmail(raw) {
    const id = 'em-' + Date.now().toString(36) + Math.floor(Math.random() * 90 + 10);
    const email = {
      id,
      senderName: raw.senderName || 'External Sender',
      senderEmail: raw.senderEmail || 'sender@example.com',
      subject: raw.subject || '(No Subject)',
      body: raw.body || '',
      receivedAt: new Date().toISOString(),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    };
    email.analysis = MP.analyzeEmail(email, state.vips, state.learningBias);
    email.orchestration = MP.orchestrateEmail(email, email.analysis, state.workflows, state.emails.length);

    state.emails.unshift(email);
    state.logs.unshift(...email.orchestration.logs);
    state.tickets.unshift(...email.orchestration.tickets);
    state.alerts.unshift(...email.orchestration.alerts);
    state.webhooks.unshift(...email.orchestration.webhooks);
    state.workflows.forEach((wf) => {
      if (email.orchestration.triggered.some((t) => t.ruleId === wf.id)) wf.runs = (wf.runs || 0) + 1;
    });

    ui.selectedEmailId = email.id;
    updateSidebarBadges();
    saveState();

    const wfCount = email.orchestration.triggered.length;
    toast(
      `Ingested [${email.analysis.tier} · Score ${email.analysis.score}]`,
      `${email.subject.slice(0, 56)}${email.subject.length > 56 ? '…' : ''} (${wfCount} workflow${wfCount === 1 ? '' : 's'} fired)`,
      email.analysis.tierColor
    );
    return email;
  }

  /* ========================================================================
     VIEW 1: COMMAND CENTER DASHBOARD
     ======================================================================== */
  function renderDashboard(root) {
    root.className = 'view-scroll';
    const openEmails = state.emails.filter((e) => e.status === 'open');
    const p0Count = openEmails.filter((e) => e.analysis.tier === 'P0').length;
    const p1Count = openEmails.filter((e) => e.analysis.tier === 'P1').length;
    const p2Count = openEmails.filter((e) => e.analysis.tier === 'P2').length;
    const p3Count = openEmails.filter((e) => e.analysis.tier === 'P3').length;
    const avgScore = Math.round(state.emails.reduce((s, e) => s + e.analysis.score, 0) / Math.max(1, state.emails.length));
    const orchestratedCount = state.emails.filter((e) => e.orchestration.triggered.length > 0).length;
    const autoPct = Math.round((orchestratedCount / Math.max(1, state.emails.length)) * 100);
    const totalExposure = openEmails.reduce((s, e) => s + (e.analysis.entities.maxAmount || 0), 0);

    const catCounts = {};
    state.emails.forEach((e) => { catCounts[e.analysis.category] = (catCounts[e.analysis.category] || 0) + 1; });
    const catColors = {
      'Billing & Invoices': '#059669',
      'Technical Support & Incidents': '#2563eb',
      'Security & Compliance': '#dc2626',
      'Sales & Procurement': '#0891b2',
      'HR & Onboarding': '#db2777',
      'Legal & Contracts': '#d97706',
      'Account & Access Management': '#4f46e5',
      'Executive & Escalations': '#7c3aed'
    };
    const catItems = Object.entries(catCounts).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({
      label, value, color: catColors[label] || '#4f46e5'
    }));

    const topPriority = [...openEmails].sort((a, b) => b.analysis.score - a.analysis.score).slice(0, 6);
    const recentLogs = state.logs.slice(0, 7);

    const trendLabels = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', 'Now'];
    const baseIn = [14, 22, 18, 29, 25, 20, Math.max(12, state.emails.length + 6)];
    const baseAuto = [11, 18, 15, 24, 21, 17, Math.max(9, orchestratedCount + 4)];

    root.innerHTML = `
      <div class="view-panel">
        ${p0Count > 0 ? `
          <div class="sla-banner">
            <div class="sla-banner-left">
              <span class="badge badge-p0">SLA ALERT</span>
              <span><strong>${p0Count} critical P0 email${p0Count === 1 ? '' : 's'}</strong> require immediate triage (&lt; 15m SLA). Total detected financial exposure: <strong>$${totalExposure.toLocaleString()}</strong></span>
            </div>
            <button class="btn btn-danger btn-sm" id="dashJumpP0">Review P0 Queue →</button>
          </div>` : ''}

        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Active Emails Analyzed</span>
              <div class="kpi-icon" style="background:var(--primary-soft);color:var(--primary)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>
              </div>
            </div>
            <div class="kpi-value">${state.emails.length}</div>
            <div class="kpi-foot"><span class="delta-up">${openEmails.length} open</span> · Avg score ${avgScore}/100</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Critical P0 + High P1</span>
              <div class="kpi-icon" style="background:var(--p0-soft);color:var(--p0)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              </div>
            </div>
            <div class="kpi-value" style="color:var(--p0)">${p0Count + p1Count}</div>
            <div class="kpi-foot"><span class="delta-warn">${p0Count} P0 Critical</span> · ${p1Count} P1 High</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Auto-Orchestration Rate</span>
              <div class="kpi-icon" style="background:var(--success-soft);color:var(--success)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M6 9v3a3 3 0 0 0 3 3h6"/></svg>
              </div>
            </div>
            <div class="kpi-value" style="color:var(--success)">${autoPct}%</div>
            <div class="kpi-foot"><span class="delta-up">${state.logs.length} rules executed</span> · ${state.tickets.length} tickets</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">Est. Time Saved Today</span>
              <div class="kpi-icon" style="background:rgba(124,58,237,0.12);color:#7c3aed">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              </div>
            </div>
            <div class="kpi-value">${((state.logs.length * 4.5 + state.emails.length * 1.2) / 60).toFixed(1)}h</div>
            <div class="kpi-foot"><span>${state.alerts.length} alerts</span> · ${state.webhooks.length} webhooks fired</div>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Ingestion &amp; Auto-Orchestration Velocity</h3>
                <p class="card-sub">Emails processed vs automatically routed &amp; actioned (today)</p>
              </div>
              <span class="badge badge-ok">Avg latency 24ms</span>
            </div>
            ${MP.areaTrendSVG(trendLabels, baseIn, baseAuto, 'Incoming Emails', 'Auto-Orchestrated')}
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Priority Tier Distribution</h3>
                <p class="card-sub">Open emails ranked by explainable AI score</p>
              </div>
            </div>
            ${MP.donutChartSVG([
              { label: 'P0 Critical (80–99)', value: p0Count, color: '#dc2626' },
              { label: 'P1 High (60–79)', value: p1Count, color: '#ea580c' },
              { label: 'P2 Medium (35–59)', value: p2Count, color: '#2563eb' },
              { label: 'P3 Low (0–34)', value: p3Count, color: '#64748b' }
            ], 'Open')}
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Top Priority Queue</h3>
                <p class="card-sub">Highest risk &amp; SLA-sensitive items right now</p>
              </div>
              <button class="btn btn-secondary btn-sm" id="dashOpenInbox">Open Inbox →</button>
            </div>
            <div class="priority-list">
              ${topPriority.map((e) => `
                <div class="priority-row" data-open-email="${e.id}">
                  ${MP.scoreRingSVG(e.analysis.score, e.analysis.tierColor, 42, 4)}
                  <div class="priority-row-body">
                    <div class="priority-row-subj">${esc(e.subject)}</div>
                    <div class="priority-row-meta">
                      ${tierBadge(e.analysis.tier)}
                      ${e.analysis.isVip ? '<span class="badge badge-vip">VIP</span>' : ''}
                      <span class="badge badge-cat">${esc(e.analysis.category)}</span>
                      <span>${esc(e.senderName)} · ${timeAgo(e.receivedAt)}</span>
                    </div>
                  </div>
                  <div style="text-align:right;font-size:11px;color:var(--text-muted);white-space:nowrap">
                    <div style="font-weight:700;color:var(--text-primary)">${esc(e.orchestration.assignedTeamName)}</div>
                    <div>${esc(e.orchestration.sla)}</div>
                  </div>
                </div>`).join('')}
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:16px">
            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Category Breakdown</h3>
                  <p class="card-sub">NLP classification across inbox</p>
                </div>
              </div>
              ${MP.horizontalBarsHTML(catItems.slice(0, 6))}
            </div>

            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Live Orchestration Feed</h3>
                  <p class="card-sub">Most recent automated workflow executions</p>
                </div>
                <button class="btn btn-ghost btn-sm" id="dashOpenLogs">View all</button>
              </div>
              <div class="feed-list">
                ${recentLogs.map((l) => `
                  <div class="feed-item">
                    <div class="feed-bar" style="background:${l.ruleColor}"></div>
                    <div class="feed-body">
                      <div class="feed-title">${esc(l.ruleName)} <span class="badge badge-tag">${l.latencyMs}ms</span></div>
                      <div class="feed-sub">${esc(l.actions.slice(0, 2).join(' · '))}</div>
                    </div>
                    <div class="feed-time">${timeAgo(l.timestamp)}</div>
                  </div>`).join('') || '<div class="empty-state" style="padding:16px">No workflow runs yet</div>'}
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const jumpP0 = document.getElementById('dashJumpP0');
    if (jumpP0) jumpP0.onclick = () => { ui.inboxFilter = 'P0'; navigate('inbox'); };
    document.getElementById('dashOpenInbox').onclick = () => navigate('inbox');
    document.getElementById('dashOpenLogs').onclick = () => navigate('logs');
    root.querySelectorAll('[data-open-email]').forEach((el) => {
      el.onclick = () => openEmailInInbox(el.dataset.openEmail);
    });
  }

  /* ========================================================================
     VIEW 2: SMART INBOX (3-Pane Split Intelligence View)
     ======================================================================== */
  function getFilteredEmails() {
    let list = [...state.emails];
    const q = ui.inboxSearch.trim().toLowerCase();
    if (q) {
      list = list.filter((e) =>
        `${e.subject} ${e.senderName} ${e.senderEmail} ${e.body} ${e.analysis.category} ${e.orchestration.tags.join(' ')}`
          .toLowerCase().includes(q)
      );
    }
    switch (ui.inboxFilter) {
      case 'open': list = list.filter((e) => e.status === 'open'); break;
      case 'P0': list = list.filter((e) => e.analysis.tier === 'P0'); break;
      case 'P1': list = list.filter((e) => e.analysis.tier === 'P1'); break;
      case 'unread': list = list.filter((e) => !e.read); break;
      case 'vip': list = list.filter((e) => e.analysis.isVip); break;
      case 'resolved': list = list.filter((e) => e.status === 'resolved'); break;
      case 'archived': list = list.filter((e) => e.status === 'archived' || e.orchestration.autoArchived); break;
      default: break;
    }
    if (ui.inboxCategory && ui.inboxCategory !== 'all') {
      list = list.filter((e) => e.analysis.category === ui.inboxCategory || e.orchestration.assignedDepartment === ui.inboxCategory);
    }
    if (ui.inboxUrgency && ui.inboxUrgency !== 'all') {
      list = list.filter((e) => e.analysis.tier === ui.inboxUrgency);
    }
    if (ui.inboxSort === 'score') list.sort((a, b) => b.analysis.score - a.analysis.score);
    else if (ui.inboxSort === 'newest') list.sort((a, b) => new Date(b.receivedAt) - new Date(a.receivedAt));
    else if (ui.inboxSort === 'sla') list.sort((a, b) => a.analysis.slaMinutes - b.analysis.slaMinutes);
    return list;
  }

  function renderInbox(root) {
    root.className = 'view-scroll flush';
    const list = getFilteredEmails();
    let selected = list.find((e) => e.id === ui.selectedEmailId) || list[0] || null;
    if (selected) ui.selectedEmailId = selected.id;

    const counts = {
      all: state.emails.length,
      open: state.emails.filter((e) => e.status === 'open').length,
      P0: state.emails.filter((e) => e.analysis.tier === 'P0').length,
      P1: state.emails.filter((e) => e.analysis.tier === 'P1').length,
      unread: state.emails.filter((e) => !e.read).length,
      vip: state.emails.filter((e) => e.analysis.isVip).length,
      resolved: state.emails.filter((e) => e.status === 'resolved').length
    };

    const filters = [
      ['all', `All (${counts.all})`],
      ['open', `Open (${counts.open})`],
      ['P0', `P0 Critical (${counts.P0})`],
      ['P1', `P1 High (${counts.P1})`],
      ['unread', `Unread (${counts.unread})`],
      ['vip', `VIP (${counts.vip})`],
      ['resolved', `Resolved (${counts.resolved})`]
    ];

    root.innerHTML = `
      <div class="inbox-toolbar">
        <div class="filter-chips">
          ${filters.map(([k, lbl]) => `<button class="chip ${ui.inboxFilter === k ? 'active' : ''}" data-filter="${k}">${lbl}</button>`).join('')}
        </div>
        <div class="inbox-controls" style="flex-wrap:wrap">
          <select class="select" id="inboxCategorySelect" style="padding:5px 9px;font-size:12.5px;max-width:220px" title="Filter by Department / Category">
            <option value="all" ${ui.inboxCategory === 'all' ? 'selected' : ''}>All Categories (Departments)</option>
            ${MP.CATEGORIES.map((cat) => `<option value="${esc(cat)}" ${ui.inboxCategory === cat ? 'selected' : ''}>${esc(cat)}</option>`).join('')}
          </select>
          <select class="select" id="inboxUrgencySelect" style="padding:5px 9px;font-size:12.5px" title="Filter by Urgency">
            <option value="all" ${ui.inboxUrgency === 'all' ? 'selected' : ''}>All Urgencies</option>
            <option value="P0" ${ui.inboxUrgency === 'P0' ? 'selected' : ''}>Critical (P0)</option>
            <option value="P1" ${ui.inboxUrgency === 'P1' ? 'selected' : ''}>High (P1)</option>
            <option value="P2" ${ui.inboxUrgency === 'P2' ? 'selected' : ''}>Medium (P2)</option>
            <option value="P3" ${ui.inboxUrgency === 'P3' ? 'selected' : ''}>Low (P3)</option>
          </select>
          <input class="input" id="inboxSearchInput" placeholder="Search subject, sender…" value="${esc(ui.inboxSearch)}" style="width:175px;padding:5px 10px;font-size:12.5px" />
          <select class="select" id="inboxSortSelect" style="padding:5px 9px;font-size:12.5px">
            <option value="score" ${ui.inboxSort === 'score' ? 'selected' : ''}>Sort: Priority Score</option>
            <option value="newest" ${ui.inboxSort === 'newest' ? 'selected' : ''}>Sort: Newest</option>
            <option value="sla" ${ui.inboxSort === 'sla' ? 'selected' : ''}>Sort: Tightest SLA</option>
          </select>
        </div>
      </div>
      <div class="inbox-split">
        <div class="email-list-pane" id="emailListPane">
          ${list.length ? list.map((e) => `
            <div class="email-item ${selected && selected.id === e.id ? 'active' : ''} ${!e.read ? 'unread' : ''} ${e.status === 'resolved' ? 'resolved' : ''}" data-email-id="${e.id}">
              <div style="flex-shrink:0;padding-top:2px">
                ${MP.scoreRingSVG(e.analysis.score, e.analysis.tierColor, 40, 3.5)}
              </div>
              <div class="email-item-main">
                <div class="email-item-top">
                  <span class="email-sender">${e.starred ? '★ ' : ''}${esc(e.senderName)}</span>
                  <span class="email-time">${timeAgo(e.receivedAt)}</span>
                </div>
                <div class="email-subj">${esc(e.subject)}</div>
                <div class="email-snippet">${esc(e.analysis.summary)}</div>
                <div class="email-item-tags">
                  ${tierBadge(e.analysis.tier)}
                  ${e.analysis.isVip ? '<span class="badge badge-vip">VIP</span>' : ''}
                  ${e.orchestration.tags.slice(0, 2).map((t) => `<span class="badge badge-tag">${esc(t)}</span>`).join('')}
                  ${e.status === 'resolved' ? '<span class="badge badge-ok">✓ Resolved</span>' : ''}
                </div>
              </div>
            </div>`).join('') : `<div class="empty-state"><h4>No matching emails</h4><p>Try clearing your filter or search query.</p></div>`}
        </div>

        <div class="email-detail-pane" id="emailDetailPane">
          ${selected ? renderEmailDetailHTML(selected) : `<div class="empty-state"><h4>Select an email</h4><p>Choose an item from the queue to inspect AI intelligence and workflow execution.</p></div>`}
        </div>
      </div>`;

    root.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.onclick = () => { ui.inboxFilter = btn.dataset.filter; renderInbox(root); };
    });
    const searchEl = document.getElementById('inboxSearchInput');
    searchEl.oninput = (ev) => { ui.inboxSearch = ev.target.value; renderInbox(root); const el = document.getElementById('inboxSearchInput'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); };
    document.getElementById('inboxCategorySelect').onchange = (ev) => { ui.inboxCategory = ev.target.value; renderInbox(root); };
    document.getElementById('inboxUrgencySelect').onchange = (ev) => { ui.inboxUrgency = ev.target.value; renderInbox(root); };
    document.getElementById('inboxSortSelect').onchange = (ev) => { ui.inboxSort = ev.target.value; renderInbox(root); };

    root.querySelectorAll('[data-email-id]').forEach((row) => {
      row.onclick = () => {
        const email = state.emails.find((x) => x.id === row.dataset.emailId);
        if (email && !email.read) { email.read = true; saveState(); }
        ui.selectedEmailId = row.dataset.emailId;
        renderInbox(root);
      };
    });

    if (selected) bindDetailEvents(selected, root);
  }

  function renderEmailDetailHTML(email) {
    const a = email.analysis;
    const o = email.orchestration;
    const checked = state.checkedActions[email.id] || [];
    const sent = state.sentReplies[email.id];
    const replyDraft = (o.queuedDraftTone && ui.replyTone === 'executive') ? a.replies[o.queuedDraftTone] : a.replies[ui.replyTone];
    const factorBars = a.factors.map((f) => ({
      label: f.label,
      value: Math.abs(f.delta),
      displayValue: `${f.delta >= 0 ? '+' : ''}${f.delta} pts`,
      color: f.color,
      sub: f.detail
    }));

    return `
      <div class="detail-header-card">
        <div class="detail-subj-row">
          <div style="min-width:0;flex:1">
            <h2 class="detail-subj">${esc(email.subject)}</h2>
            <div class="detail-meta-bar">
              <strong style="color:var(--text-primary)">${esc(email.senderName)}</strong>
              <span>&lt;${esc(email.senderEmail)}&gt;</span>
              <span>·</span>
              <span>${new Date(email.receivedAt).toLocaleString()}</span>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:9px">
              ${tierBadge(a.tier)}
              <span class="badge badge-cat">${esc(a.category)} (${a.categoryConfidence}%)</span>
              ${sentimentBadge(a.sentiment.label)}
              ${a.isVip ? `<span class="badge badge-vip">VIP · ${esc(a.vipInfo.role)}</span>` : ''}
              <span class="badge" style="background:var(--bg-muted);color:var(--text-primary)">⏱ ${esc(o.sla)}</span>
              ${o.tags.map((t) => `<span class="badge badge-tag">#${esc(t)}</span>`).join('')}
            </div>
          </div>
          <div style="text-align:center;flex-shrink:0">
            ${MP.scoreRingSVG(a.score, a.tierColor, 66, 5.5)}
            <div style="font-size:10.5px;color:var(--text-muted);font-weight:600;margin-top:3px">${a.confidence}% conf.</div>
          </div>
        </div>

        <div class="detail-actions-bar">
          <button class="btn ${email.status === 'resolved' ? 'btn-secondary' : 'btn-success'} btn-sm" id="btnResolveEmail">
            ${email.status === 'resolved' ? '↺ Reopen' : '✓ Mark Resolved'}
          </button>
          <button class="btn btn-secondary btn-sm" id="btnStarEmail">${email.starred ? '★ Starred' : '☆ Star'}</button>
          <button class="btn btn-secondary btn-sm" id="btnRerunWf">↻ Re-run Workflows</button>
          <button class="btn btn-ghost btn-sm" id="btnDeleteEmail" style="color:var(--p0);margin-left:auto">Delete</button>
        </div>
      </div>

      <div class="dept-banner" style="border-left-color:${o.assignedTeamColor}">
        <div class="dept-banner-left">
          <div class="dept-avatar" style="background:${o.assignedTeamColor}">${esc(o.assignedTeamAvatar)}</div>
          <div style="min-width:0;flex:1">
            <div class="dept-eyebrow">Assigned Department to Solve This Issue</div>
            <div class="dept-name" style="color:${o.assignedTeamColor}">${esc(o.assignedDepartment || o.assignedTeamName)}</div>
            <div class="dept-meta">Owner: <strong>${esc(o.assignedTeamLead)}</strong> · Team: ${esc(o.assignedTeamName)} · Email: <code>${esc(o.assignedTeamEmail || 'support@mailpulse.ai')}</code></div>
            <div class="dept-reason">💡 ${esc(a.routingReason)}${a.secondaryDepartment ? ` <strong>Backup notify:</strong> ${esc(a.secondaryDepartment.department)}.` : ''}</div>
          </div>
        </div>
        <div style="text-align:right;flex-shrink:0">
          <div class="badge badge-ok" style="margin-bottom:4px">✓ Auto-Assigned</div>
          <div style="font-size:11.5px;color:var(--text-muted)">SLA: <strong>${esc(o.sla)}</strong></div>
        </div>
      </div>

      <div class="detail-grid">
        <!-- Left Column: Summary, Body, Action Items, Reply Composer -->
        <div style="display:flex;flex-direction:column;gap:14px">
          <div class="card">
            <div class="summary-box">
              <div class="summary-box-title">✦ AI Executive Summary (TL;DR)</div>
              <p>${esc(a.summary)}</p>
            </div>
            <div class="card-header" style="margin-bottom:8px">
              <h3 class="card-title">Message Body</h3>
              <span style="font-size:11px;color:var(--text-muted)">Signal tokens highlighted inline</span>
            </div>
            <div class="email-body-text">${MP.highlightText(email.body, a.highlightedTokens)}</div>
            ${email.hasAttachment && email.attachments.length ? `
              <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border-subtle);display:flex;flex-wrap:wrap;gap:8px">
                ${email.attachments.map((att) => `<span class="entity-chip">📎 ${esc(att)}</span>`).join('')}
              </div>` : ''}
          </div>

          <div class="card">
            <div class="card-header" style="margin-bottom:10px">
              <h3 class="card-title">Extracted Action Items (${a.actionItems.length})</h3>
              <span style="font-size:11px;color:var(--text-muted)">Click to check off</span>
            </div>
            <div class="action-check-list">
              ${a.actionItems.length ? a.actionItems.map((item, idx) => `
                <label class="action-check-item ${checked.includes(idx) ? 'done' : ''}">
                  <input type="checkbox" data-act-idx="${idx}" ${checked.includes(idx) ? 'checked' : ''} />
                  <span>${esc(item)}</span>
                </label>`).join('') : '<div style="font-size:12.5px;color:var(--text-muted)">No explicit action requests detected in this message.</div>'}
            </div>
          </div>

          <div class="card">
            <div class="card-header" style="margin-bottom:10px">
              <div>
                <h3 class="card-title">AI Smart Reply Composer</h3>
                <p class="card-sub">Context-aware draft prefilled with extracted deadlines &amp; IDs</p>
              </div>
              ${sent ? `<span class="badge badge-ok">Sent ${timeAgo(sent.sentAt)}</span>` : ''}
            </div>
            <div class="tone-tabs">
              ${[['executive', 'Executive Concise'], ['empathetic', 'Empathetic & Detailed'], ['direct', 'Direct Action']].map(([k, lbl]) => `
                <button class="tone-tab ${ui.replyTone === k ? 'active' : ''}" data-tone="${k}">${lbl}</button>`).join('')}
            </div>
            <textarea class="textarea w-full" id="replyDraftArea" rows="6">${esc(sent ? sent.body : replyDraft)}</textarea>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:8px;flex-wrap:wrap">
              <span style="font-size:11.5px;color:var(--text-muted)">To: ${esc(email.senderEmail)}</span>
              <div style="display:flex;gap:8px">
                <button class="btn btn-secondary btn-sm" id="btnCopyDraft">Copy Draft</button>
                <button class="btn btn-primary btn-sm" id="btnSendReply">Send Reply &amp; Resolve</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Column: Explainable AI Breakdown, Entities, Orchestration Trace -->
        <div style="display:flex;flex-direction:column;gap:14px">
          <div class="card">
            <div class="card-header" style="margin-bottom:10px">
              <div>
                <h3 class="card-title">Explainable Priority Breakdown</h3>
                <p class="card-sub">Baseline 18 pts + weighted NLP signals = <strong>${a.score}</strong></p>
              </div>
            </div>
            ${MP.horizontalBarsHTML(factorBars)}
            <div class="override-bar">
              <span>Wrong priority? Teach model:</span>
              <button class="btn btn-secondary btn-sm" id="btnBoostSender" title="Boost future emails from this sender">+15 Boost</button>
              <button class="btn btn-secondary btn-sm" id="btnLowerSender" title="Lower future emails from this sender">−15 Lower</button>
            </div>
          </div>

          <div class="card">
            <h3 class="card-title" style="margin-bottom:8px">Extracted Entities &amp; Routing</h3>
            <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px">
              Assigned Queue: <strong style="color:${o.assignedTeamColor}">${esc(o.assignedTeamName)}</strong> (${esc(o.assignedTeamLead)})
            </div>
            <div class="entity-grid">
              ${a.entities.deadlines.map((d) => `<span class="entity-chip" style="border-color:rgba(217,119,6,0.4)">📅 ${esc(d)}</span>`).join('')}
              ${a.entities.amounts.map((m) => `<span class="entity-chip" style="border-color:rgba(5,150,105,0.4)">💰 ${esc(m.raw)}</span>`).join('')}
              ${a.entities.ids.map((id) => `<span class="entity-chip">🔖 ${esc(id)}</span>`).join('')}
              ${a.entities.channels.map((ch) => `<span class="entity-chip">💬 ${esc(ch)}</span>`).join('')}
              <span class="entity-chip">Noise prob: ${Math.round(a.noiseProbability)}%</span>
            </div>
          </div>

          <div class="card">
            <div class="card-header" style="margin-bottom:10px">
              <div>
                <h3 class="card-title">Workflow Execution Trace (${o.triggered.length})</h3>
                <p class="card-sub">Automated pipelines fired on ingestion</p>
              </div>
            </div>
            ${o.triggered.length ? o.triggered.map((t) => `
              <div class="wf-trace-card" style="border-left-color:${t.color}">
                <div class="wf-trace-head">
                  <span>${esc(t.ruleName)}</span>
                  <span class="badge badge-ok">${t.latencyMs}ms</span>
                </div>
                <div class="wf-trace-actions">
                  ${t.executedActions.map((act) => `<span class="badge badge-cat">✓ ${esc(act)}</span>`).join('')}
                </div>
                <div class="wf-trace-checks">
                  ${t.checks.map((c) => `${c.passed ? '✔' : '✖'} ${c.field} ${c.operator} ${c.target} (got: ${c.actual})`).join(' · ')}
                </div>
              </div>`).join('') : '<div style="font-size:12.5px;color:var(--text-muted)">No workflow rules matched this email. Adjust or create rules in the Workflows tab.</div>'}
          </div>
        </div>
      </div>`;
  }

  function bindDetailEvents(email, root) {
    document.getElementById('btnResolveEmail').onclick = () => {
      email.status = email.status === 'resolved' ? 'open' : 'resolved';
      saveState();
      updateSidebarBadges();
      toast(email.status === 'resolved' ? 'Marked Resolved' : 'Reopened', email.subject.slice(0, 50), email.status === 'resolved' ? 'var(--success)' : 'var(--primary)');
      renderInbox(root);
    };
    document.getElementById('btnStarEmail').onclick = () => {
      email.starred = !email.starred; saveState(); renderInbox(root);
    };
    document.getElementById('btnRerunWf').onclick = () => {
      email.analysis = MP.analyzeEmail(email, state.vips, state.learningBias);
      email.orchestration = MP.orchestrateEmail(email, email.analysis, state.workflows, state.emails.indexOf(email));
      state.logs.unshift(...email.orchestration.logs);
      updateSidebarBadges(); saveState();
      toast('Workflows Re-executed', `${email.orchestration.triggered.length} rule(s) triggered on this email.`, 'var(--success)');
      renderInbox(root);
    };
    document.getElementById('btnDeleteEmail').onclick = () => {
      state.emails = state.emails.filter((x) => x.id !== email.id);
      ui.selectedEmailId = state.emails[0] ? state.emails[0].id : null;
      recomputeAll(false);
      toast('Email Removed', email.subject.slice(0, 48), 'var(--p0)');
      renderInbox(root);
    };

    root.querySelectorAll('[data-act-idx]').forEach((cb) => {
      cb.onchange = () => {
        const idx = Number(cb.dataset.actIdx);
        const arr = state.checkedActions[email.id] || [];
        if (cb.checked && !arr.includes(idx)) arr.push(idx);
        else if (!cb.checked) state.checkedActions[email.id] = arr.filter((i) => i !== idx);
        if (cb.checked) state.checkedActions[email.id] = arr;
        saveState();
        renderInbox(root);
      };
    });

    root.querySelectorAll('[data-tone]').forEach((btn) => {
      btn.onclick = () => { ui.replyTone = btn.dataset.tone; renderInbox(root); };
    });

    document.getElementById('btnCopyDraft').onclick = () => {
      const text = document.getElementById('replyDraftArea').value;
      navigator.clipboard && navigator.clipboard.writeText(text).catch(() => {});
      toast('Draft Copied', 'Reply copied to clipboard.', 'var(--primary)');
    };

    document.getElementById('btnSendReply').onclick = () => {
      const body = document.getElementById('replyDraftArea').value.trim();
      if (!body) return;
      state.sentReplies[email.id] = { body, sentAt: new Date().toISOString() };
      email.status = 'resolved';
      email.read = true;
      saveState(); updateSidebarBadges();
      toast('Reply Sent (Simulated)', `Sent to ${email.senderEmail} & thread resolved.`, 'var(--success)');
      renderInbox(root);
    };

    const applyBias = (delta) => {
      const key = email.senderEmail.toLowerCase();
      state.learningBias[key] = Math.max(-35, Math.min(35, (state.learningBias[key] || 0) + delta));
      state.overridesCount = (state.overridesCount || 0) + 1;
      recomputeAll(false);
      toast('Feedback Learned', `Sender "${key}" priority adjusted by ${delta > 0 ? '+' : ''}${delta} pts across all emails.`, 'var(--primary)');
      renderInbox(root);
    };
    document.getElementById('btnBoostSender').onclick = () => applyBias(15);
    document.getElementById('btnLowerSender').onclick = () => applyBias(-15);
  }

  /* ========================================================================
     DEPARTMENT ROUTING HELPERS (Single Modal + Batch Parser)
     ======================================================================== */
  function showRoutingResultModal(email) {
    const a = email.analysis;
    const o = email.orchestration;
    ui.lastRoutedEmailId = email.id;
    ui.lastRoutingNotice = [
      `Subject: ${email.subject}`,
      `From: ${email.senderName} <${email.senderEmail}>`,
      `Assigned Department: ${o.assignedDepartment}`,
      `Team Lead: ${o.assignedTeamLead} (${o.assignedTeamEmail})`,
      `Priority: ${a.tier} (${a.tierLabel}) — Score ${a.score}/100`,
      `SLA Target: ${o.sla}`,
      `Reason: ${a.routingReason}`,
      a.secondaryDepartment ? `Backup Department: ${a.secondaryDepartment.department}` : null,
      o.triggered.length ? `Workflows Executed: ${o.triggered.map((t) => t.ruleName).join(', ')}` : null
    ].filter(Boolean).join('\n');

    document.getElementById('routeResultTitle').textContent = `Assigned → ${o.assignedDepartment}`;
    document.getElementById('routeResultBody').innerHTML = `
      <div class="dept-banner" style="border-left-color:${o.assignedTeamColor};margin-bottom:14px">
        <div class="dept-banner-left">
          <div class="dept-avatar" style="background:${o.assignedTeamColor};width:50px;height:50px;font-size:15px">${esc(o.assignedTeamAvatar)}</div>
          <div style="min-width:0;flex:1">
            <div class="dept-eyebrow">Send / Assign This Issue To</div>
            <div class="dept-name" style="color:${o.assignedTeamColor};font-size:19px">${esc(o.assignedDepartment)}</div>
            <div class="dept-meta">Lead: <strong>${esc(o.assignedTeamLead)}</strong> · Queue: ${esc(o.assignedTeamName)} · <code>${esc(o.assignedTeamEmail)}</code></div>
          </div>
        </div>
        <div style="text-align:center;flex-shrink:0">
          ${MP.scoreRingSVG(a.score, a.tierColor, 58, 5)}
          <div style="font-size:10.5px;font-weight:700;color:${a.tierColor};margin-top:2px">${a.tier} · ${esc(a.tierLabel)}</div>
        </div>
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">
        ${tierBadge(a.tier)}
        <span class="badge badge-cat">Category: ${esc(a.category)} (${a.categoryConfidence}%)</span>
        ${sentimentBadge(a.sentiment.label)}
        <span class="badge" style="background:var(--bg-muted);color:var(--text-primary)">⏱ ${esc(o.sla)}</span>
        ${a.isVip ? '<span class="badge badge-vip">VIP Sender</span>' : ''}
      </div>

      <div class="card" style="padding:12px 14px;margin-bottom:12px;background:var(--bg-input)">
        <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);margin-bottom:4px">Why This Department?</div>
        <div style="font-size:13px;color:var(--text-primary)">${esc(a.routingReason)}</div>
        ${a.secondaryDepartment ? `
          <div style="font-size:12px;color:var(--text-secondary);margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-subtle)">
            <strong>Also Notify (Backup Dept):</strong> <span style="color:${a.secondaryDepartment.color};font-weight:700">${esc(a.secondaryDepartment.department)}</span> — Lead: ${esc(a.secondaryDepartment.lead)} (<code>${esc(a.secondaryDepartment.email)}</code>)
          </div>` : ''}
      </div>

      <div class="summary-box" style="margin-bottom:12px">
        <div class="summary-box-title">✦ AI Summary &amp; Issue Snapshot</div>
        <p>${esc(a.summary)}</p>
      </div>

      <div>
        <div style="font-size:12px;font-weight:700;margin-bottom:6px">Automated Workflow Actions Executed (${o.triggered.length})</div>
        ${o.triggered.length ? o.triggered.map((t) => `
          <div class="wf-trace-card" style="border-left-color:${t.color};margin-bottom:6px">
            <div class="wf-trace-head"><span>⚡ ${esc(t.ruleName)}</span><span class="badge badge-ok">${t.latencyMs}ms</span></div>
            <div class="wf-trace-actions">${t.executedActions.map((act) => `<span class="badge badge-cat">✓ ${esc(act)}</span>`).join('')}</div>
          </div>`).join('') : `<div style="font-size:12.5px;color:var(--text-muted)">Directly routed to <strong>${esc(o.assignedDepartment)}</strong> queue (${esc(o.assignedTeamEmail)}). No extra escalation rules triggered.</div>`}
      </div>`;
    openModal('routeResultModal');
  }

  function parseBatchEmails(text) {
    const blocks = String(text || '').split(/\n\s*---+\s*\n/).map((b) => b.trim()).filter(Boolean);
    return blocks.map((block, idx) => {
      const lines = block.split(/\r?\n/);
      let senderName = `User ${idx + 1}`;
      let senderEmail = `user${idx + 1}@example.com`;
      let subject = '';
      const bodyLines = [];
      lines.forEach((line) => {
        const fromMatch = line.match(/^\s*from\s*:\s*(.+)$/i);
        const subjMatch = line.match(/^\s*subject\s*:\s*(.+)$/i);
        if (fromMatch && !bodyLines.length) {
          const raw = fromMatch[1].trim();
          const emailMatch = raw.match(/<([^>]+)>/) || raw.match(/([^\s<>]+@[^\s<>]+)/);
          if (emailMatch) {
            senderEmail = emailMatch[1].trim();
            const cleanedName = raw.replace(emailMatch[0], '').replace(/[<>"]/g, '').trim();
            senderName = cleanedName || senderEmail.split('@')[0];
          } else {
            senderName = raw;
          }
        } else if (subjMatch && !subject) {
          subject = subjMatch[1].trim();
        } else {
          bodyLines.push(line);
        }
      });
      const body = bodyLines.join('\n').trim();
      if (!subject) {
        subject = (body.split(/\n/)[0] || `User Email #${idx + 1}`).slice(0, 72);
      }
      return { senderName, senderEmail, subject, body: body || subject };
    });
  }

  /* ========================================================================
     VIEW 3: SEND & ROUTE MAIL (Single Email + Batch User Email Router)
     ======================================================================== */
  function renderAnalyze(root) {
    root.className = 'view-scroll';
    root.innerHTML = `
      <div class="view-panel">
        <div class="card" style="padding:10px 16px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div class="tab-bar" style="margin-bottom:0;border-bottom:0">
            <button class="tab-btn ${ui.analyzeTab === 'single' ? 'active' : ''}" data-lab-tab="single">✉ Send Single Email</button>
            <button class="tab-btn ${ui.analyzeTab === 'batch' ? 'active' : ''}" data-lab-tab="batch">📥 Batch User Emails (Multiple)</button>
          </div>
          <span style="font-size:12px;color:var(--text-muted)">Shows exact department &amp; lead assigned to solve each issue</span>
        </div>

        ${ui.analyzeTab === 'single' ? `
          <div class="card" style="margin-bottom:14px">
            <div style="font-size:11.5px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:8px">Or Try a 1-Click Scenario Preset</div>
            <div class="preset-strip" style="margin-bottom:0">
              ${MP.ANALYZE_PRESETS.map((p) => `
                <button class="preset-btn" data-preset="${p.id}">
                  <span class="preset-dot" style="background:${p.color}"></span>
                  ${esc(p.label)}
                  <span class="badge badge-cat" style="font-size:10px">${esc(p.badge)}</span>
                </button>`).join('')}
            </div>
          </div>

          <div class="grid-even" style="align-items:start">
            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Enter Your Email Details</h3>
                  <p class="card-sub">Type any email below to see which department solves it</p>
                </div>
                <button class="btn btn-secondary btn-sm" id="btnClearLab">Clear</button>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">From Name</label>
                  <input class="input w-full" id="labName" placeholder="e.g. Priya Sharma" value="${esc(ui.analyzeForm.senderName)}" />
                </div>
                <div class="form-group">
                  <label class="form-label">From Email</label>
                  <input class="input w-full" id="labEmail" placeholder="e.g. priya@company.com" value="${esc(ui.analyzeForm.senderEmail)}" />
                </div>
              </div>
              <div class="form-group">
                <label class="form-label">Subject Line</label>
                <input class="input w-full" id="labSubject" placeholder="e.g. Double charged on Invoice #INV-4012 — need refund" value="${esc(ui.analyzeForm.subject)}" />
              </div>
              <div class="form-group">
                <label class="form-label">Email Message Body</label>
                <textarea class="textarea w-full" id="labBody" rows="8" placeholder="Describe the issue, deadline, error, payment, legal request, or security alert…">${esc(ui.analyzeForm.body)}</textarea>
              </div>
              <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">
                <button class="btn btn-primary" id="btnIngestLab">✉ Send Mail &amp; Assign Department →</button>
              </div>
            </div>

            <div id="labOutput"></div>
          </div>
        ` : `
          <div class="card" style="margin-bottom:16px">
            <div class="card-header">
              <div>
                <h3 class="card-title">Paste Multiple User Emails</h3>
                <p class="card-sub">Separate each email with <code>---</code> on its own line (supports optional <code>From:</code> and <code>Subject:</code> headers)</p>
              </div>
              <button class="btn btn-secondary btn-sm" id="btnBatchClear">Clear</button>
            </div>
            <textarea class="textarea w-full" id="batchInput" rows="10" style="font-family:var(--font-mono);font-size:12.5px">${esc(ui.batchText)}</textarea>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:12px;flex-wrap:wrap">
              <span style="font-size:12px;color:var(--text-muted)">Tip: Add as many emails as you want separated by <code>---</code></span>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn btn-secondary" id="btnBatchAnalyze">Analyze &amp; Show Departments</button>
                <button class="btn btn-primary" id="btnBatchIngest">Assign &amp; Save All to Smart Inbox →</button>
              </div>
            </div>
          </div>
          <div id="batchOutput"></div>
        `}
      </div>`;

    root.querySelectorAll('[data-lab-tab]').forEach((b) => {
      b.onclick = () => { ui.analyzeTab = b.dataset.labTab; renderAnalyze(root); };
    });

    if (ui.analyzeTab === 'batch') {
      const renderBatchResults = (items) => {
        const out = document.getElementById('batchOutput');
        if (!items.length) {
          out.innerHTML = `<div class="card"><div class="empty-state"><h4>Ready to analyze</h4><p>Click <strong>Analyze &amp; Show Departments</strong> to classify every email and see which department handles each issue.</p></div></div>`;
          return;
        }
        const deptCounts = {};
        items.forEach((it) => { deptCounts[it.orchestration.assignedDepartment] = (deptCounts[it.orchestration.assignedDepartment] || 0) + 1; });
        out.innerHTML = `
          <div class="card">
            <div class="card-header" style="flex-wrap:wrap">
              <div>
                <h3 class="card-title">Department Assignment Results (${items.length} Emails)</h3>
                <p class="card-sub">Each user email matched to the best department to solve it</p>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                ${Object.entries(deptCounts).map(([d, n]) => `<span class="badge badge-tag">${esc(d)}: ${n}</span>`).join('')}
              </div>
            </div>
            <div class="batch-results-grid">
              ${items.map((it) => `
                <div class="batch-row-card" style="border-left-color:${it.orchestration.assignedTeamColor}">
                  <div style="flex:1;min-width:220px">
                    <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-bottom:4px">
                      ${tierBadge(it.analysis.tier)}
                      <strong style="font-size:13.5px">${esc(it.email.subject)}</strong>
                    </div>
                    <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">From: ${esc(it.email.senderName)} &lt;${esc(it.email.senderEmail)}&gt; · ${esc(it.analysis.category)} · ${sentimentBadge(it.analysis.sentiment.label)}</div>
                    <div style="font-size:12px;color:var(--text-secondary)">💡 ${esc(it.analysis.routingReason)}</div>
                  </div>
                  <div style="text-align:right;min-width:210px">
                    <div style="font-size:10.5px;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted);font-weight:700">Assign To</div>
                    <div style="font-size:14.5px;font-weight:800;color:${it.orchestration.assignedTeamColor}">${esc(it.orchestration.assignedDepartment)}</div>
                    <div style="font-size:11.5px;color:var(--text-muted)">Lead: ${esc(it.orchestration.assignedTeamLead)} · ${esc(it.orchestration.sla)}</div>
                    <div style="font-size:11px;font-family:var(--font-mono);color:var(--text-muted)">${esc(it.orchestration.assignedTeamEmail)}</div>
                  </div>
                </div>`).join('')}
            </div>
          </div>`;
      };

      const runBatchPreview = () => {
        ui.batchText = document.getElementById('batchInput').value;
        const parsed = parseBatchEmails(ui.batchText);
        ui.batchResults = parsed.map((email, idx) => {
          const fake = { id: `batch-${idx}`, receivedAt: new Date().toISOString(), ...email };
          const analysis = MP.analyzeEmail(fake, state.vips, state.learningBias);
          const orchestration = MP.orchestrateEmail(fake, analysis, state.workflows, idx);
          return { email: fake, analysis, orchestration };
        });
        renderBatchResults(ui.batchResults);
      };

      document.getElementById('btnBatchAnalyze').onclick = runBatchPreview;
      document.getElementById('btnBatchClear').onclick = () => {
        document.getElementById('batchInput').value = '';
        ui.batchText = '';
        ui.batchResults = [];
        renderBatchResults([]);
      };
      document.getElementById('btnBatchIngest').onclick = () => {
        ui.batchText = document.getElementById('batchInput').value;
        const parsed = parseBatchEmails(ui.batchText);
        if (!parsed.length) { toast('No emails found', 'Paste at least one email to route.', 'var(--warn)'); return; }
        const addedEmails = parsed.map((raw) => ingestEmail(raw));
        ui.lastSentIds = addedEmails.map((e) => e.id);
        ui.deptHighlightIds = Array.from(new Set(addedEmails.map((e) => e.orchestration.assignedTeamId)));
        ui.lastRoutedEmailId = addedEmails[0].id;
        toast('Batch Assigned', `${addedEmails.length} email(s) assigned across ${ui.deptHighlightIds.length} department(s).`, 'var(--success)');
        navigate('departments');
      };
      runBatchPreview();
      return;
    }

    const updateLab = () => {
      ui.analyzeForm = {
        senderName: document.getElementById('labName').value,
        senderEmail: document.getElementById('labEmail').value,
        subject: document.getElementById('labSubject').value,
        body: document.getElementById('labBody').value
      };
      const hasInput = ui.analyzeForm.subject.trim() || ui.analyzeForm.body.trim();
      if (!hasInput) {
        document.getElementById('labOutput').innerHTML = `
          <div class="card">
            <div class="empty-state" style="padding:36px 20px">
              <div style="font-size:30px;margin-bottom:6px">📬</div>
              <h4>Type an email or click a preset</h4>
              <p>As soon as you enter a subject or message, Email Intelligence will predict priority and show the exact department to assign it to.</p>
            </div>
          </div>`;
        return;
      }

      const fake = { id: 'preview', receivedAt: new Date().toISOString(), ...ui.analyzeForm };
      const a = MP.analyzeEmail(fake, state.vips, state.learningBias);
      const o = MP.orchestrateEmail(fake, a, state.workflows, state.emails.length);
      const previews = MP.previewWorkflows(fake, a, state.workflows);
      const matched = previews.filter((p) => p.matched);

      document.getElementById('labOutput').innerHTML = `
        <div class="dept-banner" style="border-left-color:${o.assignedTeamColor};margin-bottom:14px">
          <div class="dept-banner-left">
            <div class="dept-avatar" style="background:${o.assignedTeamColor}">${esc(o.assignedTeamAvatar)}</div>
            <div style="min-width:0;flex:1">
              <div class="dept-eyebrow">Live Routing Decision — Assign To</div>
              <div class="dept-name" style="color:${o.assignedTeamColor}">${esc(o.assignedDepartment)}</div>
              <div class="dept-meta">Lead: <strong>${esc(o.assignedTeamLead)}</strong> · <code>${esc(o.assignedTeamEmail)}</code></div>
              <div class="dept-reason">💡 ${esc(a.routingReason)}${a.secondaryDepartment ? ` <strong>Also notify:</strong> ${esc(a.secondaryDepartment.department)}.` : ''}</div>
            </div>
          </div>
        </div>

        <div class="card" style="margin-bottom:14px">
          <div class="score-hero">
            ${MP.scoreRingSVG(a.score, a.tierColor, 76, 6.5)}
            <div style="flex:1;min-width:0">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
                ${tierBadge(a.tier)}
                <strong style="font-size:16px">${esc(a.tierLabel)} Priority</strong>
                ${a.isVip ? '<span class="badge badge-vip">VIP</span>' : ''}
              </div>
              <div style="font-size:12.5px;color:var(--text-secondary)">
                Category: <strong>${esc(a.category)}</strong> (${a.categoryConfidence}%) · Sentiment: ${sentimentBadge(a.sentiment.label)}
              </div>
              <div style="font-size:12px;color:var(--text-muted);margin-top:4px">
                Recommended SLA: <strong>${esc(o.sla)}</strong> · Confidence ${a.confidence}%
              </div>
            </div>
          </div>

          <div style="margin-bottom:14px">
            <div style="font-size:12px;font-weight:700;margin-bottom:8px">Explainable Score Factors</div>
            ${MP.horizontalBarsHTML(a.factors.map((f) => ({
              label: f.label, value: Math.abs(f.delta), displayValue: `${f.delta >= 0 ? '+' : ''}${f.delta}`, color: f.color, sub: f.detail
            })))}
          </div>

          <div>
            <div style="font-size:12px;font-weight:700;margin-bottom:6px">Detected Signal Highlights</div>
            <div style="padding:10px 12px;border-radius:9px;background:var(--bg-input);border:1px solid var(--border-subtle);font-size:12.5px;line-height:1.6">
              <strong>${MP.highlightText(fake.subject, a.highlightedTokens)}</strong><br/>
              <span style="color:var(--text-secondary)">${MP.highlightText(fake.body, a.highlightedTokens)}</span>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header" style="margin-bottom:10px">
            <div>
              <h3 class="card-title">Workflow Orchestration Preview</h3>
              <p class="card-sub">${matched.length} of ${previews.length} rules will trigger upon sending</p>
            </div>
          </div>
          ${matched.length ? matched.map((m) => `
            <div class="wf-trace-card" style="border-left-color:${m.workflow.color}">
              <div class="wf-trace-head">
                <span>⚡ ${esc(m.workflow.name)}</span>
                <span class="badge badge-ok">WILL FIRE</span>
              </div>
              <div class="wf-trace-actions">
                ${m.workflow.actions.map((act) => `<span class="badge badge-tag">${esc(MP.describeAction(act))}</span>`).join('')}
              </div>
            </div>`).join('') : '<div style="font-size:12.5px;color:var(--text-muted)">No extra escalation rules triggered — email routes directly to the assigned department above.</div>'}
        </div>`;
    };

    ['labName', 'labEmail', 'labSubject', 'labBody'].forEach((id) => {
      document.getElementById(id).oninput = updateLab;
    });
    root.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.onclick = () => {
        const p = MP.ANALYZE_PRESETS.find((x) => x.id === btn.dataset.preset);
        if (!p) return;
        document.getElementById('labName').value = p.senderName;
        document.getElementById('labEmail').value = p.senderEmail;
        document.getElementById('labSubject').value = p.subject;
        document.getElementById('labBody').value = p.body;
        updateLab();
      };
    });
    document.getElementById('btnClearLab').onclick = () => {
      ['labName', 'labEmail', 'labSubject', 'labBody'].forEach((id) => { document.getElementById(id).value = ''; });
      updateLab();
    };
    document.getElementById('btnIngestLab').onclick = () => {
      if (!ui.analyzeForm.subject.trim() && !ui.analyzeForm.body.trim()) {
        toast('Missing content', 'Enter a subject or message body before sending.', 'var(--warn)');
        return;
      }
      const added = ingestEmail({
        senderName: ui.analyzeForm.senderName.trim() || 'User Sender',
        senderEmail: ui.analyzeForm.senderEmail.trim() || 'user@example.com',
        subject: ui.analyzeForm.subject.trim() || '(No Subject)',
        body: ui.analyzeForm.body.trim()
      });
      ui.lastSentIds = [added.id];
      ui.deptHighlightIds = [added.orchestration.assignedTeamId];
      ui.lastRoutedEmailId = added.id;
      ui.lastRoutingNotice = [
        `Subject: ${added.subject}`,
        `From: ${added.senderName} <${added.senderEmail}>`,
        `Assigned Department: ${added.orchestration.assignedDepartment}`,
        `Team Lead: ${added.orchestration.assignedTeamLead} (${added.orchestration.assignedTeamEmail})`,
        `Priority: ${added.analysis.tier} (${added.analysis.tierLabel}) — Score ${added.analysis.score}/100`,
        `SLA Target: ${added.orchestration.sla}`,
        `Reason: ${added.analysis.routingReason}`
      ].join('\n');
      navigate('departments');
    };
    updateLab();
  }

  /* ========================================================================
     VIEW: DEPARTMENTS TAB (Shows all 8 departments & highlights newly sent)
     ======================================================================== */
  function renderDepartments(root) {
    root.className = 'view-scroll';
    const justSentEmails = ui.lastSentIds
      .map((id) => state.emails.find((e) => e.id === id))
      .filter(Boolean);

    // Put newly assigned department(s) right at the top of the board
    const orderedTeams = [...MP.TEAM_MEMBERS].sort((a, b) => {
      const aHi = ui.deptHighlightIds.includes(a.id) ? 1 : 0;
      const bHi = ui.deptHighlightIds.includes(b.id) ? 1 : 0;
      return bHi - aHi;
    });

    const latestSingle = justSentEmails.length === 1 ? justSentEmails[0] : null;

    root.innerHTML = `
      <div class="view-panel">
        ${latestSingle ? `
          <div class="dept-banner" style="border-left-color:${latestSingle.orchestration.assignedTeamColor};box-shadow:var(--shadow-sm)">
            <div class="dept-banner-left">
              <div class="dept-avatar" style="background:${latestSingle.orchestration.assignedTeamColor};width:50px;height:50px;font-size:15px">${esc(latestSingle.orchestration.assignedTeamAvatar)}</div>
              <div style="min-width:0;flex:1">
                <div class="dept-eyebrow" style="color:${latestSingle.orchestration.assignedTeamColor}">✓ Email Sent &amp; Assigned to Department</div>
                <div class="dept-name" style="color:${latestSingle.orchestration.assignedTeamColor};font-size:19px">${esc(latestSingle.orchestration.assignedDepartment)}</div>
                <div class="dept-meta"><strong>"${esc(latestSingle.subject)}"</strong> · Lead: <strong>${esc(latestSingle.orchestration.assignedTeamLead)}</strong> · <code>${esc(latestSingle.orchestration.assignedTeamEmail)}</code> · SLA: <strong>${esc(latestSingle.orchestration.sla)}</strong></div>
                <div class="dept-reason">💡 ${esc(latestSingle.analysis.routingReason)}${latestSingle.analysis.secondaryDepartment ? ` <strong>Backup notify:</strong> ${esc(latestSingle.analysis.secondaryDepartment.department)}.` : ''}</div>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px;flex-shrink:0">
              <div style="display:flex;align-items:center;gap:8px">
                ${MP.scoreRingSVG(latestSingle.analysis.score, latestSingle.analysis.tierColor, 46, 4)}
                ${tierBadge(latestSingle.analysis.tier)}
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button class="btn btn-secondary btn-sm" id="deptCopyBtn">Copy Notice</button>
                <button class="btn btn-secondary btn-sm" id="deptSendAnotherBtn">+ Send Another</button>
                <button class="btn btn-primary btn-sm" id="deptOpenSentBtn">Open Email →</button>
              </div>
            </div>
          </div>
        ` : justSentEmails.length > 1 ? `
          <div class="dept-banner" style="border-left-color:var(--success);box-shadow:var(--shadow-sm)">
            <div class="dept-banner-left">
              <div class="dept-avatar" style="background:var(--success)">✓</div>
              <div>
                <div class="dept-eyebrow" style="color:var(--success)">Batch Assigned Successfully</div>
                <div class="dept-name">${justSentEmails.length} Emails Routed to ${ui.deptHighlightIds.length} Department${ui.deptHighlightIds.length === 1 ? '' : 's'}</div>
                <div class="dept-meta">Highlighted departments below received your newly sent emails (marked <span class="badge badge-ok">NEW</span>).</div>
              </div>
            </div>
            <button class="btn btn-primary btn-sm" id="deptSendAnotherBtn">+ Send More Mail</button>
          </div>
        ` : `
          <div class="card" style="margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
            <div>
              <h3 class="card-title">All 8 Departments &amp; Assigned Emails</h3>
              <p class="card-sub">Send any email to automatically route and highlight the responsible department here.</p>
            </div>
            <button class="btn btn-primary btn-sm" id="deptSendAnotherBtn">✉ Send New Mail</button>
          </div>
        `}

        <div class="dept-board-grid">
          ${orderedTeams.map((team) => {
            const emails = state.emails
              .filter((e) => e.orchestration.assignedTeamId === team.id)
              .sort((a, b) => {
                const aNew = ui.lastSentIds.includes(a.id) ? 1 : 0;
                const bNew = ui.lastSentIds.includes(b.id) ? 1 : 0;
                if (aNew !== bNew) return bNew - aNew;
                return b.analysis.score - a.analysis.score;
              });
            const openCnt = emails.filter((e) => e.status === 'open').length;
            const urgentCnt = emails.filter((e) => e.status === 'open' && (e.analysis.tier === 'P0' || e.analysis.tier === 'P1')).length;
            const isHi = ui.deptHighlightIds.includes(team.id);

            return `
              <div class="dept-board-card ${isHi ? 'just-assigned' : ''}" style="border-top-color:${team.color}">
                <div class="dept-board-head">
                  <div style="display:flex;align-items:center;gap:10px;min-width:0">
                    <div class="dept-avatar" style="background:${team.color};width:38px;height:38px;font-size:12.5px">${esc(team.avatar)}</div>
                    <div style="min-width:0">
                      <h4 class="dept-board-title">${esc(team.department)}</h4>
                      <div class="dept-board-sub">Lead: <strong>${esc(team.lead)}</strong> · <code>${esc(team.email)}</code></div>
                    </div>
                  </div>
                  ${isHi ? '<span class="badge badge-ok">✓ JUST ASSIGNED</span>' : `<span class="badge badge-cat">${emails.length} mail${emails.length === 1 ? '' : 's'}</span>`}
                </div>

                <div class="dept-stats-row">
                  <span class="badge badge-cat">Total: ${emails.length}</span>
                  <span class="badge badge-ok">Open: ${openCnt}</span>
                  ${urgentCnt > 0 ? `<span class="badge badge-p0">P0/P1: ${urgentCnt}</span>` : ''}
                  <button class="btn btn-ghost btn-sm" data-view-dept="${esc(team.department)}" style="margin-left:auto;padding:2px 8px;font-size:11.5px">Filter in Inbox →</button>
                </div>

                <div class="dept-email-list">
                  ${emails.length ? emails.map((e) => {
                    const isNew = ui.lastSentIds.includes(e.id);
                    return `
                      <div class="dept-email-row ${isNew ? 'is-new' : ''}" data-open-dept-email="${e.id}">
                        ${MP.scoreRingSVG(e.analysis.score, e.analysis.tierColor, 34, 3)}
                        <div style="min-width:0;flex:1">
                          <div class="dept-email-subj">${isNew ? '<span class="badge badge-ok" style="margin-right:4px">NEW</span>' : ''}${esc(e.subject)}</div>
                          <div class="dept-email-meta">
                            ${tierBadge(e.analysis.tier)}
                            <span>${esc(e.senderName)}</span>
                            <span>·</span>
                            <span>${esc(e.orchestration.sla)}</span>
                            <span>·</span>
                            <span>${timeAgo(e.receivedAt)}</span>
                          </div>
                        </div>
                      </div>`;
                  }).join('') : '<div style="font-size:12px;color:var(--text-muted);padding:10px 4px">No emails assigned to this department yet.</div>'}
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>`;

    const sendBtn = document.getElementById('deptSendAnotherBtn');
    if (sendBtn) sendBtn.onclick = () => { ui.analyzeTab = 'single'; navigate('analyze'); };
    const openBtn = document.getElementById('deptOpenSentBtn');
    if (openBtn && latestSingle) openBtn.onclick = () => openEmailInInbox(latestSingle.id);
    const copyBtn = document.getElementById('deptCopyBtn');
    if (copyBtn) copyBtn.onclick = () => {
      navigator.clipboard && navigator.clipboard.writeText(ui.lastRoutingNotice).catch(() => {});
      toast('Copied Assignment', 'Department routing notice copied to clipboard.', 'var(--primary)');
    };

    root.querySelectorAll('[data-open-dept-email]').forEach((el) => {
      el.onclick = () => openEmailInInbox(el.dataset.openDeptEmail);
    });
    root.querySelectorAll('[data-view-dept]').forEach((btn) => {
      btn.onclick = () => {
        ui.inboxFilter = 'all';
        ui.inboxCategory = btn.dataset.viewDept;
        ui.inboxUrgency = 'all';
        navigate('inbox');
      };
    });
  }

  /* ========================================================================
     VIEW 4: WORKFLOW ORCHESTRATOR
     ======================================================================== */
  function renderWorkflows(root) {
    root.className = 'view-scroll';
    root.innerHTML = `
      <div class="view-panel">
        <div class="card" style="margin-bottom:16px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div>
            <h3 class="card-title">Automated Workflow Pipelines (${state.workflows.filter((w) => w.enabled).length} Active)</h3>
            <p class="card-sub">Rules evaluate every incoming email in real time and execute routing, tags, tickets, Slack alerts &amp; webhooks.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-secondary btn-sm" id="btnExportWf">Export JSON</button>
            <button class="btn btn-secondary btn-sm" id="btnRunAllWf">↻ Run All on Inbox</button>
            <button class="btn btn-primary btn-sm" id="btnNewWf">+ Create Rule</button>
          </div>
        </div>

        <div id="wfCards">
          ${state.workflows.map((wf) => `
            <div class="wf-card ${wf.enabled ? '' : 'disabled'}">
              <div class="wf-card-top">
                <div class="wf-title-row">
                  <span class="wf-swatch" style="background:${wf.color}"></span>
                  <div>
                    <h4 class="wf-name">${esc(wf.name)}</h4>
                    <p class="wf-desc">${esc(wf.description)}</p>
                  </div>
                </div>
                <label class="switch" title="Toggle workflow rule">
                  <input type="checkbox" data-wf-toggle="${wf.id}" ${wf.enabled ? 'checked' : ''} />
                  <span class="slider"></span>
                </label>
              </div>
              <div class="wf-pipeline">
                <span class="badge badge-cat">WHEN (${wf.matchMode})</span>
                ${wf.conditions.map((c) => `<span class="wf-node cond">${esc(MP.describeCondition(c))}</span>`).join('<span class="wf-arrow">+</span>')}
                <span class="wf-arrow">→ THEN →</span>
                ${wf.actions.map((a) => `<span class="wf-node act">${esc(MP.describeAction(a))}</span>`).join('')}
              </div>
              <div class="wf-card-foot">
                <div>Matched <strong style="color:var(--text-primary)">${wf.runs || 0}</strong> inbox emails</div>
                <div style="display:flex;gap:6px">
                  <button class="btn btn-secondary btn-sm" data-wf-edit="${wf.id}">Edit</button>
                  <button class="btn btn-ghost btn-sm" data-wf-del="${wf.id}" style="color:var(--p0)">Delete</button>
                </div>
              </div>
            </div>`).join('')}
        </div>
      </div>`;

    document.getElementById('btnNewWf').onclick = () => openWfBuilder(null);
    document.getElementById('btnRunAllWf').onclick = () => {
      recomputeAll(true);
      toast('Full Orchestration Complete', `${state.logs.length} total workflow executions logged across ${state.emails.length} emails.`, 'var(--success)');
      renderWorkflows(root);
    };
    document.getElementById('btnExportWf').onclick = () => {
      const blob = new Blob([JSON.stringify(state.workflows, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'mailpulse-workflows.json';
      a.click();
      toast('Exported', 'Downloaded mailpulse-workflows.json', 'var(--primary)');
    };

    root.querySelectorAll('[data-wf-toggle]').forEach((sw) => {
      sw.onchange = () => {
        const wf = state.workflows.find((w) => w.id === sw.dataset.wfToggle);
        if (wf) { wf.enabled = sw.checked; recomputeAll(false); toast(wf.enabled ? 'Rule Enabled' : 'Rule Paused', wf.name, wf.color); renderWorkflows(root); }
      };
    });
    root.querySelectorAll('[data-wf-edit]').forEach((btn) => {
      btn.onclick = () => openWfBuilder(btn.dataset.wfEdit);
    });
    root.querySelectorAll('[data-wf-del]').forEach((btn) => {
      btn.onclick = () => {
        state.workflows = state.workflows.filter((w) => w.id !== btn.dataset.wfDel);
        recomputeAll(false);
        toast('Rule Deleted', 'Workflow removed.', 'var(--p0)');
        renderWorkflows(root);
      };
    });
  }

  function openWfBuilder(wfId) {
    ui.editingWfId = wfId;
    if (wfId) {
      ui.draftWf = JSON.parse(JSON.stringify(state.workflows.find((w) => w.id === wfId)));
      document.getElementById('wfModalTitle').textContent = 'Edit Workflow Rule';
    } else {
      ui.draftWf = {
        id: 'wf-' + Date.now().toString(36),
        name: '',
        description: '',
        enabled: true,
        matchMode: 'ALL',
        color: '#4f46e5',
        conditions: [{ field: 'score', operator: 'gte', value: 70 }],
        actions: [{ type: 'assign', value: 'security' }, { type: 'tag', value: 'AUTO-ESC' }]
      };
      document.getElementById('wfModalTitle').textContent = 'Create Workflow Rule';
    }
    renderWfModalBody();
    openModal('wfModal');
  }

  function renderWfModalBody() {
    const d = ui.draftWf;
    document.getElementById('wfModalBody').innerHTML = `
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Rule Name</label>
          <input class="input w-full" id="wfmName" value="${esc(d.name)}" placeholder="e.g. Executive Deal Escalation" />
        </div>
        <div class="form-group">
          <label class="form-label">Accent Color &amp; Match Mode</label>
          <div style="display:flex;gap:8px">
            <input type="color" id="wfmColor" value="${d.color}" style="width:44px;height:36px;border-radius:8px;border:1px solid var(--border-subtle);padding:2px;background:var(--bg-input)" />
            <select class="select w-full" id="wfmMode">
              <option value="ALL" ${d.matchMode === 'ALL' ? 'selected' : ''}>Match ALL conditions (AND)</option>
              <option value="ANY" ${d.matchMode === 'ANY' ? 'selected' : ''}>Match ANY condition (OR)</option>
            </select>
          </div>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Description</label>
        <input class="input w-full" id="wfmDesc" value="${esc(d.description)}" placeholder="What does this workflow automate?" />
      </div>

      <div style="margin:14px 0 8px;display:flex;justify-content:space-between;align-items:center">
        <strong style="font-size:12.5px">IF Conditions</strong>
        <button class="btn btn-secondary btn-sm" id="wfmAddCond">+ Add Condition</button>
      </div>
      <div id="wfmConds">
        ${d.conditions.map((c, idx) => `
          <div style="display:grid;grid-template-columns:1.2fr 0.9fr 1.2fr auto;gap:6px;margin-bottom:8px">
            <select class="select" data-c-field="${idx}">
              ${MP.CONDITION_FIELDS.map((f) => `<option value="${f.id}" ${c.field === f.id ? 'selected' : ''}>${f.label}</option>`).join('')}
            </select>
            <select class="select" data-c-op="${idx}">
              ${[['equals', 'is'], ['not_equals', 'is not'], ['gte', '≥'], ['lte', '≤'], ['contains', 'contains']].map(([op, lbl]) => `<option value="${op}" ${c.operator === op ? 'selected' : ''}>${lbl}</option>`).join('')}
            </select>
            <input class="input" data-c-val="${idx}" value="${esc(c.value)}" placeholder="Value" />
            <button class="btn btn-ghost btn-sm" data-c-rm="${idx}" style="color:var(--p0)">✕</button>
          </div>`).join('')}
      </div>

      <div style="margin:14px 0 8px;display:flex;justify-content:space-between;align-items:center">
        <strong style="font-size:12.5px">THEN Actions</strong>
        <button class="btn btn-secondary btn-sm" id="wfmAddAct">+ Add Action</button>
      </div>
      <div id="wfmActs">
        ${d.actions.map((a, idx) => `
          <div style="display:grid;grid-template-columns:1.1fr 1.6fr auto;gap:6px;margin-bottom:8px">
            <select class="select" data-a-type="${idx}">
              ${MP.ACTION_TYPES.map((t) => `<option value="${t.id}" ${a.type === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
            </select>
            <input class="input" data-a-val="${idx}" value="${esc(a.value)}" placeholder="Target value" />
            <button class="btn btn-ghost btn-sm" data-a-rm="${idx}" style="color:var(--p0)">✕</button>
          </div>`).join('')}
      </div>`;

    const syncDraft = () => {
      d.name = document.getElementById('wfmName').value;
      d.color = document.getElementById('wfmColor').value;
      d.matchMode = document.getElementById('wfmMode').value;
      d.description = document.getElementById('wfmDesc').value;
    };
    document.getElementById('wfmName').oninput = syncDraft;
    document.getElementById('wfmColor').oninput = syncDraft;
    document.getElementById('wfmMode').onchange = syncDraft;
    document.getElementById('wfmDesc').oninput = syncDraft;

    document.getElementById('wfmAddCond').onclick = () => { syncDraft(); d.conditions.push({ field: 'keyword', operator: 'contains', value: 'urgent' }); renderWfModalBody(); };
    document.getElementById('wfmAddAct').onclick = () => { syncDraft(); d.actions.push({ type: 'alert', value: '#ops-alerts' }); renderWfModalBody(); };

    document.querySelectorAll('[data-c-field]').forEach((el) => { el.onchange = () => { d.conditions[Number(el.dataset.cField)].field = el.value; }; });
    document.querySelectorAll('[data-c-op]').forEach((el) => { el.onchange = () => { d.conditions[Number(el.dataset.cOp)].operator = el.value; }; });
    document.querySelectorAll('[data-c-val]').forEach((el) => { el.oninput = () => { d.conditions[Number(el.dataset.cVal)].value = el.value; }; });
    document.querySelectorAll('[data-c-rm]').forEach((el) => { el.onclick = () => { syncDraft(); d.conditions.splice(Number(el.dataset.cRm), 1); renderWfModalBody(); }; });

    document.querySelectorAll('[data-a-type]').forEach((el) => { el.onchange = () => { d.actions[Number(el.dataset.aType)].type = el.value; }; });
    document.querySelectorAll('[data-a-val]').forEach((el) => { el.oninput = () => { d.actions[Number(el.dataset.aVal)].value = el.value; }; });
    document.querySelectorAll('[data-a-rm]').forEach((el) => { el.onclick = () => { syncDraft(); d.actions.splice(Number(el.dataset.aRm), 1); renderWfModalBody(); }; });
  }

  /* ========================================================================
     VIEW 5: ORCHESTRATION LOG (Audit Trail, Tickets, Alerts, Webhooks)
     ======================================================================== */
  function renderLogs(root) {
    root.className = 'view-scroll';
    const tabs = [
      ['audit', `Audit Trail (${state.logs.length})`],
      ['tickets', `Tickets Created (${state.tickets.length})`],
      ['alerts', `Channel Alerts (${state.alerts.length})`],
      ['webhooks', `Webhooks (${state.webhooks.length})`]
    ];

    let bodyHtml = '';
    if (ui.logTab === 'audit') {
      bodyHtml = `
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Time</th><th>Workflow Rule</th><th>Email</th><th>Priority</th><th>Executed Actions</th><th>Latency</th></tr></thead>
          <tbody>
            ${state.logs.map((l) => `
              <tr>
                <td style="white-space:nowrap;font-family:var(--font-mono);font-size:11.5px">${timeAgo(l.timestamp)}</td>
                <td><span style="display:inline-flex;align-items:center;gap:6px;font-weight:600"><i style="width:8px;height:8px;border-radius:2px;background:${l.ruleColor};display:inline-block"></i>${esc(l.ruleName)}</span></td>
                <td style="max-width:260px"><a href="#" data-jump-email="${l.emailId}">${esc(l.emailSubject)}</a><div style="font-size:11px;color:var(--text-muted)">${esc(l.senderName)}</div></td>
                <td>${tierBadge(l.tier)} <small style="font-family:var(--font-mono)">${l.score}</small></td>
                <td>${l.actions.map((a) => `<span class="badge badge-cat" style="margin:1px 2px">${esc(a)}</span>`).join('')}</td>
                <td style="font-family:var(--font-mono);color:var(--success)">${l.latencyMs}ms</td>
              </tr>`).join('')}
          </tbody>
        </table></div>`;
    } else if (ui.logTab === 'tickets') {
      bodyHtml = `
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Ticket ID</th><th>Priority</th><th>Subject</th><th>Triggered Rule</th><th>Status</th><th>Created</th></tr></thead>
          <tbody>
            ${state.tickets.map((t) => `
              <tr>
                <td style="font-family:var(--font-mono);font-weight:700;color:var(--primary)">${esc(t.id)}</td>
                <td>${tierBadge(t.tier)}</td>
                <td><a href="#" data-jump-email="${t.emailId}">${esc(t.subject)}</a></td>
                <td>${esc(t.ruleName)}</td>
                <td><span class="badge badge-ok">${esc(t.status)}</span></td>
                <td style="font-family:var(--font-mono);font-size:11.5px">${timeAgo(t.createdAt)}</td>
              </tr>`).join('')}
          </tbody>
        </table></div>`;
    } else if (ui.logTab === 'alerts') {
      bodyHtml = `
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Channel</th><th>Summary</th><th>Sender</th><th>Rule</th><th>Sent</th></tr></thead>
          <tbody>
            ${state.alerts.map((al) => `
              <tr>
                <td><span class="badge badge-tag">${esc(al.channel)}</span></td>
                <td><a href="#" data-jump-email="${al.emailId}">${esc(al.summary)}</a></td>
                <td>${esc(al.sender)}</td>
                <td>${esc(al.ruleName)}</td>
                <td style="font-family:var(--font-mono);font-size:11.5px">${timeAgo(al.createdAt)}</td>
              </tr>`).join('')}
          </tbody>
        </table></div>`;
    } else {
      bodyHtml = `
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Endpoint</th><th>Status</th><th>Rule</th><th>Latency</th><th>Payload</th></tr></thead>
          <tbody>
            ${state.webhooks.map((wh, idx) => `
              <tr>
                <td style="font-family:var(--font-mono);font-size:12px">${esc(wh.endpoint)}</td>
                <td><span class="badge badge-ok">${wh.status} OK</span></td>
                <td>${esc(wh.ruleName)}</td>
                <td style="font-family:var(--font-mono)">${wh.latencyMs}ms</td>
                <td><button class="btn btn-secondary btn-sm" data-inspect-wh="${idx}">Inspect JSON</button></td>
              </tr>`).join('')}
          </tbody>
        </table></div>`;
    }

    root.innerHTML = `
      <div class="view-panel">
        <div class="card">
          <div class="card-header" style="flex-wrap:wrap">
            <div class="tab-bar" style="margin-bottom:0;border-bottom:0">
              ${tabs.map(([k, lbl]) => `<button class="tab-btn ${ui.logTab === k ? 'active' : ''}" data-log-tab="${k}">${lbl}</button>`).join('')}
            </div>
            <button class="btn btn-secondary btn-sm" id="btnExportLogsCsv">Export Audit CSV</button>
          </div>
          ${bodyHtml}
        </div>
      </div>`;

    root.querySelectorAll('[data-log-tab]').forEach((b) => { b.onclick = () => { ui.logTab = b.dataset.logTab; renderLogs(root); }; });
    root.querySelectorAll('[data-jump-email]').forEach((a) => {
      a.onclick = (ev) => { ev.preventDefault(); openEmailInInbox(a.dataset.jumpEmail); };
    });
    root.querySelectorAll('[data-inspect-wh]').forEach((btn) => {
      btn.onclick = () => {
        const wh = state.webhooks[Number(btn.dataset.inspectWh)];
        ui.currentPayloadJson = JSON.stringify(wh.payload, null, 2);
        document.getElementById('payloadModalTitle').textContent = `POST ${wh.endpoint}`;
        document.getElementById('payloadModalBody').innerHTML = `<pre class="code-block">${esc(ui.currentPayloadJson)}</pre>`;
        openModal('payloadModal');
      };
    });
    document.getElementById('btnExportLogsCsv').onclick = () => {
      const rows = [['Timestamp', 'Rule', 'Email', 'Tier', 'Score', 'Actions', 'LatencyMs']];
      state.logs.forEach((l) => rows.push([l.timestamp, l.ruleName, l.emailSubject, l.tier, l.score, l.actions.join('; '), l.latencyMs]));
      const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      a.download = 'mailpulse-orchestration-log.csv';
      a.click();
      toast('CSV Exported', 'Downloaded mailpulse-orchestration-log.csv', 'var(--success)');
    };
  }

  /* ========================================================================
     VIEW 6: ANALYTICS & VIP DIRECTORY
     ======================================================================== */
  function renderAnalytics(root) {
    root.className = 'view-scroll';
    const tiers = ['P0', 'P1', 'P2', 'P3'];
    const matrix = {};
    MP.CATEGORIES.forEach((c) => { matrix[c] = { P0: 0, P1: 0, P2: 0, P3: 0 }; });
    state.emails.forEach((e) => {
      if (!matrix[e.analysis.category]) matrix[e.analysis.category] = { P0: 0, P1: 0, P2: 0, P3: 0 };
      matrix[e.analysis.category][e.analysis.tier]++;
    });

    const total = Math.max(1, state.emails.length);
    const accuracy = Math.max(82, Math.round(96 - Math.min(12, (state.overridesCount || 0) * 1.4)));
    const slaOk = Math.round(((state.emails.filter((e) => e.orchestration.triggered.length > 0 || e.analysis.tier !== 'P0').length) / total) * 100);
    const avgConf = Math.round(state.emails.reduce((s, e) => s + e.analysis.confidence, 0) / total);

    root.innerHTML = `
      <div class="view-panel">
        <div class="grid-3">
          <div class="card" style="text-align:center">
            <h3 class="card-title" style="margin-bottom:6px">Model Agreement Rate</h3>
            ${MP.gaugeSVG(accuracy, 'Prediction Accuracy', '#4f46e5')}
            <div style="font-size:12px;color:var(--text-muted)">${state.overridesCount || 0} adaptive user override(s) learned</div>
          </div>
          <div class="card" style="text-align:center">
            <h3 class="card-title" style="margin-bottom:6px">SLA Routing Coverage</h3>
            ${MP.gaugeSVG(slaOk, 'On-Track SLA', '#10b981')}
            <div style="font-size:12px;color:var(--text-muted)">Automated escalation coverage</div>
          </div>
          <div class="card" style="text-align:center">
            <h3 class="card-title" style="margin-bottom:6px">Mean NLP Confidence</h3>
            ${MP.gaugeSVG(avgConf, 'Avg Confidence', '#0891b2')}
            <div style="font-size:12px;color:var(--text-muted)">Across ${state.emails.length} analyzed messages</div>
          </div>
        </div>

        <div class="grid-even">
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Category × Priority Heatmap</h3>
                <p class="card-sub">Distribution density across classification queues</p>
              </div>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Category</th>${tiers.map((t) => `<th style="text-align:center">${t}</th>`).join('')}</tr></thead>
                <tbody>
                  ${Object.entries(matrix).map(([cat, row]) => `
                    <tr>
                      <td style="font-weight:600">${esc(cat)}</td>
                      ${tiers.map((t) => {
                        const val = row[t];
                        const alpha = val === 0 ? 0.04 : Math.min(0.85, 0.18 + val * 0.22);
                        const color = t === 'P0' ? `220,38,38` : t === 'P1' ? `234,88,12` : t === 'P2' ? `37,99,235` : `100,116,139`;
                        return `<td><div class="heatmap-cell" style="background:rgba(${color},${alpha});color:${val > 1 ? '#fff' : 'var(--text-primary)'}">${val || '·'}</div></td>`;
                      }).join('')}
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">VIP Sender Directory (${state.vips.length})</h3>
                <p class="card-sub">VIP senders automatically boost priority score &amp; fast-track rules</p>
              </div>
            </div>
            <form id="addVipForm" style="display:grid;grid-template-columns:1fr 1.2fr 0.55fr auto;gap:6px;margin-bottom:12px">
              <input class="input" id="vipName" placeholder="Name" required />
              <input class="input" id="vipEmail" placeholder="email@domain.com" type="email" required />
              <input class="input" id="vipBoost" type="number" min="5" max="40" value="20" title="Score boost" />
              <button class="btn btn-primary btn-sm" type="submit">+ Add</button>
            </form>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Sender</th><th>Role</th><th>Boost</th><th></th></tr></thead>
                <tbody>
                  ${state.vips.map((v, idx) => `
                    <tr>
                      <td><strong>${esc(v.name)}</strong><div style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono)">${esc(v.email)}</div></td>
                      <td><span class="badge badge-vip">${esc(v.role)}</span></td>
                      <td style="font-family:var(--font-mono);font-weight:700;color:var(--success)">+${v.boost}</td>
                      <td><button class="btn btn-ghost btn-sm" data-rm-vip="${idx}" style="color:var(--p0)">✕</button></td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>`;

    document.getElementById('addVipForm').onsubmit = (ev) => {
      ev.preventDefault();
      const name = document.getElementById('vipName').value.trim();
      const email = document.getElementById('vipEmail').value.trim().toLowerCase();
      const boost = Number(document.getElementById('vipBoost').value) || 20;
      const domain = email.split('@')[1] || 'company.com';
      state.vips.unshift({ name, email, role: 'Custom VIP', domain, boost, category: 'Executive & Escalations' });
      recomputeAll(false);
      toast('VIP Added', `${name} (+${boost} priority boost applied live).`, '#7c3aed');
      renderAnalytics(root);
    };
    root.querySelectorAll('[data-rm-vip]').forEach((btn) => {
      btn.onclick = () => {
        state.vips.splice(Number(btn.dataset.rmVip), 1);
        recomputeAll(false);
        toast('VIP Removed', 'Inbox priority scores updated.', 'var(--text-muted)');
        renderAnalytics(root);
      };
    });
  }

  /* ========================================================================
     COMMAND PALETTE, LIVE INGEST STREAM & KEYBOARD SHORTCUTS
     ======================================================================== */
  function renderCommandList(query = '') {
    const q = query.trim().toLowerCase();
    const items = [
      ...Object.entries(VIEW_META).map(([id, m]) => ({ label: `Go to ${m.title}`, sub: 'View', action: () => navigate(id) })),
      { label: 'Toggle Light / Dark Theme', sub: 'Theme', action: () => applyTheme(state.theme === 'dark' ? 'light' : 'dark') },
      { label: 'Trigger Simulated Incoming Email', sub: 'Action', action: () => { const nxt = MP.STREAM_POOL[streamCursor++ % MP.STREAM_POOL.length]; ingestEmail(nxt); render(); } },
      { label: 'Create New Workflow Rule', sub: 'Orchestration', action: () => { navigate('workflows'); openWfBuilder(null); } },
      ...state.emails.slice(0, 8).map((e) => ({ label: `[${e.analysis.tier}] ${e.subject}`, sub: e.senderName, action: () => openEmailInInbox(e.id) }))
    ].filter((it) => !q || `${it.label} ${it.sub}`.toLowerCase().includes(q));

    const el = document.getElementById('cmdList');
    el.innerHTML = items.map((it, i) => `<div class="cmd-item" data-cmd-i="${i}"><span>${esc(it.label)}</span><small>${esc(it.sub)}</small></div>`).join('') || '<div class="empty-state" style="padding:18px">No matching commands</div>';
    el.querySelectorAll('[data-cmd-i]').forEach((row) => {
      row.onclick = () => { closeModal('cmdModal'); items[Number(row.dataset.cmdI)].action(); };
    });
  }

  function render() {
    const root = document.getElementById('viewRoot');
    if (ui.view === 'dashboard') renderDashboard(root);
    else if (ui.view === 'inbox') renderInbox(root);
    else if (ui.view === 'analyze') renderAnalyze(root);
    else if (ui.view === 'departments') renderDepartments(root);
    else if (ui.view === 'workflows') renderWorkflows(root);
    else if (ui.view === 'logs') renderLogs(root);
    else if (ui.view === 'analytics') renderAnalytics(root);
  }

  function initEvents() {
    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      btn.onclick = () => navigate(btn.dataset.view);
    });

    document.getElementById('mobileMenuBtn').onclick = () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebarOverlay').classList.add('open');
    };
    document.getElementById('sidebarOverlay').onclick = () => {
      document.getElementById('sidebar').classList.remove('open');
      document.getElementById('sidebarOverlay').classList.remove('open');
    };

    document.getElementById('themeToggleBtn').onclick = () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
      saveState();
    };

    document.getElementById('quickAnalyzeBtn').onclick = () => navigate('analyze');

    document.getElementById('liveToggleBtn').onclick = () => {
      const btn = document.getElementById('liveToggleBtn');
      const txt = btn.querySelector('.live-text');
      if (liveTimer) {
        clearInterval(liveTimer);
        liveTimer = null;
        btn.classList.remove('on');
        txt.textContent = 'Live Ingest: OFF';
        toast('Live Stream Paused', 'Automatic incoming email simulation stopped.', 'var(--text-muted)');
      } else {
        btn.classList.add('on');
        txt.textContent = 'Live Ingest: ON';
        // Drop one right away so user sees instant magic!
        ingestEmail(MP.STREAM_POOL[streamCursor++ % MP.STREAM_POOL.length]);
        render();
        liveTimer = setInterval(() => {
          ingestEmail(MP.STREAM_POOL[streamCursor++ % MP.STREAM_POOL.length]);
          render();
        }, 16000);
      }
    };

    document.getElementById('btnResetDemo').onclick = () => {
      localStorage.removeItem(STORAGE_KEY);
      state = createFreshState();
      applyTheme(state.theme);
      recomputeAll(true);
      toast('Demo Reset', 'Restored all 16 sample emails and 7 default workflows.', 'var(--primary)');
      render();
    };

    document.getElementById('btnShortcuts').onclick = () => {
      document.getElementById('shortcutsBody').innerHTML = `
        <div style="display:flex;flex-direction:column;gap:10px;font-size:13px">
          ${[
            ['Ctrl+K', 'Open Command Palette / Quick Jump'],
            ['J / K', 'Next / Previous email in Smart Inbox'],
            ['E', 'Mark selected email Resolved / Reopen'],
            ['N', 'Open Analyze & Simulate Email Lab'],
            ['?', 'Toggle this shortcuts dialog'],
            ['Esc', 'Close active modal']
          ].map(([k, desc]) => `<div style="display:flex;justify-content:space-between;align-items:center"><span>${desc}</span><span class="kbd">${k}</span></div>`).join('')}
        </div>`;
      openModal('shortcutsModal');
    };

    document.getElementById('cmdTrigger').onclick = () => {
      document.getElementById('cmdInput').value = '';
      renderCommandList('');
      openModal('cmdModal');
      setTimeout(() => document.getElementById('cmdInput').focus(), 40);
    };
    document.getElementById('cmdInput').oninput = (ev) => renderCommandList(ev.target.value);

    document.getElementById('wfSaveBtn').onclick = () => {
      const d = ui.draftWf;
      if (!d.name.trim()) { toast('Name Required', 'Give your workflow rule a clear name.', 'var(--warn)'); return; }
      if (ui.editingWfId) {
        const idx = state.workflows.findIndex((w) => w.id === ui.editingWfId);
        if (idx >= 0) state.workflows[idx] = d;
      } else {
        state.workflows.unshift(d);
      }
      closeModal('wfModal');
      recomputeAll(true);
      toast('Workflow Saved', `"${d.name}" applied across inbox.`, d.color);
      render();
    };

    document.getElementById('copyPayloadBtn').onclick = () => {
      navigator.clipboard && navigator.clipboard.writeText(ui.currentPayloadJson).catch(() => {});
      toast('Copied', 'Webhook JSON payload copied to clipboard.', 'var(--primary)');
    };

    document.getElementById('routeCopyNoticeBtn').onclick = () => {
      navigator.clipboard && navigator.clipboard.writeText(ui.lastRoutingNotice).catch(() => {});
      toast('Copied Assignment', 'Department routing summary copied to clipboard.', 'var(--primary)');
    };

    document.getElementById('routeOpenInboxBtn').onclick = () => {
      closeModal('routeResultModal');
      if (ui.lastRoutedEmailId) openEmailInInbox(ui.lastRoutedEmailId);
    };

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.onclick = () => closeModal(btn.dataset.closeModal);
    });
    document.querySelectorAll('.modal-backdrop').forEach((bd) => {
      bd.onclick = (ev) => { if (ev.target === bd) bd.classList.remove('open'); };
    });

    document.addEventListener('keydown', (ev) => {
      const inInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes((document.activeElement || {}).tagName);
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        document.getElementById('cmdTrigger').click();
        return;
      }
      if (ev.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop.open').forEach((m) => m.classList.remove('open'));
        return;
      }
      if (inInput) return;
      if (ev.key === '?') { document.getElementById('btnShortcuts').click(); }
      else if (ev.key.toLowerCase() === 'n') { navigate('analyze'); }
      else if (ui.view === 'inbox' && ['j', 'k'].includes(ev.key.toLowerCase())) {
        const list = getFilteredEmails();
        const idx = list.findIndex((e) => e.id === ui.selectedEmailId);
        const nxt = ev.key.toLowerCase() === 'j' ? Math.min(list.length - 1, idx + 1) : Math.max(0, idx - 1);
        if (list[nxt]) { ui.selectedEmailId = list[nxt].id; list[nxt].read = true; saveState(); renderInbox(document.getElementById('viewRoot')); }
      } else if (ui.view === 'inbox' && ev.key.toLowerCase() === 'e') {
        const btn = document.getElementById('btnResolveEmail');
        if (btn) btn.click();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadState();
    initEvents();
    render();
  });
})();

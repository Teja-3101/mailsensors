/* ==========================================================================
   Email Intelligence — Workflow Orchestration & Rule Execution Engine
   Evaluates IF/AND/OR conditions, runs actions, produces audit traces
   ========================================================================== */
window.MailPulse = window.MailPulse || {};

(function (MP) {
  MP.CONDITION_FIELDS = [
    { id: 'score', label: 'Priority Score', type: 'number' },
    { id: 'tier', label: 'Priority Tier', type: 'select', options: ['P0', 'P1', 'P2', 'P3'] },
    { id: 'category', label: 'Category', type: 'select', options: MP.CATEGORIES },
    { id: 'isVip', label: 'Sender is VIP', type: 'boolean' },
    { id: 'sentimentLabel', label: 'Sentiment', type: 'select', options: ['Negative', 'Neutral', 'Positive'] },
    { id: 'maxAmount', label: 'Dollar Amount ($)', type: 'number' },
    { id: 'keyword', label: 'Contains Keyword', type: 'text' },
    { id: 'hasDeadline', label: 'Has Deadline', type: 'boolean' }
  ];

  MP.ACTION_TYPES = [
    { id: 'assign', label: 'Assign Team', placeholder: 'billing / tech / security / sales / hr / legal / access / exec' },
    { id: 'tag', label: 'Apply Label', placeholder: 'e.g. SECURITY-P0' },
    { id: 'ticket', label: 'Create Ticket', placeholder: 'Prefix e.g. JIRA-SEC' },
    { id: 'alert', label: 'Notify Channel', placeholder: 'e.g. #secops-war-room' },
    { id: 'draft', label: 'Queue Smart Draft', placeholder: 'executive / empathetic / direct' },
    { id: 'sla', label: 'Set SLA Target', placeholder: 'e.g. 15m, 1h, 4h' },
    { id: 'webhook', label: 'Trigger Webhook', placeholder: 'https://hooks.internal/...' },
    { id: 'archive', label: 'Auto-Archive / Folder', placeholder: 'low-focus' }
  ];

  function getFieldValue(email, analysis, field) {
    switch (field) {
      case 'score': return analysis.score;
      case 'tier': return analysis.tier;
      case 'category': return analysis.category;
      case 'isVip': return Boolean(analysis.isVip);
      case 'sentimentLabel': return analysis.sentiment.label;
      case 'maxAmount': return analysis.entities.maxAmount || 0;
      case 'keyword': return `${email.subject} ${email.body}`.toLowerCase();
      case 'hasDeadline': return (analysis.entities.deadlines || []).length > 0;
      default: return '';
    }
  }

  MP.evaluateCondition = function (email, analysis, cond) {
    const actual = getFieldValue(email, analysis, cond.field);
    const target = cond.value;
    let passed = false;

    switch (cond.operator) {
      case 'equals':
        passed = String(actual).toLowerCase() === String(target).toLowerCase();
        break;
      case 'not_equals':
        passed = String(actual).toLowerCase() !== String(target).toLowerCase();
        break;
      case 'gte':
        passed = Number(actual) >= Number(target);
        break;
      case 'lte':
        passed = Number(actual) <= Number(target);
        break;
      case 'contains':
        passed = String(actual).toLowerCase().includes(String(target).toLowerCase());
        break;
      default:
        passed = false;
    }

    return {
      field: cond.field,
      operator: cond.operator,
      target,
      actual: cond.field === 'keyword' ? '(text body)' : actual,
      passed
    };
  };

  MP.describeCondition = function (c) {
    const fieldObj = MP.CONDITION_FIELDS.find((f) => f.id === c.field);
    const fLabel = fieldObj ? fieldObj.label : c.field;
    const opMap = { equals: 'is', not_equals: 'is not', gte: '≥', lte: '≤', contains: 'contains' };
    return `${fLabel} ${opMap[c.operator] || c.operator} ${c.value}`;
  };

  MP.describeAction = function (a) {
    switch (a.type) {
      case 'assign': {
        const t = (MP.TEAM_MEMBERS || []).find((m) => m.id === a.value);
        return `Assign → ${t ? t.name : a.value}`;
      }
      case 'tag': return `Tag #${a.value}`;
      case 'ticket': return `Ticket ${a.value}-XXXX`;
      case 'alert': return `Alert ${a.value}`;
      case 'draft': return `Draft (${a.value})`;
      case 'sla': return `SLA ${a.value}`;
      case 'webhook': return `Webhook POST`;
      case 'archive': return `Folder: ${a.value}`;
      default: return `${a.type}: ${a.value}`;
    }
  };

  /**
   * Dry-run workflows against an email without mutating state or creating logs.
   */
  MP.previewWorkflows = function (email, analysis, workflows) {
    return workflows.map((wf) => {
      const checks = (wf.conditions || []).map((c) => MP.evaluateCondition(email, analysis, c));
      const matched = wf.enabled && checks.length > 0 && (
        wf.matchMode === 'ANY' ? checks.some((r) => r.passed) : checks.every((r) => r.passed)
      );
      return { workflow: wf, checks, matched };
    });
  };

  /**
   * Executes matching workflows on an email and returns structured orchestration results.
   */
  MP.orchestrateEmail = function (email, analysis, workflows, seedIndex = 0) {
    const assignedTags = new Set(email.manualTags || []);
    let assignedTeam = analysis.suggestedTeamId;
    let slaOverride = analysis.sla;
    let queuedDraftTone = null;
    let autoArchived = false;
    const triggered = [];
    const logs = [];
    const tickets = [];
    const alerts = [];
    const webhooks = [];

    workflows.forEach((wf, wIdx) => {
      if (!wf.enabled) return;
      const checks = (wf.conditions || []).map((c) => MP.evaluateCondition(email, analysis, c));
      const matched = checks.length > 0 && (
        wf.matchMode === 'ANY' ? checks.some((r) => r.passed) : checks.every((r) => r.passed)
      );
      if (!matched) return;

      const latencyMs = 14 + ((seedIndex * 7 + wIdx * 13 + email.subject.length) % 38);
      const executedActions = [];

      (wf.actions || []).forEach((act) => {
        if (act.type === 'assign') {
          assignedTeam = act.value;
          const t = (MP.TEAM_MEMBERS || []).find((m) => m.id === act.value);
          executedActions.push(`Assigned to ${t ? t.name : act.value}`);
        } else if (act.type === 'tag') {
          assignedTags.add(act.value);
          executedActions.push(`Applied tag ${act.value}`);
        } else if (act.type === 'sla') {
          slaOverride = `Respond < ${act.value}`;
          executedActions.push(`SLA timer set to ${act.value}`);
        } else if (act.type === 'draft') {
          queuedDraftTone = act.value;
          executedActions.push(`Queued ${act.value} AI reply draft`);
        } else if (act.type === 'archive') {
          autoArchived = true;
          executedActions.push(`Moved to ${act.value} folder`);
        } else if (act.type === 'ticket') {
          const num = 1000 + ((email.id.charCodeAt(email.id.length - 1) * 37 + wIdx * 113 + seedIndex * 19) % 8900);
          const ticketId = `${act.value}-${num}`;
          tickets.push({
            id: ticketId,
            emailId: email.id,
            subject: email.subject,
            team: assignedTeam,
            tier: analysis.tier,
            ruleName: wf.name,
            status: 'Open',
            createdAt: email.receivedAt
          });
          executedActions.push(`Created ticket ${ticketId}`);
        } else if (act.type === 'alert') {
          alerts.push({
            id: `alrt-${wf.id}-${email.id}`,
            channel: act.value,
            emailId: email.id,
            sender: email.senderName,
            summary: `[${analysis.tier}] ${email.subject}`,
            ruleName: wf.name,
            createdAt: email.receivedAt
          });
          executedActions.push(`Alerted ${act.value}`);
        } else if (act.type === 'webhook') {
          const payload = {
            event: 'mailpulse.workflow.triggered',
            ruleId: wf.id,
            ruleName: wf.name,
            emailId: email.id,
            sender: email.senderEmail,
            priorityScore: analysis.score,
            tier: analysis.tier,
            category: analysis.category,
            sentiment: analysis.sentiment.label,
            entities: analysis.entities.ids,
            maxDollarExposure: analysis.entities.maxAmount,
            timestamp: new Date().toISOString()
          };
          webhooks.push({
            id: `wh-${wf.id}-${email.id}`,
            endpoint: act.value,
            status: 200,
            latencyMs: latencyMs + 28,
            emailId: email.id,
            ruleName: wf.name,
            payload,
            createdAt: email.receivedAt
          });
          executedActions.push(`Dispatched webhook (200 OK)`);
        }
      });

      triggered.push({
        ruleId: wf.id,
        ruleName: wf.name,
        color: wf.color,
        latencyMs,
        checks,
        executedActions
      });

      logs.push({
        id: `log-${email.id}-${wf.id}-${Date.now().toString(36).slice(-4)}`,
        timestamp: email.receivedAt,
        emailId: email.id,
        emailSubject: email.subject,
        senderName: email.senderName,
        ruleId: wf.id,
        ruleName: wf.name,
        ruleColor: wf.color,
        tier: analysis.tier,
        score: analysis.score,
        actions: executedActions,
        latencyMs,
        status: 'Executed'
      });
    });

    const teamObj = (MP.TEAM_MEMBERS || []).find((m) => m.id === assignedTeam) || (MP.TEAM_MEMBERS || [])[1];

    return {
      assignedTeamId: teamObj.id,
      assignedTeamName: teamObj.name,
      assignedDepartment: teamObj.department || teamObj.name,
      assignedTeamLead: teamObj.lead,
      assignedTeamEmail: teamObj.email || 'inbox@mailpulse.ai',
      assignedTeamColor: teamObj.color,
      assignedTeamAvatar: teamObj.avatar,
      tags: Array.from(assignedTags),
      sla: slaOverride,
      queuedDraftTone,
      autoArchived,
      triggered,
      logs,
      tickets,
      alerts,
      webhooks
    };
  };
})(window.MailPulse);

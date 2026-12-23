/* ==========================================================================
   MailPulse AI — Email Intelligence & Explainable Priority Prediction Engine
   Zero-dependency deterministic NLP + weighted scoring model (client-side)
   ========================================================================== */
window.MailPulse = window.MailPulse || {};

(function (MP) {
  const URGENCY_TERMS = [
    { re: /\b(p0|sev-?0|sev-?1)\b/gi, weight: 20, label: 'Critical Severity Tag' },
    { re: /\b(urgent|urgently|critical|emergency|immediate|immediately|asap)\b/gi, weight: 12, label: 'Urgency Keyword' },
    { re: /\b(outage|down|blocked|ransomware|breach|unauthorized|compromise|phishing|exploit|cve-\d{4}-\d+)\b/gi, weight: 16, label: 'Incident/Threat Signal' },
    { re: /\b(overdue|breach|penalty|penalties|suspension|subpoena|mandatory|escalat\w*)\b/gi, weight: 12, label: 'Escalation / Penalty' },
    { re: /\b(blocker|hotfix|rollback|spike|spiked|anomalous|spoofed|latency)\b/gi, weight: 14, label: 'Operational Blocker' }
  ];

  const DEADLINE_TERMS = [
    { re: /\b(within\s+\d+\s*(min|mins|minutes|hr|hrs|hours))\b/gi, weight: 16, label: 'Immediate Time Window' },
    { re: /\b(by\s+(eod|end of day|today|\d{1,2}(:\d{2})?\s*(am|pm))|before\s+\d{1,2}(:\d{2})?\s*(am|pm)|today\b)/gi, weight: 13, label: 'Same-Day Deadline' },
    { re: /\b(within\s+(24|48)\s*hours?|tomorrow|by\s+(tomorrow|friday|monday|tuesday|wednesday|thursday))\b/gi, weight: 9, label: 'Near-Term Deadline' },
    { re: /\b(this week|next week|q[1-4]|deadline|tonight|decide next)\b/gi, weight: 9, label: 'Scheduled Target' }
  ];

  const NEGATIVE_WORDS = [
    'unacceptable', 'frustrating', 'frustrated', 'angry', 'blocked', 'outage',
    'broken', 'crashes', 'timeout', 'failed', 'cancel', 'canceling', 'cancellation',
    'refund', 'penalty', 'overdue', 'complaint', 'dispute', 'worst', 'delayed',
    'missing', 'zero updates', '502', '500 errors', 'breach', 'compromise', 'ruined'
  ];

  const POSITIVE_WORDS = [
    'great news', 'approved', 'ready to sign', 'love', 'loved', 'impressed',
    'thanks', 'thank you', 'appreciate', 'congratulations', 'green', 'successful',
    'passed', 'happy', 'excited', 'wonderful', 'expansion'
  ];

  const NOISE_PATTERNS = [
    { re: /\b(unsubscribe|newsletter|weekly digest|roundup|email preferences|promo code|flash sale|limited offer|\d+%\s*off)\b/gi, weight: -16, label: 'Newsletter / Promo Pattern' },
    { re: /\b(no action required|automated ci alert|do not reply|noreply)\b/gi, weight: -14, label: 'Automated Notification' },
    { re: /\b(no urgent|no immediate action|just hoping|whenever you have time)\b/gi, weight: -10, label: 'Low-Urgency Qualifier' }
  ];

  const CATEGORY_RULES = [
    {
      category: 'Billing & Invoices',
      keywords: ['invoice', 'inv-', 'billing', 'payment', 'refund', 'wire', 'ach', 'overdue', 'w-9', 'treasury', 'settlement', 'penalty', 'auto-debit', 'accounts payable', 'cost center', 'charge', 'charged', 'double charged', 'duplicate', 'discrepancy', 'receipt', 'reimbursement', 'transaction', 'credit card', 'bank', 'late fee']
    },
    {
      category: 'Technical Support & Incidents',
      keywords: ['502', '500 errors', 'outage', 'timeout', 'api', 'server', 'crash', 'crashes', 'bug', 'latency', 'p99', 'hotfix', 'rollback', 'deploy', 'release v', 'canary', 'flamegraph', 'worker-pod', 'database', 'sup-', 'ticket', 'error', 'not working', 'broken', 'slow', 'webhook', 'debug', 'incident', 'down', 'software', 'integration', 'wifi', 'laptop issue']
    },
    {
      category: 'Security & Compliance',
      keywords: ['siem', 'unauthorized', 'cve-', 'kms', 'ransomware', 'breach', 'phishing', 'waf', 'edr', 'credential', 'exploit', 'lateral movement', 'security', 'spoofed', 'bastion', 'soc 2', 'soc2', 'iso 27001', 'penetration test', 'pentest', 'gdpr', 'compliance', 'audit', 'hacked', 'hack', 'malware', 'virus', 'data leak', 'vulnerability', 'encryption', 'token', 'suspicious login']
    },
    {
      category: 'Sales & Procurement',
      keywords: ['quote', 'pricing', 'procurement', 'purchase order', 'rfp', 'proposal', 'seats', 'upgrade', 'enterprise upgrade', 'order form', 'discount', 'annual', 'expansion', 'vendor', 'demo', 'renewal', 'buy', 'purchase', 'plan', 'partnership', 'trial', 'subscription', 'sales', 'arr', 'deal', 'close this']
    },
    {
      category: 'HR & Onboarding',
      keywords: ['onboarding', 'new hire', 'hr', 'human resources', 'payroll', 'salary', 'offer letter', 'benefits', 'leave', 'pto', 'parental leave', 'vacation', 'hiring', 'interview', 'resume', 'candidate', 'background check', 'employee', 'orientation', 'joining', 'resignation', 'appraisal', 'tax form', 'laptop setup', 'direct deposit']
    },
    {
      category: 'Legal & Contracts',
      keywords: ['legal', 'contract', 'nda', 'msa', 'msa-', 'redline', 'counsel', 'lawyer', 'attorney', 'lawsuit', 'subpoena', 'indemnity', 'liability', 'clause', 'arbitration', 'termination', 'agreement', 'terms', 'addendum', 'copyright', 'trademark', 'signature', 'countersign', 'dpa', 'statutory', 'notice']
    },
    {
      category: 'Account & Access Management',
      keywords: ['account locked', 'locked out', 'cannot login', 'cannot log in', 'password reset', 'reset password', 'mfa', '2fa', 'two-factor', 'authenticator', 'sso', 'saml', 'okta', 'scim', 'role', 'permission', 'permissions', 'grant access', 'admin access', 'provisioning', 'deactivate', 'user access', 'login', 'sign in', 'sign-in', 'access request']
    },
    {
      category: 'Executive & Escalations',
      keywords: ['board meeting', 'board deck', 'board of directors', 'executive', 'escalation', 'escalate', 'ceo', 'cfo', 'coo', 'founder', 'investor', 'series b', 'data-room', 'horizonvc', 'leadership', 'director', 'vip', 'urgent escalation', 'press release', 'acquisition', 'traction memo', 'quarterly review']
    }
  ];

  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function extractAmounts(text) {
    const matches = [];
    const re = /\$([\d,]+(?:\.\d{1,2})?)\s*([kKmMbB])?/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      let num = parseFloat(m[1].replace(/,/g, ''));
      const suffix = (m[2] || '').toLowerCase();
      if (suffix === 'k') num *= 1000;
      else if (suffix === 'm') num *= 1_000_000;
      else if (suffix === 'b') num *= 1_000_000_000;
      if (!Number.isNaN(num)) {
        matches.push({ raw: m[0], value: num });
      }
    }
    return matches;
  }

  function extractEntities(text) {
    const amounts = extractAmounts(text);
    const ids = Array.from(new Set((text.match(/\b(?:INV|SUP|LGL|TOK|MSA|CVE|PR|Q|CV)[-#]?[A-Z0-9-]{2,14}\b/gi) || []).map((x) => x.toUpperCase()))).slice(0, 6);
    const deadlines = Array.from(new Set(
      (text.match(/\b(?:within\s+\d+\s*(?:min|mins|minutes|hr|hrs|hours)|by\s+(?:eod|end of day|today|tomorrow|friday|monday|tuesday|wednesday|thursday|\d{1,2}(?::\d{2})?\s*(?:am|pm)(?:\s*(?:utc|est|pt|ist))?)|before\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)(?:\s*(?:utc|est|pt|ist))?|tomorrow\s+morning|next\s+tuesday|next\s+friday|december\s+\d{1,2}(?:,\s*\d{4})?|january\s+\d{1,2})\b/gi) || [])
    )).slice(0, 5);
    const channels = Array.from(new Set(text.match(/#[a-z0-9-]+/gi) || [])).filter((c) => !/^#\d+$/.test(c)).slice(0, 4);

    return {
      amounts,
      maxAmount: amounts.reduce((mx, a) => Math.max(mx, a.value), 0),
      ids,
      deadlines,
      channels
    };
  }

  function classifyCategory(subject, body, senderEmail, vipEntry) {
    const full = `${subject} ${subject} ${body} ${senderEmail}`.toLowerCase();
    let bestCat = 'Technical Support & Incidents';
    let bestScore = -1;
    const scores = {};
    const matchedKeywords = {};

    CATEGORY_RULES.forEach((rule) => {
      let s = 0;
      const hitsList = [];
      rule.keywords.forEach((kw) => {
        const re = new RegExp(`\\b${escapeRegExp(kw)}`, 'gi');
        const hits = (full.match(re) || []).length;
        if (hits > 0) {
          const inSubj = new RegExp(`\\b${escapeRegExp(kw)}`, 'i').test(subject) ? 2.2 : 0;
          s += Math.min(hits, 3) * 1.6 + inSubj;
          hitsList.push(kw);
        }
      });
      if (vipEntry && rule.category === 'Executive & Escalations' && vipEntry.category === 'Executive & Escalations') {
        s += 3.2;
        hitsList.push('VIP Executive');
      }
      scores[rule.category] = Math.round(s * 10) / 10;
      matchedKeywords[rule.category] = hitsList.slice(0, 6);
      if (s > bestScore) {
        bestScore = s;
        bestCat = rule.category;
      }
    });

    if (bestScore <= 0.5) {
      bestCat = 'Technical Support & Incidents';
    }

    const total = Object.values(scores).reduce((a, b) => a + b, 0) || 1;
    const confidence = Math.min(100, Math.max(68, Math.round(62 + (bestScore / total) * 40)));

    const ranked = Object.entries(scores)
      .filter(([, val]) => val > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, val]) => ({
        category: cat,
        teamId: recommendTeam(cat),
        score: val,
        keywords: matchedKeywords[cat] || []
      }));

    return { category: bestCat, categoryConfidence: confidence, categoryScores: scores, matchedKeywords, ranked };
  }

  function analyzeSentiment(text) {
    const lower = text.toLowerCase();
    let negHits = 0;
    let posHits = 0;
    const negMatches = [];
    const posMatches = [];

    NEGATIVE_WORDS.forEach((w) => {
      if (lower.includes(w)) {
        negHits++;
        negMatches.push(w);
      }
    });
    POSITIVE_WORDS.forEach((w) => {
      if (lower.includes(w)) {
        posHits++;
        posMatches.push(w);
      }
    });

    const raw = (posHits * 1.15) - (negHits * 1.25);
    const polarity = Math.max(-1, Math.min(1, Math.round((raw / Math.max(2, negHits + posHits)) * 100) / 100));
    let label = 'Neutral';
    if (polarity <= -0.25 || negHits >= 2) label = 'Negative';
    else if (polarity >= 0.25) label = 'Positive';

    return {
      label,
      polarity,
      negHits,
      posHits,
      negMatches: negMatches.slice(0, 5),
      posMatches: posMatches.slice(0, 5)
    };
  }

  function extractActionItems(body) {
    const clean = body.replace(/\r/g, '');
    const sentences = clean
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 18 && s.length < 220);

    const actionVerbRe = /\b(please|need|must|can you|could you|confirm|review|approve|send|revoke|rotate|freeze|replay|schedule|isolate|share|call me|submit|lock|block)\b/i;
    const items = [];
    sentences.forEach((s) => {
      if (actionVerbRe.test(s) && !/^no (action|immediate)/i.test(s)) {
        items.push(s.replace(/^(hi|hello|hey|dear)[^,]*,\s*/i, '').trim());
      }
    });
    return items.slice(0, 4);
  }

  function buildSummary(subject, body, entities, sentiment, category) {
    const clean = body
      .replace(/—.*$/s, '')
      .replace(/(thanks|regards|best|cheers|sincerely),[\s\S]*$/i, '')
      .replace(/\n+/g, ' ')
      .trim();

    const sentences = clean.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 22);
    if (!sentences.length) return subject;

    const scored = sentences.map((s, idx) => {
      let sc = idx === 0 ? 2 : 0;
      if (/\b(urgent|critical|overdue|unauthorized|outage|cancel|ready|deadline|required|blocked|breach|approved)\b/i.test(s)) sc += 3;
      if (/\$[\d,]+/.test(s)) sc += 2;
      if (/\b(please|need|must|within|before|today|tomorrow)\b/i.test(s)) sc += 2;
      if (s.length > 170) sc -= 1;
      return { s, sc, idx };
    });

    const top = scored.sort((a, b) => b.sc - a.sc).slice(0, 2).sort((a, b) => a.idx - b.idx).map((x) => x.s);
    const summary = top.join(' ');
    return summary.length > 260 ? summary.slice(0, 257) + '…' : summary;
  }

  function getTierMeta(score) {
    if (score >= 80) return { tier: 'P0', label: 'Critical', color: '#dc2626', sla: 'Respond < 15m', slaMinutes: 15 };
    if (score >= 60) return { tier: 'P1', label: 'High', color: '#ea580c', sla: 'Respond < 2h', slaMinutes: 120 };
    if (score >= 35) return { tier: 'P2', label: 'Medium', color: '#2563eb', sla: 'Respond < 24h', slaMinutes: 1440 };
    return { tier: 'P3', label: 'Low', color: '#64748b', sla: 'No rush (72h)', slaMinutes: 4320 };
  }

  function generateReplies(email, analysis) {
    const firstName = (email.senderName || 'there').split(/\s+/)[0];
    const deadlinePhrase = analysis.entities.deadlines[0] || 'today';
    const refId = analysis.entities.ids[0] ? ` (${analysis.entities.ids[0]})` : '';
    const amountPhrase = analysis.entities.amounts[0] ? ` regarding ${analysis.entities.amounts[0].raw}` : '';
    const firstAction = analysis.actionItems[0] || `address "${email.subject}"`;

    return {
      executive: `Hi ${firstName},\n\nAcknowledged${refId} — I have escalated this to ${analysis.suggestedTeamName} as a ${analysis.tier} (${analysis.tierLabel}) priority item.\n\nNext steps:\n• ${firstAction}\n• Target status update: ${deadlinePhrase}\n\nI will follow up directly once confirmed.\n\nBest,\nAlex Morgan`,
      empathetic: `Hi ${firstName},\n\nThank you for flagging this promptly${refId}. I completely understand the urgency and impact${amountPhrase}, and I sincerely apologize for any disruption caused.\n\nOur ${analysis.suggestedTeamName} team is actively prioritizing this right now. We are working to resolve the core issue and share a clear update ${deadlinePhrase}. Please reply directly if there is any additional context we should include.\n\nWarm regards,\nAlex Morgan`,
      direct: `Hi ${firstName},\n\nGot it${refId}. Assigned to ${analysis.suggestedTeamName} under SLA target ${analysis.sla}.\n\nAction owner confirmed — we'll handle this and send confirmation ${deadlinePhrase}.\n\nThanks,\nAlex`
    };
  }

  function recommendTeam(category) {
    switch (category) {
      case 'Billing & Invoices': return 'billing';
      case 'Technical Support & Incidents': return 'tech';
      case 'Security & Compliance': return 'security';
      case 'Sales & Procurement': return 'sales';
      case 'HR & Onboarding': return 'hr';
      case 'Legal & Contracts': return 'legal';
      case 'Account & Access Management': return 'access';
      case 'Executive & Escalations': return 'exec';
      default: return 'tech';
    }
  }

  /**
   * Main analyze function — computes priority score, tier, explainability breakdown,
   * category, sentiment, entities, action items, summary, and smart replies.
   */
  MP.analyzeEmail = function (email, vipList = [], learningBias = {}) {
    const subject = email.subject || '';
    const body = email.body || '';
    const senderEmail = (email.senderEmail || '').toLowerCase().trim();
    const combined = `${subject}\n${body}`;

    // Match VIP by exact email or domain
    const vipEntry = vipList.find((v) => v.email.toLowerCase() === senderEmail) ||
      vipList.find((v) => senderEmail.endsWith('@' + v.domain.toLowerCase()) && ['ceo@', 'ciso@', 'cto@', 'vp-', 'counsel@', 'board'].some((p) => senderEmail.startsWith(p)));

    const { category, categoryConfidence, categoryScores, matchedKeywords, ranked } = classifyCategory(subject, body, senderEmail, vipEntry);
    const entities = extractEntities(combined);
    const sentiment = analyzeSentiment(combined);
    const actionItems = extractActionItems(body);

    const factors = [];
    const highlightedTokens = [];
    let score = 18; // Baseline prior

    // 1. Urgency keywords
    let urgencyPoints = 0;
    URGENCY_TERMS.forEach((rule) => {
      const m = combined.match(rule.re);
      if (m && m.length) {
        const unique = Array.from(new Set(m.map((x) => x.toLowerCase())));
        const pts = rule.weight + Math.min(unique.length - 1, 2) * 4;
        urgencyPoints += pts;
        unique.forEach((tok) => highlightedTokens.push({ token: tok, type: 'urgency' }));
      }
    });
    urgencyPoints = Math.min(34, urgencyPoints);
    if (urgencyPoints > 0) {
      factors.push({ label: 'Urgency & Threat Signals', delta: urgencyPoints, color: '#dc2626', detail: 'Critical keywords detected' });
      score += urgencyPoints;
    }

    // 2. VIP Sender Boost
    if (vipEntry) {
      const pts = vipEntry.boost || 20;
      factors.push({ label: `VIP Sender (${vipEntry.role})`, delta: pts, color: '#7c3aed', detail: vipEntry.name });
      score += pts;
    }

    // 3. Deadline proximity
    let deadlinePoints = 0;
    DEADLINE_TERMS.forEach((rule) => {
      const m = combined.match(rule.re);
      if (m && m.length) {
        deadlinePoints = Math.max(deadlinePoints, rule.weight);
        Array.from(new Set(m)).forEach((tok) => highlightedTokens.push({ token: tok, type: 'deadline' }));
      }
    });
    if (deadlinePoints > 0) {
      factors.push({ label: 'Deadline Proximity', delta: deadlinePoints, color: '#d97706', detail: entities.deadlines[0] || 'Time-sensitive' });
      score += deadlinePoints;
    }

    // 4. Financial / Business Exposure
    let finPoints = 0;
    if (entities.maxAmount >= 200000) finPoints = 18;
    else if (entities.maxAmount >= 50000) finPoints = 13;
    else if (entities.maxAmount >= 10000) finPoints = 8;
    else if (entities.maxAmount >= 1000) finPoints = 4;
    if (finPoints > 0) {
      factors.push({ label: 'Financial / Revenue Impact', delta: finPoints, color: '#059669', detail: `Up to $${entities.maxAmount.toLocaleString()}` });
      score += finPoints;
      entities.amounts.forEach((a) => highlightedTokens.push({ token: a.raw, type: 'money' }));
    }

    // 5. Category risk baseline
    const catBonus = {
      'Security & Compliance': 15,
      'Executive & Escalations': 14,
      'Technical Support & Incidents': 12,
      'Legal & Contracts': 11,
      'Billing & Invoices': 9,
      'Account & Access Management': 8,
      'Sales & Procurement': 7,
      'HR & Onboarding': 4
    }[category] || 4;
    if (catBonus !== 0) {
      factors.push({ label: `Category Prior (${category})`, delta: catBonus, color: catBonus > 0 ? '#2563eb' : '#64748b', detail: `${categoryConfidence}% conf.` });
      score += catBonus;
    }

    // 6. Sentiment risk (frustrated customer / escalation)
    if (sentiment.label === 'Negative') {
      const sPts = Math.min(14, 6 + sentiment.negHits * 2);
      factors.push({ label: 'Negative Sentiment / Risk', delta: sPts, color: '#ea580c', detail: sentiment.negMatches.slice(0, 3).join(', ') });
      score += sPts;
      sentiment.negMatches.forEach((tok) => highlightedTokens.push({ token: tok, type: 'negative' }));
    } else if (sentiment.label === 'Positive' && category === 'Sales & Procurement') {
      factors.push({ label: 'Buying Intent Sentiment', delta: 6, color: '#0891b2', detail: sentiment.posMatches.slice(0, 2).join(', ') });
      score += 6;
    }

    // 7. Noise / Newsletter dampener
    let noiseDelta = 0;
    NOISE_PATTERNS.forEach((rule) => {
      const m = combined.match(rule.re);
      if (m && m.length) {
        noiseDelta += rule.weight;
        Array.from(new Set(m)).forEach((tok) => highlightedTokens.push({ token: tok, type: 'noise' }));
      }
    });
    if (noiseDelta < 0) {
      noiseDelta = Math.max(-32, noiseDelta);
      factors.push({ label: 'Low-Signal / Automated', delta: noiseDelta, color: '#64748b', detail: 'Newsletter or bulk alert' });
      score += noiseDelta;
    }

    // 8. Learned sender feedback adjustment (from manual overrides!)
    const bias = learningBias[senderEmail] || 0;
    if (bias !== 0) {
      factors.push({ label: 'Adaptive Feedback Memory', delta: bias, color: '#4f46e5', detail: 'Adjusted from past override' });
      score += bias;
    }

    // Clamp 2..99
    score = Math.max(2, Math.min(99, Math.round(score)));
    const tierMeta = getTierMeta(score);
    const suggestedTeamId = recommendTeam(category);
    const teamObj = (MP.TEAM_MEMBERS || []).find((t) => t.id === suggestedTeamId) || { id: 'triage', name: 'General Inbox', department: 'General / Support', lead: 'Auto Triage', email: 'inbox@mailpulse.ai', color: '#64748b' };
    const primaryKeywords = matchedKeywords[category] || [];
    const secondaryCandidate = ranked.find((r) => r.teamId !== suggestedTeamId && r.score >= 1.4 && r.category !== 'Newsletter & Promo');
    const secondaryTeamObj = secondaryCandidate ? (MP.TEAM_MEMBERS || []).find((t) => t.id === secondaryCandidate.teamId) : null;
    const routingReason = primaryKeywords.length
      ? `Matched ${primaryKeywords.slice(0, 4).map((k) => `"${k}"`).join(', ')} — best solved by ${teamObj.department || teamObj.name}.`
      : `General inquiry fallback routed to ${teamObj.department || teamObj.name} for manual review.`;

    const analysis = {
      score,
      tier: tierMeta.tier,
      tierLabel: tierMeta.label,
      tierColor: tierMeta.color,
      sla: tierMeta.sla,
      slaMinutes: tierMeta.slaMinutes,
      confidence: Math.min(99, Math.max(71, Math.round(72 + Math.abs(score - 50) * 0.45 + (vipEntry ? 6 : 0)))),
      category,
      categoryConfidence,
      categoryScores,
      matchedKeywords,
      isVip: Boolean(vipEntry),
      vipInfo: vipEntry || null,
      sentiment,
      entities,
      actionItems,
      summary: buildSummary(subject, body, entities, sentiment, category),
      factors: factors.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)),
      highlightedTokens: Array.from(new Map(highlightedTokens.map((t) => [t.token.toLowerCase(), t])).values()),
      suggestedTeamId,
      suggestedTeamName: teamObj.name,
      suggestedDepartment: teamObj.department || teamObj.name,
      suggestedTeamLead: teamObj.lead,
      suggestedTeamEmail: teamObj.email || 'support@mailpulse.ai',
      suggestedTeamColor: teamObj.color || '#4f46e5',
      secondaryDepartment: secondaryTeamObj ? {
        id: secondaryTeamObj.id,
        department: secondaryTeamObj.department || secondaryTeamObj.name,
        name: secondaryTeamObj.name,
        lead: secondaryTeamObj.lead,
        color: secondaryTeamObj.color,
        email: secondaryTeamObj.email,
        keywords: secondaryCandidate.keywords.slice(0, 3)
      } : null,
      routingReason,
      primaryKeywords,
      noiseProbability: Math.max(2, Math.min(35, 34 - score * 0.45))
    };

    analysis.replies = generateReplies(email, analysis);
    return analysis;
  };

  /**
   * Utility: safely escape HTML and highlight matched NLP signal tokens inline.
   */
  MP.highlightText = function (rawText, tokens = []) {
    const escapeHtml = (s) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    let safe = escapeHtml(rawText);
    if (!tokens.length) return safe.replace(/\n/g, '<br>');

    const sorted = [...tokens]
      .filter((t) => t.token && t.token.length >= 2)
      .sort((a, b) => b.token.length - a.token.length)
      .slice(0, 18);

    // Split text into non-mark / mark segments so replacements never nest
    const wordTokens = sorted.filter((t) => t.type !== 'money' && /^\w/.test(t.token));
    const dollarTokens = sorted.filter((t) => t.type === 'money' || !/^\w/.test(t.token));

    const lookup = new Map(sorted.map((t) => [escapeHtml(t.token).toLowerCase(), t.type]));
    const parts = [];
    if (dollarTokens.length) {
      parts.push(...dollarTokens.map((t) => escapeRegExp(escapeHtml(t.token))));
    }
    if (wordTokens.length) {
      parts.push(...wordTokens.map((t) => `\\b${escapeRegExp(escapeHtml(t.token))}\\b`));
    }
    if (parts.length) {
      const masterRe = new RegExp(`(${parts.join('|')})`, 'gi');
      safe = safe.replace(masterRe, (match) => {
        const type = lookup.get(match.toLowerCase()) || 'urgency';
        return `<mark class="hl hl-${type}">${match}</mark>`;
      });
    }
    return safe.replace(/\n/g, '<br>');
  };
})(window.MailPulse);

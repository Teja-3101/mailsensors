/* ==========================================================================
   MailPulse AI — Seed Data, VIP Directory, Presets & Default Workflows
   ========================================================================== */
window.MailPulse = window.MailPulse || {};

(function (MP) {
  const now = Date.now();
  const min = (m) => new Date(now - m * 60 * 1000).toISOString();
  const hr = (h) => new Date(now - h * 60 * 60 * 1000).toISOString();

  MP.TEAM_MEMBERS = [
    { id: 'secops', name: 'SecOps On-Call', lead: 'Maya Lin', avatar: 'ML', color: '#dc2626', queue: 'Security' },
    { id: 'exec', name: 'Executive Office', lead: 'Arjun Mehta', avatar: 'AM', color: '#7c3aed', queue: 'Executive' },
    { id: 'finance', name: 'Finance & Billing', lead: 'Clara Brooks', avatar: 'CB', color: '#059669', queue: 'Finance' },
    { id: 'legal', name: 'Legal & Privacy', lead: 'David Ortiz', avatar: 'DO', color: '#d97706', queue: 'Legal' },
    { id: 'support', name: 'Customer Tier-2', lead: 'Sofia Patel', avatar: 'SP', color: '#2563eb', queue: 'Support' },
    { id: 'sales', name: 'Enterprise Sales', lead: 'Liam Chen', avatar: 'LC', color: '#0891b2', queue: 'Sales' },
    { id: 'eng', name: 'Platform Eng', lead: 'Noah Kim', avatar: 'NK', color: '#4f46e5', queue: 'Engineering' },
    { id: 'triage', name: 'General Inbox', lead: 'Auto Triage', avatar: 'AI', color: '#64748b', queue: 'General' }
  ];

  MP.DEFAULT_VIPS = [
    { email: 'ceo@acmecloud.io', name: 'Elena Vance', role: 'CEO', domain: 'acmecloud.io', boost: 24, category: 'Executive' },
    { email: 'board-chair@horizonvc.com', name: 'Marcus Sterling', role: 'Board Chair', domain: 'horizonvc.com', boost: 25, category: 'Executive' },
    { email: 'ciso@acmecloud.io', name: 'Rajiv Nair', role: 'CISO', domain: 'acmecloud.io', boost: 22, category: 'Security' },
    { email: 'vp-finance@northstarbank.com', name: 'Hannah Abbott', role: 'Key Client VP', domain: 'northstarbank.com', boost: 20, category: 'Finance' },
    { email: 'counsel@lexguard.legal', name: 'Priya Raman', role: 'External Counsel', domain: 'lexguard.legal', boost: 18, category: 'Legal' },
    { email: 'cto@veloxpay.com', name: 'Daniel Reyes', role: 'Strategic Partner', domain: 'veloxpay.com', boost: 18, category: 'Enterprise' }
  ];

  MP.CATEGORIES = [
    'Security & Incident',
    'Executive & VIP',
    'Legal & Compliance',
    'Finance & Billing',
    'Customer Support',
    'Sales & Growth',
    'Engineering',
    'Newsletter & Promo'
  ];

  MP.DEFAULT_WORKFLOWS = [
    {
      id: 'wf-sec-p0',
      name: 'Critical Security Escalation',
      description: 'Immediately escalate security incidents, breaches, or P0 threats to SecOps with PagerDuty alert and Jira ticket.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'category', operator: 'equals', value: 'Security & Incident' },
        { field: 'score', operator: 'gte', value: 70 }
      ],
      actions: [
        { type: 'assign', value: 'secops' },
        { type: 'tag', value: 'SECURITY-P0' },
        { type: 'ticket', value: 'JIRA-SEC' },
        { type: 'alert', value: '#secops-war-room' },
        { type: 'sla', value: '15m' }
      ],
      color: '#dc2626',
      runs: 0,
      lastRun: null
    },
    {
      id: 'wf-vip-fasttrack',
      name: 'Executive & VIP Fast-Track',
      description: 'Prioritize emails from VIP senders or board members, draft an executive response, and notify #exec-priority.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'isVip', operator: 'equals', value: true },
        { field: 'score', operator: 'gte', value: 60 }
      ],
      actions: [
        { type: 'assign', value: 'exec' },
        { type: 'tag', value: 'VIP-PRIORITY' },
        { type: 'alert', value: '#exec-priority' },
        { type: 'draft', value: 'executive' },
        { type: 'sla', value: '30m' }
      ],
      color: '#7c3aed',
      runs: 0,
      lastRun: null
    },
    {
      id: 'wf-legal-compliance',
      name: 'Legal & GDPR Review Gate',
      description: 'Route regulatory, GDPR, subpoena, or contract penalty emails directly to Legal Counsel with audit webhook.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'category', operator: 'equals', value: 'Legal & Compliance' }
      ],
      actions: [
        { type: 'assign', value: 'legal' },
        { type: 'tag', value: 'COMPLIANCE' },
        { type: 'ticket', value: 'LEGAL-REV' },
        { type: 'webhook', value: 'https://hooks.internal/legal-audit' },
        { type: 'sla', value: '2h' }
      ],
      color: '#d97706',
      runs: 0,
      lastRun: null
    },
    {
      id: 'wf-finance-high',
      name: 'High-Value Finance Guard',
      description: 'Flag invoices, wire transfers, or overdue payments over $10,000 for dual approval in Finance.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'category', operator: 'equals', value: 'Finance & Billing' },
        { field: 'maxAmount', operator: 'gte', value: 10000 }
      ],
      actions: [
        { type: 'assign', value: 'finance' },
        { type: 'tag', value: 'DUAL-APPROVAL' },
        { type: 'ticket', value: 'FIN-APPR' },
        { type: 'alert', value: '#finance-approvals' },
        { type: 'sla', value: '4h' }
      ],
      color: '#059669',
      runs: 0,
      lastRun: null
    },
    {
      id: 'wf-churn-risk',
      name: 'Angry Customer Churn Rescue',
      description: 'Detect frustrated or negative-sentiment customer escalations and route to Tier-2 Support with empathetic draft.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'category', operator: 'equals', value: 'Customer Support' },
        { field: 'sentimentLabel', operator: 'equals', value: 'Negative' }
      ],
      actions: [
        { type: 'assign', value: 'support' },
        { type: 'tag', value: 'CHURN-RISK' },
        { type: 'ticket', value: 'SUP-ESC' },
        { type: 'draft', value: 'empathetic' },
        { type: 'sla', value: '1h' }
      ],
      color: '#ea580c',
      runs: 0,
      lastRun: null
    },
    {
      id: 'wf-sales-hot',
      name: 'Hot Enterprise Deal Signal',
      description: 'Accelerate renewal, pricing, and enterprise expansion leads into Sales Slack channel with quick response draft.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'category', operator: 'equals', value: 'Sales & Growth' },
        { field: 'score', operator: 'gte', value: 45 }
      ],
      actions: [
        { type: 'assign', value: 'sales' },
        { type: 'tag', value: 'REVENUE-OPP' },
        { type: 'alert', value: '#enterprise-deals' },
        { type: 'draft', value: 'direct' },
        { type: 'sla', value: '2h' }
      ],
      color: '#0891b2',
      runs: 0,
      lastRun: null
    },
    {
      id: 'wf-noise-archive',
      name: 'Low-Priority Newsletter Triage',
      description: 'Quietly tag promotional digests and low-signal newsletters so focus stays on critical work.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'category', operator: 'equals', value: 'Newsletter & Promo' },
        { field: 'score', operator: 'lte', value: 28 }
      ],
      actions: [
        { type: 'tag', value: 'DIGEST' },
        { type: 'archive', value: 'low-focus' },
        { type: 'sla', value: '72h' }
      ],
      color: '#64748b',
      runs: 0,
      lastRun: null
    }
  ];

  MP.SEED_EMAILS = [
    {
      id: 'em-101',
      senderName: 'Rajiv Nair',
      senderEmail: 'ciso@acmecloud.io',
      subject: 'URGENT [P0]: Unauthorized API token spike on prod-eu-west — isolate immediately',
      body: `Team,\n\nOur SIEM detected an anomalous spike of 42,000 unauthorized requests using a rotated service token on prod-eu-west starting 14 minutes ago. Possible credential exposure linked to CVE-2026-4410 in the legacy webhook proxy.\n\nPlease revoke token id TOK-98412 immediately, rotate the production KMS key, and confirm blast radius within 30 minutes. Estimated exposure could affect $250,000 in enterprise SLA credits if not contained today.\n\nI have opened bridge channel #incident-4410. Need an initial status update by 4:30 PM UTC.\n\n— Rajiv Nair, CISO`,
      receivedAt: min(11),
      read: false,
      starred: true,
      status: 'open',
      hasAttachment: true,
      attachments: ['siem-anomaly-dump.csv', 'token-trace.log']
    },
    {
      id: 'em-102',
      senderName: 'Elena Vance',
      senderEmail: 'ceo@acmecloud.io',
      subject: 'Board Deck Final Metrics — Need updated ARR & churn chart before 6 PM',
      body: `Hi,\n\nThe board meeting starts tomorrow at 9 AM and Marcus wants the updated Q4 enterprise ARR forecast alongside our net retention numbers. Can you review the executive summary slide and send me the final PDF by EOD today?\n\nPlease make sure the $4.8M pipeline expansion from NorthStar is highlighted separately from renewals. Call me once it's uploaded so we can align for 10 minutes.\n\nThanks,\nElena`,
      receivedAt: min(29),
      read: false,
      starred: true,
      status: 'open',
      hasAttachment: true,
      attachments: ['Q4-Board-Deck-v6.pptx']
    },
    {
      id: 'em-103',
      senderName: 'Hannah Abbott',
      senderEmail: 'vp-finance@northstarbank.com',
      subject: 'OVERDUE Invoice #INV-88219 ($185,400) — Wire verification required today',
      body: `Hello Finance Team,\n\nWe are flagging that Invoice #INV-88219 for $185,400 under Master Agreement MSA-204 is now 12 days overdue. Our treasury desk has placed the pending settlement on hold pending bank account re-verification.\n\nPlease confirm your updated ACH routing confirmation and send a signed W-9 before 5:00 PM EST today to avoid automatic late penalty charges of 1.5% ($2,781) and temporary license suspension.\n\nRegards,\nHannah Abbott\nVP Finance, NorthStar Bank`,
      receivedAt: min(52),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['INV-88219-Notice.pdf']
    },
    {
      id: 'em-104',
      senderName: 'Priya Raman',
      senderEmail: 'counsel@lexguard.legal',
      subject: 'GDPR Data Subject Erasure Demand & Regulatory Deadline — Ref #LGL-772',
      body: `Dear Compliance Officer,\n\nWe have received a formal GDPR Article 17 erasure request paired with a supervisory inquiry from the EU DPA (Ref #LGL-772). Under statutory requirements, a written acknowledgment and audit log export must be submitted within 48 hours.\n\nPlease freeze automated backup pruning for tenant eu-corp-991, review the attached redline notice, and approve our draft legal response by tomorrow morning.\n\nFailure to comply may trigger statutory audit penalties. Let us schedule a legal sync immediately.\n\nSincerely,\nPriya Raman, External Counsel`,
      receivedAt: hr(1.6),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['DPA-Notice-LGL-772.pdf', 'Draft-Response.docx']
    },
    {
      id: 'em-105',
      senderName: 'Victoria Shaw',
      senderEmail: 'v.shaw@meridianhealth.org',
      subject: 'Unacceptable 3-hour outage — considering canceling our $92,000 renewal',
      body: `This is the third time this month your API gateway returned 502 errors during peak patient scheduling hours. Our clinic staff have been completely blocked for nearly 3 hours and no one has responded to ticket SUP-55210.\n\nThis is extremely frustrating and unacceptable for a mission-critical system. If we do not get a concrete root-cause analysis and service credit refund plan today, our leadership will escalate and cancel our $92,000 annual renewal next week.\n\nPlease respond urgently with a direct engineering contact.`,
      receivedAt: hr(2.1),
      read: false,
      starred: true,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-106',
      senderName: 'Daniel Reyes',
      senderEmail: 'cto@veloxpay.com',
      subject: 'Ready to sign 2,500-seat Enterprise Upgrade ($340k ARR) pending SSO clause',
      body: `Hi team,\n\nGreat news from our procurement committee — we are ready to approve the 2,500-seat Enterprise upgrade worth $340,000 ARR this week! Our legal team only needs one quick clarification on SAML SSO uptime guarantees and custom DPA terms.\n\nCan you send the final countersigned order form (Quote Q-9918) and confirm launch timeline for Q1 onboarding? We'd love to close this before Friday EOD.\n\nBest,\nDaniel Reyes, CTO @ VeloxPay`,
      receivedAt: hr(3.0),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['VeloxPay-OrderForm-Q9918.pdf']
    },
    {
      id: 'em-107',
      senderName: 'Noah Kim',
      senderEmail: 'noah.kim@acmecloud.io',
      subject: 'Deploy blocker: Checkout webhook latency spiked 4x after release v4.18',
      body: `Hey,\n\nAfter promoting release v4.18 to staging and canary (10% traffic), p99 latency on the Stripe checkout webhook worker jumped from 180ms to 790ms. Memory usage is climbing slowly on worker-pod-07.\n\nI recommend rolling back the connection pool change in PR #2184 before we expand rollout tonight. Can you review the flamegraph and approve the hotfix merge?\n\n— Noah`,
      receivedAt: hr(3.8),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['p99-flamegraph.png']
    },
    {
      id: 'em-108',
      senderName: 'Marcus Sterling',
      senderEmail: 'board-chair@horizonvc.com',
      subject: 'Intro: Series B co-investor meeting window next Tuesday',
      body: `Hello,\n\nI connected with the managing partner at Sequoia Summit who reviewed your Q3 traction memo and wants a 45-minute deep dive next Tuesday between 2–4 PM PT. They are particularly impressed with your enterprise retention curve.\n\nPlease confirm your availability today and send over the latest data-room access link.\n\nBest,\nMarcus`,
      receivedAt: hr(5.2),
      read: false,
      starred: true,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-109',
      senderName: 'Alex Rivera',
      senderEmail: 'billing@cloudvendor.net',
      subject: 'Monthly Cloud Infrastructure Invoice #CV-2026-12 ($14,820.50)',
      body: `Hi Accounts Payable,\n\nYour monthly cloud compute & storage invoice #CV-2026-12 for $14,820.50 is now ready. Auto-debit is scheduled for December 31, 2026. No immediate action is needed unless you want to switch cost centers or dispute any GPU burst line items.\n\nPlease review the itemized breakdown inside the portal.\n\nThanks,\nCloudVendor Billing`,
      receivedAt: hr(7.5),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['CV-2026-12.pdf']
    },
    {
      id: 'em-110',
      senderName: 'Grace Liu',
      senderEmail: 'grace.liu@brightretail.com',
      subject: 'Question on configuring SCIM group mapping for Okta',
      body: `Hello Support,\n\nWe are onboarding 40 new analysts next week and would like to know how to map Okta security groups to read-only workspace roles using SCIM. We followed the docs but custom attributes aren't syncing yet.\n\nNo urgent outage, just hoping to resolve this within the next couple of business days. Appreciate your help!\n\nBest regards,\nGrace`,
      receivedAt: hr(9.4),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-111',
      senderName: 'AWS Security Digest',
      senderEmail: 'newsletter@aws-updates.example.com',
      subject: 'Weekly Cloud Builders Digest: 7 tips to optimize container cold starts',
      body: `Welcome to this week's Cloud Builders Digest!\n\nIn this issue: tuning Lambda SnapStart, benchmarking ARM64 Graviton savings, and upcoming virtual webinars on serverless observability. Unsubscribe anytime or manage your email preferences in your profile settings.\n\nHappy building,\nThe Editorial Team`,
      receivedAt: hr(12.2),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-112',
      senderName: 'Omar Farooq',
      senderEmail: 'omar@designloop.co',
      subject: 'Re: Pricing inquiry for 150 team seats & annual discount options',
      body: `Hi there,\n\nThanks for the great product demo yesterday! Our product ops team liked the automated routing rules. Could you send over a quote comparing annual vs quarterly billing for 150 seats including API access?\n\nWe are evaluating two vendors and plan to decide next Friday. Looking forward to your proposal.\n\nBest,\nOmar`,
      receivedAt: hr(15.0),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-113',
      senderName: 'Claire Bennett',
      senderEmail: 'claire.bennett@acmecloud.io',
      subject: 'Q1 Engineering Hackathon themes & team registration open',
      body: `Hey everyone,\n\nRegistration is officially open for our Q1 Internal Hackathon! Themes this year include AI workflow assistants, latency engineering, and accessibility polish. Please submit your team name in the Notion sheet before January 10.\n\nSnacks and hoodies are guaranteed!\n\nCheers,\nClaire`,
      receivedAt: hr(19.3),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-114',
      senderName: 'SaaS Weekly Offers',
      senderEmail: 'promo@growthdeals.example.com',
      subject: 'FLASH SALE: 40% off productivity bundles — limited holiday offer!',
      body: `Hi friend,\n\nDon't miss our biggest end-of-year discount! Save 40% on all annual webinar passes, marketing templates, and lead-gen packs before midnight. Click below to claim your promo code.\n\nTo stop receiving promotional emails, click unsubscribe here.`,
      receivedAt: hr(24.0),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-115',
      senderName: 'Samira Haddad',
      senderEmail: 'shaddad@globalfreight.io',
      subject: 'SLA Breach Inquiry — Webhook retries dropped 18 shipment events',
      body: `Hi team,\n\nOur ops audit flagged that 18 shipment confirmation webhooks failed permanently between 02:00–04:15 UTC with 500 errors and were never replayed. This caused delayed customs notifications for two enterprise shippers.\n\nPlease replay the failed event queue, confirm why dead-letter alerting didn't fire, and share a corrective action memo by tomorrow.\n\nThanks,\nSamira`,
      receivedAt: hr(27.5),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['missed-events-ids.csv']
    },
    {
      id: 'em-116',
      senderName: 'Kiran Deshmukh',
      senderEmail: 'kiran@acmecloud.io',
      subject: 'Automated CI Alert: Nightly regression suite green (99.4% pass rate)',
      body: `Build #8841 completed successfully on main.\n\nPassed: 1,412 tests\nSkipped: 8 tests\nFailed: 0 tests\nDuration: 6m 42s\n\nNo action required. View full artifact report inside GitHub Actions.`,
      receivedAt: hr(31.0),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    }
  ];

  // Live incoming pool for "Live Ingest" stream simulation
  MP.STREAM_POOL = [
    {
      senderName: 'SecAlert Bot',
      senderEmail: 'ciso@acmecloud.io',
      subject: 'CRITICAL: Phishing payload targeting SSO admin accounts reported',
      body: `Immediate alert: 3 finance admins received a spoofed MFA reset email mimicking Okta SSO. Please lock suspect sessions, block domain acme-verify-login.xyz at the WAF, and brief SecOps within 20 minutes. Potential credential compromise if clicked.`
    },
    {
      senderName: 'Nadia Kowalski',
      senderEmail: 'nadia@fintechcore.com',
      subject: 'Urgent Contract Amendment — Need redline review before 4 PM close',
      body: `Hi Legal, our board meets in 3 hours to ratify the $220,000 licensing addendum. Could you review the indemnity cap clause in section 7.2 and confirm sign-off ASAP so we don't miss the year-end deadline?`
    },
    {
      senderName: 'Trevor Walsh',
      senderEmail: 'twalsh@metrologistics.net',
      subject: 'Frustrated: Dashboard export broken for 2nd day in a row',
      body: `This is getting really frustrating. Every time our ops team exports the billing CSV over 5,000 rows, the page crashes with a timeout. Ticket #SUP-7712 has had zero updates. Please fix or refund this month's add-on.`
    },
    {
      senderName: 'DevOps Weekly',
      senderEmail: 'digest@devopsnews.example.com',
      subject: 'Top 10 Kubernetes YAML tricks you should know in 2027',
      body: `Read our curated weekly newsletter featuring community blogs, podcast links, and conference discount codes. Unsubscribe anytime from your account preferences.`
    },
    {
      senderName: 'Maya Chen',
      senderEmail: 'maya@orbitanalytics.ai',
      subject: 'Expansion Opportunity: Adding 600 EMEA seats next quarter ($128k)',
      body: `Hello! Our EMEA VP loved the Q4 pilot results and wants to expand from 120 seats to 720 seats ($128,000 additional ARR). Please send pricing tiers and enterprise SSO checklist so we can schedule a call tomorrow.`
    }
  ];

  // Presets for the Interactive "Analyze & Simulate" Lab
  MP.ANALYZE_PRESETS = [
    {
      id: 'preset-ransomware',
      label: 'Security Breach P0',
      badge: 'P0 Critical',
      color: '#dc2626',
      senderName: 'Rajiv Nair',
      senderEmail: 'ciso@acmecloud.io',
      subject: 'URGENT P0: Suspected ransomware lateral movement on db-replica-03',
      body: 'Our EDR raised a critical alert for suspicious encrypted writes on db-replica-03. Isolate host immediately, revoke SSH bastion keys, and notify SecOps war room within 15 minutes. Potential breach exposure exceeds $500,000 in SLA penalties if unresolved today.'
    },
    {
      id: 'preset-deal',
      label: 'Enterprise Renewal',
      badge: 'High Value',
      color: '#0891b2',
      senderName: 'Daniel Reyes',
      senderEmail: 'cto@veloxpay.com',
      subject: 'Approval ready for $420,000 annual enterprise contract — need quote today',
      body: 'Procurement approved our 3,000-seat enterprise expansion ($420,000 ARR). Please send the countersigned order form and DPA addendum by EOD today so we can wire payment before Friday deadline.'
    },
    {
      id: 'preset-angry',
      label: 'Angry Churn Risk',
      badge: 'Negative',
      color: '#ea580c',
      senderName: 'Sarah Jenkins',
      senderEmail: 'sjenkins@apexretail.com',
      subject: 'Outage ruined our flash sale — demanding full refund & cancellation',
      body: 'Completely unacceptable! Your API went down for 4 hours during peak traffic and cost us $48,000 in lost orders. We are canceling our subscription immediately unless an executive contacts us with a refund resolution today. Ticket #SUP-90412.'
    },
    {
      id: 'preset-legal',
      label: 'GDPR Deadline',
      badge: 'Compliance',
      color: '#d97706',
      senderName: 'Priya Raman',
      senderEmail: 'counsel@lexguard.legal',
      subject: 'Formal regulatory compliance subpoena — response mandatory in 48 hours',
      body: 'We received a statutory GDPR inquiry ref #LGL-901 requiring full preservation of tenant audit logs and counsel sign-off within 48 hours. Please review attached notice and schedule legal alignment immediately to avoid regulatory penalties.'
    },
    {
      id: 'preset-promo',
      label: 'Promo Newsletter',
      badge: 'Low Noise',
      color: '#64748b',
      senderName: 'Marketing Weekly',
      senderEmail: 'promo@newsletters.example.com',
      subject: 'Limited Offer: 50% off webinars & holiday templates digest',
      body: 'Check out our weekly roundup of productivity tips, free ebooks, and 50% off flash sale bundles. Click unsubscribe anytime to stop receiving promotional messages.'
    }
  ];
})(window.MailPulse);

/* ==========================================================================
   Email Intelligence — Exact 8 Departments, Workflows, Presets & Sample Emails
   ========================================================================== */
window.MailPulse = window.MailPulse || {};

(function (MP) {
  const now = Date.now();
  const min = (m) => new Date(now - m * 60 * 1000).toISOString();
  const hr = (h) => new Date(now - h * 60 * 60 * 1000).toISOString();

  // Exact 8 departments / categories matching the user's specification
  MP.CATEGORIES = [
    'Billing & Invoices',
    'Technical Support & Incidents',
    'Security & Compliance',
    'Sales & Procurement',
    'HR & Onboarding',
    'Legal & Contracts',
    'Account & Access Management',
    'Executive & Escalations'
  ];

  MP.TEAM_MEMBERS = [
    { id: 'billing', name: 'Billing & Invoices', department: 'Billing & Invoices', lead: 'Clara Brooks', avatar: 'BI', color: '#059669', queue: 'Billing & Invoices', email: 'billing@mailpulse.ai' },
    { id: 'tech', name: 'Technical Support & Incidents', department: 'Technical Support & Incidents', lead: 'Noah Kim', avatar: 'TS', color: '#2563eb', queue: 'Technical Support & Incidents', email: 'techsupport@mailpulse.ai' },
    { id: 'security', name: 'Security & Compliance', department: 'Security & Compliance', lead: 'Maya Lin', avatar: 'SC', color: '#dc2626', queue: 'Security & Compliance', email: 'security@mailpulse.ai' },
    { id: 'sales', name: 'Sales & Procurement', department: 'Sales & Procurement', lead: 'Liam Chen', avatar: 'SP', color: '#0891b2', queue: 'Sales & Procurement', email: 'sales@mailpulse.ai' },
    { id: 'hr', name: 'HR & Onboarding', department: 'HR & Onboarding', lead: 'Ananya Rao', avatar: 'HR', color: '#db2777', queue: 'HR & Onboarding', email: 'hr@mailpulse.ai' },
    { id: 'legal', name: 'Legal & Contracts', department: 'Legal & Contracts', lead: 'David Ortiz', avatar: 'LC', color: '#d97706', queue: 'Legal & Contracts', email: 'legal@mailpulse.ai' },
    { id: 'access', name: 'Account & Access Management', department: 'Account & Access Management', lead: 'Sofia Patel', avatar: 'AA', color: '#4f46e5', queue: 'Account & Access Management', email: 'access@mailpulse.ai' },
    { id: 'exec', name: 'Executive & Escalations', department: 'Executive & Escalations', lead: 'Arjun Mehta', avatar: 'EE', color: '#7c3aed', queue: 'Executive & Escalations', email: 'executive@mailpulse.ai' }
  ];

  MP.DEFAULT_VIPS = [
    { email: 'ceo@acmecloud.io', name: 'Elena Vance', role: 'CEO', domain: 'acmecloud.io', boost: 24, category: 'Executive & Escalations' },
    { email: 'board-chair@horizonvc.com', name: 'Marcus Sterling', role: 'Board Chair', domain: 'horizonvc.com', boost: 25, category: 'Executive & Escalations' },
    { email: 'ciso@acmecloud.io', name: 'Rajiv Nair', role: 'CISO', domain: 'acmecloud.io', boost: 22, category: 'Security & Compliance' },
    { email: 'vp-finance@northstarbank.com', name: 'Hannah Abbott', role: 'Key Client VP', domain: 'northstarbank.com', boost: 20, category: 'Billing & Invoices' },
    { email: 'counsel@lexguard.legal', name: 'Priya Raman', role: 'External Counsel', domain: 'lexguard.legal', boost: 18, category: 'Legal & Contracts' },
    { email: 'cto@veloxpay.com', name: 'Daniel Reyes', role: 'Strategic Partner', domain: 'veloxpay.com', boost: 18, category: 'Sales & Procurement' }
  ];

  MP.DEFAULT_WORKFLOWS = [
    {
      id: 'wf-security-compliance',
      name: 'Security & Compliance Escalation',
      description: 'Route threats, breaches, unauthorized tokens, and GDPR/audit alerts to Security & Compliance with ticket and war-room alert.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'category', operator: 'equals', value: 'Security & Compliance' }
      ],
      actions: [
        { type: 'assign', value: 'security' },
        { type: 'tag', value: 'SECURITY' },
        { type: 'ticket', value: 'SEC-INC' },
        { type: 'alert', value: '#security-war-room' },
        { type: 'sla', value: '15m' }
      ],
      color: '#dc2626',
      runs: 0,
      lastRun: null
    },
    {
      id: 'wf-exec-escalations',
      name: 'Executive & Escalations Fast-Track',
      description: 'Prioritize executive requests, board items, and urgent customer escalations with draft reply and #exec-escalations alert.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'category', operator: 'equals', value: 'Executive & Escalations' }
      ],
      actions: [
        { type: 'assign', value: 'exec' },
        { type: 'tag', value: 'ESCALATION' },
        { type: 'alert', value: '#exec-escalations' },
        { type: 'draft', value: 'executive' },
        { type: 'sla', value: '30m' }
      ],
      color: '#7c3aed',
      runs: 0,
      lastRun: null
    },
    {
      id: 'wf-billing-invoices',
      name: 'Billing & Invoices Routing',
      description: 'Assign invoice discrepancies, overdue payments, ACH wires, and refunds to Billing & Invoices with audit logging.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'category', operator: 'equals', value: 'Billing & Invoices' }
      ],
      actions: [
        { type: 'assign', value: 'billing' },
        { type: 'tag', value: 'BILLING' },
        { type: 'ticket', value: 'INV-OPS' },
        { type: 'alert', value: '#billing-approvals' },
        { type: 'sla', value: '2h' }
      ],
      color: '#059669',
      runs: 0,
      lastRun: null
    },
    {
      id: 'wf-tech-incidents',
      name: 'Technical Support & Incidents Guard',
      description: 'Assign 502 outages, API errors, latency spikes, bugs, and crash reports to Technical Support & Incidents.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'category', operator: 'equals', value: 'Technical Support & Incidents' }
      ],
      actions: [
        { type: 'assign', value: 'tech' },
        { type: 'tag', value: 'TECH-INC' },
        { type: 'ticket', value: 'SUP-INC' },
        { type: 'alert', value: '#tech-oncall' },
        { type: 'sla', value: '1h' }
      ],
      color: '#2563eb',
      runs: 0,
      lastRun: null
    },
    {
      id: 'wf-legal-contracts',
      name: 'Legal & Contracts Review Gate',
      description: 'Route NDAs, MSAs, contract redlines, lawsuits, and legal notices to Legal & Contracts with compliance webhook.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'category', operator: 'equals', value: 'Legal & Contracts' }
      ],
      actions: [
        { type: 'assign', value: 'legal' },
        { type: 'tag', value: 'LEGAL-REV' },
        { type: 'ticket', value: 'LGL-DOC' },
        { type: 'webhook', value: 'https://hooks.internal/legal-audit' },
        { type: 'sla', value: '4h' }
      ],
      color: '#d97706',
      runs: 0,
      lastRun: null
    },
    {
      id: 'wf-sales-procurement',
      name: 'Sales & Procurement Pipeline',
      description: 'Route enterprise quotes, seat upgrades, RFPs, renewals, and vendor procurement emails to Sales & Procurement.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'category', operator: 'equals', value: 'Sales & Procurement' }
      ],
      actions: [
        { type: 'assign', value: 'sales' },
        { type: 'tag', value: 'REVENUE-OPP' },
        { type: 'alert', value: '#sales-deals' },
        { type: 'draft', value: 'direct' },
        { type: 'sla', value: '2h' }
      ],
      color: '#0891b2',
      runs: 0,
      lastRun: null
    },
    {
      id: 'wf-hr-onboarding',
      name: 'HR & Onboarding Desk',
      description: 'Assign new-hire onboarding, offer letters, payroll, leave requests, and benefits inquiries to HR & Onboarding.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'category', operator: 'equals', value: 'HR & Onboarding' }
      ],
      actions: [
        { type: 'assign', value: 'hr' },
        { type: 'tag', value: 'HR-OPS' },
        { type: 'ticket', value: 'HR-REQ' },
        { type: 'sla', value: '8h' }
      ],
      color: '#db2777',
      runs: 0,
      lastRun: null
    },
    {
      id: 'wf-account-access',
      name: 'Account & Access Management Queue',
      description: 'Assign SSO/Okta/SCIM setup, password resets, locked accounts, MFA issues, and role grants to Account & Access Management.',
      enabled: true,
      matchMode: 'ALL',
      conditions: [
        { field: 'category', operator: 'equals', value: 'Account & Access Management' }
      ],
      actions: [
        { type: 'assign', value: 'access' },
        { type: 'tag', value: 'IAM-ACCESS' },
        { type: 'ticket', value: 'IAM-REQ' },
        { type: 'sla', value: '2h' }
      ],
      color: '#4f46e5',
      runs: 0,
      lastRun: null
    }
  ];

  // 16 rich sample emails covering ALL 8 exact departments (2 per department!)
  MP.SEED_EMAILS = [
    {
      id: 'em-101',
      senderName: 'Rajiv Nair',
      senderEmail: 'ciso@acmecloud.io',
      subject: 'URGENT [P0]: Unauthorized API token spike & suspected security breach',
      body: `Team,\n\nOur SIEM detected an anomalous spike of 42,000 unauthorized requests linked to CVE-2026-4410 in the legacy webhook proxy. Possible credential exposure and data compliance violation.\n\nPlease revoke token TOK-98412 immediately, rotate the KMS key, and submit a security incident update within 30 minutes. Exposure could exceed $250,000 in SLA credits today.\n\n— Rajiv Nair, CISO`,
      receivedAt: min(11),
      read: false,
      starred: true,
      status: 'open',
      hasAttachment: true,
      attachments: ['siem-anomaly-dump.csv']
    },
    {
      id: 'em-102',
      senderName: 'Victoria Shaw',
      senderEmail: 'v.shaw@meridianhealth.org',
      subject: 'CRITICAL 502 errors & API outage — ticket #SUP-55210 blocked',
      body: `This is the third time this month your API gateway returned 502 errors and server timeouts during peak hours. Our clinic staff have been blocked for nearly 3 hours with no update on ticket SUP-55210.\n\nThis is unacceptable and frustrating. Please provide an immediate root-cause analysis and hotfix today.`,
      receivedAt: min(24),
      read: false,
      starred: true,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-103',
      senderName: 'Hannah Abbott',
      senderEmail: 'vp-finance@northstarbank.com',
      subject: 'OVERDUE Invoice discrepancy #INV-88219 ($185,400) — payment hold',
      body: `Hello Billing Team,\n\nInvoice #INV-88219 for $185,400 is now 12 days overdue with a billing discrepancy on line item 4. Please verify ACH wire details and send a corrected invoice & W-9 before 5:00 PM today to avoid a 1.5% late penalty ($2,781).\n\nRegards,\nHannah Abbott, VP Finance`,
      receivedAt: min(45),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['INV-88219-Discrepancy.pdf']
    },
    {
      id: 'em-104',
      senderName: 'Elena Vance',
      senderEmail: 'ceo@acmecloud.io',
      subject: 'Executive Escalation: Board deck final ARR & retention metrics by 6 PM',
      body: `Hi,\n\nThe board meeting starts tomorrow at 9 AM and the investors want an executive escalation summary with Q4 ARR forecast and net retention charts. Please send the final PDF by EOD today and schedule a 10-minute call.\n\nThanks,\nElena`,
      receivedAt: hr(1.2),
      read: false,
      starred: true,
      status: 'open',
      hasAttachment: true,
      attachments: ['Q4-Board-Deck-v6.pptx']
    },
    {
      id: 'em-105',
      senderName: 'Priya Raman',
      senderEmail: 'counsel@lexguard.legal',
      subject: 'Contract Redline & Mutual NDA review required — Ref #LGL-772',
      body: `Dear Legal Team,\n\nAttached is the revised Master Service Agreement (MSA-204) and mutual NDA from our vendor's attorney. Please review the indemnity cap and liability termination clauses and return redlines within 48 hours.\n\nSincerely,\nPriya Raman, External Counsel`,
      receivedAt: hr(1.8),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['MSA-204-Redline.docx', 'Mutual-NDA.pdf']
    },
    {
      id: 'em-106',
      senderName: 'Daniel Reyes',
      senderEmail: 'cto@veloxpay.com',
      subject: 'Ready to sign 2,500-seat Enterprise Upgrade quote ($340k ARR)',
      body: `Hi Sales & Procurement,\n\nGreat news from our procurement committee — we are ready to purchase the 2,500-seat annual upgrade worth $340,000 ARR this week! Please send the final countersigned order form (Quote Q-9918) before Friday EOD.\n\nBest,\nDaniel Reyes, CTO`,
      receivedAt: hr(2.5),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['VeloxPay-Quote-Q9918.pdf']
    },
    {
      id: 'em-107',
      senderName: 'Grace Liu',
      senderEmail: 'grace.liu@brightretail.com',
      subject: 'Account locked & Okta SCIM SSO role mapping not syncing',
      body: `Hello Access Team,\n\nThree new analysts cannot login because their accounts are locked after password reset, and our Okta SCIM SSO group mapping is failing to assign read-only roles and MFA permissions.\n\nPlease unlock those accounts and grant workspace admin access before tomorrow morning.\n\nBest,\nGrace`,
      receivedAt: hr(3.4),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-108',
      senderName: 'Rohan Kulkarni',
      senderEmail: 'rohan.k@acmecloud.io',
      subject: 'New Hire Onboarding: Laptop, payroll bank form & offer letter for Monday',
      body: `Hi HR Team,\n\nI am starting as a Senior Engineer next Monday. Could you confirm my onboarding schedule, employee benefits enrollment, payroll tax form submission, and background check completion before Friday?\n\nThanks,\nRohan`,
      receivedAt: hr(4.1),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['Signed-Offer-Letter.pdf']
    },
    {
      id: 'em-109',
      senderName: 'Alex Rivera',
      senderEmail: 'billing@cloudvendor.net',
      subject: 'Monthly billing invoice #CV-2026-12 ($14,820.50) & receipt ready',
      body: `Hi Accounts Payable,\n\nYour monthly cloud invoice #CV-2026-12 for $14,820.50 is ready. Auto-debit is scheduled for December 31, 2026. Let us know if you need a duplicate receipt or billing address update.\n\nThanks,\nCloudVendor Billing`,
      receivedAt: hr(5.6),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['CV-2026-12.pdf']
    },
    {
      id: 'em-110',
      senderName: 'Noah Kim',
      senderEmail: 'noah.kim@acmecloud.io',
      subject: 'Technical bug: Checkout webhook latency spiked 4x after release v4.18',
      body: `Hey Engineering,\n\nAfter promoting release v4.18 to canary, p99 latency on the webhook worker spiked from 180ms to 790ms with memory leak crashes on worker-pod-07. Recommend rollback of PR #2184 tonight.\n\n— Noah`,
      receivedAt: hr(6.8),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['p99-flamegraph.png']
    },
    {
      id: 'em-111',
      senderName: 'Sarah Morales',
      senderEmail: 'smorales@fintechcore.com',
      subject: 'SOC 2 compliance audit evidence & GDPR retention policy request',
      body: `Hello Security & Compliance,\n\nWe are completing our annual vendor security review and need your latest SOC 2 Type II report, penetration test summary, and GDPR data processing compliance attestation by next week.\n\nBest,\nSarah Morales`,
      receivedAt: hr(8.2),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-112',
      senderName: 'Omar Farooq',
      senderEmail: 'omar@designloop.co',
      subject: 'Pricing proposal & procurement RFP for 150 team seats',
      body: `Hi Sales,\n\nThanks for the great product demo! Please send a pricing proposal comparing annual vs quarterly billing and volume discounts for 150 seats. Our procurement team decides next Friday.\n\nBest,\nOmar`,
      receivedAt: hr(10.5),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-113',
      senderName: 'Kavya Nair',
      senderEmail: 'kavya.nair@acmecloud.io',
      subject: 'HR Leave Request: Parental leave policy & payroll adjustment dates',
      body: `Hello HR,\n\nI would like to submit my upcoming parental leave request starting January 18. Can you share the HR leave policy form, PTO balance calculation, and confirm how salary payroll adjustments work during leave?\n\nWarm regards,\nKavya`,
      receivedAt: hr(13.0),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-114',
      senderName: 'David Park',
      senderEmail: 'dpark@globalfreight.io',
      subject: 'Legal notice: Vendor contract renewal addendum & SLA penalty clause',
      body: `Dear Legal Counsel,\n\nPlease review our attached contract renewal addendum before Friday. Our legal team amended section 9 covering breach liability, arbitration jurisdiction, and termination notice periods.\n\nRegards,\nDavid Park`,
      receivedAt: hr(16.2),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['Renewal-Addendum-v2.pdf']
    },
    {
      id: 'em-115',
      senderName: 'Tanya Verma',
      senderEmail: 'tanya.v@acmecloud.io',
      subject: 'Need MFA reset & temporary admin role permission for staging portal',
      body: `Hi IT Access Team,\n\nI got a new phone and lost my authenticator app for MFA login. Please reset my two-factor authentication and temporarily grant staging admin role permissions so I can review user access logs.\n\nThanks,\nTanya`,
      receivedAt: hr(19.5),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-116',
      senderName: 'Marcus Sterling',
      senderEmail: 'board-chair@horizonvc.com',
      subject: 'Urgent Executive Escalation: Investor meeting & Series B data room',
      body: `Hello,\n\nThe managing partner at Sequoia Summit wants an executive deep dive next Tuesday at 2 PM PT. Please escalate the final data-room access link and Q4 leadership briefing memo today.\n\nBest,\nMarcus`,
      receivedAt: hr(22.0),
      read: false,
      starred: true,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-117',
      senderName: 'Vikram Menon',
      senderEmail: 'vikram@skylinelogistics.co',
      subject: 'Duplicate payment charged on Invoice #INV-2026-612 ($6,450) — refund needed',
      body: `Hi Billing & Invoices,\n\nOur corporate credit card was charged twice for invoice #INV-2026-612 ($6,450 each) on December 20. Please process a refund for the duplicate transaction and email an updated billing receipt by tomorrow.\n\nThanks,\nVikram Menon`,
      receivedAt: hr(24.5),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['card-statement-INV-612.pdf']
    },
    {
      id: 'em-118',
      senderName: 'Emily Foster',
      senderEmail: 'efoster@bluewave.io',
      subject: 'Request for W-9 tax form and ACH bank settlement confirmation',
      body: `Hello Accounts Payable,\n\nBefore releasing our Q1 invoice payment of $32,000, our treasury team requires your signed W-9 form and updated ACH bank routing confirmation. No overdue penalty yet — please share within this week.\n\nBest,\nEmily Foster`,
      receivedAt: hr(26.0),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-119',
      senderName: 'Arjun Kapoor',
      senderEmail: 'arjun.k@novahealth.com',
      subject: 'URGENT: Dashboard CSV export crashes with 500 error timeout',
      body: `Hi Technical Support,\n\nEvery time our ops team exports more than 5,000 rows from the analytics API, the server crashes with a 500 timeout error. Ticket #SUP-7712 has been blocked since morning — please inspect the database query and deploy a bug fix ASAP.\n\nRegards,\nArjun`,
      receivedAt: hr(27.5),
      read: false,
      starred: true,
      status: 'open',
      hasAttachment: true,
      attachments: ['export-error-trace.log']
    },
    {
      id: 'em-120',
      senderName: 'Liam Torres',
      senderEmail: 'ltorres@acmecloud.io',
      subject: 'Webhook retry queue dropped 18 events — debug log attached',
      body: `Hey Team,\n\nDuring last night’s deploy of release v4.19, 18 outbound webhook events failed with latency timeouts and were never replayed. Please check worker-pod-03 debug logs and schedule a hotfix replay tonight.\n\n— Liam`,
      receivedAt: hr(29.0),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['webhook-deadletter.csv']
    },
    {
      id: 'em-121',
      senderName: 'SecOps Monitor',
      senderEmail: 'alerts@acmecloud.io',
      subject: 'CRITICAL: Phishing campaign targeting admin credentials — block domain',
      body: `Immediate security alert: 5 employees received a spoofed phishing email mimicking our SSO portal to harvest credentials. Please block the domain at WAF, rotate affected tokens, and run a security incident audit within 20 minutes.\n\nSeverity: P0 Breach Risk`,
      receivedAt: hr(30.5),
      read: false,
      starred: true,
      status: 'open',
      hasAttachment: true,
      attachments: ['phishing-headers.txt']
    },
    {
      id: 'em-122',
      senderName: 'Nadia Kowalski',
      senderEmail: 'nadia@europay.eu',
      subject: 'Annual ISO 27001 & penetration test compliance questionnaire',
      body: `Hello Security & Compliance,\n\nWe are completing our annual vendor audit and require your latest ISO 27001 certificate, encryption policy summary, and 2026 penetration test attestation report by next Friday.\n\nKind regards,\nNadia Kowalski`,
      receivedAt: hr(32.0),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['ISO27001-Questionnaire.xlsx']
    },
    {
      id: 'em-123',
      senderName: 'Maya Chen',
      senderEmail: 'maya@orbitanalytics.ai',
      subject: 'Expansion Deal: Adding 600 EMEA seats next quarter ($128k ARR)',
      body: `Hello Sales Team,\n\nOur EMEA VP loved the Q4 demo and wants to upgrade from 120 to 720 seats ($128,000 additional annual ARR). Please send pricing tiers, volume discount options, and an enterprise quote before Friday EOD.\n\nBest,\nMaya Chen`,
      receivedAt: hr(34.0),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-124',
      senderName: 'Jason Reed',
      senderEmail: 'jreed@peakcommerce.com',
      subject: 'Procurement vendor demo request & annual subscription renewal',
      body: `Hi Sales & Procurement,\n\nWe are reviewing our annual software renewal for 300 seats and evaluating two vendors. Could you share a customized sales proposal and arrange a product demo next week?\n\nThanks,\nJason Reed`,
      receivedAt: hr(36.0),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-125',
      senderName: 'Sneha Reddy',
      senderEmail: 'sneha.reddy@acmecloud.io',
      subject: 'New hire laptop setup, orientation & health benefits enrollment',
      body: `Hi HR & Onboarding,\n\nFour new campus hires join on January 5. Please confirm their onboarding orientation calendar, background check clearance, payroll direct deposit setup, and health benefits enrollment forms.\n\nThanks,\nSneha`,
      receivedAt: hr(38.0),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['Jan5-New-Hires.csv']
    },
    {
      id: 'em-126',
      senderName: 'Carlos Mendez',
      senderEmail: 'cmendez@acmecloud.io',
      subject: 'HR Inquiry: Annual appraisal dates & PTO leave carryover policy',
      body: `Hello Human Resources,\n\nCould you clarify how many unused PTO leave days carry over to 2027 and confirm the employee appraisal schedule and salary revision timeline?\n\nBest regards,\nCarlos`,
      receivedAt: hr(40.0),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-127',
      senderName: 'Rachel Green',
      senderEmail: 'rgreen@apexlegal.com',
      subject: 'URGENT Legal Contract Amendment — indemnity cap clause review today',
      body: `Dear Legal Counsel,\n\nOur board meets in 4 hours to approve the $220,000 licensing contract addendum. Please review our attorney’s redlines on the indemnity liability clause and countersign before 5 PM today.\n\nRegards,\nRachel Green`,
      receivedAt: hr(42.0),
      read: false,
      starred: true,
      status: 'open',
      hasAttachment: true,
      attachments: ['Amendment-Section7.docx']
    },
    {
      id: 'em-128',
      senderName: 'Sanjay Rao',
      senderEmail: 'srao@finbridge.co',
      subject: 'Trademark licensing agreement & mutual NDA signature request',
      body: `Hi Legal & Contracts,\n\nBefore kicking off our joint marketing campaign, please have your legal team review and sign the attached mutual NDA and trademark licensing agreement.\n\nBest,\nSanjay Rao`,
      receivedAt: hr(44.0),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['Mutual-NDA-FinBridge.pdf']
    },
    {
      id: 'em-129',
      senderName: 'Kevin Wu',
      senderEmail: 'kwu@metroretail.net',
      subject: 'URGENT: Admin account locked out — password & 2FA reset needed ASAP',
      body: `Hello Account & Access Team,\n\nOur lead admin cannot login because their account is locked after a failed password reset and two-factor authenticator code failure. Please unlock the account and restore SSO admin access immediately.\n\nThanks,\nKevin Wu`,
      receivedAt: hr(46.0),
      read: false,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-130',
      senderName: 'Priya Nair',
      senderEmail: 'pnair@acmecloud.io',
      subject: 'Access request: Grant read-only role permissions & deactivate ex-intern',
      body: `Hi Access Management,\n\nPlease grant read-only SAML role permissions for two new analysts joining the finance dashboard and deactivate user access for intern Rahul who completed his term yesterday.\n\nRegards,\nPriya`,
      receivedAt: hr(48.0),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-131',
      senderName: 'Elena Vance',
      senderEmail: 'ceo@acmecloud.io',
      subject: 'Executive Escalation: Key enterprise churn risk — brief leadership today',
      body: `Team,\n\nOur top customer CFO just emailed me directly threatening to escalate their renewal to the board after repeated delays. Need leadership alignment and an executive response plan before 4 PM today.\n\n— Elena`,
      receivedAt: hr(50.0),
      read: false,
      starred: true,
      status: 'open',
      hasAttachment: false,
      attachments: []
    },
    {
      id: 'em-132',
      senderName: 'Sophia Laurent',
      senderEmail: 'slaurent@globalventures.com',
      subject: 'Quarterly review briefing & investor press release approval',
      body: `Hello Executive Office,\n\nCould leadership review the attached Q4 investor quarterly review memo and approve the acquisition partnership press release draft before next Tuesday?\n\nBest regards,\nSophia Laurent`,
      receivedAt: hr(52.0),
      read: true,
      starred: false,
      status: 'open',
      hasAttachment: true,
      attachments: ['Q4-Press-Release-Draft.docx']
    }
  ];

  // Live incoming pool for "Live Ingest" stream simulation
  MP.STREAM_POOL = [
    {
      senderName: 'SecAlert Bot',
      senderEmail: 'ciso@acmecloud.io',
      subject: 'CRITICAL: Phishing payload & SOC 2 security incident alert',
      body: 'Immediate security alert: 3 admins received a spoofed phishing link. Lock suspect tokens, update firewall rules, and brief Security & Compliance within 20 minutes.'
    },
    {
      senderName: 'Meera Patel',
      senderEmail: 'meera@fintechcore.com',
      subject: 'Duplicate billing charge on Invoice #INV-2026-884 ($2,400)',
      body: 'Our credit card was double charged $2,400 on invoice INV-2026-884. Please issue a refund and send a corrected billing receipt ASAP.'
    },
    {
      senderName: 'Aarav Singh',
      senderEmail: 'aarav@acmecloud.io',
      subject: 'New employee onboarding checklist & payroll tax setup',
      body: 'Hi HR & Onboarding team, I start next Monday — please send my benefits guide, payroll direct-deposit form, and orientation calendar.'
    },
    {
      senderName: 'Elena Vance',
      senderEmail: 'dpark@veloxpay.com',
      subject: 'Locked out of SSO login — need password & MFA reset',
      body: 'Hello, my user account is locked after too many failed attempts and MFA is not sending codes. Please unlock my account and grant workspace access.'
    }
  ];

  // 1-click presets covering ALL 8 exact departments
  MP.ANALYZE_PRESETS = [
    {
      id: 'preset-billing',
      label: 'Billing & Invoices',
      badge: 'Billing',
      color: '#059669',
      senderName: 'Hannah Abbott',
      senderEmail: 'vp-finance@northstarbank.com',
      subject: 'URGENT: Invoice discrepancy #INV-2026-456 — double charged $4,850',
      body: 'Our accounting team noticed an invoice discrepancy on #INV-2026-456. We were charged twice totaling $4,850. Please refund the duplicate payment and send an updated invoice receipt before EOD today.'
    },
    {
      id: 'preset-tech',
      label: 'Tech Support & Incidents',
      badge: 'P0 Outage',
      color: '#2563eb',
      senderName: 'Victoria Shaw',
      senderEmail: 'v.shaw@meridianhealth.org',
      subject: 'CRITICAL 502 errors & API outage — users completely blocked',
      body: 'Production API gateway is returning 502 errors and server timeout crashes for all users. Ticket #SUP-55412 is urgent — please deploy a hotfix immediately.'
    },
    {
      id: 'preset-security',
      label: 'Security & Compliance',
      badge: 'Breach',
      color: '#dc2626',
      senderName: 'Rajiv Nair',
      senderEmail: 'ciso@acmecloud.io',
      subject: 'URGENT P0: Phishing breach & SOC 2 compliance audit violation',
      body: 'EDR detected unauthorized access and phishing credential theft on a production server. Trigger compliance incident review and revoke exposed tokens within 15 minutes.'
    },
    {
      id: 'preset-sales',
      label: 'Sales & Procurement',
      badge: 'Quote',
      color: '#0891b2',
      senderName: 'Daniel Reyes',
      senderEmail: 'cto@veloxpay.com',
      subject: 'Procurement approval for 500-seat annual pricing quote ($120,000)',
      body: 'Our procurement team wants a formal sales proposal and annual discount quote for 500 enterprise seats worth $120,000. We plan to close the purchase order by Friday.'
    },
    {
      id: 'preset-hr',
      label: 'HR & Onboarding',
      badge: 'HR Desk',
      color: '#db2777',
      senderName: 'Rohan Kulkarni',
      senderEmail: 'rohan@acmecloud.io',
      subject: 'New hire onboarding, offer letter & payroll benefits enrollment',
      body: 'Hi HR team, I am joining next Monday as a developer. Please share my onboarding schedule, payroll tax documents, health benefits enrollment, and leave policy.'
    },
    {
      id: 'preset-legal',
      label: 'Legal & Contracts',
      badge: 'NDA',
      color: '#d97706',
      senderName: 'Priya Raman',
      senderEmail: 'counsel@lexguard.legal',
      subject: 'Urgent contract redline & mutual NDA signature required within 48h',
      body: 'Attached are our lawyer’s redlines on the MSA contract liability cap and mutual NDA agreement. Please review legally and approve the revised clauses before Friday.'
    },
    {
      id: 'preset-access',
      label: 'Account & Access',
      badge: 'SSO / MFA',
      color: '#4f46e5',
      senderName: 'Grace Liu',
      senderEmail: 'grace@brightretail.com',
      subject: 'Account locked — need password reset, MFA unlock & Okta SSO access',
      body: 'My account is locked and I cannot log in with MFA after switching devices. Please reset my password, grant admin role permissions, and check Okta SCIM provisioning.'
    },
    {
      id: 'preset-exec',
      label: 'Executive & Escalations',
      badge: 'VIP',
      color: '#7c3aed',
      senderName: 'Elena Vance',
      senderEmail: 'ceo@acmecloud.io',
      subject: 'Board meeting executive escalation — final Q4 deck needed today',
      body: 'The board of directors requested an urgent executive summary of Q4 ARR and escalated client renewals before 6 PM today. Please call leadership once uploaded.'
    }
  ];
})(window.MailPulse);

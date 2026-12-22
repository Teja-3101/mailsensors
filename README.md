# MailPulse AI — Intelligent Email Intelligence, Priority Prediction & Workflow Orchestration System

An interactive, zero-backend web application built with **HTML, CSS, and JavaScript** that analyzes incoming emails, predicts priority scores with **Explainable AI breakdowns**, classifies intent/sentiment, extracts deadlines & dollar amounts, drafts tone-aware replies, and automatically executes **IF/THEN workflow orchestration rules**.

> **Note on "Java" vs "JavaScript":** Web browsers, VS Code **Go Live**, and **GitHub Pages** execute client-side **JavaScript** (not Java). This app uses pure static HTML, CSS, and vanilla JavaScript so you can run it immediately with **Go Live** and publish a shareable link on **GitHub Pages** with zero build steps or server setup.

## Key Features

- **Command Center Dashboard**: Live KPIs, SLA risk alert banner, ingestion/orchestration trend chart, priority tier donut chart, category breakdown, top priority queue, and live orchestration feed.
- **Smart Inbox (Split-Pane)**:
  - Filter by `All`, `Open`, `P0 Critical`, `P1 High`, `Unread`, `VIP`, `Resolved` and sort by Score, Newest, or SLA.
  - Inline **NLP signal highlighting** (urgency, deadlines, monetary amounts, sentiment).
  - **Explainable Priority Breakdown** bar chart showing exact point contributions per factor.
  - **Adaptive Feedback Loop**: Boost or lower a sender's priority (`+15` / `-15`) and watch the inbox re-rank dynamically.
  - **AI Executive Summary (TL;DR)**, interactive **Action Items checklist**, and **Tone-Aware Smart Reply Composer** (`Executive Concise`, `Empathetic & Detailed`, `Direct Action`).
- **Analyze & Simulate Lab**: Type or paste any email (or load 1-click scenarios) to see real-time scoring, highlighted tokens, workflow dry-run preview, and one-click **Ingest & Orchestrate into Inbox**.
- **Workflow Orchestrator**: Create, edit, toggle, delete, export (JSON), and re-run automated `WHEN → THEN` pipelines (Assign Team, Apply Label, Create Ticket, Notify Channel, Queue Draft, Set SLA, Trigger Webhook, Auto-Archive).
- **Orchestration Log**: Tabbed Audit Trail, Created Tickets, Channel Alerts, Webhook JSON Payload Inspector, and **Export CSV**.
- **Analytics & VIP Directory**: Model agreement & SLA coverage gauges, Category × Priority heatmap, and live VIP Sender management.
- **Live Ingest Stream**, **Command Palette (`Ctrl+K`)**, **Keyboard Shortcuts (`?`, `J`/`K`, `E`, `N`)**, and **Light / Dark Theme**.
- All changes persist automatically in `localStorage` (with a **Reset Demo** button).

## Run Locally with VS Code "Go Live"

1. Open this folder (`hackathaon1`) in **VS Code**.
2. Install the **Live Server** extension (by Ritwick Dey) if not already installed.
3. Open `index.html` and click **Go Live** in the bottom-right status bar.
4. Your browser will open automatically (e.g., `http://127.0.0.1:5500/index.html`).

## Deploy to GitHub Pages (Generate a Live Shareable Link)

1. Initialize Git and push this folder to a new **public** GitHub repository:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: MailPulse AI"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo-name>.git
   git push -u origin main
   ```
2. Open your repository on **GitHub**.
3. Go to **Settings → Pages**.
4. Under **Build and deployment → Source**, choose **Deploy from a branch**.
5. Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
6. Wait ~30–60 seconds and refresh the Pages screen — GitHub will display your live public URL:
   ```
   https://<your-username>.github.io/<your-repo-name>/
   ```

## Project Structure

```text
├── index.html          # Main SPA shell & modals
├── css/styles.css      # Design system, light/dark themes, responsive layout
├── js/data.js          # Sample emails, VIP directory, presets & default rules
├── js/engine.js        # NLP scoring, explainability, entity extractor & smart replies
├── js/workflows.js     # IF/THEN workflow orchestration & audit trace engine
├── js/charts.js        # Zero-dependency SVG charts (ring, donut, trend, bars, gauge)
├── js/app.js           # State manager (localStorage), views, live stream & shortcuts
├── .nojekyll           # Ensures clean static serving on GitHub Pages
└── README.md
```

<<<<<<< HEAD
# Square · BGV Verification — React + MySQL

The Square HTML prototype converted into a React application with a Node.js/Express API and a MySQL database.
All 38 screens, every menu route for all nine roles and the existing workflows (intake, new BGV case wizard,
candidate invitations, document collection, verification, QC, reports, billing, masters, templates, notifications …)
run unchanged inside React, and everything they save now goes to MySQL instead of the browser.

| | Before (HTML) | Now |
|---|---|---|
| Front end | static `index.html` + 11 scripts | React 18 + Vite, React Router |
| Sign-in | demo page, no check | real accounts (bcrypt, 12 h session cookie, lock after 5 wrong passwords, forced password change) |
| Roles | demo switcher | role comes from the account; the switcher is a Super Admin preview tool |
| Data | generated in the browser, settings in browser storage, lost per browser | MySQL — shared by the whole team, survives reloads and devices |
| Users page | invite / edit only showed a toast | creates and updates real accounts, temporary passwords, disable, reset password |

---

## IMS change list (16 December 2026)

All 15 items from "IMS Application – Required Changes and Enhancements". Where this section and the older sections below disagree, this one is current.

| # | Change | Where / how |
|---|---|---|
| 1 | **Applicant → Candidate** everywhere (menus, buttons, headings, columns, messages). "Applicant Creation" is now **Candidate Creation** (route `#candidate-creation`) | `js/v2-batch-candidate.js` (renamed from `v2-batch-applicant.js`), menu, data entry, forms |
| 2 | Verification Checks shows **Client · Batch · Candidate as text**. "Change" opens the same pickers as before; all options and behaviour are unchanged | `js/v2-dataentry.js` |
| 3 | **Inbox**: ★ Favourites (star on each row, in the reader and in the folder list), **your own folders** (New / Rename / Delete-when-empty, created in Zoho Mail too), **Move to folder** (single email or whole conversation), **Full screen** reader (Esc to leave), **Open in a new tab** (`#mailview?mail=<id>`) | `js/v2-mail-extras.js`, `js/v2-zoho.js`; API `POST/PUT/DELETE /api/mailbox/folders`, `POST /api/mailbox/messages/move` |
| 4, 10 | **Same table tools on every list**: search, per-column filters (TH filters), show/hide columns, **saved presets** (save, apply, update, rename, delete, reset) kept per user | `js/v2-tables.js` — applies to every `table()` list, every other list table on a page, and the Candidate List grid |
| 5 | Batch view checklist aligned (one tidy grid) | `.ck-grid` |
| 6 | Checklist removed from the Batch Creation form. A batch follows its client's checks (Client Master) | |
| 7 | **Checks open one after another**: numbered, the next check is locked until the current one is saved, also when saving or using the keyboard | `js/v2-dataentry.js` |
| 8 | "Next candidate" removed. **A new candidate in a batch only after every check of the previous candidate is complete** — the Create button is locked with the reason shown | |
| 9 | **Document upload link**: Document Collection → candidate → *Create link* (1–30 days) → copy or email it. The candidate uploads on a simple page (`/u/<token>`, no sign-in), files land on that candidate and batch, status shows Created → Sent → Opened → Partly / All uploaded → Submitted (or Expired / Revoked). A new link cancels the old one | `backend/src/routes/uploadlinks.js`; tables `upload_links`, `upload_link_files` |
| 11 | "Vendor Verification" removed from the menu and titles (page still reachable from Vendor Master as "Checks with vendors") | `js/v2-vendors.js` |
| 12 | Conversations show the **newest email first** (Inbox, client Mail tab, new tab) | |
| 13 | **Formatting kept** on reply, reply all, forward and "Edit a copy": the original email sits in its own editable frame with its tables, pictures, signature and colours; at send time its styles are written onto each element so it arrives looking the same. Pasting formatted text keeps tables and pictures (cleaned) | `js/v2-mail-extras.js`, `js/emailtpl.js` |
| 14 | **Excel upload** in Document Collection (batch): only `EMPLOYEE ID, NAME OF EMPLOYEE, STATE, PAN, AADHAR, MOBILE` (.xlsx or .csv, template provided). Wrong / missing / extra columns refuse the file. Each row is checked (PAN format, Aadhaar 12 digits + check digit, Indian mobile, state), matched to a candidate of the batch by Employee ID else mobile (name must match), and refused if repeated in the file or if the PAN / Aadhaar / mobile belongs to another candidate. A preview shows what will be imported and why rows are skipped (errors downloadable). Aadhaar is stored masked (last 4) | |
| 15 | **Mobile duplicate only within the same batch**; the same mobile is allowed in another batch. Email, employee code and name + DOB rules for the same client are unchanged | |

**After updating**
- `npm install` in `frontend` (adds `read-excel-file`) and in `backend` (no new packages).
- Database: `npm run db:setup` adds the two upload-link tables; the API also creates them on start if missing.
- Zoho **API mode** mailboxes must be reconnected once (folder create / move needs the `ZohoMail.folders.ALL` permission). IMAP / app-password mailboxes need nothing.
- Folders and table presets: presets are saved in the browser per user (not shared between computers).

**Checked**: `frontend/tools/e2e-workflow.py` (33 checks: items 1, 2, 5–11, 14, 15), `frontend/tools/e2e-inbox.py` (21 checks against a real IMAP server: favourites, folders, move, full screen, new tab, reply keeping a table), plus API runs for upload links (valid / fake / expired / replaced files, statuses) and folders (create, duplicate, rename, move, sync without duplicates, delete).

---

## Data Entry workflow, end to end (15 December 2026, night)

| Step | Where | What it does |
|---|---|---|
| 1 Mail client | Client Master → client → Emails | Only contacts with a valid email address are used (server already filtered; client-side templates now do too). **Create batch** opens Batch Creation for that client |
| 2 Batch Creation | Batch Creation → Batch Creation | Customer · Date · Cases · TAT · Case rate · **Check list** (the client's checks from Client Master, all ticked; untick to narrow the batch) · optional split. Allocating here is optional and only for allocator roles |
| 3 Batch Allocation | Batch Creation → **Batch Allocation** (new) | Allocate a batch to a person (shows each person's open cases). Reallocation needs a reason and is kept as history; the batch's applicants move with it. Roles: Super Admin, Manager, Team Lead, CRT |
| 4 Applicant Creation | Data Entry → Applicant Creation | Opens on the **Batch List** (allocated batches only; Data Entry users see their own). Open a batch → its applicants → **Create applicant**. The form is fixed to that batch; its check list is the batch's checks. No batch-creation button here |
| 5 Document Collection | Document Collection | Customer → Batch → applicants with their document progress → **Collect**: the documents each applicant's checks need (Check Master → required documents), upload per document (PDF/image, 10 MB), remove. All collected → status *Documents Received* |

**Duplicate rules** (checked across every batch and client when an applicant is created):
- Blocked — same customer: same mobile, same email, same client employee code, or same name + date of birth.
- Needs a reason — similar name + same date of birth for the same customer (R3), or same mobile / email / name + DOB at another customer (R4). The reason is saved on the applicant and the match is added to **Duplicate Cases**.

These checks run in the browser. The server stores candidates as a generic collection, so it doesn't re-check duplicates itself.

Test: `frontend/tools/e2e-workflow.py` (37 checks, Playwright, server faked in memory).

## List first (15 December 2026, evening)

- **Batch Creation** opens on the list of batches. **Create batch** (top right) opens the *Create New Batch* form; *Back* or saving returns to the list.
- **Data Entry → Applicant Creation** opens on a list of applicants (search by name, ID, contact, email or code; filter by batch and status; *Status & files* and *Checks* on each row). **Create applicant** opens the form; *Back* returns to the list.
- Clicking either menu entry always shows the list, even when the form is open.

## Batch Creation & Applicant Creation forms (15 December 2026, from the BVS screens)

| Screen | Fields | Notes |
|---|---|---|
| **Batch Creation** | Customer · Date · Cases · TAT (Days) · Case Rate (Approx) → per batch: cases + **Assigned to** | Split the cases into several batches, one person each; they must add up to Cases. Creates `Batch-10001`, `Batch-10002` … The batch list stays under the form; a new batch's panel shows who it is assigned to and **Create applicant** |
| **Data Entry → Applicant Creation** | Batch · Customer · *Batch assigned to* · First / Last Name · Client Employee Code · Contact · DOB · Age (from DOB) · Gender · Email ID · **Check list** · Address Line 1–3 · Taluk/District · Town/City · State · Country · Pincode | The check list is the customer's checks from Client Master → Assigned checks. Data Entry users see only batches assigned to them. A batch takes no more applicants than its Cases. Same contact or email for the same customer is refused |
| **Applicant record** (after **Next**) | Batch · Customer · Applicant Name · **Status** (Entry Pending / Entry Completed / Insufficient) · Attach file + file list | Then *Next applicant* or *Fill verification checks*. Verification Checks shows only the checks ticked for that applicant. Files are stored in `documents` (check `applicant`) |

Code: `frontend/legacy-source/js/v2-batch-applicant.js`. The old *New BGV Case* wizard is no longer in the menu.

## Menu order & Data Entry (15 December 2026)

| # | Change | Where |
|---|---|---|
| 1 | Menu now starts with the daily workflow: **Dashboard · Inbox · Batch Creation · Data Entry · Document Collection**, then Case Management, Operations, Quality & Reports, Master Setup | sidebar (`legacy-source/js/v2-menu.js`) |
| 2 | **Data Entry** has two sections: **Applicant Creation** (the case-creation wizard, moved here from "New BGV Case") and **Verification Checks** (the check forms) | Data Entry |
| 3 | Applicants are created **only** in Data Entry → Applicant Creation. The "New candidate" buttons on Dashboard, Candidate List, Client Data and the intake page, the quick-add item, the command-palette action and the **N** shortcut are gone; "Add applicant" on Verification Checks opens Applicant Creation with the client already chosen. After creating, the new applicant opens in Verification Checks | Data Entry |
| 4 | Verification Checks: pick **Client → Batch → Applicant**. The checks shown are always the selected client's checks from User Management → Client Master → Assigned checks (also for applicants created in the wizard) | Data Entry → Verification Checks |

## What changed in this release (December 2026)

| # | Change | Where |
|---|---|---|
| 1 | Verification team pages list **candidates first**; open one to work on their checks | Operations → Verification → each team |
| 2 | "Checks assigned to …" removed from Data Entry (assign checks in User Management → Client Master) | Operations → Data Entry |
| 3 | No template / Blade file names anywhere in the screens | everywhere |
| 4 | **One User Management menu** with three sections — Users · Roles & Permissions · Client Master — each with its own tabs; the **Add button follows the selected tab** | Master Setup → User Management (and Templates) |
| 5 | **Upload a document → OCR → preview → fill the form** for every check (images and PDFs, works offline) | Data Entry → Documents |
| 6 | Vendor-Assisted Entry removed from Create New BGV Case | Case Management → New BGV case |
| 7 | **Mail** (Zoho Mail) inside Square — one menu entry for sending and receiving, live new-mail popups, client emails in Client Master, no deleting; — every person's own mailbox (received **and** sent), stored in MySQL and kept in sync automatically; reply, reply all, forward, new email; edit a received email as a copy, original kept unchanged | Inbox |
| 8 | **Zoho Cliq mini** fixed at the bottom-right on every page (read and reply to chats) | every page |
| 9 | **Client escalation matrix**: levels, people, hours per level; emails level 1 on raise, moves up automatically, resolution emails | User Management → Client Master → Escalation matrix / Escalations |
| 10 | Client checks grouped by **check category**; "Customer" → "Client" everywhere; check codes and internal record numbers hidden | User Management → Client Master, Check Master, Form Templates, … |
| 11 | Hover (or keyboard focus) on **TAT, SLA, QC, CRT, PAN, UAN, CTC, DOJ …** shows what it means | everywhere |
| 12 | **Vendor verification**: assign selected checks to a vendor, track due dates, record the vendor report, accept or return it; Vendor Master is editable | Verification team page → tick checks → Assign to vendor · Operations → Vendor Verification |
| 13 | "Email Templates" is now **Templates** with Email and **WhatsApp** tabs (create, edit, duplicate, delete, preview, activate, Meta approval status) | Master Setup → Templates |

Also new: Data Entry forms, client check assignments, teams, custom roles, permission approvals (maker-checker
with a second person), access reviews and client-portal accounts are all real and saved in MySQL.

New MySQL tables: `documents`, `vendor_assignments`, `escalation_matrix`, `escalations`, `escalation_events`,
`mail_log`, `zoho_accounts` (tokens encrypted), `zoho_mail_edits`, `zoho_mail_configs`, `zoho_mail_folders`,
`zoho_mail_messages`, `zoho_mail_attachments`, `zoho_mail_sync_runs`, `zoho_mail_addrs`, `zoho_oauth_clients`. `npm run db:setup` adds them to an existing
database without touching your data.

### Email sending (escalations, vendor notices)

Add to `backend/.env` (Zoho Mail SMTP shown) and restart the API. Until then nothing is emailed: each attempt is
recorded as "not sent — SMTP is not set up", and the screens say so.

```ini
SMTP_HOST=smtp.zoho.in
SMTP_PORT=465
SMTP_USER=bgv@voltechhr.in
SMTP_PASS=<Zoho app-specific password>
SMTP_FROM=Square BGV <bgv@voltechhr.in>
APP_URL=https://square.voltechhr.in        # link in the emails
```

### December 2026 update — Mail menu, live notifications, client emails, Cliq

- **One menu entry, Inbox** (route `#inbox`; old `#zohomail` links redirect), in the original Inbox page design — folder bar, list with search and filters, reading pane, resizable divider — showing the real Zoho mail: reading, sending, replying and forwarding. The old prototype
  Inbox / Sent pages (client email intake) left the menu and are under account menu → More pages
  ("Client email intake"); Duplicate Cases moved to Case Management.
- **New-mail popups on every page, live.** The browser keeps one Server-Sent Events connection
  (`GET /api/mailbox/events`); the sync engine announces each new email as soon as it is stored. App-password
  mailboxes are watched with IMAP IDLE (one quiet connection each, `MAIL_IDLE`), so a new email shows within
  seconds of reaching Zoho; OAuth mailboxes at their sync interval (1 minute or more). The popup shows the sender,
  subject and the start of the message, with **Open**. "Turn on desktop alerts" on the Inbox page adds a system
  notification while Square is in the background. Emails that arrived while the page was closed are shown once when
  it reconnects (`GET /api/mailbox/new`). No popups for the first import, spam, own mail or mail older than 3 days.
- **Client Master → client → Emails.** Only emails of the signed-in person sent to or received from the client's
  registered contact addresses (exact match through the new `zoho_mail_addrs` table — every from/to/cc/bcc address
  of every stored email). Filter by contact; a conversation opens with only the emails that involve those contacts —
  other replies in the same thread are not shown. "New email" writes to the contact.
  API: `GET /api/mailbox/client-mail?client=&contact=`, `GET /api/mailbox/client-mail/thread/:key`.
- **Compose = the original Square "New message" window** (templates, candidate, recipient chips, Cc, formatting,
  variables, preview, attachments). New email, Reply, Reply all and Forward in the Inbox open it, and Send now
  delivers through the person's own Zoho mailbox (`POST /api/mailbox/send`); replies stay in the conversation,
  forwards carry the original attachments.
- **Stability.** A failed background task is logged to `backend/logs/server-errors.log` instead of stopping the
  server; `npm start` restarts the server if it ever exits unexpectedly; the browser retries dropped reads before
  showing "Can't reach the Square server" (writes are never repeated).
- **No deleting.** The Delete actions and `POST /api/mailbox/messages/delete` are gone. Settings → Disconnect stops
  syncing but keeps every stored email; switching to another mailbox keeps the old emails under "Previous mailbox".
- **Zoho Cliq fixed.** Cliq has no app passwords — it always uses Zoho OAuth. Before, people without a server
  API client saw "isn't set up yet" with no way forward. Now the Cliq panel sets itself up: enter your own Zoho
  API client (Client ID + Secret, stored encrypted in `zoho_oauth_clients`, shared with the OAuth way of Mail) or use
  the server's, then Connect Zoho. Read and reply to chats, **New message** to any colleague by email
  (`POST /api/zoho/cliq/users/message` → Zoho `POST /api/v2/buddies/{email}/message`), unread count, popups and
  desktop alerts for new Cliq messages. Requests follow Zoho's Cliq REST API v2 (chats 20 calls / minute: polled every
  20 s, 60 s in the background). Certificate problems (office firewall) are explained as for Mail.

### Zoho Mail — each person's own mailbox, stored in MySQL

**Inbox** shows the signed-in person's own Zoho mailbox: Inbox, Sent and their own folders, as
conversations or single emails, with search, unread / flagged views, attachments, reply, reply all, forward and new
emails. Nobody can see another person's mailbox — every query on the server is limited to the signed-in account
(a Super Admin can see who is connected and whether their sync works at `GET /api/mailbox/admin/overview`, never
any email content). Client portal accounts have no mailbox.

**Office firewall / antivirus inspecting secure connections.** If Zoho is reached through a firewall or antivirus
that re-signs secure connections (Fortinet, Sophos, Zscaler, Kaspersky, Quick Heal …), Node.js refuses the
connection even though browsers work. Square therefore trusts the certificates installed on the computer (Windows
store) — in-process on Node 22.19+, and through `scripts/start.js` (`npm start`) on older Node. `npm run mail-check`
tests every Zoho host and names the certificate issuer when something is refused; the same explanation appears in
Settings → Test connection and on the Zoho Mail page. Last resort: `MAIL_CA_FILE=<firewall root .pem>` in
`backend/.env`, or ask IT to exclude `*.zoho.in` from inspection. Start the server with `npm start`
(not `node src/index.js`).

**Setting up (each person, once):** Inbox → **Set up Zoho Mail** (or the ⚙ button) and choose one:

| | Zoho email + app password (recommended) | Zoho OAuth (Connect Zoho) |
|---|---|---|
| Enter | Zoho email, app password, account type (organisation / free) and data centre | Client ID + Secret of their own Zoho API client — or nothing, when the server has one (`ZOHO_CLIENT_ID` …) |
| Reads | every folder over IMAP (`imappro.zoho.in:993` for organisation accounts, `imap.zoho.in` for free ones) | Zoho Mail API |
| Sends | SMTP (`smtppro.zoho.in:465` / `smtp.zoho.in`), attachments up to 20 MB | Zoho Mail API (no attachments) |
| Zoho side | Zoho Mail → Settings → Mail Accounts → **IMAP access on**; accounts.zoho.in → Security → **App Passwords → Generate** | Zoho API Console → Server-based app, redirect URI shown in Settings |

The app password is checked with Zoho before it is saved. App passwords, client secrets and Zoho tokens are
encrypted in MySQL (AES-256-GCM) and never sent back to the browser. Set `ZOHO_TOKEN_KEY` in `backend/.env` once and
keep it — if the key changes, everyone enters their app password again.

**How sync works — and why no email is missed**

- A background worker in the API server checks every mailbox on its own schedule (1 minute to 1 hour, chosen per
  person; default 2 minutes), also while nobody is signed in. **Sync now** runs it at once. Three mailboxes are
  synchronised at a time (`MAIL_SYNC_PARALLEL`).
- App password: each run asks Zoho for the complete list of emails in every folder and compares it with MySQL.
  Anything not stored yet — new mail, mail that arrived while the server was off, a run that failed half-way — is
  fetched, newest first. Read / flagged / replied changes made in Zoho are copied too.
- Zoho OAuth: new mail is read from the newest down to the last stored email, and a complete comparison with Zoho
  runs on the first import and once a day.
- Each email is stored with its attachments in one transaction; the unique key (person, folder, Zoho id) makes
  repeated runs safe — an email is never stored twice. If Zoho renumbers a folder, stored emails are matched again by
  their Message-ID instead of being copied again.
- Emails deleted in Zoho stay in Square, marked *Removed from Zoho* (own view in the folder list).
- Emails sent from Square are stored straight away (direction *out*). If Zoho has not filed one in Sent within
  5 minutes, Square adds it there, so Zoho and Square both have it.
- Spam and Trash are left out unless the person switches them on; Drafts, Templates and Outbox are not stored.
  "Import only since a date" limits the first import for very large mailboxes.
- If Zoho refuses the password, sync pauses for an hour (Zoho locks accounts after repeated failures) and the page
  asks the person to update it; other errors retry sooner, doubling up to 30 minutes.

Mark read / unread and flag are applied in Square and in Zoho. Emails can't be deleted from Square. Attachments larger than `MAIL_ATTACH_STORE_MB` (10 MB) — or than MySQL's `max_allowed_packet` — are kept as
details only and downloaded from Zoho when opened. Email HTML is cleaned and shown in a sandboxed frame without
scripts; pictures from outside senders are not loaded.

**MySQL tables:** `zoho_mail_configs` (one row per person: connection, encrypted secrets, schedule, sync state),
`zoho_mail_folders`, `zoho_mail_messages` (one row per email per folder: `direction` in/out, sender, recipients,
subject, HTML and text body, read/flagged/answered, dates, thread), `zoho_mail_attachments`,
`zoho_mail_sync_runs` (history of every run: added / updated / removed / error). Example:

```sql
SELECT u.name, m.direction, COUNT(*) emails, MAX(m.received_at) latest
FROM zoho_mail_messages m JOIN app_users u ON u.id = m.user_id
WHERE m.hidden = 0 GROUP BY u.name, m.direction;
```

API (signed in, own mailbox only): `GET/PUT/DELETE /api/mailbox/config`, `POST /api/mailbox/config/test`,
`GET /api/mailbox/status`, `POST /api/mailbox/sync`, `GET /api/mailbox/folders`,
`GET /api/mailbox/messages?box=inbox|sent|all|unread|flagged|removed|<folderId>&view=threads|messages&q=&page=`,
`GET /api/mailbox/messages/:id`, `GET /api/mailbox/threads/:key`, `GET /api/mailbox/attachments/:id`,
`POST /api/mailbox/messages/flags`, `POST /api/mailbox/send`, `GET /api/mailbox/events` (live), `GET /api/mailbox/new`,
`PUT/DELETE /api/mailbox/messages/:id/edit`.

### Zoho OAuth (optional for Mail) and Zoho Cliq

1. In **https://api-console.zoho.in** → Add client → **Server-based Applications**.
   Authorised redirect URI: `<API address>/api/zoho/callback` (e.g. `http://localhost:4000/api/zoho/callback`).
2. Put the keys in `backend/.env` and restart the API:
   ```ini
   ZOHO_CLIENT_ID=1000.XXXX
   ZOHO_CLIENT_SECRET=xxxx
   ZOHO_REDIRECT_URI=http://localhost:4000/api/zoho/callback
   ZOHO_DC=in
   ```
3. Each person clicks **Connect Zoho** (Zoho Mail → Settings → Zoho OAuth, or the Cliq button at the bottom-right)
   and signs in to their own Zoho account once. Scopes requested: Mail accounts / folders (read), Mail messages
   (read, mark, move, send), Cliq chats and messages (read) and posting messages. People who connected before this
   update can keep reading; to send or mark emails through OAuth they connect once more.
   A person can also use their own API client: Settings → Zoho OAuth → Client ID and Secret (register the redirect
   URI shown there).

Zoho limits Cliq to about 20 chat-list requests a minute per person; the widget checks chats every 30 seconds and
the open chat every 6 seconds, and pauses while the tab is hidden.

### OCR

Text is read in the browser with Tesseract (English model bundled in `frontend/public/ocr`, nothing sent to an
outside service). Scanned PDFs are read page by page (first 5 pages); PDFs with a text layer are read exactly.
Accuracy depends on the scan: straight, well-lit, 300 dpi copies work best. Every value is shown for checking
before it fills the form, and filled fields stay outlined until you save.

## 1 · Requirements

- Node.js 18.18 or newer
- MySQL 8.0 or newer (MariaDB 10.6+ also works)

## 2 · Folders

```
Square-BGV-React/
  backend/    Node.js + Express API and MySQL — its own package.json, .env and node_modules
  frontend/   React app (Vite) — its own package.json, .env and node_modules
```

The two never import each other's code. The frontend talks to the backend only over HTTP (`/api/...`).

## 3 · Backend setup and run

```bash
cd backend
npm install
cp .env.example .env            # fill in DB_USER, DB_PASSWORD, JWT_SECRET
npm run db:setup                # creates the database + tables, loads the starting data, creates accounts
npm run dev                     # API on http://localhost:4000 (restarts on changes)
npm start                       # production (trusts this computer's certificates — see Zoho Mail)
```

Create the MySQL user first if you don't have one:

```sql
CREATE USER 'square'@'localhost' IDENTIFIED BY 'change-me';
GRANT ALL ON square_bgv.* TO 'square'@'localhost';
```

`db:setup` is safe to run again (it never overwrites data). `npm run db:setup -- --reset` wipes everything and
starts again from the starting data.

## 4 · Frontend setup and run

```bash
cd frontend
npm install
npm run dev                     # http://localhost:5173 — /api calls are forwarded to the backend on :4000
npm run build                   # production build → frontend/dist (static files)
```

## 5 · Deploying — pick one

| Setup | Frontend | Backend `.env` | Frontend `.env` (before `npm run build`) |
|---|---|---|---|
| **A · Separate servers** (e.g. `square.voltechhr.in` + `api.square.voltechhr.in`) | upload `frontend/dist` to nginx / IIS / any static host, with every unknown path falling back to `index.html` | `FRONTEND_ORIGIN=https://square.voltechhr.in` | `VITE_API_URL=https://api.square.voltechhr.in` |
| **B · One address, reverse proxy** | nginx serves `frontend/dist` and forwards `/api` to the backend | nothing extra | leave `VITE_API_URL` empty |
| **C · One Node server** | the backend serves the built files | `FRONTEND_DIST=../frontend/dist` | leave `VITE_API_URL` empty |

In production set `NODE_ENV=production`, a 32+ character `JWT_SECRET`, and serve over HTTPS. If the frontend and
API are on **different sites** (not just sub-domains of one domain) also set `COOKIE_SAMESITE=none`.
A process manager keeps the backend running: `pm2 start scripts/start.js --name square-api` (from `backend/`).

nginx for setup B:

```nginx
server {
  server_name square.voltechhr.in;
  root /var/www/square/frontend/dist;
  location /api/ { proxy_pass http://127.0.0.1:4000; proxy_set_header Host $host; proxy_set_header X-Forwarded-Proto $scheme; client_max_body_size 60m; }
  location / { try_files $uri /index.html; }
}
```

## 6 · Accounts

`db:setup` creates one account per person on the Users page, plus two client portal accounts. Everyone starts with
the password in `SEED_PASSWORD` in `backend/.env` (default `Square@2026`) and must choose their own at first sign-in.

| Role | Sign in as |
|---|---|
| Super Admin | arun.p@voltechhr.in |
| Manager | meena.r@voltechhr.in |
| Team Lead | suresh.k@voltechhr.in |
| CRT | priya.s@voltechhr.in |
| Data Entry | lakshmi.v@voltechhr.in |
| QC Team Lead | vignesh.m@voltechhr.in |
| Executive | deepak.t@voltechhr.in |
| Client Admin (Zentrix) | rahul.menon@zentrix.example |
| Client User (Zentrix) | sneha.iyer@zentrix.example |

New people: **Master Setup → User Management → Invite user**. The account is created on save and a one-time
temporary password is shown. **Edit** changes role, team, capacity and status (Disabled = cannot sign in) and has
**Reset password**. All of these are written to the audit log.

---

## 7 · How it is built

```
frontend/
  index.html                 Square loading screen + styles
  src/main.jsx               routes: /login, everything else needs sign-in
  src/api.js                 calls the backend (VITE_API_URL)
  src/pages/LoginPage.jsx    sign-in (same design as before)
  src/engine/
    AppHost.jsx              starts the app for the signed-in user, save indicator, password dialogs
    boot.js                  loads data from the API, then the screens, then paints the first page
    sync.js                  saving: SQ_STORE (replaces browser storage) + auto-save queue
    records.js               loads/compares record lists (candidates, batches …) for saving
  src/views/                 screens rewritten as React components (TAT Master so far)
  legacy-source/             the original HTML project — source of the ported screens
  tools/port-legacy.mjs      copies legacy-source into public/ and applies the integration patches
  tools/bridge.js            connects the ported screens to React and the API
  public/                    generated by the port on every dev/build — don't edit
backend/
  src/index.js               Express app, security headers, CORS, optional serving of frontend/dist
  src/auth.js                sign-in, sessions, password change, account provisioning
  src/routes/data.js         GET /api/bootstrap, POST /api/sync, password reset
  src/mailsync.js            Zoho Mail → MySQL sync (IMAP / Zoho API), scheduler, send, flags
  src/routes/mailbox.js      /api/mailbox/* — each person's mailbox, settings and sync status
  src/routes/api.js          read-only REST: /api/candidates, /api/batches, /api/clients, /api/summary
  database/schema.sql        tables
  database/seed.sql          starting data (the prototype's records)
  scripts/setup-db.js        npm run db:setup
```

**Start-up.** After sign-in React calls `GET /api/bootstrap` (account, settings, every saved record), creates
`SQ_STORE` and `SQ_BRIDGE`, loads the ported screen scripts in their original order, overlays the saved records on
the data lists, and paints the first page.

**Saving.** Half a second after each click or edit (and every 4 seconds, and when the tab is hidden or closed)
`sync.js` works out what changed and sends only that to `POST /api/sync`, which writes it in one transaction. A small
indicator at the bottom shows *Saving… / All changes saved*, or an error with *Try again*; failed saves are retried
automatically and nothing is lost while offline.

**MySQL tables**

| Table | Holds |
|---|---|
| `app_users` | sign-in accounts (bcrypt hashes, role, lockout) |
| `candidates`, `batches`, `staff`, `clients`, `inbound_emails`, `duplicate_matches`, `third_party_checks`, `qc_errors`, `invoices`, `vendors` | one row per record. `doc` holds the full record as JSON; the fields you filter and report on (name, client, status, stage, batch …) are indexed generated columns |
| `collection_docs` | notifications, audit log, holidays, permission matrix, integrations |
| `kv_store` | each module's store: check master edits, status master, client master, email templates & log, form templates, invitations, new-case intake & drafts, notification rules, additional costs, client intimation replies — scope `global` — and each person's display preferences (scope `u:<id>`) |

Example report straight from MySQL:

```sql
SELECT client_code, stage, COUNT(*) FROM candidates WHERE deleted = 0 GROUP BY client_code, stage;
```

## 8 · Changing a screen

**Ported screens** — edit the file in `frontend/legacy-source/` (for example `legacy-source/js/customers.js`), then run
`npm run dev` or `npm run build` in `frontend/`; both re-run the port. Every integration patch must match exactly, so the port
stops with a clear message instead of producing a half-patched app.

**Moving a module to React (JSX)** — the pattern is in `frontend/src/views/`:

1. Write the component (see `TatMaster.jsx`; `ui.jsx` has `PageHead` and a `DataTable` with search, filters,
   sort, paging, column picker and CSV export in the same markup and styles as the rest of the app).
2. Register it in `frontend/src/views/index.jsx` under the route name (`tat: TatMaster`). The menu, breadcrumbs and
   back button keep working; existing dialogs can still be opened with `data-act="…"` buttons.
3. Delete the old `VIEWS.<name>` code from `frontend/legacy-source/`.
4. When a module's data moves to its own tables, add the table to `backend/database/schema.sql` and its routes to
   `backend/src/routes/`, and replace its `kv_store` document.

TAT Master is already converted this way and is pixel-identical to the original.

## 9 · What was checked

- December release: every menu page for all nine roles opens without errors (43 pages for Super Admin); OCR read a
  generated PAN/Aadhaar sample and filled only the matching sections; vendor assignment → report → accept updated the
  check and survived a reload; escalations moved up levels by themselves and the emails were delivered to a test mail
  server; Zoho sign-in, inbox, edited copy (original unchanged), unsafe email HTML blocked, Cliq read and reply were
  tested against a mock Zoho server; Templates, tabs and approvals by a second manager were checked after reloads.

- Run three ways — separate addresses (CORS), dev proxy, and one Node server — with the same results.
- Every menu route for all nine roles compared with the original prototype in headless Chrome: same text and
  pixel-identical screens (the only differences are the original's "Now viewing as…" toast).
- End to end: sign-in, forced password change, additional cost, client intimation, marking a case urgent, the full
  *New BGV Case → Manual entry* wizard, TAT edits through the React page, column picker, CSV export, display
  preferences, invite user → new user signs in, disable user → sign-in refused, password reset, sign-out — each
  checked again after a page reload and in the MySQL tables.
- Server: wrong passwords, lockout, QC role cannot change staff records, client accounts only get their own
  organisation from the REST API, requests from addresses not in `FRONTEND_ORIGIN` are refused.

## 10 · Known limits (next steps)

- **Shared module stores save whole documents.** The module stores in `kv_store` (client master, templates, forms,
  invitations, intake, notifications) are saved as one JSON document each, so if two people change the *same module*
  within the same few seconds, the later save wins. Records (candidates, batches, staff …) are saved one by one and
  are not affected. This goes away as each module moves to its own tables (step 4 above).
- **Role-based visibility is still applied in the browser**, as in the prototype. The server enforces sign-in,
  disabled accounts, staff/permission changes and client scoping on the REST API, but `bootstrap` sends the full
  data set to every signed-in user. Keep the client portal accounts for internal testing until per-client filtering
  is added on the server.
- **Still simulated** as in the prototype: WhatsApp and SMS sending (templates are managed, messages are not sent),
  PAN/Aadhaar/EPFO/court/credit APIs. Email sending is real once SMTP is set up; Zoho Mail / Cliq are real once the
  Zoho keys are added. The two-factor step of the old sign-in page was a mock and is not included.
- **Zoho Mail sync was tested against a real IMAP/SMTP server (Dovecot) and a mock of the Zoho Mail API**, not
  against Zoho itself. Do a first live check with one Zoho mailbox (Settings → Test connection, then a full import)
  before everyone sets theirs up. Zoho's own limits apply: IMAP must be allowed for the account, and the OAuth way
  is slower for the first import (one request per email).
- Emails are stored per person; two people who receive the same email each have their own copy.
- **Candidate and vendor portal links** (`#invite/…`, `#vendor/…`) open inside the signed-in app, as in the
  prototype. Sending them to real candidates needs a public, token-only endpoint.
- **Uploaded files** (client agreements, logos) are stored as data inside MySQL with the prototype's 1.5 MB limit;
  move them to file or object storage before heavy use.
=======
# square-vhrs
square-vhrs
>>>>>>> 4e850462dcbcb2436628db4629e8c57360f59895

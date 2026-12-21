-- Square · BGV Verification — MySQL schema (MySQL 8.0+; MariaDB 10.6+ also works)
-- Applied by `npm run db:setup`. Safe to re-run: every statement is IF NOT EXISTS.
--
-- Record tables keep each record as JSON text in `doc` (key order preserved exactly as the app wrote it)
-- plus STORED generated columns for the fields you filter, join and report on. Each column is indexed.
-- When a module is rewritten as React components, its generated columns become real columns.

-- ---------------------------------------------------------------- sign-in accounts
CREATE TABLE IF NOT EXISTS app_users (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email           VARCHAR(190) NOT NULL,
  name            VARCHAR(150) NOT NULL,
  role_id         VARCHAR(30)  NOT NULL COMMENT 'superadmin | manager | teamlead | crt | dataentry | qc | executive | clientadmin | clientuser',
  staff_id        VARCHAR(20)  NULL COMMENT 'staff.rec_key for internal users',
  client_code     VARCHAR(20)  NULL COMMENT 'clients.rec_key for client portal users',
  password_hash   VARCHAR(100) NOT NULL,
  must_change_pw  TINYINT(1)   NOT NULL DEFAULT 1,
  active          TINYINT(1)   NOT NULL DEFAULT 1,
  failed_logins   INT UNSIGNED NOT NULL DEFAULT 0,
  locked_until    DATETIME     NULL,
  last_login_at   DATETIME     NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_app_users_email (email),
  KEY ix_app_users_staff (staff_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- settings & module stores
-- Everything the HTML version kept in browser storage: catalogue edits, status master, customers,
-- email templates & log, form templates, invitations, new-case intake, notifications, additional
-- costs, client intimation replies … (scope 'global'), and per-person display preferences (scope 'u:<id>').
CREATE TABLE IF NOT EXISTS kv_store (
  scope       VARCHAR(40)  NOT NULL,
  k           VARCHAR(120) NOT NULL,
  v           LONGTEXT     NOT NULL,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (scope, k)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- lists stored as one document
CREATE TABLE IF NOT EXISTS collection_docs (
  name        VARCHAR(40) NOT NULL COMMENT 'NOTIFS | AUDIT | HOLIDAYS | PERMS | INTEGRATIONS',
  doc         LONGTEXT    NOT NULL,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (name),
  CONSTRAINT ck_collection_docs_json CHECK (JSON_VALID(doc))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- records
CREATE TABLE IF NOT EXISTS candidates (
  rec_key     VARCHAR(40) NOT NULL,
  pos         INT         NOT NULL DEFAULT 0,
  doc         LONGTEXT    NOT NULL,
  deleted     TINYINT(1)  NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  name        VARCHAR(150) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.name'))) STORED,
  client_code VARCHAR(20)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.client'))) STORED,
  status      VARCHAR(60)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.status'))) STORED,
  stage       VARCHAR(40)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.group'))) STORED,
  batch_id    VARCHAR(60)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.batchId'))) STORED,
  package     VARCHAR(80)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.pkg'))) STORED,
  email       VARCHAR(190) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.email'))) STORED,
  mobile      VARCHAR(40)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.mobile'))) STORED,
  PRIMARY KEY (rec_key),
  KEY ix_candidates_client (client_code), KEY ix_candidates_status (status), KEY ix_candidates_stage (stage), KEY ix_candidates_batch (batch_id),
  CONSTRAINT ck_candidates_json CHECK (JSON_VALID(doc))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS batches (
  rec_key     VARCHAR(60) NOT NULL,
  pos         INT         NOT NULL DEFAULT 0,
  doc         LONGTEXT    NOT NULL,
  deleted     TINYINT(1)  NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  client_code VARCHAR(20) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.client'))) STORED,
  status      VARCHAR(40) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.status'))) STORED,
  crt         VARCHAR(150) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.crt'))) STORED,
  PRIMARY KEY (rec_key), KEY ix_batches_client (client_code), KEY ix_batches_status (status),
  CONSTRAINT ck_batches_json CHECK (JSON_VALID(doc))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS staff (
  rec_key     VARCHAR(20) NOT NULL,
  pos         INT         NOT NULL DEFAULT 0,
  doc         LONGTEXT    NOT NULL,
  deleted     TINYINT(1)  NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  name        VARCHAR(150) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.name'))) STORED,
  email       VARCHAR(190) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.email'))) STORED,
  role        VARCHAR(40)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.role'))) STORED,
  team        VARCHAR(60)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.team'))) STORED,
  status      VARCHAR(60)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.status'))) STORED,
  PRIMARY KEY (rec_key), KEY ix_staff_email (email), KEY ix_staff_role (role),
  CONSTRAINT ck_staff_json CHECK (JSON_VALID(doc))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clients (
  rec_key     VARCHAR(20) NOT NULL,
  pos         INT         NOT NULL DEFAULT 0,
  doc         LONGTEXT    NOT NULL,
  deleted     TINYINT(1)  NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  name        VARCHAR(190) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.name'))) STORED,
  status      VARCHAR(40)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.status'))) STORED,
  gstin       VARCHAR(20)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.gstin'))) STORED,
  PRIMARY KEY (rec_key), KEY ix_clients_status (status),
  CONSTRAINT ck_clients_json CHECK (JSON_VALID(doc))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inbound_emails (
  rec_key     VARCHAR(40) NOT NULL,
  pos         INT         NOT NULL DEFAULT 0,
  doc         LONGTEXT    NOT NULL,
  deleted     TINYINT(1)  NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  client_code VARCHAR(20) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.client'))) STORED,
  state       VARCHAR(40) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.state'))) STORED,
  PRIMARY KEY (rec_key), KEY ix_inbound_emails_client (client_code),
  CONSTRAINT ck_inbound_emails_json CHECK (JSON_VALID(doc))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS duplicate_matches (
  rec_key     VARCHAR(40) NOT NULL,
  pos         INT         NOT NULL DEFAULT 0,
  doc         LONGTEXT    NOT NULL,
  deleted     TINYINT(1)  NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  rule_name   VARCHAR(60) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.rule'))) STORED,
  PRIMARY KEY (rec_key),
  CONSTRAINT ck_duplicate_matches_json CHECK (JSON_VALID(doc))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS third_party_checks (
  rec_key     VARCHAR(40) NOT NULL,
  pos         INT         NOT NULL DEFAULT 0,
  doc         LONGTEXT    NOT NULL,
  deleted     TINYINT(1)  NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  status      VARCHAR(80) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.status'))) STORED,
  party_type  VARCHAR(40) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.type'))) STORED,
  PRIMARY KEY (rec_key),
  CONSTRAINT ck_third_party_checks_json CHECK (JSON_VALID(doc))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS qc_errors (
  rec_key     VARCHAR(40) NOT NULL,
  pos         INT         NOT NULL DEFAULT 0,
  doc         LONGTEXT    NOT NULL,
  deleted     TINYINT(1)  NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  category    VARCHAR(60) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.cat'))) STORED,
  severity    VARCHAR(20) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.sev'))) STORED,
  staff_name  VARCHAR(150) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.user'))) STORED,
  PRIMARY KEY (rec_key), KEY ix_qc_errors_staff (staff_name),
  CONSTRAINT ck_qc_errors_json CHECK (JSON_VALID(doc))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invoices (
  rec_key     VARCHAR(40) NOT NULL,
  pos         INT         NOT NULL DEFAULT 0,
  doc         LONGTEXT    NOT NULL,
  deleted     TINYINT(1)  NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  client_code VARCHAR(20) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.client'))) STORED,
  status      VARCHAR(30) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.status'))) STORED,
  PRIMARY KEY (rec_key), KEY ix_invoices_client (client_code), KEY ix_invoices_status (status),
  CONSTRAINT ck_invoices_json CHECK (JSON_VALID(doc))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vendors (
  rec_key     VARCHAR(20) NOT NULL,
  pos         INT         NOT NULL DEFAULT 0,
  doc         LONGTEXT    NOT NULL,
  deleted     TINYINT(1)  NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  name        VARCHAR(190) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.name'))) STORED,
  vendor_type VARCHAR(80)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.type'))) STORED,
  PRIMARY KEY (rec_key),
  CONSTRAINT ck_vendors_json CHECK (JSON_VALID(doc))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- uploaded documents (Data Entry → documents, OCR)
CREATE TABLE IF NOT EXISTS documents (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cand_id      VARCHAR(40)  NOT NULL,
  check_key    VARCHAR(60)  NOT NULL COMMENT 'data-entry form, e.g. identity, education',
  file_name    VARCHAR(255) NOT NULL,
  mime_type    VARCHAR(120) NOT NULL,
  size_bytes   INT UNSIGNED NOT NULL,
  content      LONGBLOB     NOT NULL,
  ocr_text     MEDIUMTEXT   NULL,
  ocr_conf     DECIMAL(5,2) NULL,
  ocr_fields   JSON         NULL COMMENT 'fields read from the document and applied to the form',
  uploaded_by  INT UNSIGNED NULL,
  uploaded_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_documents_case (cand_id, check_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- vendor verification (checks assigned to external vendors)
CREATE TABLE IF NOT EXISTS vendor_assignments (
  rec_key     VARCHAR(40) NOT NULL,
  pos         INT         NOT NULL DEFAULT 0,
  doc         LONGTEXT    NOT NULL,
  deleted     TINYINT(1)  NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  vendor_id   VARCHAR(20)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.vendorId'))) STORED,
  cand_id     VARCHAR(40)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.cand'))) STORED,
  client_code VARCHAR(20)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.client'))) STORED,
  status      VARCHAR(40)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.status'))) STORED,
  result      VARCHAR(60)  GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(doc, '$.result'))) STORED,
  PRIMARY KEY (rec_key), KEY ix_va_vendor (vendor_id), KEY ix_va_cand (cand_id), KEY ix_va_status (status),
  CONSTRAINT ck_vendor_assignments_json CHECK (JSON_VALID(doc))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- client escalation matrix + escalations raised
CREATE TABLE IF NOT EXISTS escalation_matrix (
  client_code VARCHAR(20) NOT NULL,
  levels      JSON        NOT NULL COMMENT '[{level, role, name, email, hours}] in reporting order',
  cc          VARCHAR(500) NULL COMMENT 'always copied (comma-separated emails)',
  auto_tat    TINYINT(1)  NOT NULL DEFAULT 0 COMMENT 'raise an escalation automatically when a case breaches its TAT',
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (client_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS escalations (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  client_code   VARCHAR(20)  NOT NULL,
  cand_id       VARCHAR(40)  NULL,
  category      VARCHAR(60)  NOT NULL,
  severity      VARCHAR(20)  NOT NULL DEFAULT 'Medium',
  subject       VARCHAR(255) NOT NULL,
  details       TEXT         NOT NULL,
  status        VARCHAR(20)  NOT NULL DEFAULT 'Open' COMMENT 'Open | Resolved | Cancelled',
  level         TINYINT      NOT NULL DEFAULT 1 COMMENT 'current escalation level',
  next_at       DATETIME     NULL COMMENT 'when it moves to the next level if still open (UTC)',
  resolution    TEXT         NULL,
  raised_by     INT UNSIGNED NULL,
  raised_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at   DATETIME     NULL,
  PRIMARY KEY (id), KEY ix_esc_client (client_code), KEY ix_esc_due (status, next_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS escalation_events (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  escalation_id INT UNSIGNED NOT NULL,
  level         TINYINT      NULL,
  action        VARCHAR(60)  NOT NULL,
  note          TEXT         NULL,
  by_user       INT UNSIGNED NULL,
  at            DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id), KEY ix_escev (escalation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- every email the server sends (escalations, vendor notices …)
CREATE TABLE IF NOT EXISTS mail_log (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  to_addr     VARCHAR(1000) NOT NULL,
  cc_addr     VARCHAR(1000) NULL,
  subject     VARCHAR(255)  NOT NULL,
  body        MEDIUMTEXT    NULL,
  context     VARCHAR(80)   NULL COMMENT 'escalation:12, vendor:VA-0001 …',
  status      VARCHAR(20)   NOT NULL COMMENT 'sent | failed | not-configured',
  error       VARCHAR(500)  NULL,
  sent_by     INT UNSIGNED  NULL,
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id), KEY ix_mail_ctx (context)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- Zoho Mail / Zoho Cliq (each person connects their own Zoho account)
CREATE TABLE IF NOT EXISTS zoho_accounts (
  user_id         INT UNSIGNED NOT NULL,
  dc              VARCHAR(10)  NOT NULL COMMENT 'Zoho data centre: in, com, eu …',
  email           VARCHAR(190) NULL,
  display_name    VARCHAR(150) NULL,
  mail_account_id VARCHAR(40)  NULL,
  refresh_token   VARCHAR(600) NOT NULL COMMENT 'encrypted (AES-256-GCM)',
  access_token    VARCHAR(600) NULL COMMENT 'encrypted',
  expires_at      DATETIME     NULL,
  scopes          VARCHAR(600) NULL,
  connected_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zoho_mail_edits (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL,
  message_id    VARCHAR(40)  NOT NULL,
  folder_id     VARCHAR(40)  NULL,
  from_addr     VARCHAR(255) NULL,
  received_at   DATETIME     NULL,
  subject_orig  VARCHAR(500) NULL,
  body_orig     MEDIUMTEXT   NOT NULL COMMENT 'the email exactly as received — never changed',
  subject_edit  VARCHAR(500) NULL,
  body_edit     MEDIUMTEXT   NOT NULL,
  note          VARCHAR(500) NULL,
  edited_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_zme (user_id, message_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- Zoho Mail sync (each person's own mailbox, stored in MySQL)
-- One row per person: how Square reaches their Zoho mailbox. Secrets (app password, client secret) are encrypted (AES-256-GCM).
--   mode 'imap' = Zoho login + app-specific password (IMAP to read every folder, SMTP to send)
--   mode 'api'  = Zoho OAuth (Connect Zoho) with the person's own API client, or the server's ZOHO_CLIENT_ID
CREATE TABLE IF NOT EXISTS zoho_mail_configs (
  user_id         INT UNSIGNED NOT NULL,
  mode            ENUM('imap','api') NOT NULL DEFAULT 'imap',
  email           VARCHAR(190) NOT NULL COMMENT 'mailbox address',
  display_name    VARCHAR(150) NULL,
  aliases         VARCHAR(1000) NULL COMMENT 'other addresses that count as "sent by me", comma-separated',
  login_user      VARCHAR(190) NULL COMMENT 'Zoho sign-in name for IMAP/SMTP (usually the email)',
  app_password    VARCHAR(600) NULL COMMENT 'encrypted',
  account_type    ENUM('org','personal','custom') NOT NULL DEFAULT 'org',
  dc              VARCHAR(10)  NOT NULL DEFAULT 'in',
  imap_host       VARCHAR(120) NULL,
  imap_port       SMALLINT UNSIGNED NOT NULL DEFAULT 993,
  smtp_host       VARCHAR(120) NULL,
  smtp_port       SMALLINT UNSIGNED NOT NULL DEFAULT 465,
  client_id       VARCHAR(120) NULL COMMENT 'own Zoho API client (optional, mode api)',
  client_secret   VARCHAR(600) NULL COMMENT 'encrypted',
  sync_enabled    TINYINT(1)   NOT NULL DEFAULT 1,
  sync_minutes    SMALLINT UNSIGNED NOT NULL DEFAULT 2,
  include_junk    TINYINT(1)   NOT NULL DEFAULT 0 COMMENT 'also store Spam and Trash',
  history_from    DATE         NULL COMMENT 'NULL = the whole mailbox',
  status          VARCHAR(20)  NOT NULL DEFAULT 'new' COMMENT 'new | running | ok | error | auth',
  progress        VARCHAR(500) NULL COMMENT 'JSON while an import runs',
  last_sync_at    DATETIME     NULL,
  last_ok_at      DATETIME     NULL,
  last_error      VARCHAR(1000) NULL,
  fail_count      INT UNSIGNED NOT NULL DEFAULT 0,
  next_sync_at    DATETIME     NULL,
  lock_until      DATETIME     NULL,
  lock_by         VARCHAR(64)  NULL,
  verified_at     DATETIME     NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  KEY ix_zmc_due (sync_enabled, next_sync_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zoho_mail_folders (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         INT UNSIGNED NOT NULL,
  remote_id       VARCHAR(255) NOT NULL COMMENT 'IMAP path, or Zoho folderId (api)',
  name            VARCHAR(255) NOT NULL,
  kind            VARCHAR(12)  NOT NULL DEFAULT 'other' COMMENT 'inbox | sent | drafts | junk | trash | archive | other',
  synced          TINYINT(1)   NOT NULL DEFAULT 1 COMMENT '0 = not stored (drafts, or spam/trash when switched off)',
  present         TINYINT(1)   NOT NULL DEFAULT 1 COMMENT '0 = folder no longer exists in Zoho',
  uidvalidity     BIGINT UNSIGNED NULL,
  last_uid        BIGINT UNSIGNED NULL,
  server_count    INT UNSIGNED NULL,
  api_complete    TINYINT(1)   NOT NULL DEFAULT 0 COMMENT 'api: first full import finished',
  api_watermark   BIGINT UNSIGNED NULL COMMENT 'api: newest receivedTime stored (ms)',
  full_scan_at    DATETIME     NULL COMMENT 'last complete comparison with Zoho',
  synced_at       DATETIME     NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_zmf (user_id, remote_id(190))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zoho_mail_messages (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         INT UNSIGNED NOT NULL,
  folder_id       INT UNSIGNED NOT NULL,
  remote_key      VARCHAR(100) NOT NULL COMMENT 'imap: <uidvalidity>:<uid> · api: api:<messageId> · sent from Square, not yet seen in Zoho: app:<id>',
  remote_uid      BIGINT UNSIGNED NULL,
  remote_id       VARCHAR(64)  NULL COMMENT 'Zoho messageId (api)',
  message_id      VARCHAR(500) NULL COMMENT 'Message-ID header',
  in_reply_to     VARCHAR(500) NULL,
  references_hdr  TEXT         NULL,
  thread_key      CHAR(40)     NOT NULL,
  direction       ENUM('in','out') NOT NULL,
  from_addr       VARCHAR(320) NULL,
  from_name       VARCHAR(255) NULL,
  to_addrs        TEXT         NULL,
  cc_addrs        TEXT         NULL,
  bcc_addrs       TEXT         NULL,
  reply_to        VARCHAR(500) NULL,
  subject         VARCHAR(1000) NULL,
  snippet         VARCHAR(300) NULL,
  body_html       LONGTEXT     NULL,
  body_text       LONGTEXT     NULL,
  body_note       VARCHAR(255) NULL COMMENT 'set when the body could not be stored in full',
  attach_count    SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  is_read         TINYINT(1)   NOT NULL DEFAULT 0,
  is_flagged      TINYINT(1)   NOT NULL DEFAULT 0,
  is_answered     TINYINT(1)   NOT NULL DEFAULT 0,
  sent_at         DATETIME     NULL COMMENT 'Date header (UTC)',
  received_at     DATETIME     NOT NULL COMMENT 'arrival in the mailbox (UTC)',
  size_bytes      INT UNSIGNED NULL,
  remote_deleted  TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '1 = removed from Zoho; kept here',
  hidden          TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '1 = deleted by the person in Square',
  raw_pending     LONGTEXT     NULL COMMENT 'sent from Square: raw message until it is found in Zoho',
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_zmm (user_id, folder_id, remote_key),
  KEY ix_zmm_list (user_id, folder_id, received_at),
  KEY ix_zmm_time (user_id, received_at),
  KEY ix_zmm_thread (user_id, thread_key),
  KEY ix_zmm_msgid (user_id, message_id(190)),
  FULLTEXT KEY ft_zmm (subject, from_addr, from_name, to_addrs, body_text),
  CONSTRAINT fk_zmm_folder FOREIGN KEY (folder_id) REFERENCES zoho_mail_folders (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zoho_mail_attachments (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  message_pk      BIGINT UNSIGNED NOT NULL,
  user_id         INT UNSIGNED NOT NULL,
  filename        VARCHAR(255) NOT NULL,
  mime            VARCHAR(150) NULL,
  size_bytes      INT UNSIGNED NULL,
  content_id      VARCHAR(255) NULL,
  inline_part     TINYINT(1)   NOT NULL DEFAULT 0,
  part_ref        VARCHAR(100) NULL COMMENT 'IMAP part number or Zoho attachmentId — to fetch from Zoho when not stored',
  data            LONGBLOB     NULL COMMENT 'NULL when larger than the storage limit; downloaded from Zoho on request',
  PRIMARY KEY (id),
  KEY ix_zma_msg (message_pk),
  CONSTRAINT fk_zma_msg FOREIGN KEY (message_pk) REFERENCES zoho_mail_messages (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zoho_mail_sync_runs (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         INT UNSIGNED NOT NULL,
  trigger_src     VARCHAR(12)  NOT NULL COMMENT 'schedule | manual | send | settings',
  started_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at     DATETIME     NULL,
  status          VARCHAR(12)  NOT NULL DEFAULT 'running',
  added           INT UNSIGNED NOT NULL DEFAULT 0,
  updated         INT UNSIGNED NOT NULL DEFAULT 0,
  removed         INT UNSIGNED NOT NULL DEFAULT 0,
  folders         SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  error           VARCHAR(1000) NULL,
  PRIMARY KEY (id),
  KEY ix_zmr_user (user_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Every address on every stored email (from / to / cc / bcc), one row each: exact matching of Client Master contacts
CREATE TABLE IF NOT EXISTS zoho_mail_addrs (
  message_pk      BIGINT UNSIGNED NOT NULL,
  user_id         INT UNSIGNED NOT NULL,
  addr            VARCHAR(320) NOT NULL COMMENT 'lower-case email address',
  role            VARCHAR(4)   NOT NULL COMMENT 'from | to | cc | bcc',
  PRIMARY KEY (message_pk, role, addr(190)),
  KEY ix_zmad_user_addr (user_id, addr(190)),
  CONSTRAINT fk_zmad_msg FOREIGN KEY (message_pk) REFERENCES zoho_mail_messages (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A person's own Zoho API client (Client ID + encrypted secret) for "Connect Zoho": Zoho Cliq and the OAuth way of Zoho Mail
CREATE TABLE IF NOT EXISTS zoho_oauth_clients (
  user_id         INT UNSIGNED NOT NULL,
  client_id       VARCHAR(120) NOT NULL,
  client_secret   VARCHAR(600) NOT NULL COMMENT 'encrypted',
  dc              VARCHAR(10)  NOT NULL DEFAULT 'in',
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- candidate document upload links (Document Collection → Upload link)
CREATE TABLE IF NOT EXISTS upload_links (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  token_hash      CHAR(64)     NOT NULL COMMENT 'SHA-256 of the link token (the token itself is never stored)',
  cand_id         VARCHAR(40)  NOT NULL,
  cand_name       VARCHAR(255) NOT NULL DEFAULT '',
  client_code     VARCHAR(40)  NULL,
  client_name     VARCHAR(255) NULL,
  batch_id        VARCHAR(40)  NULL,
  docs            JSON         NOT NULL COMMENT '[{ key: doc:<document>, doc, checks[] }]',
  created_by      INT UNSIGNED NULL,
  created_by_name VARCHAR(255) NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at      DATETIME     NOT NULL,
  revoked_at      DATETIME     NULL,
  sent_to         VARCHAR(320) NULL,
  sent_at         DATETIME     NULL,
  opened_at       DATETIME     NULL,
  last_upload_at  DATETIME     NULL,
  upload_count    INT UNSIGNED NOT NULL DEFAULT 0,
  submitted_at    DATETIME     NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ul_token (token_hash),
  KEY ix_ul_cand (cand_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS upload_link_files (
  link_id  INT UNSIGNED NOT NULL,
  doc_id   INT UNSIGNED NOT NULL,
  PRIMARY KEY (link_id, doc_id),
  KEY ix_ulf_doc (doc_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

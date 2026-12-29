-- Square · BGV Verification — MySQL 8.0+ / MariaDB 10.6+
-- Run by `npm run db:setup` (safe to run again: only missing tables are created, no data is touched).
-- Later changes to these tables are in src/migrations.js, applied by db:setup and when the API starts.

-- ---------- sign-in accounts ----------
CREATE TABLE IF NOT EXISTS app_users (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email          VARCHAR(190) NOT NULL,
  name           VARCHAR(190) NOT NULL,
  role_id        VARCHAR(40)  NOT NULL COMMENT 'screen profile of the role (rbac_roles.base)',
  staff_id       VARCHAR(60)  NULL COMMENT 'staff.rec_key',
  client_code    VARCHAR(60)  NULL COMMENT 'client portal accounts: clients.rec_key',
  password_hash  VARCHAR(100) NOT NULL,
  must_change_pw TINYINT(1)   NOT NULL DEFAULT 1,
  active         TINYINT(1)   NOT NULL DEFAULT 1,
  failed_logins  INT          NOT NULL DEFAULT 0,
  locked_until   DATETIME     NULL,
  last_login_at  DATETIME     NULL,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_app_users_email (email), KEY ix_app_users_staff (staff_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- settings and list documents ----------
CREATE TABLE IF NOT EXISTS kv_store (
  scope      VARCHAR(40)  NOT NULL COMMENT 'global, or u:<user id>',
  k          VARCHAR(120) NOT NULL,
  v          LONGTEXT     NOT NULL,
  updated_by INT UNSIGNED NULL,
  updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (scope, k)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS collection_docs (
  name       VARCHAR(40)  NOT NULL,
  doc        LONGTEXT     NOT NULL,
  updated_by INT UNSIGNED NULL,
  updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- record collections (one row per record, the record itself in doc) ----------
CREATE TABLE IF NOT EXISTS candidates (
  rec_key     VARCHAR(60)  NOT NULL,
  pos         INT          NOT NULL DEFAULT 0,
  doc         LONGTEXT     NOT NULL,
  deleted     TINYINT(1)   NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  name        VARCHAR(255) GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.name')), 255)) STORED,
  client_code VARCHAR(60)  GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.client')), 60)) STORED,
  status      VARCHAR(120) GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.status')), 120)) STORED,
  stage       VARCHAR(60)  GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.group')), 60)) STORED,
  batch_id    VARCHAR(60)  GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.batchId')), 60)) STORED,
  package     VARCHAR(120) GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.pkg')), 120)) STORED,
  email       VARCHAR(190) GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.email')), 190)) STORED,
  mobile      VARCHAR(40)  GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.mobile')), 40)) STORED,
  PRIMARY KEY (rec_key), KEY ix_cand_client (client_code), KEY ix_cand_status (status), KEY ix_cand_batch (batch_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS batches (
  rec_key     VARCHAR(60)  NOT NULL,
  pos         INT          NOT NULL DEFAULT 0,
  doc         LONGTEXT     NOT NULL,
  deleted     TINYINT(1)   NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  client_code VARCHAR(60)  GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.client')), 60)) STORED,
  status      VARCHAR(120) GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.status')), 120)) STORED,
  crt         VARCHAR(190) GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.crt')), 190)) STORED,
  PRIMARY KEY (rec_key), KEY ix_batch_client (client_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS staff (
  rec_key     VARCHAR(60)  NOT NULL,
  pos         INT          NOT NULL DEFAULT 0,
  doc         LONGTEXT     NOT NULL,
  deleted     TINYINT(1)   NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  name        VARCHAR(190) GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.name')), 190)) STORED,
  role        VARCHAR(80)  GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.role')), 80)) STORED,
  status      VARCHAR(60)  GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.status')), 60)) STORED,
  PRIMARY KEY (rec_key), KEY ix_staff_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clients (
  rec_key     VARCHAR(60)  NOT NULL COMMENT 'client short code',
  pos         INT          NOT NULL DEFAULT 0,
  doc         LONGTEXT     NOT NULL,
  deleted     TINYINT(1)   NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  name        VARCHAR(255) GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.name')), 255)) STORED,
  status      VARCHAR(60)  GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.status')), 60)) STORED,
  gstin       VARCHAR(30)  GENERATED ALWAYS AS (LEFT(JSON_UNQUOTE(JSON_EXTRACT(doc, '$.gstin')), 30)) STORED,
  PRIMARY KEY (rec_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inbound_emails     (rec_key VARCHAR(60) NOT NULL, pos INT NOT NULL DEFAULT 0, doc LONGTEXT NOT NULL, deleted TINYINT(1) NOT NULL DEFAULT 0, updated_by INT UNSIGNED NULL, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (rec_key)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS duplicate_matches  (rec_key VARCHAR(60) NOT NULL, pos INT NOT NULL DEFAULT 0, doc LONGTEXT NOT NULL, deleted TINYINT(1) NOT NULL DEFAULT 0, updated_by INT UNSIGNED NULL, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (rec_key)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS third_party_checks (rec_key VARCHAR(60) NOT NULL, pos INT NOT NULL DEFAULT 0, doc LONGTEXT NOT NULL, deleted TINYINT(1) NOT NULL DEFAULT 0, updated_by INT UNSIGNED NULL, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (rec_key)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS qc_errors          (rec_key VARCHAR(60) NOT NULL, pos INT NOT NULL DEFAULT 0, doc LONGTEXT NOT NULL, deleted TINYINT(1) NOT NULL DEFAULT 0, updated_by INT UNSIGNED NULL, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (rec_key)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS invoices           (rec_key VARCHAR(60) NOT NULL, pos INT NOT NULL DEFAULT 0, doc LONGTEXT NOT NULL, deleted TINYINT(1) NOT NULL DEFAULT 0, updated_by INT UNSIGNED NULL, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (rec_key)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS vendors            (rec_key VARCHAR(60) NOT NULL, pos INT NOT NULL DEFAULT 0, doc LONGTEXT NOT NULL, deleted TINYINT(1) NOT NULL DEFAULT 0, updated_by INT UNSIGNED NULL, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (rec_key)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS vendor_assignments (rec_key VARCHAR(60) NOT NULL, pos INT NOT NULL DEFAULT 0, doc LONGTEXT NOT NULL, deleted TINYINT(1) NOT NULL DEFAULT 0, updated_by INT UNSIGNED NULL, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (rec_key)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- candidate documents ----------
CREATE TABLE IF NOT EXISTS documents (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cand_id     VARCHAR(40)  NOT NULL,
  check_key   VARCHAR(60)  NOT NULL,
  file_name   VARCHAR(255) NOT NULL,
  mime_type   VARCHAR(100) NOT NULL,
  size_bytes  INT UNSIGNED NOT NULL DEFAULT 0,
  content     LONGBLOB     NOT NULL,
  ocr_text    MEDIUMTEXT   NULL,
  ocr_conf    DECIMAL(6,2) NULL,
  ocr_fields  LONGTEXT     NULL,
  uploaded_by INT UNSIGNED NULL,
  uploaded_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id), KEY ix_doc_cand (cand_id, check_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- escalations and outgoing email log ----------
CREATE TABLE IF NOT EXISTS escalation_matrix (
  client_code VARCHAR(60)  NOT NULL,
  levels      LONGTEXT     NOT NULL,
  cc          TEXT         NULL,
  auto_tat    TINYINT(1)   NOT NULL DEFAULT 0,
  updated_by  INT UNSIGNED NULL,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (client_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS escalations (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  client_code VARCHAR(60)  NOT NULL,
  cand_id     VARCHAR(60)  NULL,
  category    VARCHAR(60)  NOT NULL,
  severity    VARCHAR(20)  NOT NULL DEFAULT 'Medium',
  subject     VARCHAR(255) NOT NULL,
  details     TEXT         NOT NULL,
  level       INT          NOT NULL DEFAULT 1,
  status      VARCHAR(20)  NOT NULL DEFAULT 'Open',
  resolution  TEXT         NULL,
  next_at     DATETIME     NULL,
  raised_by   INT UNSIGNED NULL,
  raised_at   DATETIME     NOT NULL DEFAULT (UTC_TIMESTAMP()),
  resolved_at DATETIME     NULL,
  PRIMARY KEY (id), KEY ix_esc_open (status, next_at), KEY ix_esc_cand (cand_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS escalation_events (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  escalation_id INT UNSIGNED NOT NULL,
  level         INT          NULL,
  action        VARCHAR(60)  NOT NULL,
  note          TEXT         NULL,
  by_user       INT UNSIGNED NULL,
  at            DATETIME     NOT NULL DEFAULT (UTC_TIMESTAMP()),
  PRIMARY KEY (id), KEY ix_ev_esc (escalation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mail_log (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  to_addr    TEXT         NULL,
  cc_addr    TEXT         NULL,
  subject    VARCHAR(255) NOT NULL,
  body       MEDIUMTEXT   NULL,
  context    VARCHAR(120) NULL,
  status     VARCHAR(20)  NOT NULL,
  error      VARCHAR(500) NULL,
  sent_by    INT UNSIGNED NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id), KEY ix_ml_ctx (context)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Zoho: OAuth accounts, mailboxes, stored emails ----------
CREATE TABLE IF NOT EXISTS zoho_accounts (
  user_id         INT UNSIGNED NOT NULL,
  dc              VARCHAR(10)  NOT NULL DEFAULT 'in',
  refresh_token   TEXT         NULL,
  access_token    TEXT         NULL,
  expires_at      DATETIME     NULL,
  scopes          TEXT         NULL,
  mail_account_id VARCHAR(60)  NULL,
  email           VARCHAR(320) NULL,
  display_name    VARCHAR(190) NULL,
  connected_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zoho_oauth_clients (
  user_id       INT UNSIGNED NOT NULL,
  client_id     VARCHAR(190) NOT NULL,
  client_secret TEXT         NOT NULL,
  dc            VARCHAR(10)  NOT NULL DEFAULT 'in',
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zoho_mail_configs (
  user_id       INT UNSIGNED NOT NULL,
  mode          VARCHAR(10)  NOT NULL DEFAULT 'imap',
  email         VARCHAR(320) NOT NULL DEFAULT '',
  display_name  VARCHAR(150) NULL,
  aliases       VARCHAR(1000) NULL,
  login_user    VARCHAR(320) NULL,
  app_password  TEXT         NULL,
  account_type  VARCHAR(20)  NOT NULL DEFAULT 'org',
  dc            VARCHAR(10)  NOT NULL DEFAULT 'in',
  imap_host     VARCHAR(190) NULL,
  imap_port     INT          NULL,
  smtp_host     VARCHAR(190) NULL,
  smtp_port     INT          NULL,
  client_id     VARCHAR(190) NULL,
  client_secret TEXT         NULL,
  sync_enabled  TINYINT(1)   NOT NULL DEFAULT 1,
  sync_minutes  INT          NOT NULL DEFAULT 2,
  include_junk  TINYINT(1)   NOT NULL DEFAULT 0,
  history_from  DATE         NULL,
  status        VARCHAR(20)  NOT NULL DEFAULT 'new',
  last_error    VARCHAR(1000) NULL,
  fail_count    INT          NOT NULL DEFAULT 0,
  progress      TEXT         NULL,
  verified_at   DATETIME     NULL,
  last_sync_at  DATETIME     NULL,
  last_ok_at    DATETIME     NULL,
  next_sync_at  DATETIME     NULL,
  lock_until    DATETIME     NULL,
  lock_by       VARCHAR(120) NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id), KEY ix_zmc_due (sync_enabled, next_sync_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zoho_mail_folders (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL,
  remote_id     VARCHAR(255) NOT NULL,
  name          VARCHAR(255) NOT NULL,
  kind          VARCHAR(20)  NOT NULL DEFAULT 'other',
  synced        TINYINT(1)   NOT NULL DEFAULT 1,
  present       TINYINT(1)   NOT NULL DEFAULT 1,
  uidvalidity   VARCHAR(40)  NULL,
  last_uid      BIGINT UNSIGNED NULL,
  server_count  INT          NULL,
  api_watermark BIGINT       NULL,
  api_complete  TINYINT(1)   NOT NULL DEFAULT 0,
  synced_at     DATETIME     NULL,
  full_scan_at  DATETIME     NULL,
  PRIMARY KEY (id), UNIQUE KEY uq_zmf (user_id, remote_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS zoho_mail_messages (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id        INT UNSIGNED NOT NULL,
  folder_id      INT UNSIGNED NOT NULL,
  remote_key     VARCHAR(190) NOT NULL,
  remote_uid     BIGINT UNSIGNED NULL,
  remote_id      VARCHAR(190) NULL,
  message_id     VARCHAR(500) NULL,
  in_reply_to    VARCHAR(500) NULL,
  references_hdr TEXT         NULL,
  thread_key     VARCHAR(190) NOT NULL,
  direction      VARCHAR(3)   NOT NULL DEFAULT 'in',
  from_addr      VARCHAR(320) NULL,
  from_name      VARCHAR(255) NULL,
  to_addrs       MEDIUMTEXT   NULL,
  cc_addrs       MEDIUMTEXT   NULL,
  bcc_addrs      MEDIUMTEXT   NULL,
  reply_to       VARCHAR(500) NULL,
  subject        VARCHAR(1000) NULL,
  snippet        VARCHAR(500) NULL,
  body_html      LONGTEXT     NULL,
  body_text      LONGTEXT     NULL,
  body_note      VARCHAR(255) NULL,
  attach_count   INT          NOT NULL DEFAULT 0,
  is_read        TINYINT(1)   NOT NULL DEFAULT 0,
  is_flagged     TINYINT(1)   NOT NULL DEFAULT 0,
  is_answered    TINYINT(1)   NOT NULL DEFAULT 0,
  remote_deleted TINYINT(1)   NOT NULL DEFAULT 0,
  sent_at        DATETIME     NULL,
  received_at    DATETIME     NULL,
  size_bytes     INT UNSIGNED NULL,
  raw_pending    LONGBLOB     NULL,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_zmm (user_id, folder_id, remote_key), KEY ix_zmm_thread (user_id, thread_key), KEY ix_zmm_list (user_id, folder_id, received_at),
  KEY ix_zmm_mid (user_id, message_id(190)), KEY ix_zmm_reply (user_id, in_reply_to(190))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zoho_mail_attachments (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  message_pk  INT UNSIGNED NOT NULL,
  user_id     INT UNSIGNED NOT NULL,
  filename    VARCHAR(255) NOT NULL,
  mime        VARCHAR(150) NULL,
  size_bytes  INT UNSIGNED NULL,
  content_id  VARCHAR(255) NULL,
  inline_part TINYINT(1)   NOT NULL DEFAULT 0,
  part_ref    VARCHAR(100) NULL,
  data        LONGBLOB     NULL,
  PRIMARY KEY (id), KEY ix_zma_msg (message_pk)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zoho_mail_addrs (
  message_pk INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  addr       VARCHAR(320) NOT NULL,
  role       VARCHAR(5)   NOT NULL,
  PRIMARY KEY (message_pk, role, addr(190)), KEY ix_zmad (user_id, addr(190))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zoho_mail_sync_runs (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  trigger_src VARCHAR(20)  NULL,
  started_at  DATETIME     NOT NULL,
  finished_at DATETIME     NULL,
  status      VARCHAR(20)  NOT NULL DEFAULT 'running',
  added       INT          NOT NULL DEFAULT 0,
  updated     INT          NOT NULL DEFAULT 0,
  removed     INT          NOT NULL DEFAULT 0,
  folders     INT          NOT NULL DEFAULT 0,
  error       VARCHAR(1000) NULL,
  PRIMARY KEY (id), KEY ix_zmr (user_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS zoho_mail_edits (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id      INT UNSIGNED NOT NULL,
  message_id   VARCHAR(190) NOT NULL,
  folder_id    VARCHAR(60)  NULL,
  from_addr    VARCHAR(320) NULL,
  received_at  VARCHAR(40)  NULL,
  subject_orig VARCHAR(1000) NULL,
  body_orig    LONGTEXT     NULL,
  subject_edit VARCHAR(1000) NULL,
  body_edit    LONGTEXT     NULL,
  note         VARCHAR(500) NULL,
  edited_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_zme (user_id, message_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

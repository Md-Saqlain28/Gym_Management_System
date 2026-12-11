-- Expand legacy admin rows to support owner provisioned trainers.
ALTER TABLE "admins" ALTER COLUMN "username" DROP NOT NULL;
ALTER TABLE "admins" ALTER COLUMN "password_hash" DROP NOT NULL;
ALTER TABLE "admins" ADD COLUMN "full_name" VARCHAR(100);
ALTER TABLE "admins" ADD COLUMN "email" VARCHAR(150);
ALTER TABLE "admins" ADD COLUMN "mobile" VARCHAR(20);
ALTER TABLE "admins" ADD COLUMN "role" VARCHAR(20) NOT NULL DEFAULT 'trainer';
ALTER TABLE "admins" ADD COLUMN "totp_secret_encrypted" TEXT;
ALTER TABLE "admins" ADD COLUMN "totp_enabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "admins" ADD COLUMN "last_totp_step" INTEGER;
ALTER TABLE "admins" ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "admins" ADD COLUMN "failed_attempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "admins" ADD COLUMN "locked_until" TIMESTAMPTZ;
ALTER TABLE "admins" ADD COLUMN "created_by" INTEGER;
ALTER TABLE "admins" ADD COLUMN "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "admins" ADD COLUMN "must_change_password" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "admins_email_key" ON "admins"("email");
-- Disable legacy seeded admins that have no owner supplied contact details.
UPDATE "admins" SET "is_active" = false WHERE "email" IS NULL;
CREATE UNIQUE INDEX "admins_single_owner_key" ON "admins"("role") WHERE "role" = 'owner';

CREATE TABLE "admin_invites" (
  "id" SERIAL NOT NULL,
  "admin_id" INTEGER NOT NULL,
  "token_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMPTZ NOT NULL,
  "used_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "admin_invites_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admin_invites_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admins"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "admin_invites_token_hash_key" ON "admin_invites"("token_hash");

CREATE TABLE "admin_backup_codes" (
  "id" SERIAL NOT NULL,
  "admin_id" INTEGER NOT NULL,
  "code_hash" TEXT NOT NULL,
  "used_at" TIMESTAMPTZ,
  CONSTRAINT "admin_backup_codes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admin_backup_codes_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admins"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "admin_sessions" (
  "id" SERIAL NOT NULL,
  "admin_id" INTEGER NOT NULL,
  "token_hash" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_active_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMPTZ NOT NULL,
  "revoked_at" TIMESTAMPTZ,
  "ip" VARCHAR(64),
  "user_agent" TEXT,
  CONSTRAINT "admin_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admin_sessions_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admins"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "admin_sessions_token_hash_key" ON "admin_sessions"("token_hash");

CREATE TABLE "login_audit" (
  "id" SERIAL NOT NULL,
  "email_attempted" VARCHAR(150) NOT NULL,
  "admin_id" INTEGER,
  "event" VARCHAR(30) NOT NULL,
  "ip" VARCHAR(64),
  "user_agent" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "login_audit_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "login_audit_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

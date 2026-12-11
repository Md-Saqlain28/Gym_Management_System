CREATE TABLE "admin_login_challenges" (
  "id" SERIAL NOT NULL,
  "admin_id" INTEGER NOT NULL,
  "token_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMPTZ NOT NULL,
  "used_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "admin_login_challenges_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admin_login_challenges_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admins"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "admin_login_challenges_token_hash_key" ON "admin_login_challenges"("token_hash");
CREATE INDEX "admin_login_challenges_admin_expires_idx" ON "admin_login_challenges"("admin_id", "expires_at");

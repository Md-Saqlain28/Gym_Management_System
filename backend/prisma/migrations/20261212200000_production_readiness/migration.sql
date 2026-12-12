ALTER TABLE "members" ADD COLUMN "email" VARCHAR(150);

ALTER TABLE "payments" ALTER COLUMN "receipt_no" DROP NOT NULL;
ALTER TABLE "payments" ADD COLUMN "expires_at" TIMESTAMPTZ;
UPDATE "payments" SET "expires_at" = "created_at" + INTERVAL '7 days' WHERE "expires_at" IS NULL;
ALTER TABLE "payments" ALTER COLUMN "expires_at" SET NOT NULL;

ALTER TABLE "notifications" ADD COLUMN "created_by_admin_id" INTEGER;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_created_by_admin_id_fkey"
    FOREIGN KEY ("created_by_admin_id") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "notifications_created_by_admin_id_idx" ON "notifications"("created_by_admin_id");

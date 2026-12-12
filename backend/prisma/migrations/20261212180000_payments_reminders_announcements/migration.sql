CREATE TABLE "payments" (
    "id" SERIAL NOT NULL,
    "member_id" INTEGER NOT NULL,
    "membership_id" INTEGER,
    "provider" VARCHAR(30) NOT NULL DEFAULT 'razorpay',
    "provider_order_id" VARCHAR(100),
    "provider_payment_id" VARCHAR(100),
    "receipt_no" VARCHAR(20) NOT NULL,
    "plan_name" VARCHAR(50) NOT NULL,
    "custom_days" INTEGER,
    "start_date" DATE NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "payment_mode" VARCHAR(10) NOT NULL DEFAULT 'online',
    "payment_url" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notifications" (
    "id" SERIAL NOT NULL,
    "member_id" INTEGER NOT NULL,
    "type" VARCHAR(30) NOT NULL,
    "target_date" DATE NOT NULL,
    "channel" VARCHAR(20) NOT NULL DEFAULT 'dashboard',
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "announcements" (
    "id" SERIAL NOT NULL,
    "message" VARCHAR(500) NOT NULL,
    "starts_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ends_at" TIMESTAMPTZ,
    "created_by" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "payments_membership_id_key" ON "payments"("membership_id");
CREATE UNIQUE INDEX "payments_receipt_no_key" ON "payments"("receipt_no");
CREATE UNIQUE INDEX "payments_provider_order_id_key" ON "payments"("provider_order_id");
CREATE UNIQUE INDEX "payments_provider_payment_id_key" ON "payments"("provider_payment_id");
CREATE INDEX "payments_member_id_status_idx" ON "payments"("member_id", "status");
CREATE UNIQUE INDEX "notifications_member_id_type_target_date_key" ON "notifications"("member_id", "type", "target_date");
CREATE INDEX "notifications_target_date_type_idx" ON "notifications"("target_date", "type");
CREATE INDEX "announcements_starts_at_ends_at_idx" ON "announcements"("starts_at", "ends_at");

ALTER TABLE "payments" ADD CONSTRAINT "payments_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payments" ADD CONSTRAINT "payments_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

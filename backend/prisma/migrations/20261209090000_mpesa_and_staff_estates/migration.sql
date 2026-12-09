-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('MANUAL', 'MPESA_STK', 'MPESA_PAYBILL');

-- CreateEnum
CREATE TYPE "MpesaTxType" AS ENUM ('STK', 'C2B');

-- CreateEnum
CREATE TYPE "MpesaTxStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'UNMATCHED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "phone" TEXT,
ADD COLUMN     "staffEstateId" INTEGER;

-- AlterTable
ALTER TABLE "RentPayment" ADD COLUMN     "method" "PaymentMethod" NOT NULL DEFAULT 'MANUAL';

-- CreateTable
CREATE TABLE "MpesaTransaction" (
    "id" SERIAL NOT NULL,
    "type" "MpesaTxType" NOT NULL,
    "status" "MpesaTxStatus" NOT NULL DEFAULT 'PENDING',
    "tenantId" INTEGER,
    "paymentId" INTEGER,
    "phone" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "accountRef" TEXT NOT NULL,
    "monthPaid" TEXT NOT NULL,
    "checkoutRequestId" TEXT,
    "merchantRequestId" TEXT,
    "mpesaReceipt" TEXT,
    "payerName" TEXT,
    "resultCode" INTEGER,
    "resultDesc" TEXT,
    "rawCallback" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MpesaTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MpesaTransaction_paymentId_key" ON "MpesaTransaction"("paymentId");

-- CreateIndex
CREATE UNIQUE INDEX "MpesaTransaction_checkoutRequestId_key" ON "MpesaTransaction"("checkoutRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "MpesaTransaction_mpesaReceipt_key" ON "MpesaTransaction"("mpesaReceipt");

-- CreateIndex
CREATE INDEX "MpesaTransaction_status_idx" ON "MpesaTransaction"("status");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_staffEstateId_fkey" FOREIGN KEY ("staffEstateId") REFERENCES "Estate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MpesaTransaction" ADD CONSTRAINT "MpesaTransaction_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MpesaTransaction" ADD CONSTRAINT "MpesaTransaction_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "RentPayment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Data: if there is exactly one estate, attach existing guards/caretakers to it
-- so the guard login works straight after this migration.
UPDATE "User"
SET "staffEstateId" = (SELECT "id" FROM "Estate" ORDER BY "id" LIMIT 1)
WHERE "role" IN ('GUARD', 'CARETAKER')
  AND "staffEstateId" IS NULL
  AND (SELECT COUNT(*) FROM "Estate") = 1;

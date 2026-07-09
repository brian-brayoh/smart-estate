-- CreateEnum
CREATE TYPE "TenantStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'MOVED_OUT');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'CARETAKER';

-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "moveOutDate" TIMESTAMP(3),
ADD COLUMN     "status" "TenantStatus" NOT NULL DEFAULT 'ACTIVE';

-- CreateTable
CREATE TABLE "SmsReminder" (
    "id" SERIAL NOT NULL,
    "tenantId" INTEGER NOT NULL,
    "phone" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SmsReminder_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "SmsReminder" ADD CONSTRAINT "SmsReminder_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

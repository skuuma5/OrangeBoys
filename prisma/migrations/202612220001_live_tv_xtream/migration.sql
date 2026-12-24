-- CreateTable
CREATE TABLE IF NOT EXISTS "XtreamProvider" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Xtream Live TV',
    "serverUrl" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordEncrypted" TEXT NOT NULL,
    "allowPrivateNetwork" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "lastSyncedAt" TIMESTAMP(3),
    "lastStatus" TEXT,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "XtreamProvider_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveCategory" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isSelected" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveChannel" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "categoryId" TEXT,
    "externalStreamId" TEXT NOT NULL,
    "channelNumber" INTEGER,
    "name" TEXT NOT NULL,
    "logoUrl" TEXT,
    "epgChannelId" TEXT,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveChannel_pkey" PRIMARY KEY ("id")
);

-- Ensure columns exist if tables were previously pushed
ALTER TABLE "XtreamProvider" ADD COLUMN IF NOT EXISTS "isPublished" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "LiveCategory" ADD COLUMN IF NOT EXISTS "isSelected" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "LiveChannel" ADD COLUMN IF NOT EXISTS "channelNumber" INTEGER;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LiveCategory_providerId_sortOrder_idx" ON "LiveCategory"("providerId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "LiveCategory_providerId_externalId_key" ON "LiveCategory"("providerId", "externalId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LiveChannel_providerId_categoryId_idx" ON "LiveChannel"("providerId", "categoryId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LiveChannel_providerId_channelNumber_idx" ON "LiveChannel"("providerId", "channelNumber");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LiveChannel_name_idx" ON "LiveChannel"("name");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "LiveChannel_providerId_externalStreamId_key" ON "LiveChannel"("providerId", "externalStreamId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "LiveCategory" ADD CONSTRAINT "LiveCategory_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "XtreamProvider"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "LiveChannel" ADD CONSTRAINT "LiveChannel_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "XtreamProvider"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "LiveChannel" ADD CONSTRAINT "LiveChannel_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "LiveCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

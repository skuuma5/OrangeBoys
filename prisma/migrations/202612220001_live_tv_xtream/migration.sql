-- CreateTable
CREATE TABLE "XtreamProvider" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Xtream Live TV',
    "serverUrl" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordEncrypted" TEXT NOT NULL,
    "allowPrivateNetwork" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastSyncedAt" TIMESTAMP(3),
    "lastStatus" TEXT,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "XtreamProvider_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveCategory" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveChannel" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "categoryId" TEXT,
    "externalStreamId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "logoUrl" TEXT,
    "epgChannelId" TEXT,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveChannel_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LiveCategory_providerId_sortOrder_idx" ON "LiveCategory"("providerId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "LiveCategory_providerId_externalId_key" ON "LiveCategory"("providerId", "externalId");

-- CreateIndex
CREATE INDEX "LiveChannel_providerId_categoryId_idx" ON "LiveChannel"("providerId", "categoryId");

-- CreateIndex
CREATE INDEX "LiveChannel_name_idx" ON "LiveChannel"("name");

-- CreateIndex
CREATE UNIQUE INDEX "LiveChannel_providerId_externalStreamId_key" ON "LiveChannel"("providerId", "externalStreamId");

-- AddForeignKey
ALTER TABLE "LiveCategory" ADD CONSTRAINT "LiveCategory_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "XtreamProvider"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveChannel" ADD CONSTRAINT "LiveChannel_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "XtreamProvider"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveChannel" ADD CONSTRAINT "LiveChannel_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "LiveCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

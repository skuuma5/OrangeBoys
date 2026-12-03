-- CreateTable
CREATE TABLE IF NOT EXISTS "WatchlistItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'WANT_TO_WATCH',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WatchlistItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "WatchlistItem_userId_contentId_key" ON "WatchlistItem"("userId", "contentId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "WatchlistItem_userId_status_idx" ON "WatchlistItem"("userId", "status");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WatchlistItem_userId_fkey') THEN
        ALTER TABLE "WatchlistItem" ADD CONSTRAINT "WatchlistItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WatchlistItem_contentId_fkey') THEN
        ALTER TABLE "WatchlistItem" ADD CONSTRAINT "WatchlistItem_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "Content"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- Migrate existing implicit _UserWatchlist entries into WatchlistItem safely
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '_UserWatchlist') THEN
        INSERT INTO "WatchlistItem" ("id", "userId", "contentId", "status", "createdAt", "updatedAt")
        SELECT
            'wl_' || md5("B" || ':' || "A"),
            "B",
            "A",
            'WANT_TO_WATCH',
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
        FROM "_UserWatchlist"
        ON CONFLICT ("userId", "contentId") DO NOTHING;

        DROP TABLE "_UserWatchlist";
    END IF;
END $$;

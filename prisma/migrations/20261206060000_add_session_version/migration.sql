-- Session invalidation: bump sessionVersion to reject all previously signed sessions.
ALTER TABLE "User" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;

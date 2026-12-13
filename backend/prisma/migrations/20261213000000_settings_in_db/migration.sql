-- AlterTable
ALTER TABLE `categories` ADD COLUMN `partner_discount` INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `warehouse_settings` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `low_stock_threshold` INTEGER NOT NULL DEFAULT 10,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

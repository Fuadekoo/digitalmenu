-- =============================================================================
-- Multiple payment accounts (banks / mobile money) instead of a single set of
-- bank fields on the organization. Existing bank details are copied over.
-- =============================================================================

CREATE TABLE `bankAccount` (
    `id` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL DEFAULT 'bank',
    `bankName` VARCHAR(191) NOT NULL,
    `accountName` VARCHAR(191) NOT NULL,
    `accountNumber` VARCHAR(191) NOT NULL,
    `logo` VARCHAR(191) NULL,
    `instructions` TEXT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `bankAccount_isActive_sortOrder_idx`(`isActive`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Keep the account that was configured on the hotel profile, if any.
INSERT INTO `bankAccount` (`id`, `type`, `bankName`, `accountName`, `accountNumber`, `isActive`, `sortOrder`, `updatedAt`)
SELECT CONCAT('bank_', `id`), 'bank',
       COALESCE(NULLIF(TRIM(`bankName`), ''), 'Bank'),
       COALESCE(NULLIF(TRIM(`bankAccountName`), ''), `name`),
       TRIM(`bankAccountNumber`),
       true, 0, CURRENT_TIMESTAMP(3)
FROM `organization`
WHERE `bankAccountNumber` IS NOT NULL AND TRIM(`bankAccountNumber`) <> '';

ALTER TABLE `organization` DROP COLUMN `bankAccountName`,
    DROP COLUMN `bankAccountNumber`,
    DROP COLUMN `bankName`;

ALTER TABLE `payment` ADD COLUMN `bankAccountId` VARCHAR(191) NULL;
CREATE INDEX `payment_bankAccountId_idx` ON `payment`(`bankAccountId`);
ALTER TABLE `payment` ADD CONSTRAINT `payment_bankAccountId_fkey` FOREIGN KEY (`bankAccountId`) REFERENCES `bankAccount`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

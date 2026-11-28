-- =============================================================================
-- RBAC, organization profile, staff orders and payments.
--
-- Data is preserved:
--   * user.role (string)        -> user.roleId (role table); admins stay admins,
--                                  other accounts become inactive waiters
--   * waiters table             -> users with the "waiter" role (same ids, so
--                                  table assignments are kept). They have no
--                                  password yet: set one in Staff before they
--                                  can sign in.
--   * admin user.clientPassCode -> organization.clientPassCode (QR links keep working)
-- =============================================================================

-- The waiter FK must go first: tables will point at users instead.
ALTER TABLE `table` DROP FOREIGN KEY `table_waiterId_fkey`;

-- ---------------------------------------------------------------- new tables
CREATE TABLE `organization` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `tagline` VARCHAR(191) NULL,
    `description` TEXT NULL,
    `logo` VARCHAR(191) NULL,
    `coverPhoto` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `website` VARCHAR(191) NULL,
    `address` VARCHAR(191) NULL,
    `city` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `openingHours` VARCHAR(191) NULL,
    `telegram` VARCHAR(191) NULL,
    `facebook` VARCHAR(191) NULL,
    `instagram` VARCHAR(191) NULL,
    `bankName` VARCHAR(191) NULL,
    `bankAccountName` VARCHAR(191) NULL,
    `bankAccountNumber` VARCHAR(191) NULL,
    `clientPassCode` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `organization_clientPassCode_key`(`clientPassCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `role` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `isSystem` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `role_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `permission` (
    `id` VARCHAR(191) NOT NULL,
    `key` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NOT NULL,
    `group` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,

    UNIQUE INDEX `permission_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `rolePermission` (
    `roleId` VARCHAR(191) NOT NULL,
    `permissionId` VARCHAR(191) NOT NULL,

    INDEX `rolePermission_permissionId_idx`(`permissionId`),
    PRIMARY KEY (`roleId`, `permissionId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `payment` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `method` VARCHAR(191) NOT NULL,
    `amount` DOUBLE NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `receiptPhoto` VARCHAR(191) NULL,
    `reference` VARCHAR(191) NULL,
    `note` TEXT NULL,
    `recordedById` VARCHAR(191) NULL,
    `verifiedById` VARCHAR(191) NULL,
    `verifiedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `payment_orderId_idx`(`orderId`),
    INDEX `payment_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ------------------------------------------------- built-in roles & permissions
-- Must match lib/permissions.ts (the seed re-syncs them on every run).
INSERT INTO `role` (`id`, `name`, `label`, `description`, `isSystem`, `updatedAt`) VALUES
  ('role_admin',   'admin',   'Administrator', 'Full access to everything', true, CURRENT_TIMESTAMP(3)),
  ('role_manager', 'manager', 'Manager', 'Runs daily operations: menu, tables, orders and payments', true, CURRENT_TIMESTAMP(3)),
  ('role_cashier', 'cashier', 'Cashier', 'Takes payments and verifies bank receipts', true, CURRENT_TIMESTAMP(3)),
  ('role_waiter',  'waiter',  'Waiter', 'Serves assigned tables: takes and confirms orders, records payments', true, CURRENT_TIMESTAMP(3));

INSERT INTO `permission` (`id`, `key`, `label`, `group`) VALUES
  ('perm_dashboard_view',      'dashboard.view',      'View dashboard', 'Overview'),
  ('perm_orders_view',         'orders.view',         'View orders of own tables', 'Orders'),
  ('perm_orders_view_all',     'orders.view_all',     'View all orders', 'Orders'),
  ('perm_orders_create',       'orders.create',       'Take orders for guests', 'Orders'),
  ('perm_orders_manage',       'orders.manage',       'Confirm or reject orders', 'Orders'),
  ('perm_payments_record',     'payments.record',     'Record payments', 'Payments'),
  ('perm_payments_verify',     'payments.verify',     'Verify bank receipts', 'Payments'),
  ('perm_menu_manage',         'menu.manage',         'Manage categories, products & promotions', 'Menu'),
  ('perm_tables_manage',       'tables.manage',       'Manage tables & QR codes', 'Restaurant'),
  ('perm_staff_manage',        'staff.manage',        'Manage staff accounts', 'Restaurant'),
  ('perm_roles_manage',        'roles.manage',        'Manage roles & permissions', 'Administration'),
  ('perm_organization_manage', 'organization.manage', 'Edit hotel profile', 'Administration');

INSERT INTO `rolePermission` (`roleId`, `permissionId`)
  SELECT 'role_admin', `id` FROM `permission`;
INSERT INTO `rolePermission` (`roleId`, `permissionId`)
  SELECT 'role_manager', `id` FROM `permission` WHERE `key` IN
    ('dashboard.view','orders.view','orders.view_all','orders.create','orders.manage',
     'payments.record','payments.verify','menu.manage','tables.manage','staff.manage');
INSERT INTO `rolePermission` (`roleId`, `permissionId`)
  SELECT 'role_cashier', `id` FROM `permission` WHERE `key` IN
    ('dashboard.view','orders.view','orders.view_all','payments.record','payments.verify');
INSERT INTO `rolePermission` (`roleId`, `permissionId`)
  SELECT 'role_waiter', `id` FROM `permission` WHERE `key` IN
    ('orders.view','orders.create','orders.manage','payments.record');

-- ----------------------------------------------------------- organization row
-- Keep the existing QR passcode so printed table QR codes keep working.
INSERT INTO `organization` (`id`, `name`, `clientPassCode`, `updatedAt`)
SELECT 'org_default', 'My Hotel',
       COALESCE(
         (SELECT `clientPassCode` FROM `user` WHERE `role` = 'admin' AND `clientPassCode` IS NOT NULL ORDER BY `createdAt` LIMIT 1),
         (SELECT `clientPassCode` FROM `user` WHERE `clientPassCode` IS NOT NULL ORDER BY `createdAt` LIMIT 1),
         LPAD(FLOOR(RAND() * 1000000), 6, '0')
       ),
       CURRENT_TIMESTAMP(3);

-- ------------------------------------------------------ users -> role table
ALTER TABLE `user` ADD COLUMN `roleId` VARCHAR(191) NULL;

UPDATE `user` SET `roleId` = 'role_admin' WHERE `role` = 'admin';
-- Accounts that were not admins could never sign in before; keep it that way.
UPDATE `user` SET `roleId` = 'role_waiter', `isActive` = false WHERE `roleId` IS NULL;

-- ------------------------------------------------------ waiters -> users
-- A waiter whose phone already belongs to a user: point their tables at that user.
UPDATE `table` t
  JOIN `waiters` w ON t.`waiterId` = w.`id`
  JOIN `user` u ON u.`phone` = w.`phone` AND u.`id` <> w.`id`
  SET t.`waiterId` = u.`id`;

-- Everyone else becomes a waiter user with the same id (assignments stay valid).
-- Empty password = cannot sign in until an admin sets one.
INSERT INTO `user` (`id`, `username`, `phone`, `password`, `roleId`, `isActive`, `createdAt`, `updatedAt`)
SELECT w.`id`, w.`name`, w.`phone`, '', 'role_waiter', true, w.`createdAt`, w.`updatedAt`
FROM `waiters` w
WHERE NOT EXISTS (SELECT 1 FROM `user` u WHERE u.`phone` = w.`phone`);

-- Any assignment that still points nowhere is cleared.
UPDATE `table` SET `waiterId` = NULL
WHERE `waiterId` IS NOT NULL AND `waiterId` NOT IN (SELECT `id` FROM `user`);

-- ------------------------------------------------------ drop old columns/tables
ALTER TABLE `user` MODIFY `roleId` VARCHAR(191) NOT NULL;
DROP INDEX `user_clientPassCode_key` ON `user`;
DROP INDEX `user_role_idx` ON `user`;
ALTER TABLE `user` DROP COLUMN `clientPassCode`, DROP COLUMN `role`;
DROP TABLE `waiters`;

-- ------------------------------------------------------ orders
ALTER TABLE `order` ADD COLUMN `note` TEXT NULL,
    ADD COLUMN `paymentStatus` VARCHAR(191) NOT NULL DEFAULT 'unpaid',
    ADD COLUMN `source` VARCHAR(191) NOT NULL DEFAULT 'qr',
    ADD COLUMN `takenById` VARCHAR(191) NULL;

-- ------------------------------------------------------ indexes & foreign keys
CREATE INDEX `order_takenById_idx` ON `order`(`takenById`);
CREATE INDEX `order_paymentStatus_idx` ON `order`(`paymentStatus`);
CREATE INDEX `user_roleId_idx` ON `user`(`roleId`);

ALTER TABLE `rolePermission` ADD CONSTRAINT `rolePermission_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `role`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `rolePermission` ADD CONSTRAINT `rolePermission_permissionId_fkey` FOREIGN KEY (`permissionId`) REFERENCES `permission`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `user` ADD CONSTRAINT `user_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `role`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `table` ADD CONSTRAINT `table_waiterId_fkey` FOREIGN KEY (`waiterId`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `order` ADD CONSTRAINT `order_takenById_fkey` FOREIGN KEY (`takenById`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `payment` ADD CONSTRAINT `payment_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `payment` ADD CONSTRAINT `payment_recordedById_fkey` FOREIGN KEY (`recordedById`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `payment` ADD CONSTRAINT `payment_verifiedById_fkey` FOREIGN KEY (`verifiedById`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

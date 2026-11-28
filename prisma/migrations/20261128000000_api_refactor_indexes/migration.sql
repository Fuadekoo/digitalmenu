-- Normalize legacy order status values to the lowercase set used by the API.
UPDATE `order` SET `status` = 'confirmed' WHERE LOWER(`status`) IN ('approved', 'confirmed');
UPDATE `order` SET `status` = 'rejected' WHERE LOWER(`status`) = 'rejected';
UPDATE `order` SET `status` = 'pending' WHERE LOWER(`status`) = 'pending';

-- DropForeignKey
ALTER TABLE `notification` DROP FOREIGN KEY `notification_toTableId_fkey`;

-- DropForeignKey
ALTER TABLE `notification` DROP FOREIGN KEY `notification_toUserId_fkey`;

-- DropForeignKey
ALTER TABLE `order` DROP FOREIGN KEY `order_tableId_fkey`;

-- DropForeignKey
ALTER TABLE `orderItem` DROP FOREIGN KEY `orderItem_orderId_fkey`;

-- DropForeignKey
ALTER TABLE `TableSocket` DROP FOREIGN KEY `TableSocket_tableId_fkey`;

-- DropIndex
DROP INDEX `notification_toTableId_fkey` ON `notification`;

-- DropIndex
DROP INDEX `notification_toUserId_fkey` ON `notification`;

-- DropIndex
DROP INDEX `Subscription_guestId_idx` ON `Subscription`;

-- AlterTable
ALTER TABLE `feedBack` MODIFY `message` TEXT NOT NULL;

-- AlterTable
ALTER TABLE `notification` MODIFY `message` TEXT NOT NULL;

-- AlterTable
ALTER TABLE `product` MODIFY `description` TEXT NULL;

-- AlterTable
ALTER TABLE `promotion` MODIFY `description` TEXT NULL;

-- AlterTable
ALTER TABLE `user` DROP COLUMN `socket`;

-- DropTable
DROP TABLE `TableSocket`;

-- CreateIndex
CREATE INDEX `notification_toUserId_isRead_createdAt_idx` ON `notification`(`toUserId`, `isRead`, `createdAt`);

-- CreateIndex
CREATE INDEX `notification_toTableId_type_createdAt_idx` ON `notification`(`toTableId`, `type`, `createdAt`);

-- CreateIndex
CREATE UNIQUE INDEX `order_orderCode_key` ON `order`(`orderCode`);

-- CreateIndex
CREATE INDEX `order_status_createdAt_idx` ON `order`(`status`, `createdAt`);

-- CreateIndex
CREATE INDEX `order_guestId_status_idx` ON `order`(`guestId`, `status`);

-- CreateIndex
CREATE INDEX `order_createdAt_idx` ON `order`(`createdAt`);

-- CreateIndex
CREATE INDEX `product_isAvailable_isFeatured_idx` ON `product`(`isAvailable`, `isFeatured`);

-- CreateIndex
CREATE INDEX `Subscription_type_idx` ON `Subscription`(`type`);

-- CreateIndex
CREATE INDEX `user_role_idx` ON `user`(`role`);

-- AddForeignKey
ALTER TABLE `order` ADD CONSTRAINT `order_tableId_fkey` FOREIGN KEY (`tableId`) REFERENCES `table`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orderItem` ADD CONSTRAINT `orderItem_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notification` ADD CONSTRAINT `notification_toUserId_fkey` FOREIGN KEY (`toUserId`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notification` ADD CONSTRAINT `notification_toTableId_fkey` FOREIGN KEY (`toTableId`) REFERENCES `table`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER TABLE `notification` RENAME INDEX `notification_fromTableId_fkey` TO `notification_fromTableId_idx`;

-- RenameIndex
ALTER TABLE `notification` RENAME INDEX `notification_fromUserId_fkey` TO `notification_fromUserId_idx`;

-- RenameIndex
ALTER TABLE `order` RENAME INDEX `order_tableId_fkey` TO `order_tableId_idx`;

-- RenameIndex
ALTER TABLE `orderItem` RENAME INDEX `orderItem_orderId_fkey` TO `orderItem_orderId_idx`;

-- RenameIndex
ALTER TABLE `orderItem` RENAME INDEX `orderItem_productId_fkey` TO `orderItem_productId_idx`;

-- RenameIndex
ALTER TABLE `product` RENAME INDEX `product_categoryId_fkey` TO `product_categoryId_idx`;

-- RenameIndex
ALTER TABLE `table` RENAME INDEX `table_waiterId_fkey` TO `table_waiterId_idx`;


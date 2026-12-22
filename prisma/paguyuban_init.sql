-- ============================================================================
-- PAGUYUBAN DASHBOARD - MYSQL INIT & SEED SQL
-- Siap import ke phpMyAdmin (cPanel) atau MySQL CLI saat deploy
-- ============================================================================
SET FOREIGN_KEY_CHECKS = 0;

-- CreateTable
CREATE TABLE `houses` (
    `id` VARCHAR(191) NOT NULL,
    `block_number` VARCHAR(20) NOT NULL,
    `head_of_family` VARCHAR(100) NOT NULL,
    `qr_token` VARCHAR(64) NOT NULL,
    `status` ENUM('occupied', 'empty') NOT NULL DEFAULT 'occupied',
    `phone_wa` VARCHAR(20) NULL,
    `patrol_group` ENUM('senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu') NULL,
    `joined_at` CHAR(10) NOT NULL DEFAULT '2024-06-01',
    `cleanliness_subscribed` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `houses_block_number_key`(`block_number`),
    UNIQUE INDEX `houses_qr_token_key`(`qr_token`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(191) NOT NULL,
    `house_id` VARCHAR(191) NOT NULL,
    `username` VARCHAR(80) NOT NULL,
    `full_name` VARCHAR(100) NOT NULL,
    `email` VARCHAR(100) NOT NULL,
    `phone_wa` VARCHAR(20) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('ketua', 'wakil', 'sekretaris', 'bendahara', 'inventaris', 'warga') NOT NULL DEFAULT 'warga',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `users_username_key`(`username`),
    UNIQUE INDEX `users_email_key`(`email`),
    INDEX `users_house_id_idx`(`house_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `otp_verifications` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `channel` ENUM('whatsapp', 'email') NOT NULL,
    `purpose` ENUM('reset_password', 'transfer_ketua', 'change_phone') NOT NULL,
    `otp_hash` VARCHAR(255) NOT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `expires_at` DATETIME(3) NOT NULL,
    `used_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `otp_verifications_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_histories` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `role` ENUM('ketua', 'wakil', 'sekretaris', 'bendahara', 'inventaris', 'warga') NOT NULL,
    `assigned_by` VARCHAR(191) NOT NULL,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ended_at` DATETIME(3) NULL,

    INDEX `role_histories_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `action` VARCHAR(50) NOT NULL,
    `table_name` VARCHAR(50) NOT NULL,
    `record_id` VARCHAR(64) NOT NULL,
    `old_values` JSON NULL,
    `new_values` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_user_id_idx`(`user_id`),
    INDEX `audit_logs_table_name_idx`(`table_name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cash_categories` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(50) NOT NULL,
    `type` ENUM('income', 'expense') NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `dues_bills` (
    `id` VARCHAR(191) NOT NULL,
    `house_id` VARCHAR(191) NOT NULL,
    `period_month` CHAR(7) NOT NULL,
    `amount` INTEGER NOT NULL DEFAULT 50000,
    `kas_amount` INTEGER NOT NULL DEFAULT 10000,
    `cleanliness_amount` INTEGER NOT NULL DEFAULT 40000,
    `status` ENUM('unpaid', 'paid') NOT NULL DEFAULT 'unpaid',
    `paid_at` DATETIME(3) NULL,
    `received_by` VARCHAR(191) NULL,

    UNIQUE INDEX `dues_bills_house_id_period_month_key`(`house_id`, `period_month`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cash_transactions` (
    `id` VARCHAR(191) NOT NULL,
    `category_id` INTEGER NOT NULL,
    `type` ENUM('income', 'expense') NOT NULL,
    `amount` INTEGER NOT NULL,
    `description` TEXT NOT NULL,
    `proof_image_url` VARCHAR(255) NULL,
    `status` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'approved',
    `reference_type` VARCHAR(30) NULL,
    `reference_id` VARCHAR(64) NULL,
    `created_by` VARCHAR(191) NOT NULL,
    `approved_by` VARCHAR(191) NULL,
    `transaction_date` CHAR(10) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `cash_transactions_category_id_idx`(`category_id`),
    INDEX `cash_transactions_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `patrol_schedules` (
    `id` VARCHAR(191) NOT NULL,
    `patrol_date` CHAR(10) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `created_by` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `patrol_schedules_patrol_date_user_id_key`(`patrol_date`, `user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `patrol_attendances` (
    `id` VARCHAR(191) NOT NULL,
    `patrol_date` CHAR(10) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `status` ENUM('hadir', 'izin', 'alfa') NOT NULL,
    `check_in_time` VARCHAR(10) NULL,
    `notes` TEXT NOT NULL,
    `recorded_by` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `patrol_attendances_patrol_date_user_id_key`(`patrol_date`, `user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `jimpitan_sessions` (
    `id` VARCHAR(191) NOT NULL,
    `patrol_date` CHAR(10) NOT NULL,
    `closed_by` VARCHAR(191) NULL,
    `total_amount` INTEGER NOT NULL DEFAULT 0,
    `status` ENUM('open', 'waiting_handover', 'verified') NOT NULL DEFAULT 'open',
    `verified_by` VARCHAR(191) NULL,
    `verified_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `jimpitan_sessions_patrol_date_key`(`patrol_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `jimpitan_logs` (
    `id` VARCHAR(191) NOT NULL,
    `session_id` VARCHAR(191) NOT NULL,
    `house_id` VARCHAR(191) NOT NULL,
    `scanned_by` VARCHAR(191) NOT NULL,
    `amount` INTEGER NOT NULL DEFAULT 0,
    `is_empty` BOOLEAN NOT NULL DEFAULT false,
    `scanned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `jimpitan_logs_session_id_house_id_key`(`session_id`, `house_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory_items` (
    `id` VARCHAR(191) NOT NULL,
    `asset_code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `total_qty` INTEGER NOT NULL,
    `available_qty` INTEGER NOT NULL,
    `damaged_qty` INTEGER NOT NULL DEFAULT 0,
    `location` VARCHAR(100) NOT NULL,
    `rental_fee` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `inventory_items_asset_code_key`(`asset_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory_loans` (
    `id` VARCHAR(191) NOT NULL,
    `item_id` VARCHAR(191) NOT NULL,
    `borrower_id` VARCHAR(191) NOT NULL,
    `qty` INTEGER NOT NULL,
    `loan_date` CHAR(10) NOT NULL,
    `due_date` CHAR(10) NOT NULL,
    `returned_at` DATETIME(3) NULL,
    `status` ENUM('requested', 'approved', 'borrowed', 'returned', 'rejected') NOT NULL DEFAULT 'requested',
    `damage_fee` INTEGER NOT NULL DEFAULT 0,
    `damage_fee_status` ENUM('none', 'unpaid', 'paid') NOT NULL DEFAULT 'none',
    `damage_fee_notes` TEXT NULL,
    `damage_fee_paid_at` DATETIME(3) NULL,
    `damage_fee_received_by` VARCHAR(191) NULL,
    `handled_by` VARCHAR(191) NULL,
    `delete_request_status` VARCHAR(20) NULL,
    `delete_requested_by` VARCHAR(191) NULL,
    `delete_requested_at` DATETIME(3) NULL,
    `delete_rejected_by` VARCHAR(191) NULL,
    `delete_rejected_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `inventory_loans_item_id_idx`(`item_id`),
    INDEX `inventory_loans_borrower_id_idx`(`borrower_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `announcements` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `content` TEXT NOT NULL,
    `created_by` VARCHAR(191) NOT NULL,
    `approved_by` VARCHAR(191) NULL,
    `published_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `meeting_notes` (
    `id` VARCHAR(191) NOT NULL,
    `meeting_number` INTEGER NOT NULL,
    `meeting_date` CHAR(10) NOT NULL,
    `host_house_id` VARCHAR(191) NULL,
    `host_name` VARCHAR(120) NOT NULL,
    `summary` TEXT NOT NULL,
    `created_by` VARCHAR(191) NOT NULL,
    `approved_by_ketua` VARCHAR(191) NULL,
    `approved_ketua_at` DATETIME(3) NULL,
    `approved_by_wakil` VARCHAR(191) NULL,
    `approved_wakil_at` DATETIME(3) NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'pending',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `meeting_notes_meeting_number_idx`(`meeting_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `meeting_attendances` (
    `id` VARCHAR(191) NOT NULL,
    `meeting_id` VARCHAR(191) NOT NULL,
    `house_id` VARCHAR(191) NULL,
    `participant_name` VARCHAR(100) NOT NULL,
    `block_number` VARCHAR(20) NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `notes` VARCHAR(200) NULL,

    INDEX `meeting_attendances_meeting_id_idx`(`meeting_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_house_id_fkey` FOREIGN KEY (`house_id`) REFERENCES `houses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `otp_verifications` ADD CONSTRAINT `otp_verifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_histories` ADD CONSTRAINT `role_histories_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_histories` ADD CONSTRAINT `role_histories_assigned_by_fkey` FOREIGN KEY (`assigned_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `dues_bills` ADD CONSTRAINT `dues_bills_house_id_fkey` FOREIGN KEY (`house_id`) REFERENCES `houses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `dues_bills` ADD CONSTRAINT `dues_bills_received_by_fkey` FOREIGN KEY (`received_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_transactions` ADD CONSTRAINT `cash_transactions_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `cash_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_transactions` ADD CONSTRAINT `cash_transactions_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_transactions` ADD CONSTRAINT `cash_transactions_approved_by_fkey` FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patrol_schedules` ADD CONSTRAINT `patrol_schedules_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patrol_schedules` ADD CONSTRAINT `patrol_schedules_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patrol_attendances` ADD CONSTRAINT `patrol_attendances_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patrol_attendances` ADD CONSTRAINT `patrol_attendances_recorded_by_fkey` FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `jimpitan_sessions` ADD CONSTRAINT `jimpitan_sessions_closed_by_fkey` FOREIGN KEY (`closed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `jimpitan_sessions` ADD CONSTRAINT `jimpitan_sessions_verified_by_fkey` FOREIGN KEY (`verified_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `jimpitan_logs` ADD CONSTRAINT `jimpitan_logs_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `jimpitan_sessions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `jimpitan_logs` ADD CONSTRAINT `jimpitan_logs_house_id_fkey` FOREIGN KEY (`house_id`) REFERENCES `houses`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `jimpitan_logs` ADD CONSTRAINT `jimpitan_logs_scanned_by_fkey` FOREIGN KEY (`scanned_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_loans` ADD CONSTRAINT `inventory_loans_item_id_fkey` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_loans` ADD CONSTRAINT `inventory_loans_borrower_id_fkey` FOREIGN KEY (`borrower_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_loans` ADD CONSTRAINT `inventory_loans_handled_by_fkey` FOREIGN KEY (`handled_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `announcements` ADD CONSTRAINT `announcements_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `announcements` ADD CONSTRAINT `announcements_approved_by_fkey` FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `meeting_notes` ADD CONSTRAINT `meeting_notes_host_house_id_fkey` FOREIGN KEY (`host_house_id`) REFERENCES `houses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `meeting_notes` ADD CONSTRAINT `meeting_notes_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `meeting_notes` ADD CONSTRAINT `meeting_notes_approved_by_ketua_fkey` FOREIGN KEY (`approved_by_ketua`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `meeting_notes` ADD CONSTRAINT `meeting_notes_approved_by_wakil_fkey` FOREIGN KEY (`approved_by_wakil`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `meeting_attendances` ADD CONSTRAINT `meeting_attendances_meeting_id_fkey` FOREIGN KEY (`meeting_id`) REFERENCES `meeting_notes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `meeting_attendances` ADD CONSTRAINT `meeting_attendances_house_id_fkey` FOREIGN KEY (`house_id`) REFERENCES `houses`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- 1. Cash Categories
INSERT IGNORE INTO `cash_categories` (`id`, `name`, `type`) VALUES (1, 'Iuran Bulanan', 'income');
INSERT IGNORE INTO `cash_categories` (`id`, `name`, `type`) VALUES (2, 'Jimpitan Ronda', 'income');
INSERT IGNORE INTO `cash_categories` (`id`, `name`, `type`) VALUES (3, 'Sewa Inventaris', 'income');
INSERT IGNORE INTO `cash_categories` (`id`, `name`, `type`) VALUES (4, 'Denda Keterlambatan', 'income');
INSERT IGNORE INTO `cash_categories` (`id`, `name`, `type`) VALUES (5, 'Sumbangan/Donasi', 'income');
INSERT IGNORE INTO `cash_categories` (`id`, `name`, `type`) VALUES (6, 'Lain-lain (Masuk)', 'income');
INSERT IGNORE INTO `cash_categories` (`id`, `name`, `type`) VALUES (7, 'Keamanan', 'expense');
INSERT IGNORE INTO `cash_categories` (`id`, `name`, `type`) VALUES (8, 'Kebersihan', 'expense');
INSERT IGNORE INTO `cash_categories` (`id`, `name`, `type`) VALUES (9, 'Perbaikan Fasilitas', 'expense');
INSERT IGNORE INTO `cash_categories` (`id`, `name`, `type`) VALUES (10, 'Sosial & Kegiatan', 'expense');
INSERT IGNORE INTO `cash_categories` (`id`, `name`, `type`) VALUES (11, 'Perlengkapan', 'expense');
INSERT IGNORE INTO `cash_categories` (`id`, `name`, `type`) VALUES (12, 'Lain-lain (Keluar)', 'expense');

-- 2. Houses
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-1', 'A-01', 'Budi Santoso', 'QR-A01-1000', 'occupied', '08120000000', 'senin', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-2', 'A-02', 'Siti Rahayu', 'QR-A02-1001', 'occupied', '08120000001', 'selasa', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-3', 'A-03', 'Ahmad Fauzi', 'QR-A03-1002', 'occupied', '08120000002', 'rabu', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-4', 'A-04', 'Dewi Lestari', 'QR-A04-1003', 'occupied', '08120000003', 'kamis', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-5', 'A-05', 'Rudi Hartono', 'QR-A05-1004', 'occupied', '08120000004', 'jumat', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-6', 'A-06', 'Ratna Sari', 'QR-A06-1005', 'occupied', '08120000005', 'sabtu', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-7', 'A-07', 'Eko Prasetyo', 'QR-A07-1006', 'occupied', '08120000006', 'minggu', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-8', 'A-08', 'Sri Wahyuni', 'QR-A08-1007', 'occupied', '08120000007', 'senin', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-9', 'A-09', 'Hendra Gunawan', 'QR-A09-1008', 'occupied', '08120000008', 'selasa', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-10', 'A-10', 'Yuni Astuti', 'QR-A10-1009', 'occupied', '08120000009', 'rabu', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-11', 'B-01', 'Agus Setiawan', 'QR-B01-1010', 'occupied', '08120000010', 'kamis', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-12', 'B-02', 'Rina Marlina', 'QR-B02-1011', 'occupied', '08120000011', 'jumat', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-13', 'B-03', 'Doni Saputra', 'QR-B03-1012', 'occupied', '08120000012', 'sabtu', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-14', 'B-04', 'Nita Wulandari', 'QR-B04-1013', 'occupied', '08120000013', 'minggu', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-15', 'B-05', 'Bambang Sugiarto', 'QR-B05-1014', 'empty', '08120000014', NULL, '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-16', 'B-06', 'Lina Handayani', 'QR-B06-1015', 'occupied', '08120000015', 'selasa', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-17', 'B-07', 'Farhan Ramadhan', 'QR-B07-1016', 'occupied', '08120000016', 'rabu', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-18', 'B-08', 'Mega Puspita', 'QR-B08-1017', 'occupied', '08120000017', 'kamis', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-19', 'B-09', 'Joko Widodo', 'QR-B09-1018', 'occupied', '08120000018', 'jumat', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-20', 'B-10', 'Ani Yudhoyono', 'QR-B10-1019', 'occupied', '08120000019', 'sabtu', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-21', 'C-01', 'Sigit Purnomo', 'QR-C01-1020', 'occupied', '08120000020', 'minggu', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-22', 'C-02', 'Dian Kartika', 'QR-C02-1021', 'occupied', '08120000021', 'senin', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-23', 'C-03', 'Wahyu Hidayat', 'QR-C03-1022', 'occupied', '08120000022', 'selasa', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-24', 'C-04', 'Fitri Nurjanah', 'QR-C04-1023', 'occupied', '08120000023', 'rabu', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-25', 'C-05', 'Irfan Maulana', 'QR-C05-1024', 'occupied', '08120000024', 'kamis', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-26', 'C-06', 'Nurul Hikmah', 'QR-C06-1025', 'occupied', '08120000025', NULL, '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-27', 'C-07', 'Bayu Adi', 'QR-C07-1026', 'occupied', '08120000026', NULL, '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-28', 'C-08', 'Citra Dewi', 'QR-C08-1027', 'occupied', '08120000027', 'minggu', '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-29', 'C-09', 'Reza Firmansyah', 'QR-C09-1028', 'empty', '08120000028', NULL, '2024-06-01', 1);
INSERT IGNORE INTO `houses` (`id`, `block_number`, `head_of_family`, `qr_token`, `status`, `phone_wa`, `patrol_group`, `joined_at`, `cleanliness_subscribed`) VALUES ('house-30', 'C-10', 'Putri Amelia', 'QR-C10-1029', 'occupied', '08120000029', NULL, '2024-06-01', 1);

-- 3. Users (Password default: warga123)
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-1', 'house-1', 'budi.santoso.a01', 'Budi Santoso', 'budi@paguyuban.id', '081200000001', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'ketua', 1, '2024-01-01 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-2', 'house-2', 'siti.rahayu.a02', 'Siti Rahayu', 'siti@paguyuban.id', '081200000002', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'wakil', 1, '2024-01-01 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-3', 'house-3', 'ahmad.fauzi.a03', 'Ahmad Fauzi', 'ahmad@paguyuban.id', '081200000003', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'sekretaris', 1, '2024-01-01 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-4', 'house-4', 'dewi.lestari.a04', 'Dewi Lestari', 'dewi@paguyuban.id', '081200000004', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'sekretaris', 1, '2024-01-01 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-5', 'house-5', 'rudi.hartono.a05', 'Rudi Hartono', 'rudi@paguyuban.id', '081200000005', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'bendahara', 1, '2024-01-01 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-6', 'house-6', 'ratna.sari.a06', 'Ratna Sari', 'ratna@paguyuban.id', '081200000006', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'bendahara', 1, '2024-01-01 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-7', 'house-7', 'eko.prasetyo.a07', 'Eko Prasetyo', 'eko@paguyuban.id', '081200000007', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'inventaris', 1, '2024-01-01 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-8', 'house-8', 'sri.wahyuni.a08', 'Sri Wahyuni', 'warga1@paguyuban.id', '081200000008', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-9', 'house-9', 'hendra.gunawan.a09', 'Hendra Gunawan', 'warga2@paguyuban.id', '081200000009', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-10', 'house-10', 'yuni.astuti.a10', 'Yuni Astuti', 'warga3@paguyuban.id', '0812000000010', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-11', 'house-11', 'agus.setiawan.b01', 'Agus Setiawan', 'warga4@paguyuban.id', '0812000000011', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-12', 'house-12', 'rina.marlina.b02', 'Rina Marlina', 'warga5@paguyuban.id', '0812000000012', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-13', 'house-13', 'doni.saputra.b03', 'Doni Saputra', 'warga6@paguyuban.id', '0812000000013', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-14', 'house-14', 'nita.wulandari.b04', 'Nita Wulandari', 'warga7@paguyuban.id', '0812000000014', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-15', 'house-15', 'bambang.sugiarto.b05', 'Bambang Sugiarto', 'warga8@paguyuban.id', '0812000000015', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-16', 'house-16', 'lina.handayani.b06', 'Lina Handayani', 'warga9@paguyuban.id', '0812000000016', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-17', 'house-17', 'farhan.ramadhan.b07', 'Farhan Ramadhan', 'warga10@paguyuban.id', '0812000000017', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-18', 'house-18', 'mega.puspita.b08', 'Mega Puspita', 'warga11@paguyuban.id', '0812000000018', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-19', 'house-19', 'joko.widodo.b09', 'Joko Widodo', 'warga12@paguyuban.id', '0812000000019', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-20', 'house-20', 'ani.yudhoyono.b10', 'Ani Yudhoyono', 'warga13@paguyuban.id', '0812000000020', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-21', 'house-21', 'sigit.purnomo.c01', 'Sigit Purnomo', 'warga14@paguyuban.id', '0812000000021', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-22', 'house-22', 'dian.kartika.c02', 'Dian Kartika', 'warga15@paguyuban.id', '0812000000022', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-23', 'house-23', 'wahyu.hidayat.c03', 'Wahyu Hidayat', 'warga16@paguyuban.id', '0812000000023', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-24', 'house-24', 'fitri.nurjanah.c04', 'Fitri Nurjanah', 'warga17@paguyuban.id', '0812000000024', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-25', 'house-25', 'irfan.maulana.c05', 'Irfan Maulana', 'warga18@paguyuban.id', '0812000000025', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-26', 'house-26', 'nurul.hikmah.c06', 'Nurul Hikmah', 'warga19@paguyuban.id', '0812000000026', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');
INSERT IGNORE INTO `users` (`id`, `house_id`, `username`, `full_name`, `email`, `phone_wa`, `password_hash`, `role`, `is_active`, `created_at`) VALUES ('usr-27', 'house-27', 'bayu.adi.c07', 'Bayu Adi', 'warga20@paguyuban.id', '0812000000027', '$2b$10$Z3YUsNNuCe0NRcXeUWWO..WIVt0LjPZqaTaOZcIb9p5ifm3KuKQJu', 'warga', 1, '2024-01-15 00:00:00');

-- 4. Dues Bills
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-1-2024-01', 'house-1', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-1-2024-02', 'house-1', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-1-2024-03', 'house-1', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-1-2024-04', 'house-1', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-1-2024-05', 'house-1', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-1-2024-06', 'house-1', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-1-2024-07', 'house-1', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-1-2024-08', 'house-1', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-1-2024-09', 'house-1', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-1-2024-10', 'house-1', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-1-2024-11', 'house-1', '2024-11', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-1-2024-12', 'house-1', '2024-12', 50000, 10000, 40000, 'paid', '2024-12-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-2-2024-01', 'house-2', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-2-2024-02', 'house-2', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-2-2024-03', 'house-2', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-2-2024-04', 'house-2', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-2-2024-05', 'house-2', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-2-2024-06', 'house-2', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-2-2024-07', 'house-2', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-2-2024-08', 'house-2', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-2-2024-09', 'house-2', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-2-2024-10', 'house-2', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-2-2024-11', 'house-2', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-2-2024-12', 'house-2', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-3-2024-01', 'house-3', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-3-2024-02', 'house-3', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-3-2024-03', 'house-3', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-3-2024-04', 'house-3', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-3-2024-05', 'house-3', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-3-2024-06', 'house-3', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-3-2024-07', 'house-3', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-3-2024-08', 'house-3', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-3-2024-09', 'house-3', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-3-2024-10', 'house-3', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-3-2024-11', 'house-3', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-3-2024-12', 'house-3', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-4-2024-01', 'house-4', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-4-2024-02', 'house-4', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-4-2024-03', 'house-4', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-4-2024-04', 'house-4', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-4-2024-05', 'house-4', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-4-2024-06', 'house-4', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-4-2024-07', 'house-4', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-4-2024-08', 'house-4', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-4-2024-09', 'house-4', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-4-2024-10', 'house-4', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-4-2024-11', 'house-4', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-4-2024-12', 'house-4', '2024-12', 50000, 10000, 40000, 'paid', '2024-12-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-5-2024-01', 'house-5', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-5-2024-02', 'house-5', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-5-2024-03', 'house-5', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-5-2024-04', 'house-5', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-5-2024-05', 'house-5', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-5-2024-06', 'house-5', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-5-2024-07', 'house-5', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-5-2024-08', 'house-5', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-5-2024-09', 'house-5', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-5-2024-10', 'house-5', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-5-2024-11', 'house-5', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-5-2024-12', 'house-5', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-6-2024-01', 'house-6', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-6-2024-02', 'house-6', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-6-2024-03', 'house-6', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-6-2024-04', 'house-6', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-6-2024-05', 'house-6', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-6-2024-06', 'house-6', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-6-2024-07', 'house-6', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-6-2024-08', 'house-6', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-6-2024-09', 'house-6', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-6-2024-10', 'house-6', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-6-2024-11', 'house-6', '2024-11', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-6-2024-12', 'house-6', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-7-2024-01', 'house-7', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-7-2024-02', 'house-7', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-7-2024-03', 'house-7', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-7-2024-04', 'house-7', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-7-2024-05', 'house-7', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-7-2024-06', 'house-7', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-7-2024-07', 'house-7', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-7-2024-08', 'house-7', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-7-2024-09', 'house-7', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-7-2024-10', 'house-7', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-7-2024-11', 'house-7', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-7-2024-12', 'house-7', '2024-12', 50000, 10000, 40000, 'paid', '2024-12-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-8-2024-01', 'house-8', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-8-2024-02', 'house-8', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-8-2024-03', 'house-8', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-8-2024-04', 'house-8', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-8-2024-05', 'house-8', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-8-2024-06', 'house-8', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-8-2024-07', 'house-8', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-8-2024-08', 'house-8', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-8-2024-09', 'house-8', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-8-2024-10', 'house-8', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-8-2024-11', 'house-8', '2024-11', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-8-2024-12', 'house-8', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-9-2024-01', 'house-9', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-9-2024-02', 'house-9', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-9-2024-03', 'house-9', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-9-2024-04', 'house-9', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-9-2024-05', 'house-9', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-9-2024-06', 'house-9', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-9-2024-07', 'house-9', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-9-2024-08', 'house-9', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-9-2024-09', 'house-9', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-9-2024-10', 'house-9', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-9-2024-11', 'house-9', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-9-2024-12', 'house-9', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-10-2024-01', 'house-10', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-10-2024-02', 'house-10', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-10-2024-03', 'house-10', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-10-2024-04', 'house-10', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-10-2024-05', 'house-10', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-10-2024-06', 'house-10', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-10-2024-07', 'house-10', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-10-2024-08', 'house-10', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-10-2024-09', 'house-10', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-10-2024-10', 'house-10', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-10-2024-11', 'house-10', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-10-2024-12', 'house-10', '2024-12', 50000, 10000, 40000, 'paid', '2024-12-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-11-2024-01', 'house-11', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-11-2024-02', 'house-11', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-11-2024-03', 'house-11', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-11-2024-04', 'house-11', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-11-2024-05', 'house-11', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-11-2024-06', 'house-11', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-11-2024-07', 'house-11', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-11-2024-08', 'house-11', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-11-2024-09', 'house-11', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-11-2024-10', 'house-11', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-11-2024-11', 'house-11', '2024-11', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-11-2024-12', 'house-11', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-12-2024-01', 'house-12', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-12-2024-02', 'house-12', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-12-2024-03', 'house-12', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-12-2024-04', 'house-12', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-12-2024-05', 'house-12', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-12-2024-06', 'house-12', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-12-2024-07', 'house-12', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-12-2024-08', 'house-12', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-12-2024-09', 'house-12', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-12-2024-10', 'house-12', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-12-2024-11', 'house-12', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-12-2024-12', 'house-12', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-13-2024-01', 'house-13', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-13-2024-02', 'house-13', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-13-2024-03', 'house-13', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-13-2024-04', 'house-13', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-13-2024-05', 'house-13', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-13-2024-06', 'house-13', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-13-2024-07', 'house-13', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-13-2024-08', 'house-13', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-13-2024-09', 'house-13', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-13-2024-10', 'house-13', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-13-2024-11', 'house-13', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-13-2024-12', 'house-13', '2024-12', 50000, 10000, 40000, 'paid', '2024-12-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-14-2024-01', 'house-14', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-14-2024-02', 'house-14', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-14-2024-03', 'house-14', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-14-2024-04', 'house-14', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-14-2024-05', 'house-14', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-14-2024-06', 'house-14', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-14-2024-07', 'house-14', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-14-2024-08', 'house-14', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-14-2024-09', 'house-14', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-14-2024-10', 'house-14', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-14-2024-11', 'house-14', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-14-2024-12', 'house-14', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-16-2024-01', 'house-16', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-16-2024-02', 'house-16', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-16-2024-03', 'house-16', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-16-2024-04', 'house-16', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-16-2024-05', 'house-16', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-16-2024-06', 'house-16', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-16-2024-07', 'house-16', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-16-2024-08', 'house-16', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-16-2024-09', 'house-16', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-16-2024-10', 'house-16', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-16-2024-11', 'house-16', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-16-2024-12', 'house-16', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-17-2024-01', 'house-17', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-17-2024-02', 'house-17', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-17-2024-03', 'house-17', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-17-2024-04', 'house-17', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-17-2024-05', 'house-17', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-17-2024-06', 'house-17', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-17-2024-07', 'house-17', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-17-2024-08', 'house-17', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-17-2024-09', 'house-17', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-17-2024-10', 'house-17', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-17-2024-11', 'house-17', '2024-11', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-17-2024-12', 'house-17', '2024-12', 50000, 10000, 40000, 'paid', '2024-12-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-18-2024-01', 'house-18', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-18-2024-02', 'house-18', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-18-2024-03', 'house-18', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-18-2024-04', 'house-18', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-18-2024-05', 'house-18', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-18-2024-06', 'house-18', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-18-2024-07', 'house-18', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-18-2024-08', 'house-18', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-18-2024-09', 'house-18', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-18-2024-10', 'house-18', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-18-2024-11', 'house-18', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-18-2024-12', 'house-18', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-19-2024-01', 'house-19', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-19-2024-02', 'house-19', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-19-2024-03', 'house-19', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-19-2024-04', 'house-19', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-19-2024-05', 'house-19', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-19-2024-06', 'house-19', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-19-2024-07', 'house-19', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-19-2024-08', 'house-19', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-19-2024-09', 'house-19', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-19-2024-10', 'house-19', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-19-2024-11', 'house-19', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-19-2024-12', 'house-19', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-20-2024-01', 'house-20', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-20-2024-02', 'house-20', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-20-2024-03', 'house-20', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-20-2024-04', 'house-20', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-20-2024-05', 'house-20', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-20-2024-06', 'house-20', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-20-2024-07', 'house-20', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-20-2024-08', 'house-20', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-20-2024-09', 'house-20', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-20-2024-10', 'house-20', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-20-2024-11', 'house-20', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-20-2024-12', 'house-20', '2024-12', 50000, 10000, 40000, 'paid', '2024-12-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-21-2024-01', 'house-21', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-21-2024-02', 'house-21', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-21-2024-03', 'house-21', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-21-2024-04', 'house-21', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-21-2024-05', 'house-21', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-21-2024-06', 'house-21', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-21-2024-07', 'house-21', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-21-2024-08', 'house-21', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-21-2024-09', 'house-21', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-21-2024-10', 'house-21', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-21-2024-11', 'house-21', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-21-2024-12', 'house-21', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-22-2024-01', 'house-22', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-22-2024-02', 'house-22', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-22-2024-03', 'house-22', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-22-2024-04', 'house-22', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-22-2024-05', 'house-22', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-22-2024-06', 'house-22', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-22-2024-07', 'house-22', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-22-2024-08', 'house-22', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-22-2024-09', 'house-22', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-22-2024-10', 'house-22', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-22-2024-11', 'house-22', '2024-11', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-22-2024-12', 'house-22', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-23-2024-01', 'house-23', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-23-2024-02', 'house-23', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-23-2024-03', 'house-23', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-23-2024-04', 'house-23', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-23-2024-05', 'house-23', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-23-2024-06', 'house-23', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-23-2024-07', 'house-23', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-23-2024-08', 'house-23', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-23-2024-09', 'house-23', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-23-2024-10', 'house-23', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-23-2024-11', 'house-23', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-23-2024-12', 'house-23', '2024-12', 50000, 10000, 40000, 'paid', '2024-12-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-24-2024-01', 'house-24', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-24-2024-02', 'house-24', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-24-2024-03', 'house-24', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-24-2024-04', 'house-24', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-24-2024-05', 'house-24', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-24-2024-06', 'house-24', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-24-2024-07', 'house-24', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-24-2024-08', 'house-24', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-24-2024-09', 'house-24', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-24-2024-10', 'house-24', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-24-2024-11', 'house-24', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-24-2024-12', 'house-24', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-25-2024-01', 'house-25', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-25-2024-02', 'house-25', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-25-2024-03', 'house-25', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-25-2024-04', 'house-25', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-25-2024-05', 'house-25', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-25-2024-06', 'house-25', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-25-2024-07', 'house-25', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-25-2024-08', 'house-25', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-25-2024-09', 'house-25', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-25-2024-10', 'house-25', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-25-2024-11', 'house-25', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-25-2024-12', 'house-25', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-26-2024-01', 'house-26', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-26-2024-02', 'house-26', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-26-2024-03', 'house-26', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-26-2024-04', 'house-26', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-26-2024-05', 'house-26', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-26-2024-06', 'house-26', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-26-2024-07', 'house-26', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-26-2024-08', 'house-26', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-26-2024-09', 'house-26', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-26-2024-10', 'house-26', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-26-2024-11', 'house-26', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-26-2024-12', 'house-26', '2024-12', 50000, 10000, 40000, 'paid', '2024-12-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-27-2024-01', 'house-27', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-27-2024-02', 'house-27', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-27-2024-03', 'house-27', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-27-2024-04', 'house-27', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-27-2024-05', 'house-27', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-27-2024-06', 'house-27', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-27-2024-07', 'house-27', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-27-2024-08', 'house-27', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-27-2024-09', 'house-27', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-27-2024-10', 'house-27', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-27-2024-11', 'house-27', '2024-11', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-27-2024-12', 'house-27', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-28-2024-01', 'house-28', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-28-2024-02', 'house-28', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-28-2024-03', 'house-28', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-28-2024-04', 'house-28', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-28-2024-05', 'house-28', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-28-2024-06', 'house-28', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-28-2024-07', 'house-28', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-28-2024-08', 'house-28', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-28-2024-09', 'house-28', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-28-2024-10', 'house-28', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-28-2024-11', 'house-28', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-5');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-28-2024-12', 'house-28', '2024-12', 50000, 10000, 40000, 'unpaid', NULL, NULL);
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-30-2024-01', 'house-30', '2024-01', 50000, 10000, 40000, 'paid', '2024-01-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-30-2024-02', 'house-30', '2024-02', 50000, 10000, 40000, 'paid', '2024-02-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-30-2024-03', 'house-30', '2024-03', 50000, 10000, 40000, 'paid', '2024-03-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-30-2024-04', 'house-30', '2024-04', 50000, 10000, 40000, 'paid', '2024-04-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-30-2024-05', 'house-30', '2024-05', 50000, 10000, 40000, 'paid', '2024-05-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-30-2024-06', 'house-30', '2024-06', 50000, 10000, 40000, 'paid', '2024-06-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-30-2024-07', 'house-30', '2024-07', 50000, 10000, 40000, 'paid', '2024-07-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-30-2024-08', 'house-30', '2024-08', 50000, 10000, 40000, 'paid', '2024-08-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-30-2024-09', 'house-30', '2024-09', 50000, 10000, 40000, 'paid', '2024-09-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-30-2024-10', 'house-30', '2024-10', 50000, 10000, 40000, 'paid', '2024-10-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-30-2024-11', 'house-30', '2024-11', 50000, 10000, 40000, 'paid', '2024-11-15 10:00:00', 'usr-6');
INSERT IGNORE INTO `dues_bills` (`id`, `house_id`, `period_month`, `amount`, `kas_amount`, `cleanliness_amount`, `status`, `paid_at`, `received_by`) VALUES ('dues-house-30-2024-12', 'house-30', '2024-12', 50000, 10000, 40000, 'paid', '2024-12-15 10:00:00', 'usr-6');

-- 5. Cash Transactions
INSERT IGNORE INTO `cash_transactions` (`id`, `category_id`, `type`, `amount`, `description`, `proof_image_url`, `status`, `reference_type`, `reference_id`, `created_by`, `approved_by`, `transaction_date`) VALUES ('txn-1', 1, 'income', 1400000, 'Iuran bulanan Oktober 2024 (28 rumah x Rp 50.000)', NULL, 'approved', 'dues', NULL, 'usr-5', NULL, '2024-10-15');
INSERT IGNORE INTO `cash_transactions` (`id`, `category_id`, `type`, `amount`, `description`, `proof_image_url`, `status`, `reference_type`, `reference_id`, `created_by`, `approved_by`, `transaction_date`) VALUES ('txn-2', 2, 'income', 87000, 'Jimpitan ronda malam 10 Nov 2024', NULL, 'approved', 'jimpitan', 'js-1', 'usr-5', NULL, '2024-11-11');
INSERT IGNORE INTO `cash_transactions` (`id`, `category_id`, `type`, `amount`, `description`, `proof_image_url`, `status`, `reference_type`, `reference_id`, `created_by`, `approved_by`, `transaction_date`) VALUES ('txn-3', 7, 'expense', 350000, 'Gaji satpam bulan Oktober', '/uploads/nota-satpam-okt.jpg', 'approved', 'manual', NULL, 'usr-5', 'usr-1', '2024-10-30');
INSERT IGNORE INTO `cash_transactions` (`id`, `category_id`, `type`, `amount`, `description`, `proof_image_url`, `status`, `reference_type`, `reference_id`, `created_by`, `approved_by`, `transaction_date`) VALUES ('txn-4', 8, 'expense', 150000, 'Pembelian kantong sampah 2 pak', '/uploads/nota-sampah.jpg', 'approved', 'manual', NULL, 'usr-6', NULL, '2024-11-05');
INSERT IGNORE INTO `cash_transactions` (`id`, `category_id`, `type`, `amount`, `description`, `proof_image_url`, `status`, `reference_type`, `reference_id`, `created_by`, `approved_by`, `transaction_date`) VALUES ('txn-5', 9, 'expense', 750000, 'Perbaikan pompa air taman depan', '/uploads/nota-pompa.jpg', 'pending', 'manual', NULL, 'usr-5', NULL, '2024-11-20');
INSERT IGNORE INTO `cash_transactions` (`id`, `category_id`, `type`, `amount`, `description`, `proof_image_url`, `status`, `reference_type`, `reference_id`, `created_by`, `approved_by`, `transaction_date`) VALUES ('txn-6', 10, 'expense', 1200000, 'Dekorasi acara 17 Agustus 2024', '/uploads/nota-17agustus.jpg', 'approved', 'manual', NULL, 'usr-6', 'usr-1', '2024-08-10');
INSERT IGNORE INTO `cash_transactions` (`id`, `category_id`, `type`, `amount`, `description`, `proof_image_url`, `status`, `reference_type`, `reference_id`, `created_by`, `approved_by`, `transaction_date`) VALUES ('txn-7', 1, 'income', 1150000, 'Iuran bulanan November 2024 (23 rumah x Rp 50.000)', NULL, 'approved', 'dues', NULL, 'usr-5', NULL, '2024-11-15');
INSERT IGNORE INTO `cash_transactions` (`id`, `category_id`, `type`, `amount`, `description`, `proof_image_url`, `status`, `reference_type`, `reference_id`, `created_by`, `approved_by`, `transaction_date`) VALUES ('txn-8', 3, 'income', 200000, 'Sewa tenda untuk acara Blok B', NULL, 'approved', 'inventory_fee', NULL, 'usr-7', NULL, '2024-11-18');
INSERT IGNORE INTO `cash_transactions` (`id`, `category_id`, `type`, `amount`, `description`, `proof_image_url`, `status`, `reference_type`, `reference_id`, `created_by`, `approved_by`, `transaction_date`) VALUES ('txn-9', 7, 'expense', 350000, 'Gaji satpam bulan November', '/uploads/nota-satpam-nov.jpg', 'approved', 'manual', NULL, 'usr-5', 'usr-1', '2024-11-30');
INSERT IGNORE INTO `cash_transactions` (`id`, `category_id`, `type`, `amount`, `description`, `proof_image_url`, `status`, `reference_type`, `reference_id`, `created_by`, `approved_by`, `transaction_date`) VALUES ('txn-10', 11, 'expense', 450000, 'Pembelian lampu jalan baru 3 unit', '/uploads/nota-lampu.jpg', 'pending', 'manual', NULL, 'usr-6', NULL, '2024-12-01');

-- 6. Jimpitan Sessions & Logs
INSERT IGNORE INTO `jimpitan_sessions` (`id`, `patrol_date`, `closed_by`, `total_amount`, `status`, `verified_by`, `verified_at`) VALUES ('js-1', '2024-11-10', 'usr-8', 87000, 'verified', 'usr-5', '2024-11-11 08:00:00');
INSERT IGNORE INTO `jimpitan_sessions` (`id`, `patrol_date`, `closed_by`, `total_amount`, `status`, `verified_by`, `verified_at`) VALUES ('js-2', '2024-11-11', 'usr-9', 92000, 'verified', 'usr-5', '2024-11-12 09:00:00');
INSERT IGNORE INTO `jimpitan_sessions` (`id`, `patrol_date`, `closed_by`, `total_amount`, `status`, `verified_by`, `verified_at`) VALUES ('js-3', '2024-11-12', 'usr-10', 78000, 'waiting_handover', NULL, NULL);
INSERT IGNORE INTO `jimpitan_sessions` (`id`, `patrol_date`, `closed_by`, `total_amount`, `status`, `verified_by`, `verified_at`) VALUES ('js-4', '2024-11-13', NULL, 45000, 'open', NULL, NULL);
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-1', 'js-1', 'house-1', 'usr-8', 0, 1, '2024-11-10 19:00:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-2', 'js-1', 'house-2', 'usr-8', 2000, 0, '2024-11-10 19:03:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-3', 'js-1', 'house-3', 'usr-8', 2000, 0, '2024-11-10 19:06:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-4', 'js-1', 'house-4', 'usr-8', 5000, 0, '2024-11-10 19:09:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-5', 'js-1', 'house-5', 'usr-8', 1000, 0, '2024-11-10 19:12:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-6', 'js-1', 'house-6', 'usr-8', 0, 1, '2024-11-10 19:15:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-7', 'js-1', 'house-7', 'usr-8', 2000, 0, '2024-11-10 19:18:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-8', 'js-1', 'house-8', 'usr-8', 5000, 0, '2024-11-10 19:21:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-9', 'js-1', 'house-9', 'usr-8', 1000, 0, '2024-11-10 19:24:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-10', 'js-1', 'house-10', 'usr-8', 2000, 0, '2024-11-10 19:27:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-11', 'js-1', 'house-11', 'usr-8', 0, 1, '2024-11-10 20:30:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-12', 'js-1', 'house-12', 'usr-8', 5000, 0, '2024-11-10 20:33:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-13', 'js-1', 'house-13', 'usr-8', 1000, 0, '2024-11-10 20:36:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-14', 'js-1', 'house-14', 'usr-8', 2000, 0, '2024-11-10 20:39:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-15', 'js-1', 'house-16', 'usr-8', 2000, 0, '2024-11-10 20:42:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-16', 'js-1', 'house-17', 'usr-8', 0, 1, '2024-11-10 20:45:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-17', 'js-1', 'house-18', 'usr-8', 1000, 0, '2024-11-10 20:48:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-18', 'js-1', 'house-19', 'usr-8', 2000, 0, '2024-11-10 20:51:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-19', 'js-1', 'house-20', 'usr-8', 2000, 0, '2024-11-10 20:54:00');
INSERT IGNORE INTO `jimpitan_logs` (`id`, `session_id`, `house_id`, `scanned_by`, `amount`, `is_empty`, `scanned_at`) VALUES ('jl-20', 'js-1', 'house-21', 'usr-8', 5000, 0, '2024-11-10 20:57:00');

-- 7. Patrol Schedules & Attendances
INSERT IGNORE INTO `patrol_schedules` (`id`, `patrol_date`, `user_id`, `created_by`) VALUES ('ps-1', '2024-11-10', 'usr-8', 'usr-3');
INSERT IGNORE INTO `patrol_schedules` (`id`, `patrol_date`, `user_id`, `created_by`) VALUES ('ps-2', '2024-11-10', 'usr-12', 'usr-3');
INSERT IGNORE INTO `patrol_schedules` (`id`, `patrol_date`, `user_id`, `created_by`) VALUES ('ps-3', '2024-11-11', 'usr-9', 'usr-3');
INSERT IGNORE INTO `patrol_schedules` (`id`, `patrol_date`, `user_id`, `created_by`) VALUES ('ps-4', '2024-11-11', 'usr-15', 'usr-3');
INSERT IGNORE INTO `patrol_schedules` (`id`, `patrol_date`, `user_id`, `created_by`) VALUES ('ps-5', '2024-11-12', 'usr-10', 'usr-3');
INSERT IGNORE INTO `patrol_schedules` (`id`, `patrol_date`, `user_id`, `created_by`) VALUES ('ps-6', '2024-11-12', 'usr-18', 'usr-3');
INSERT IGNORE INTO `patrol_schedules` (`id`, `patrol_date`, `user_id`, `created_by`) VALUES ('ps-7', '2024-11-13', 'usr-11', 'usr-3');
INSERT IGNORE INTO `patrol_schedules` (`id`, `patrol_date`, `user_id`, `created_by`) VALUES ('ps-8', '2024-11-13', 'usr-20', 'usr-3');
INSERT IGNORE INTO `patrol_attendances` (`id`, `patrol_date`, `user_id`, `status`, `check_in_time`, `notes`, `recorded_by`) VALUES ('pa-1', '2024-11-10', 'usr-8', 'hadir', '22:05', 'Hadir tepat waktu, keliling blok A-C', 'usr-3');
INSERT IGNORE INTO `patrol_attendances` (`id`, `patrol_date`, `user_id`, `status`, `check_in_time`, `notes`, `recorded_by`) VALUES ('pa-2', '2024-11-10', 'usr-12', 'hadir', '22:10', 'Hadir', 'usr-3');
INSERT IGNORE INTO `patrol_attendances` (`id`, `patrol_date`, `user_id`, `status`, `check_in_time`, `notes`, `recorded_by`) VALUES ('pa-3', '2024-11-11', 'usr-9', 'hadir', '22:00', 'Hadir & jaga pos utama', 'usr-3');
INSERT IGNORE INTO `patrol_attendances` (`id`, `patrol_date`, `user_id`, `status`, `check_in_time`, `notes`, `recorded_by`) VALUES ('pa-4', '2024-11-11', 'usr-15', 'izin', NULL, 'Izin sakit demam, sudah konfirmasi ke Sekretaris', 'usr-3');
INSERT IGNORE INTO `patrol_attendances` (`id`, `patrol_date`, `user_id`, `status`, `check_in_time`, `notes`, `recorded_by`) VALUES ('pa-5', '2024-11-12', 'usr-10', 'hadir', '22:15', 'Hadir', 'usr-3');
INSERT IGNORE INTO `patrol_attendances` (`id`, `patrol_date`, `user_id`, `status`, `check_in_time`, `notes`, `recorded_by`) VALUES ('pa-6', '2024-11-12', 'usr-18', 'alfa', NULL, 'Tidak hadir tanpa keterangan', 'usr-3');
INSERT IGNORE INTO `patrol_attendances` (`id`, `patrol_date`, `user_id`, `status`, `check_in_time`, `notes`, `recorded_by`) VALUES ('pa-7', '2024-11-13', 'usr-11', 'hadir', '22:03', 'Hadir', 'usr-3');
INSERT IGNORE INTO `patrol_attendances` (`id`, `patrol_date`, `user_id`, `status`, `check_in_time`, `notes`, `recorded_by`) VALUES ('pa-8', '2024-11-13', 'usr-20', 'izin', NULL, 'Dinas luar kota', 'usr-4');

-- 8. Inventory Items & Loans
INSERT IGNORE INTO `inventory_items` (`id`, `asset_code`, `name`, `total_qty`, `available_qty`, `damaged_qty`, `location`, `rental_fee`) VALUES ('inv-1', 'TND-001', 'Tenda Kerucut 3x3m', 5, 3, 0, 'Gudang RT 01', 100000);
INSERT IGNORE INTO `inventory_items` (`id`, `asset_code`, `name`, `total_qty`, `available_qty`, `damaged_qty`, `location`, `rental_fee`) VALUES ('inv-2', 'TND-002', 'Tenda Plafon 4x6m', 2, 1, 0, 'Gudang RT 01', 200000);
INSERT IGNORE INTO `inventory_items` (`id`, `asset_code`, `name`, `total_qty`, `available_qty`, `damaged_qty`, `location`, `rental_fee`) VALUES ('inv-3', 'KRS-001', 'Kursi Lipat Plastik', 100, 80, 5, 'Gudang RT 01', 2000);
INSERT IGNORE INTO `inventory_items` (`id`, `asset_code`, `name`, `total_qty`, `available_qty`, `damaged_qty`, `location`, `rental_fee`) VALUES ('inv-4', 'MJA-001', 'Meja Lipat Panjang', 20, 15, 1, 'Gudang RT 01', 10000);
INSERT IGNORE INTO `inventory_items` (`id`, `asset_code`, `name`, `total_qty`, `available_qty`, `damaged_qty`, `location`, `rental_fee`) VALUES ('inv-5', 'SND-001', 'Sound System + Mic', 1, 1, 0, 'Pos Keamanan', 150000);
INSERT IGNORE INTO `inventory_items` (`id`, `asset_code`, `name`, `total_qty`, `available_qty`, `damaged_qty`, `location`, `rental_fee`) VALUES ('inv-6', 'GEN-001', 'Genset 2200W', 1, 0, 0, 'Gudang RT 01', 100000);
INSERT IGNORE INTO `inventory_items` (`id`, `asset_code`, `name`, `total_qty`, `available_qty`, `damaged_qty`, `location`, `rental_fee`) VALUES ('inv-7', 'ALT-001', 'Alat Kerja Bakti Set', 3, 3, 0, 'Gudang RT 01', 0);
INSERT IGNORE INTO `inventory_items` (`id`, `asset_code`, `name`, `total_qty`, `available_qty`, `damaged_qty`, `location`, `rental_fee`) VALUES ('inv-8', 'TRP-001', 'Terpal 6x8m', 4, 4, 0, 'Gudang RT 01', 50000);
INSERT IGNORE INTO `inventory_loans` (`id`, `item_id`, `borrower_id`, `qty`, `loan_date`, `due_date`, `returned_at`, `status`, `damage_fee`, `damage_fee_status`, `damage_fee_notes`, `handled_by`) VALUES ('loan-1', 'inv-1', 'usr-10', 2, '2024-11-15', '2024-11-17', '2024-11-17 16:00:00', 'returned', 0, 'none', NULL, 'usr-7');
INSERT IGNORE INTO `inventory_loans` (`id`, `item_id`, `borrower_id`, `qty`, `loan_date`, `due_date`, `returned_at`, `status`, `damage_fee`, `damage_fee_status`, `damage_fee_notes`, `handled_by`) VALUES ('loan-2', 'inv-3', 'usr-12', 20, '2024-11-18', '2024-11-20', NULL, 'borrowed', 0, 'none', NULL, 'usr-7');
INSERT IGNORE INTO `inventory_loans` (`id`, `item_id`, `borrower_id`, `qty`, `loan_date`, `due_date`, `returned_at`, `status`, `damage_fee`, `damage_fee_status`, `damage_fee_notes`, `handled_by`) VALUES ('loan-3', 'inv-6', 'usr-15', 1, '2024-11-20', '2024-11-22', NULL, 'borrowed', 0, 'none', NULL, 'usr-7');
INSERT IGNORE INTO `inventory_loans` (`id`, `item_id`, `borrower_id`, `qty`, `loan_date`, `due_date`, `returned_at`, `status`, `damage_fee`, `damage_fee_status`, `damage_fee_notes`, `handled_by`) VALUES ('loan-4', 'inv-5', 'usr-20', 1, '2024-11-25', '2024-11-25', NULL, 'requested', 0, 'none', NULL, NULL);
INSERT IGNORE INTO `inventory_loans` (`id`, `item_id`, `borrower_id`, `qty`, `loan_date`, `due_date`, `returned_at`, `status`, `damage_fee`, `damage_fee_status`, `damage_fee_notes`, `handled_by`) VALUES ('loan-5', 'inv-2', 'usr-18', 1, '2024-11-22', '2024-11-24', NULL, 'approved', 0, 'none', NULL, 'usr-7');
INSERT IGNORE INTO `inventory_loans` (`id`, `item_id`, `borrower_id`, `qty`, `loan_date`, `due_date`, `returned_at`, `status`, `damage_fee`, `damage_fee_status`, `damage_fee_notes`, `handled_by`) VALUES ('loan-6', 'inv-4', 'usr-8', 2, '2024-11-10', '2024-11-12', '2024-11-14 10:00:00', 'returned', 50000, 'unpaid', 'Terlambat 2 hari & 1 engsel meja bengkok', 'usr-7');

-- 9. Announcements, Role Histories & Audit Logs
INSERT IGNORE INTO `announcements` (`id`, `title`, `content`, `created_by`, `approved_by`, `published_at`) VALUES ('ann-1', 'Jadwal Kerja Bakti Bulanan', 'Kerja bakti bulanan akan dilaksanakan pada hari Minggu, 24 November 2024 pukul 07.00 WIB. Dimohon seluruh warga untuk berpartisipasi. Peralatan disediakan dari inventaris paguyuban.', 'usr-3', 'usr-1', '2024-11-18 08:00:00');
INSERT IGNORE INTO `announcements` (`id`, `title`, `content`, `created_by`, `approved_by`, `published_at`) VALUES ('ann-2', 'Reminder: Pembayaran Iuran Bulan November', 'Bagi warga yang belum membayar iuran bulan November 2024, dimohon segera menghubungi Bendahara 1 (Rudi) atau Bendahara 2 (Ratna). Iuran sebesar Rp 50.000/bulan (Rp 10.000 Uang Kas Warga + Rp 40.000 Uang Kebersihan).', 'usr-4', NULL, '2024-11-20 09:00:00');
INSERT IGNORE INTO `announcements` (`id`, `title`, `content`, `created_by`, `approved_by`, `published_at`) VALUES ('ann-3', 'Perbaikan Jalan Blok C', 'Informasi untuk warga Blok C: Perbaikan jalan akan dilakukan mulai tanggal 25-27 November 2024. Mohon kendaraan diparkir di luar area perbaikan.', 'usr-3', 'usr-1', '2024-11-22 10:00:00');
INSERT IGNORE INTO `role_histories` (`id`, `user_id`, `role`, `assigned_by`, `started_at`, `ended_at`) VALUES ('rh-1', 'usr-1', 'ketua', 'usr-1', '2024-01-01 00:00:00', NULL);
INSERT IGNORE INTO `role_histories` (`id`, `user_id`, `role`, `assigned_by`, `started_at`, `ended_at`) VALUES ('rh-2', 'usr-2', 'wakil', 'usr-1', '2024-01-01 00:00:00', NULL);
INSERT IGNORE INTO `role_histories` (`id`, `user_id`, `role`, `assigned_by`, `started_at`, `ended_at`) VALUES ('rh-3', 'usr-5', 'bendahara', 'usr-1', '2024-01-01 00:00:00', NULL);
INSERT IGNORE INTO `audit_logs` (`id`, `user_id`, `action`, `table_name`, `record_id`, `old_values`, `new_values`, `created_at`) VALUES ('al-1', 'usr-5', 'CREATE', 'cash_transactions', 'txn-5', NULL, '{"amount":750000,"description":"Perbaikan pompa air"}', '2024-11-20 14:30:00');
INSERT IGNORE INTO `audit_logs` (`id`, `user_id`, `action`, `table_name`, `record_id`, `old_values`, `new_values`, `created_at`) VALUES ('al-2', 'usr-1', 'APPROVE', 'cash_transactions', 'txn-3', '{"status":"pending"}', '{"status":"approved"}', '2024-10-30 16:00:00');
INSERT IGNORE INTO `audit_logs` (`id`, `user_id`, `action`, `table_name`, `record_id`, `old_values`, `new_values`, `created_at`) VALUES ('al-3', 'usr-7', 'UPDATE', 'inventory_items', 'inv-3', '{"damaged_qty":3}', '{"damaged_qty":5}', '2024-11-19 11:00:00');
INSERT IGNORE INTO `audit_logs` (`id`, `user_id`, `action`, `table_name`, `record_id`, `old_values`, `new_values`, `created_at`) VALUES ('al-4', 'usr-3', 'CREATE', 'patrol_schedules', 'ps-7', NULL, '{"patrol_date":"2024-11-13","user_id":"usr-11"}', '2024-11-10 08:00:00');
INSERT IGNORE INTO `audit_logs` (`id`, `user_id`, `action`, `table_name`, `record_id`, `old_values`, `new_values`, `created_at`) VALUES ('al-5', 'usr-1', 'TRANSFER_ROLE', 'users', 'usr-7', '{"role":"warga"}', '{"role":"inventaris"}', '2024-01-01 10:00:00');

SET FOREIGN_KEY_CHECKS = 1;

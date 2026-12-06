SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Bảng Phòng ban
DROP TABLE IF EXISTS `departments`;
CREATE TABLE `departments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `description` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Bảng Người dùng
DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(50) NOT NULL,
  `email` varchar(100) NOT NULL,
  `password` varchar(255) NOT NULL,
  `full_name` varchar(100) DEFAULT NULL,
  `role` varchar(30) NOT NULL,
  `status` tinyint DEFAULT '1',
  `department_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`),
  UNIQUE KEY `email` (`email`),
  KEY `fk_users_department` (`department_id`),
  CONSTRAINT `fk_users_department` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Bảng Công việc (giao theo Phòng ban)
DROP TABLE IF EXISTS `tasks`;
CREATE TABLE `tasks` (
  `id` int NOT NULL AUTO_INCREMENT,
  `task_code` varchar(20) NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text,
  `department_id` int NOT NULL,
  `created_by` int NOT NULL,
  `due_date` date NOT NULL,
  `progress` int DEFAULT '0',
  `status` enum('PENDING','IN_PROGRESS','CHO_KIEM_TRA','COMPLETED','QUA_HAN') DEFAULT 'PENDING',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `task_code` (`task_code`),
  KEY `department_id` (`department_id`),
  KEY `created_by` (`created_by`),
  CONSTRAINT `tasks_ibfk_dept` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `tasks_ibfk_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Bảng Nộp kết quả & Minh chứng
DROP TABLE IF EXISTS `task_submissions`;
CREATE TABLE `task_submissions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `task_id` int NOT NULL,
  `submitted_by` int NOT NULL,
  `submission_content` text NOT NULL,
  `proof_link` varchar(500) DEFAULT NULL,
  `proof_label` varchar(255) DEFAULT NULL,
  `submitted_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `task_id` (`task_id`),
  KEY `submitted_by` (`submitted_by`),
  CONSTRAINT `task_submissions_ibfk_1` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE,
  CONSTRAINT `task_submissions_ibfk_2` FOREIGN KEY (`submitted_by`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Bảng Nghiệm thu / Đánh giá
DROP TABLE IF EXISTS `task_reviews`;
CREATE TABLE `task_reviews` (
  `id` int NOT NULL AUTO_INCREMENT,
  `task_id` int NOT NULL,
  `reviewer_id` int NOT NULL,
  `status` enum('APPROVED','REJECTED') NOT NULL,
  `note` text,
  `reviewed_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `task_id` (`task_id`),
  KEY `reviewer_id` (`reviewer_id`),
  CONSTRAINT `task_reviews_ibfk_1` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE,
  CONSTRAINT `task_reviews_ibfk_2` FOREIGN KEY (`reviewer_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Bảng Lịch sử tiến độ
DROP TABLE IF EXISTS `task_progress_history`;
CREATE TABLE `task_progress_history` (
  `id` int NOT NULL AUTO_INCREMENT,
  `task_id` int NOT NULL,
  `user_id` int NOT NULL,
  `progress` int NOT NULL,
  `description` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `task_id` (`task_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `tph_ibfk_1` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE,
  CONSTRAINT `tph_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Bảng Lịch sử trạng thái
DROP TABLE IF EXISTS `task_status_history`;
CREATE TABLE `task_status_history` (
  `id` int NOT NULL AUTO_INCREMENT,
  `task_id` int NOT NULL,
  `old_status` varchar(50) DEFAULT NULL,
  `new_status` varchar(50) NOT NULL,
  `changed_by` int NOT NULL,
  `changed_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `task_id` (`task_id`),
  KEY `changed_by` (`changed_by`),
  CONSTRAINT `tsh_ibfk_1` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE,
  CONSTRAINT `tsh_ibfk_2` FOREIGN KEY (`changed_by`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Bảng Bình luận công việc
DROP TABLE IF EXISTS `task_comments`;
CREATE TABLE `task_comments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `task_id` int NOT NULL,
  `user_id` int NOT NULL,
  `content` text NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `task_id` (`task_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `tc_ibfk_1` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE,
  CONSTRAINT `tc_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Bảng Thông báo thời gian thực
DROP TABLE IF EXISTS `notifications`;
CREATE TABLE `notifications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `task_id` int DEFAULT NULL,
  `type` varchar(50) DEFAULT 'TASK_INFO',
  `title` varchar(255) NOT NULL,
  `message` text NOT NULL,
  `is_read` tinyint DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  KEY `task_id` (`task_id`),
  CONSTRAINT `notif_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `notif_ibfk_2` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- DỮ LIỆU MẪU CHUẨN ĐỂ DEMO (Mật khẩu tất cả tài khoản đều là: 123456)
INSERT INTO `departments` (`id`, `name`, `description`) VALUES
(1, 'Phòng Kỹ Thuật', 'Chịu trách nhiệm phát triển phần mềm và vận hành hệ thống'),
(2, 'Phòng Kinh Doanh', 'Quản lý doanh số và chăm sóc khách hàng'),
(3, 'Phòng Nhân Sự', 'Quản lý nhân sự, hành chính và đào tạo');

INSERT INTO `users` (`id`, `username`, `email`, `password`, `full_name`, `role`, `status`, `department_id`) VALUES
(1, 'admin', 'admin@company.com', '123456', 'Quản trị viên Hệ thống', 'Admin', 1, NULL),
(2, 'giamdoc', 'giamdoc@company.com', '123456', 'Nguyễn Văn Giám Đốc', 'GiamDoc', 1, NULL),
(3, 'nhanvien1', 'nv1@company.com', '123456', 'Trần Minh Kỹ Thuật', 'NhanVien', 1, 1),
(4, 'nhanvien2', 'nv2@company.com', '123456', 'Lê Thị Kinh Doanh', 'NhanVien', 1, 2);

INSERT INTO `tasks` (`id`, `task_code`, `title`, `description`, `department_id`, `created_by`, `due_date`, `progress`, `status`) VALUES
(1, 'TSK-101', 'Xây dựng API và CSDL Quản lý Công việc', 'Hoàn thiện các endpoint RESTful và kiểm thử phân quyền phòng ban.', 1, 2, '2026-12-30', 60, 'IN_PROGRESS'),
(2, 'TSK-102', 'Lập kế hoạch kinh doanh Quý 4', 'Tổng hợp chỉ tiêu doanh số và danh sách khách hàng tiềm năng.', 2, 2, '2026-12-25', 100, 'CHO_KIEM_TRA'),
(3, 'TSK-103', 'Báo cáo nghiệm thu giai đoạn 1', 'Nộp tài liệu đặc tả SRS và kết quả kiểm thử hệ thống.', 1, 2, '2026-11-15', 40, 'IN_PROGRESS');

INSERT INTO `task_submissions` (`id`, `task_id`, `submitted_by`, `submission_content`, `proof_link`, `proof_label`) VALUES
(1, 2, 4, 'Đã hoàn thành bản kế hoạch kinh doanh Quý 4 kèm bảng dự toán chi tiết.', 'https://docs.google.com/spreadsheets', 'Kế hoạch Kinh doanh Q4 - Google Sheets');

SET FOREIGN_KEY_CHECKS = 1;
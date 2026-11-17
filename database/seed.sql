
LOCK TABLES `departments` WRITE;
INSERT INTO `departments` VALUES (1,'Ph├▓ng Kß╗╣ Thuß║¡t','Chß╗ïu tr├ích nhiß╗çm ph├ít triß╗ân phß║ºn mß╗üm v├á hß╗ç thß╗æng','2026-10-27 16:42:11'),(2,'Ph├▓ng Kinh Doanh','Quß║ún l├╜ doanh sß╗æ v├á ch─âm s├│c kh├ích h├áng','2026-10-27 16:42:11'),(3,'Ph├▓ng Nh├ón Sß╗▒','Quß║ún l├╜ nh├ón sß╗▒ v├á tuyß╗ân dß╗Ñng','2026-10-27 16:42:11');
UNLOCK TABLES;
LOCK TABLES `orders` WRITE;
UNLOCK TABLES;

LOCK TABLES `task_reviews` WRITE;
INSERT INTO `task_reviews` VALUES (1,3,7,'APPROVED','X├íc nhß║¡n ─Éß║ít & Ho├án th├ánh','2026-10-28 08:47:57');
UNLOCK TABLES;
LOCK TABLES `task_submissions` WRITE;
INSERT INTO `task_submissions` VALUES (1,3,1,'─É├ú ho├án th├ánh to├án bß╗Ö chß╗⌐c n─âng kiß╗âm tra & duyß╗çt kß║┐t quß║ú c├┤ng viß╗çc. ─É├ú kiß╗âm thß╗¡ lß║íi giao diß╗çn v├á API th├ánh c├┤ng!','https://github.com/example/do-an-cntt','M├ú nguß╗ôn GitHub - ─Éß╗ô ├ín Quß║ún l├╜ c├┤ng viß╗çc','2026-10-28 08:44:18'),(2,4,6,'─É├ú tuyß╗ân ─æß╗º 5 lß║¡p tr├¼nh vi├¬n v├á ho├án th├ánh file b├ío c├ío ─æ├ính gi├í ─æ├áo tß║ío nh├ón sß╗▒ Qu├╜ 3. Nhß╗¥ Gi├ím ─æß╗æc ph├¬ duyß╗çt!','https://drive.google.com/drive/folders/sample-hr-report','B├ío c├ío Tuyß╗ân dß╗Ñng & ─É├áo tß║ío - Google Drive','2026-10-28 09:28:00');
UNLOCK TABLES;
LOCK TABLES `tasks` WRITE;
INSERT INTO `tasks` VALUES (1,'TSK-665','Thiß║┐t kß║┐ CSDL MySQL v├á x├óy dß╗▒ng API Ph├ón c├┤ng C├┤ng viß╗çc','Thiß║┐t kß║┐ CSDL MySQL v├á x├óy dß╗▒ng API Ph├ón c├┤ng C├┤ng viß╗çc',6,7,'2026-10-31',0,'IN_PROGRESS','2026-10-27 14:29:34','2026-10-27 14:29:34'),(2,'TSK-512','Nß╗Öp b├ío c├ío tiß║┐n ─æß╗Ö dß╗▒ ├ín giai ─æoß║ín 1','Tß╗òng hß╗úp b├ío c├ío tiß║┐n ─æß╗Ö c├┤ng viß╗çc v├á t├ái liß╗çu thiß║┐t kß║┐ hß╗ç thß╗æng gß╗¡i Gi├ím ─æß╗æc ph├¬ duyß╗çt.',6,7,'2026-10-25',0,'IN_PROGRESS','2026-10-27 14:53:12','2026-10-27 14:53:12'),(3,'TSK-888','X├óy dß╗▒ng giao diß╗çn Dashboard Gi├ím ─æß╗æc','Ho├án thiß╗çn giao diß╗çn UI v├á t├¡ch hß╗úp API duyß╗çt kß║┐t quß║ú',6,7,'2026-10-31',100,'COMPLETED','2026-10-28 08:44:18','2026-10-28 08:58:55'),(4,'TSK-NS01','Tuyß╗ân dß╗Ñng & ─É├áo tß║ío Nh├ón sß╗▒ Qu├╜ 3','Tß╗òng hß╗úp kß║┐t quß║ú phß╗Ång vß║Ñn nh├ón sß╗▒ mß╗¢i v├á kß║┐ hoß║ích ─æ├áo tß║ío hß╗Öi nhß║¡p cho nh├ón vi├¬n mß╗¢i.',8,1,'2026-10-30',100,'CHO_KIEM_TRA','2026-10-28 09:28:00','2026-10-28 09:32:34');

UNLOCK TABLES;
LOCK TABLES `users` WRITE;

INSERT INTO `users` VALUES (1,'admin','admin@gmail.com','123456','Quß║ún trß╗ï vi├¬n','Admin',1,NULL),(6,'nhanvien','nhanvien','$2b$10$6LaGoG3S/c7JO1SdKFsGF.jgAM7zIl8hFnAMecfvTpIv7JP5bVNOe','Nguyen Van B','NhanVien',1,1),(7,'nguyen thi d','nguyen thi d','$2b$10$UUXcLta4EycJKqz284zY1.1tBCX3zTe5tcNUTY7TZfqUptDaHJqVG','nguyen thi d','GiamDoc',1,NULL),(8,'Dang Van C','Dang Van C','$2b$10$rGER52MBrT5jH4GBIorFVOFUC4.dzk2fCRC0oi7ADmjdGgFzMpvS2','Dang Van C','NhanVien',1,3);

UNLOCK TABLES;

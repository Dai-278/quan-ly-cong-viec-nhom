# Hệ Thống Quản Lý Công Việc & Đánh Giá Hiệu Suất Nhân Sự (TaskFlow)

Hệ thống web hỗ trợ doanh nghiệp và đội nhóm điều phối công việc theo phòng ban, theo dõi tiến độ thực hiện theo thời gian thực, nghiệm thu kết quả kèm minh chứng và thống kê hiệu suất nhân sự.

---

## Mục lục

1. [Tổng quan kiến trúc & Công nghệ](#-1-tổng-quan-kiến-trúc--công-nghệ)
2. [Phân tầng chức năng & Vai trò người dùng](#-2-phân-tầng-chức-năng--vai-trò-người-dùng)
3. [Checklist các Module nghiệp vụ](#-3-checklist-các-module-nghiệp-vụ)
4. [Thiết kế Cơ sở dữ liệu (Database Schema)](#-4-thiết-kế-cơ-sở-dữ-liệu-database-schema)
5. [Cấu trúc thư mục dự án](#-5-cấu-trúc-thư-mục-dự-án)
6. [Hướng dẫn cài đặt & Khởi chạy](#-6-hướng-dẫn-cài-đặt--khởi-chạy)
7. [Tài khoản trải nghiệm (Demo Accounts)](#-7-tài-khoản-trải-nghiệm-demo-accounts)
8. [Tài liệu dự án, API & Quy trình Git](#-8-tài-liệu-dự-án-api--quy-trình-git)

---

## 🛠 1. Tổng quan kiến trúc & Công nghệ

Hệ thống được xây dựng theo kiến trúc **Client – Server** tách biệt hoàn toàn giữa Frontend và Backend thông qua chuẩn **RESTful API** và giao thức **WebSocket**:

- **Frontend:** ReactJS (Vite), TailwindCSS, React Router DOM, Axios, Socket.io-client.
- **Backend:** Node.js & Express (tổ chức theo kiến trúc Modular), JSON Web Token (JWT), Multer, Socket.io.
- **Database:** MySQL 8.0 (`quanlycongviecnhom`, bảng mã `utf8mb4`).
- **Tài liệu & Kiểm thử:** Tài liệu đặc tả PRD/SRS, Swagger UI / Postman, Git/GitHub.

---

## 👥 2. Phân tầng chức năng & Vai trò người dùng

### Phân chia 3 Vai trò (`role` trong bảng `users`)

1. **Admin (`Admin`):** Quản lý toàn bộ tài khoản người dùng, kích hoạt/khóa tài khoản (`status`), quản lý danh mục Phòng ban và phân bổ nhân sự vào từng phòng ban (`AdminDashboard`).
2. **Giám đốc (`GiamDoc`):** Khởi tạo công việc với mã định danh duy nhất, phân bổ công việc về các phòng ban chuyên môn, thiết lập hạn hoàn thành (`due_date`), kiểm tra minh chứng và duyệt/từ chối kết quả nộp bài, xem thống kê KPI (`DirectorDashboard`).
3. **Nhân viên thực hiện (`NhanVien`):** Tiếp nhận công việc thuộc phòng ban của mình, cập nhật tiến độ phần trăm (`0% → 100%`), nộp báo cáo kèm đường dẫn/tệp minh chứng (`proof_link`), trao đổi trực tiếp trong từng đầu việc (`EmployeeDashboard`).

### Phân bổ độ khó theo tiêu chí đề tài

- **Tầng 1 – Chức năng cốt lõi (55%):** Xác thực người dùng, phân quyền RBAC theo 3 vai trò (`Admin`, `GiamDoc`, `NhanVien`), CRUD đầy đủ cho Phòng ban, Nhân sự, Công việc và quy trình Nộp bài – Nghiệm thu – Lưu vết lịch sử.
- **Tầng 2 – Chức năng nâng cao / Đặc thù (30%):** Xây dựng chuyên sâu hệ thống **Thông báo tức thì (Real-time Notifications)** và **Thảo luận trực tiếp (Real-time Comments)** bằng WebSocket (`Socket.io`) kết hợp biểu đồ phân tích hiệu suất.
- **Tầng 3 – Tối ưu & Mở rộng (15%):** Xuất báo cáo tiến độ ra file Excel/PDF, tối ưu truy vấn phân trang/lọc đa điều kiện trên giao diện, tài liệu hóa API tự động với Swagger.

---

## ✅ 3. Checklist các Module nghiệp vụ

### [Module 1] Xác thực & Phân quyền (`auth`)
- [x] Đăng nhập hệ thống (`LoginPage`) bằng `username` hoặc `email`, kiểm tra mật khẩu mã hóa (`bcrypt`) và cấp phát JWT Token.
- [x] Phân quyền truy cập API (Middleware) và bảo vệ điều hướng giao diện theo 3 vai trò (`Admin`, `GiamDoc`, `NhanVien`).
- [x] Xem và cập nhật thông tin hồ sơ cá nhân, đổi mật khẩu.

### [Module 2] Quản trị Hệ thống & Nhân sự (`admin`)
- [x] Thêm, sửa, xóa, kích hoạt/khóa tài khoản nhân viên (`status`: `1` = hoạt động, `0` = khóa).
- [x] Quản lý danh sách Phòng ban (`Phòng Kỹ Thuật`, `Phòng Kinh Doanh`, `Phòng Nhân Sự`,...) và gán nhân sự vào phòng ban tương ứng (`department_id`).

### [Module 3] Quản lý & Điều phối Công việc (`director`)
- [x] Tạo đầu việc với mã định danh tự động duy nhất (`task_code`, VD: `TSK-457`), tiêu đề, mô tả yêu cầu, phân bổ về phòng ban thực hiện (`department_id`) và thiết lập hạn hoàn thành (`due_date`).
- [x] Theo dõi tiến độ tổng thể, lịch sử cập nhật tiến độ và lịch sử thay đổi trạng thái công việc.

### [Module 4] Thực hiện, Theo dõi & Nộp bài (`employee`)
- [x] Tìm kiếm theo mã/tên công việc và lọc nhanh theo 5 trạng thái chuẩn của hệ thống:
  - `PENDING`: Chờ thực hiện
  - `IN_PROGRESS`: Đang thực hiện
  - `CHO_KIEM_TRA`: Chờ kiểm tra / nghiệm thu
  - `COMPLETED`: Đã hoàn thành
  - `QUA_HAN`: Trễ deadline (Quá hạn)
- [x] Tự động nhận diện và cảnh báo các công việc trễ hạn (`QUA_HAN`).
- [x] Nhân viên cập nhật thanh tiến độ (`0% → 100%`, ràng buộc `CHECK 0 <= progress <= 100` và lưu vết vào `task_progress_history`) và nộp kết quả kèm đường dẫn/nhãn minh chứng (`proof_link`, `proof_label`).

### [Module 5] Nghiệm thu & Lưu trữ lịch sử
- [x] Giám đốc kiểm tra bài nộp: **Duyệt hoàn thành (`APPROVED`)** hoặc **Từ chối (`REJECTED`)** kèm ghi chú phản hồi (`note`) lưu vào `task_reviews`.
- [x] Lưu trữ đầy đủ lịch sử các lần nộp bài (`task_submissions`), lịch sử cập nhật tiến độ (`task_progress_history`) và lịch sử chuyển trạng thái (`task_status_history`) để đối chiếu minh bạch.

### [Module 6] Thông báo tức thì & Thảo luận Real-time (Module đặc thù)
- [x] Đẩy thông báo thời gian thực (không cần tải lại trang) qua Socket.io khi: được giao việc mới (`NEW_TASK` / `TASK_ASSIGNED`), nhân viên nộp báo cáo (`TASK_SUBMITTED`), hoặc bài nộp được duyệt/từ chối.
- [x] Đánh dấu đã đọc / chưa đọc (`is_read`) và lưu lịch sử thông báo vào bảng `notifications`.
- [x] Khung bình luận trao đổi trực tiếp dưới mỗi chi tiết công việc (`task_comments`).

### [Module 7] Dashboard Tổng quan & Báo cáo Hiệu suất
- [x] Thống kê tổng số công việc theo từng trạng thái cho cả Giám đốc và Nhân viên.
- [x] Biểu đồ trực quan tỷ lệ hoàn thành đúng hạn vs quá hạn theo cá nhân/phòng ban.
- [x] Xuất danh sách công việc và báo cáo nghiệm thu ra định dạng Excel (`.xlsx`).

---

## 🗄 4. Thiết kế Cơ sở dữ liệu (Database Schema)

Cơ sở dữ liệu MySQL **`quanlycongviecnhom`** được định nghĩa tại `database/quanlycongviecnhom.sql` gồm **9 bảng** có quan hệ chặt chẽ (khóa chính, khóa ngoại `ON DELETE CASCADE` / `SET NULL` / `RESTRICT`, ràng buộc kiểm tra `CHECK`):

| STT | Tên bảng | Các cột chính | Mô tả chức năng |
| :---: | :--- | :--- | :--- |
| 1 | `departments` | `id`, `name`, `description`, `created_at` | Lưu thông tin các phòng ban trong tổ chức. |
| 2 | `users` | `id`, `username`, `email`, `password`, `full_name`, `role`, `status`, `department_id` | Lưu thông tin tài khoản, vai trò (`Admin`, `GiamDoc`, `NhanVien`), trạng thái và phòng ban trực thuộc. |
| 3 | `tasks` | `id`, `task_code`, `title`, `description`, `created_by`, `due_date`, `progress`, `status`, `department_id` | Lưu chi tiết công việc, mã định danh duy nhất, tiến độ và trạng thái (`ENUM`). |
| 4 | `task_submissions` | `id`, `task_id`, `submitted_by`, `submission_content`, `proof_link`, `proof_label`, `submitted_at` | Lưu lịch sử các lần nộp báo cáo và liên kết/tệp minh chứng đính kèm. |
| 5 | `task_reviews` | `id`, `task_id`, `reviewer_id`, `status`, `note`, `reviewed_at` | Lưu kết quả nghiệm thu của Giám đốc (`APPROVED` / `REJECTED`) và ghi chú phản hồi. |
| 6 | `task_progress_history` | `id`, `task_id`, `user_id`, `progress`, `description`, `created_at` | Lưu lịch sử các lần cập nhật phần trăm tiến độ (`0` – `100`) của nhân viên. |
| 7 | `task_status_history` | `id`, `task_id`, `old_status`, `new_status`, `changed_by`, `changed_at` | Lưu vết lịch sử thay đổi trạng thái công việc và người thực hiện thay đổi. |
| 8 | `task_comments` | `id`, `task_id`, `user_id`, `content`, `created_at` | Lưu nội dung trao đổi, bình luận real-time giữa người giao và người thực hiện. |
| 9 | `notifications` | `id`, `user_id`, `task_id`, `type`, `title`, `message`, `is_read`, `created_at` | Lưu trữ thông báo real-time và trạng thái đã đọc của từng người dùng. |

---

## 📂 5. Cấu trúc thư mục dự án

```text
task-management-system/
├── backend/                     # Mã nguồn RESTful API & Socket.io Server
│   ├── config/                  # Cấu hình kết nối Database, biến môi trường
│   ├── middlewares/             # Xác thực JWT, phân quyền Role, xử lý lỗi
│   ├── modules/                 # Chia theo từng phân hệ nghiệp vụ
│   │   ├── admin/               # API quản lý người dùng, phòng ban
│   │   ├── auth/                # API đăng nhập, đăng ký, hồ sơ cá nhân
│   │   ├── director/            # API tạo việc, phân bổ phòng ban, nghiệm thu, báo cáo
│   │   └── employee/            # API nhận việc, cập nhật tiến độ, nộp bài
│   ├── uploads/                 # Thư mục lưu trữ tệp đính kèm minh chứng
│   ├── .env.example             # Mẫu cấu hình biến môi trường
│   ├── package.json
│   └── server.js                # Entry point khởi chạy Backend Server
│
├── database/                    # Kịch bản SQL khởi tạo & dữ liệu mẫu
│   └── quanlycongviecnhom.sql   # File dump cấu trúc 9 bảng, khóa ngoại & dữ liệu mẫu
│
├── docs/                        # Tài liệu phân tích & thiết kế hệ thống
│   ├── PRD_He_thong_quan_ly.md  # Tài liệu yêu cầu sản phẩm (PRD)
│   ├── SRS_He_thong_quan_ly.md  # Tài liệu đặc tả yêu cầu phần mềm (SRS)
│   └── index.html               # Tài liệu giao diện / API docs
│
├── frontend/                    # Mã nguồn giao diện React + Vite
│   ├── public/                  # Tài nguyên tĩnh
│   ├── src/
│   │   ├── assets/              # Hình ảnh, biểu tượng
│   │   ├── components/          # Các UI component tái sử dụng
│   │   ├── pages/               # Các màn hình chính theo từng vai trò
│   │   │   ├── AdminDashboard.jsx
│   │   │   ├── DirectorDashboard.jsx
│   │   │   ├── EmployeeDashboard.jsx
│   │   │   └── LoginPage.jsx
│   │   ├── services/            # Cấu hình Axios & các hàm gọi API
│   │   ├── App.jsx              # Cấu hình định tuyến (Routing) & bảo vệ trang
│   │   └── main.jsx             # Điểm khởi chạy ứng dụng React
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore                   # Loại trừ node_modules, file .env, file tạm
└── README.md                    # Tài liệu hướng dẫn tổng quan dự án
```

---

## 🚀 6. Hướng dẫn cài đặt & Khởi chạy

### Yêu cầu môi trường
- **Node.js:** phiên bản `v18.x` trở lên
- **MySQL:** phiên bản `8.0` trở lên (hoặc XAMPP / Laragon / MySQL Workbench)

### Bước 1: Clone mã nguồn
```bash
git clone [https://github.com/](https://github.com/)<ten-tai-khoan>/<ten-repository>.git
cd <ten-repository>
```

### Bước 2: Khởi tạo Cơ sở dữ liệu
1. Mở MySQL Workbench (hoặc phpMyAdmin) và tạo database mới tên là **`quanlycongviecnhom`** (bộ mã `utf8mb4_unicode_ci`).
2. Import file **`database/quanlycongviecnhom.sql`** để khởi tạo đồng thời cấu trúc 9 bảng, các ràng buộc khóa ngoại và dữ liệu mẫu ban đầu.

### Bước 3: Cài đặt và chạy Backend
```bash
cd backend
npm install
```

Tạo file `.env` trong thư mục `backend/` với cấu hình kết nối khớp với MySQL của bạn:
```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=quanlycongviecnhom
JWT_SECRET=taskflow_secret_key_2026
CLIENT_URL=http://localhost:5173
```

Khởi chạy server Backend:
```bash
npm run dev
# Hoặc: node server.js
```
> Server Backend sẽ hoạt động tại địa chỉ: `http://localhost:5000`

### Bước 4: Cài đặt và chạy Frontend
Mở một cửa sổ terminal mới tại thư mục gốc của dự án:
```bash
cd frontend
npm install
npm run dev
```
> Giao diện Web sẽ hoạt động tại địa chỉ: `http://localhost:5173`

---

## 🔑 7. Tài khoản trải nghiệm (Demo Accounts)

Sau khi import file `quanlycongviecnhom.sql`, bạn có thể sử dụng các tài khoản có sẵn trong bảng `users` để kiểm thử hệ thống:

| Vai trò (`role`) | Họ và tên | Username / Email đăng nhập | Phòng ban trực thuộc | Mật khẩu |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | Quản trị viên | `admin` / `admin@gmail.com` | *(Toàn hệ thống)* | `123456` |
| **GiamDoc** | nguyen thi d | `nguyen thi d` | *(Ban Giám đốc)* | *(Đã mã hóa bcrypt)* |
| **NhanVien** | Nguyen Van B | `Nguyen Van B` | Phòng Kỹ Thuật | *(Đã mã hóa bcrypt)* |
| **NhanVien** | Dang Van C | `Dang Van C` | Phòng Nhân Sự | *(Đã mã hóa bcrypt)* |
| **NhanVien** | Tran Van V | `Tran Van V` | Phòng Nhân Sự | *(Đã mã hóa bcrypt)* |

> **Lưu ý:** Bạn có thể đăng nhập bằng tài khoản `admin` (`123456`) để đặt lại mật khẩu cho các tài khoản đã mã hóa bcrypt hoặc tạo thêm tài khoản nhân viên/giám đốc mới trực tiếp trên trang quản trị.

---

## 📖 8. Tài liệu dự án, API & Quy trình Git

- **Tài liệu đặc tả hệ thống:** Xem chi tiết bản phân tích nghiệp vụ và thiết kế trong thư mục `/docs` (`PRD` và `SRS`).
- **Tài liệu API:** Truy cập `http://localhost:5000/api-docs` (Swagger UI) hoặc mở file `docs/index.html` để xem danh sách các endpoints.
- **Quy chuẩn Git Commit:** Lịch sử commit được chia nhỏ theo từng module (`auth`, `admin`, `director`, `employee`) và tuân thủ quy tắc Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`) để dễ dàng theo dõi tiến độ phát triển dự án.
````[cite: 1]
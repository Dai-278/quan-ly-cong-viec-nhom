# Hệ Thống Quản Lý Công Việc & Đánh Giá Hiệu Suất Nhân Sự (TaskFlow)

Hệ thống web hỗ trợ doanh nghiệp và đội nhóm điều phối công việc, theo dõi tiến độ thực hiện, nghiệm thu sản phẩm và thống kê hiệu suất nhân sự theo thời gian thực.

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

* **Frontend:** ReactJS (Vite), TailwindCSS, React Router DOM, Axios, Socket.io-client.
* **Backend:** Node.js & Express (tổ chức theo kiến trúc Modular), JSON Web Token (JWT), Multer, Socket.io.
* **Database:** MySQL (chuẩn hóa quan hệ 3NF).
* **Tài liệu & Kiểm thử:** Tài liệu đặc tả PRD/SRS, Swagger UI / Postman, Git/GitHub.

---

## 👥 2. Phân tầng chức năng & Vai trò người dùng

### Phân chia 3 Vai trò (Roles)

1. **Admin (Quản trị viên hệ thống):** Quản lý tài khoản người dùng, cấp phát/thu hồi quyền hạn, quản lý danh mục Phòng ban và Chức vụ (`AdminDashboard`).
2. **Giám đốc / Quản lý (Director / Manager):** Tạo dự án, khởi tạo và phân công công việc, thiết lập deadline, kiểm tra và nghiệm thu/từ chối kết quả nộp bài, xem báo cáo KPI (`DirectorDashboard`).
3. **Nhân viên thực hiện (Employee):** Tiếp nhận công việc được giao, cập nhật tiến độ phần trăm ($\%$), nộp file báo cáo/minh chứng, trao đổi trực tiếp trong từng đầu việc (`EmployeeDashboard`).

### Phân bổ độ khó theo tiêu chí đề tài

* **Tầng 1 – Chức năng cốt lõi (55%):** Xác thực người dùng, phân quyền RBAC theo 3 vai trò, CRUD đầy đủ cho Phòng ban, Dự án, Công việc và quy trình Nộp bài – Nghiệm thu.
* **Tầng 2 – Chức năng nâng cao / Đặc thù (30%):** Xây dựng chuyên sâu hệ thống **Thông báo tức thì (Real-time Notifications)** và **Thảo luận trực tiếp (Real-time Comments)** bằng WebSocket (`Socket.io`) kết hợp biểu đồ phân tích hiệu suất.
* **Tầng 3 – Tối ưu & Mở rộng (15%):** Xuất báo cáo tiến độ ra file Excel/PDF, tối ưu truy vấn phân trang/lọc đa điều kiện trên giao diện, tài liệu hóa API tự động với Swagger.

---

## ✅ 3. Checklist các Module nghiệp vụ

### [Module 1] Xác thực & Phân quyền (`auth`)
* [x] Đăng nhập hệ thống (`LoginPage`), mã hóa mật khẩu (`bcrypt`) và cấp phát JWT Token.
* [x] Phân quyền truy cập API (Middleware) và bảo vệ điều hướng giao diện theo 3 vai trò (`admin`, `director`, `employee`).
* [x] Xem và cập nhật thông tin hồ sơ cá nhân, đổi mật khẩu.

### [Module 2] Quản trị Hệ thống & Nhân sự (`admin`)
* [x] Thêm, sửa, xóa, khóa/mở khóa tài khoản nhân viên.
* [x] Quản lý danh sách Phòng ban và gán nhân sự vào phòng ban tương ứng.

### [Module 3] Quản lý Dự án & Điều phối Công việc (`director`)
* [x] Khởi tạo dự án mới, phân bổ nhân sự tham gia dự án.
* [x] Tạo đầu việc với mã định danh tự động (VD: `TSK-888`, `TSK-512`, `TSK-665`), mô tả yêu cầu, mức độ ưu tiên và deadline.
* [x] Giao việc cho nhân viên cụ thể và theo dõi tiến độ tổng thể.

### [Module 4] Thực hiện, Theo dõi & Nộp bài (`employee`)
* [x] Tìm kiếm theo mã/tên công việc và lọc nhanh theo trạng thái: *Tất cả, Đang thực hiện, Chờ kiểm tra, Hoàn thành, Quá hạn*.
* [x] Tự động nhận diện và cảnh báo các công việc trễ deadline (`Quá hạn`).
* [x] Nhân viên cập nhật thanh tiến độ công việc ($0\% \rightarrow 100\%$) và nộp kết quả kèm tệp đính kèm minh chứng.

### [Module 5] Nghiệm thu & Lưu trữ minh chứng
* [x] Giám đốc kiểm tra bài nộp: **Duyệt hoàn thành** hoặc **Từ chối (Yêu cầu làm lại)** kèm lý do phản hồi.
* [x] Lưu trữ lịch sử các lần nộp bài và tệp đính kèm để đối chiếu.

### [Module 6] Thông báo tức thì & Thảo luận Real-time (Module đặc thù)
* [x] Đẩy thông báo thời gian thực (không cần tải lại trang) khi: được giao việc mới, sắp đến hạn deadline, hoặc bài nộp được duyệt/từ chối.
* [x] Đánh dấu đã đọc / chưa đọc thông báo và lưu lịch sử thông báo vào CSDL.
* [x] Khung bình luận trao đổi trực tiếp dưới mỗi chi tiết công việc.

### [Module 7] Dashboard Tổng quan & Báo cáo Hiệu suất
* [x] Thống kê tổng số công việc theo từng trạng thái cho cả Giám đốc và Nhân viên.
* [x] Biểu đồ trực quan tỷ lệ hoàn thành đúng hạn vs quá hạn theo cá nhân/phòng ban.
* [x] Xuất danh sách công việc và báo cáo nghiệm thu ra định dạng Excel (`.xlsx`).

---

## 🗄 4. Thiết kế Cơ sở dữ liệu (Database Schema)

Cơ sở dữ liệu MySQL được định nghĩa tại `database/schema.sql` gồm **10 bảng** có quan hệ chặt chẽ (khóa chính, khóa ngoại, ràng buộc toàn vẹn):

| STT | Tên bảng | Mô tả chức năng |
| :---: | :--- | :--- |
| 1 | `roles` | Lưu danh mục vai trò (`ADMIN`, `DIRECTOR`, `EMPLOYEE`). |
| 2 | `departments` | Lưu thông tin các phòng ban trong tổ chức. |
| 3 | `users` | Lưu thông tin tài khoản, mật khẩu mã hóa, liên kết `role_id` và `department_id`. |
| 4 | `projects` | Lưu thông tin các dự án chung. |
| 5 | `project_members` | Bảng trung gian quản lý nhân sự thuộc từng dự án. |
| 6 | `tasks` | Lưu chi tiết công việc (`task_code`, `title`, `progress`, `status`, `deadline`, `assignee_id`, `creator_id`). |
| 7 | `task_submissions` | Lưu lịch sử nộp bài, nội dung báo cáo và trạng thái duyệt của Giám đốc. |
| 8 | `attachments` | Lưu đường dẫn file minh chứng đính kèm theo công việc hoặc lần nộp bài. |
| 9 | `task_comments` | Lưu nội dung trao đổi, bình luận giữa người giao và người thực hiện. |
| 10 | `notifications` | Lưu trữ thông báo real-time và trạng thái đã đọc của từng người dùng. |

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
│   │   ├── director/            # API tạo dự án, giao việc, nghiệm thu, báo cáo
│   │   └── employee/            # API nhận việc, cập nhật tiến độ, nộp bài
│   ├── package.json
│   └── server.js                # Entry point khởi chạy Backend Server
│
├── database/                    # Kịch bản SQL khởi tạo & dữ liệu mẫu
│   ├── schema.sql               # Câu lệnh DDL tạo cấu trúc 10 bảng & khóa ngoại
│   └── seed.sql                 # Dữ liệu mẫu (Tài khoản, Dự án, Công việc)
│
├── docs/                        # Tài liệu phân tích & thiết kế hệ thống
│   ├── PRD_He_thong_quan_ly_... # Tài liệu yêu cầu sản phẩm (PRD)
│   ├── SRS-He-thong-quan-ly-... # Tài liệu đặc tả yêu cầu phần mềm (SRS)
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
* **Node.js:** phiên bản `v18.x` trở lên
* **MySQL:** phiên bản `8.0` trở lên (hoặc XAMPP / Laragon / MySQL Workbench)

### Bước 1: Clone mã nguồn
```bash
git clone https://github.com/<ten-tai-khoan>/<ten-repository>.git
cd <ten-repository>
```

### Bước 2: Khởi tạo Cơ sở dữ liệu
1. Mở công cụ quản trị MySQL và tạo một database mới tên là `task_management_db` (mã hóa `utf8mb4_unicode_ci`).
2. Chạy lần lượt 2 file SQL trong thư mục `database/`:
   * Bước 2.1: Import file `database/schema.sql` để khởi tạo cấu trúc bảng.
   * Bước 2.2: Import file `database/seed.sql` để nạp dữ liệu mẫu.

### Bước 3: Cài đặt và chạy Backend
```bash
cd backend
npm install

# Cấu hình thông tin kết nối MySQL và JWT_SECRET trong file .env (hoặc thư mục config/)
# Khởi chạy server
node server.js
# Hoặc nếu có cấu hình nodemon trong package.json: npm run dev
```
*Server Backend sẽ hoạt động tại địa chỉ: `http://localhost:5000`*

### Bước 4: Cài đặt và chạy Frontend
Mở một cửa sổ terminal mới tại thư mục gốc của dự án:
```bash
cd frontend
npm install

# Khởi chạy ứng dụng React + Vite
npm run dev
```
*Giao diện Web sẽ hoạt động tại địa chỉ: `http://localhost:5173`*

---

## 🔑 7. Tài khoản trải nghiệm (Demo Accounts)

Sau khi nạp dữ liệu từ `database/seed.sql`, bạn có thể sử dụng các tài khoản sau để kiểm thử đầy đủ luồng nghiệp vụ của cả 3 vai trò:

| Vai trò | Họ và tên | Email đăng nhập | Mật khẩu |
| :--- | :--- | :--- | :--- |
| **Admin** | Quản Trị Viên | `admin@taskflow.vn` | `123456` |
| **Giám đốc (Director)** | Nguyễn Thị D | `nguyenthid@taskflow.vn` | `123456` |
| **Nhân viên (Employee)** | Nguyễn Văn B | `nguyenvanb@taskflow.vn` | `123456` |

---

## 📖 8. Tài liệu dự án, API & Quy trình Git

* **Tài liệu đặc tả hệ thống:** Xem chi tiết bản phân tích nghiệp vụ và thiết kế trong thư mục `/docs` (`PRD` và `SRS`).
* **Tài liệu API:** Truy cập `http://localhost:5000/api-docs` (Swagger UI) hoặc mở file `docs/index.html` để xem danh sách các endpoints.
* **Quy chuẩn Git Commit:** Lịch sử commit được chia nhỏ theo từng module (`auth`, `admin`, `director`, `employee`) và tuân thủ quy tắc Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`) để dễ dàng theo dõi tiến độ phát triển dự án.
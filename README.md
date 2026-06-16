# Flashcards - Website học từ vựng

Ứng dụng full-stack học từ vựng bằng flashcard, quiz và theo dõi tiến độ.

## Công nghệ

- Frontend: HTML5, CSS3, JavaScript thuần, Fetch API
- Backend: Node.js, Express, JWT, bcrypt
- Database: SQL Server Express, Windows Authentication
- Kết nối: `mssql/msnodesqlv8`

## 1. Khởi tạo database

1. Mở SQL Server Management Studio và kết nối tới `localhost\SQLEXPRESS` bằng **Windows Authentication**.
2. Mở và chạy `backend/database/schema.sql`.
3. Sau khi schema chạy xong, mở và chạy `backend/database/seed.sql`.
4. Chạy `backend/database/add-smart-learning.sql` để thêm ôn tập thông minh, streak và mục tiêu hằng ngày.
5. Chạy `backend/database/add-games.sql` để thêm lịch sử trò chơi học từ vựng.
6. Chạy `backend/database/fix-vietnamese-encoding.sql`.
7. Chạy `backend/database/fix-example-meaning-data.sql` để chuẩn hóa nghĩa tiếng Việt của câu ví dụ.
8. Chạy `backend/database/add-advanced-features.sql` để thêm import, điểm, profile, clone list và bảng xếp hạng.

`schema.sql` tự tạo database `VocabularyFlashcardDB` nếu chưa tồn tại. Script cũng xóa các bảng theo đúng thứ tự nên có thể chạy lại khi cần làm mới dữ liệu.

`add-smart-learning.sql` không xóa bảng hoặc dữ liệu cũ và có thể chạy lại nhiều lần.

`add-games.sql` cũng là migration an toàn, có thể chạy lại mà không làm mất kết quả cũ.

Khi chạy file SQL từ terminal, luôn chỉ định UTF-8 để tiếng Việt không bị mã hóa sai:

```powershell
sqlcmd -S localhost\SQLEXPRESS -E -f 65001 -i backend\database\fix-vietnamese-encoding.sql -b
sqlcmd -S localhost\SQLEXPRESS -E -f 65001 -i backend\database\fix-example-meaning-data.sql -b
```

Tài khoản mẫu:

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Admin | `admin@gmail.com` | `123456` |
| User | `user@gmail.com` | `123456` |

Nếu máy dùng tên instance khác, cập nhật `DB_SERVER` trong `backend/.env`.

Backend ép `mssql/msnodesqlv8` dùng `ODBC Driver 18 for SQL Server` và Windows Authentication. Nếu máy chỉ có ODBC Driver 17, thêm dòng sau vào `backend/.env`:

```env
DB_ODBC_DRIVER=ODBC Driver 17 for SQL Server
```

Không cần khai báo username/password database. Nếu instance không nhận `localhost\SQLEXPRESS`, đổi `DB_SERVER` thành `.\SQLEXPRESS`.

## 2. Chạy backend

```powershell
cd backend
npm install
npm run dev
```

API chạy tại `http://localhost:5000`. Khi kết nối thành công terminal sẽ hiển thị:

```text
Backend running at http://localhost:5000
Connected to SQL Server Express
Database: VocabularyFlashcardDB
```

## 3. Chạy frontend

Frontend dùng HTML, CSS và JavaScript thuần, không cần `npm install`.

1. Mở thư mục project bằng Visual Studio Code.
2. Mở `frontend/index.html`.
3. Chọn **Open with Live Server**.
4. Truy cập `http://127.0.0.1:5500/frontend/index.html`.

## Lưu ý

- Token đăng nhập được lưu trong `localStorage`; dữ liệu nghiệp vụ nằm trong SQL Server.
- Thông tin user đăng nhập cũng được lưu trong `localStorage` để dựng menu và kiểm tra giao diện; backend vẫn xác thực JWT và role cho mọi API được bảo vệ.
- Nút loa sử dụng Web Speech API của trình duyệt.
- Ảnh minh họa demo lấy từ seed hoặc thư mục `frontend/assets/images`; khi URL ảnh lỗi giao diện tự dùng ảnh mặc định local.
- API URL dùng chung được khai báo trong `frontend/js/api.js`.

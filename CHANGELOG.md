# Changelog

## Unreleased

## 0.3.0

- [Thay đổi trong mã nguồn](https://github.com/T3-project/pleiadesUIKit/commit/998a61ac8e6b9f0072a84024e393495a78bdcffd).

- Thêm giao diện Pleiades cho Balanced. Dùng `pleiadesThemeDefaults` từ `@pleiades/theme` để bật bảng màu sáng và tối, chữ giao diện 14 px, chữ soạn thảo 16 px và thanh công cụ 48 px. Giữ nguyên Classic và Modern. Xem [quy chuẩn](docs/DESIGN.md).

## 0.2.1

- [Thay đổi trong mã nguồn](https://github.com/T3-project/pleiadesUIKit/commit/72570fa54c1e1f50229749074564974bcbeeba3e).

- Sửa vùng kéo titlebar khi phần bao ngoài nhận focus. Nhấn nút trong Shadow DOM mở không còn kéo hoặc phóng to cửa sổ.

## 0.2.0

- [Thay đổi trong mã nguồn](https://github.com/T3-project/pleiadesUIKit/commit/ccb0c74d6a1a4b93a0f9d829daf2bdce36015a94).

- Đổi tên dự án thành pleiadesUIKit.

- Giảm chiều cao mặc định của title bar và header tích hợp xuống 37 px. Gallery và theme dùng chung có thể chỉnh chiều cao.
- Tách typography giao diện, tài liệu và code. Gallery có xem trước cục bộ, dò font bằng Fontconfig, điều chỉnh ligature và tùy chọn giảm chuyển động. Theme v1 tiếp tục đọc cấu hình font cũ.
- Đo lại caret và hàng ảo hóa khi typography thay đổi. Trên GTK, đồng bộ trạng thái tile, maximize và fullscreen theo thay đổi để giảm sự kiện và truy vấn IPC.

- Thêm preset Modern và Flush, theme xám Modern sáng/tối, khoảng cách panel có thể cập nhật qua shared theme.
- Gallery dùng SDK desktop shell và Full Workspace Preview cho Notes, IDE, Canvas và Mail.

- Căn giữa glyph và tách nhóm nút tròn khỏi nội dung title bar.
- Làm dịu chữ và biểu tượng title bar khi cửa sổ mất focus.

- Thu gọn title bar xuống 46 px và dùng nút tròn 24 px.
- Theo dõi thiết lập GTK để cập nhật vị trí, thứ tự và số nút cửa sổ khi đang chạy.

## 0.1.0 — local development

- Khởi tạo SDK với năm npm package, crate Tauri, Gallery và template ứng dụng.
- Thêm JSON tokens, theme Light/Dark/System và Compact/Comfortable, schema cùng migration v0.
- Thêm watcher GIO xử lý thay thế tệp, đóng cửa sổ có guard, trạng thái và kích thước logical theo app.
- Tách native GTK chrome, Fcitx preedit và smooth caret từ các sửa lỗi của Mộc Notes.
- Cung cấp controls, overlay, danh sách ảo hóa, keyboard resize, zoom và các mẫu Notes, IDE, Canvas, Mail.
- Thêm kiểm thử Vitest, Playwright, Rust và smoke Wayland, cấu hình CI, Renovate và công thức đóng gói Pacman cục bộ.

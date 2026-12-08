# Changelog

## Unreleased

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

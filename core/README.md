# Pleiades Core

Core quy định khung cửa sổ cho các Tier. Balanced dùng React, Tauri và GTK. Các Tier khác có thể đọc JSON trực tiếp, không phụ thuộc React. Kích thước tính bằng pixel logic.

| Nguồn | Quy tắc |
|---|---|
| [geometry](window/geometry.json) | Bán kính và viền áp dụng khi cửa sổ nổi. Phân biệt vùng resize mép và góc. GTK có lề nhận input riêng. |
| [titlebar](window/titlebar.json) | Giữ chiều cao tối thiểu, padding và khoảng cách. Nội dung tùy ứng dụng. Chỉ kéo trên vùng trống, nhấp đúp để maximize hoặc restore khi được phép. |
| [controls](window/controls.json) | Kích thước nút, icon, khoảng cách thường và gọn. Dùng thứ tự và vị trí nút của hệ điều hành. Giữ nhãn trợ năng, focus bàn phím và close guard của ứng dụng. |
| [Mẫu icon](assets/window-controls.css) | Minimize, maximize, restore và close theo màu chữ. Đây là hình tham chiếu bằng CSS cho Balanced. |
| [shadow](window/shadow.json) | Mỗi lớp có cùng độ lệch dọc và blur khi đổi focus. Chỉ alpha thay đổi. Offset ngang và spread bằng 0. |

Khi maximize, fullscreen hoặc tiled, bỏ bóng, bo góc và lề nổi trên các nền tảng cho phép. Tôn trọng compositor khi hệ thống quản lý khung. Không thay GTK titlebar đang sống, không tạo vòng IPC trong luồng chuột và nhập liệu. Không dùng transition làm thay đổi hình học khi mất focus. Ứng dụng quản lý nội dung, theme, editor và dữ liệu riêng.

## Thay đổi và kiểm chứng

1. Chỉnh JSON theo [schema](schemas/window.schema.json), hoặc chỉnh mẫu icon. Schema kiểm tra đối tượng ghép từ bốn tệp theo tên.
2. Chỉnh riêng màu sắc và token Balanced tại ../packages/design/balanced.json. Template CSS nằm trong packages/desktop/styles.css.in và crates/pleiades-desktop/window_chrome.css.in tính từ gốc repo.
3. Chạy `npm run tokens` rồi `npm run tokens:check`. Commit cả tệp sinh. Duy trì đường dẫn công khai @pleiades/design/tokens.json.
4. Chạy bộ kiểm thử SDK, Gallery và [kiểm thử Wayland](../crates/pleiades-desktop/README.md). Kiểm tra cửa sổ nổi, tiled, maximize, restore, focus và zoom. Đổi thuộc tính Core chỉ cần phát hành lại SDK sử dụng thuộc tính đó.

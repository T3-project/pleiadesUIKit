# Đóng góp cho Pleiades

Tạo nhánh từ main. Mỗi PR mô tả thay đổi API, tác động tới ứng dụng, kết quả kiểm tra và cách hoàn tác. Dùng tiền tố fix, perf, feat hoặc docs. Đánh dấu thay đổi phá vỡ tương thích bằng dấu ! trong tiêu đề và ghi hướng dẫn chuyển đổi.

Khung cửa sổ chung thuộc [Core](core/README.md). Component React và plugin Tauri thuộc Balanced. Giữ ví dụ Gallery sử dụng API công khai. Thay đổi nguồn token phải kèm kết quả của npm run tokens.

Chạy từ gốc repository trên máy đã có dependency Tauri và Chromium của Playwright.

```sh
npm ci
npm run build
npm test
npm run test:e2e
npm run pack:sdk
cargo test --locked --workspace
```

Đối với thay đổi GTK và IME, ghi lại môi trường và kết quả [kiểm tra Wayland](crates/pleiades-desktop/README.md). Chỉ đưa vào PR mã và tài nguyên có quyền phân phối, giữ thông báo tác giả bên thứ ba.

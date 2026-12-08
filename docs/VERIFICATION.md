# Kiểm chứng Pleiades 0.1.0

Môi trường thực hiện ngày 2026-12-08 dùng Arch x86_64, GNOME Shell 51.2, Wayland, GTK 3.24.52, WebKitGTK 2.54.4, Fcitx 5.1.25, Node 26.14.0 và Rust 1.100.1. Kết quả đo riêng ở [PERFORMANCE.md](../PERFORMANCE.md).

| Kiểm tra | Kết quả |
| --- | --- |
| Build SDK TypeScript và CSS | 5 package build thành ESM, khai báo type và asset CSS |
| Vite build | Gallery và Starter production build đạt |
| Vitest | 19 đạt, gồm contrast, theme validation và migration, revision, zoom và lifecycle, geometry split, virtualization và GTK shadow CSS |
| Playwright trên Chromium | 11 đạt, gồm theme, dialog focus, menu, keyboard/pointer resize ở zoom, scroll, responsive layout, virtualization và preedit CDP |
| Rust workspace | 8 đạt, gồm close gate, logical placement và GIO watcher với file thật |
| Native Wayland/WebKitGTK | Smoke fixture trên binary dev xác minh IPC thuộc cửa sổ, maximize và restore, zoom, từ chối destroy core, nhận atomic theme update, veto rồi chấp thuận close, lưu kích thước |
| Gallery và Starter nhúng assets | Chạy qua `tauri://localhost/` trên Wayland. WebKit Inspector xác minh Gallery render, chuyển tab, resize layout và zoom 110% → 100%. Hai app đang chạy nhận atomic update, trở về mặc định khi xóa theme và đóng qua lifecycle. Gallery báo JSON lỗi và giữ giá trị hợp lệ |
| Gói Linux | Tauri CLI tạo `.deb` x86_64 từ debug binary nhúng assets. Bản build chạy với frontend nhúng. `makepkg` tạo gói Arch x86_64 và `repo-add` tạo database cục bộ |
| Phân phối SDK | 5 npm tarball. Ứng dụng ngoài workspace tạo từ template cài tarball với `npm ci`, build frontend và binary Tauri với plugin patch cục bộ. `cargo package` kiểm tra bản crate được giải nén |

Kiểm thử bridge trong Chromium dùng IPC mô phỏng. Kiểm thử CDP đưa composition vào Chromium thật. Test shadow CSS kiểm tra extents active/backdrop, còn Wayland smoke chạy trong compositor thực. Mỗi phép kiểm tra xác nhận hành vi trong môi trường tương ứng.

## Phần còn mở

- Nghiệm thu bằng Fcitx5-Unikey thật, nhập tiếng Việt khi focus follows mouse, tương tác drag, resize và snap vật lý, kiểm tra bóng/góc, fractional scale, clipboard và fullscreen native.
- Kiểm thử nhiều cửa sổ trong một tiến trình và các backend X11, Windows, macOS. Watcher runtime native hiện hỗ trợ Linux.
- Shadow và corner radius của vùng GTK vẫn cố định. Window radius trong JSON tác động vùng WebView. Compositor giữ quyền quyết định vị trí và snap/fullscreen. Close guard xử lý close-request sau khi frontend đăng ký.
- List virtualization dùng hàng có chiều cao cố định. Resize panel được cung cấp qua SplitView. Docking và DataGrid nâng cao thuộc bản sau.
- CI và Renovate đã có cấu hình. Chạy CI trên remote, ký và phát hành các gói, cấp tên registry và chốt giấy phép thuộc quy trình phát hành của chủ dự án.

## Chạy lại smoke test

```sh
cargo build --locked -p pleiades-gallery
python3 crates/pleiades-desktop/tests/wayland_smoke.py
npm run gallery:tauri -- build --debug --bundles deb
python3 tests/native-gallery.py
```

Tham số `--consumer /path/to/starter/target/debug/my-desktop-app` thêm ứng dụng
từ template độc lập vào cùng lượt kiểm thử. Hai ứng dụng dùng cùng XDG config
tạm và WebKit Inspector trên loopback. Test dọn các tiến trình sau khi chạy.

## Cập nhật title bar GTK

Vitest 22 đạt, Playwright 11 đạt và Rust 8 đạt. Trên Gallery đã đóng gói,
WebKitGTK xác nhận header 46 px và nút tròn. Thay đổi GNOME button layout
qua keyfile cấu hình tạm làm nút chuyển bên và đổi số lượng ngay khi Gallery
đang mở.

## Pleiades Modern

28 Vitest, 13 Playwright Chromium và 8 Rust test đạt. Playwright kiểm tra bảng
màu sáng/tối, khe 4–8 px, kéo panel Modern và Flush, zoom 110%, thu gọn
panel, preedit qua CDP, caret và wheel scrolling. Bốn preview mở hết vùng
làm việc với số panel tương ứng và giữ nội dung Notes khi ra vào preview.

Smoke test chạy Gallery và Starter cài từ tarball trên Wayland. Cả hai nhận
được bảng màu, kích thước khe và bán kính từ cùng file theme. Test native
cũng xác minh CSD, zoom, maximize, lifecycle đóng và đổi focus giữa hai
cửa sổ. Khi focus đổi, kích thước khung và màu chữ vùng nội dung giữ
nguyên. Phép kiểm tra preedit trong lượt này chạy trong Chromium. Nhập liệu
thủ công bằng Fcitx5-Unikey trên Wayland còn chờ nghiệm thu.

Xem [ảnh native trước/sau và các workspace](MODERN_UI.md#đánh-giá-trực-quan).

## Compact title bar và typography

34 Vitest, 16 Playwright Chromium và 10 Rust test đạt. Playwright kiểm tra
title bar, zoom, typography UI và editor độc lập, caret, selection, preedit
tiếng Việt và vị trí dòng hiển thị của danh sách ảo hóa. Kiểm tra bridge
xác minh native state đầy đủ không phát sinh truy vấn maximize/fullscreen
lặp lại.

Gallery và ứng dụng tạo từ npm tarball chạy bằng WebKitGTK trên Wayland.
Hai app cùng nhận cập nhật nguyên tử cho chiều cao title bar và cỡ chữ
UI/editor, giữ giá trị hợp lệ khi JSON lỗi, và trở về mặc định khi file
bị xóa. Gallery liệt kê 262 family qua Fontconfig trên máy thử.

Trên Mutter riêng với Fcitx5-Unikey thật, gõ Telex để có preedit `chào`,
đổi font tài liệu và cỡ chữ lên 23 px qua theme dùng chung, rồi bấm Space.
Preedit được giữ và `chào ` được commit đúng một lần. Vị trí pixel của
candidate popup còn chờ kiểm tra thủ công. Khi chuyển focus sang cửa sổ
thứ hai trong phiên composition tiếp theo, cửa sổ đầu commit đúng một
lần. Nội dung cuối là `chào chào`.

Xem [ảnh và cách cấu hình](TYPOGRAPHY.md) và [phép đo kéo cửa sổ](WINDOW_PERFORMANCE.md).

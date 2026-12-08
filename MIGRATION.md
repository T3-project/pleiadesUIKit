# Tích hợp và migration

## Ứng dụng bên ngoài repo

Đóng gói bằng `npm run pack:sdk`. Trong repo ứng dụng khai báo các package cần dùng theo phiên bản. Giai đoạn phát triển cục bộ, có thể cài tarball với đường dẫn và lưu lockfile.

```sh
npm install /path/to/pleiadesUIKit/artifacts/pleiades-design-0.1.0.tgz \
  /path/to/pleiadesUIKit/artifacts/pleiades-theme-0.1.0.tgz \
  /path/to/pleiadesUIKit/artifacts/pleiades-ui-0.1.0.tgz \
  /path/to/pleiadesUIKit/artifacts/pleiades-desktop-0.1.0.tgz
```

Dùng `@pleiades/editor` khi cần caret. Mẫu `npm run create-app -- ../my-app --local` cung cấp lockfile với đúng tarball và Cargo patch. Mẫu đã được kiểm tra bằng `npm ci` và `npm run build` bên ngoài workspace. Khi cài từ registry riêng, chỉnh npm registry cho scope và Cargo source theo quy trình của nhóm.

Trong Rust thêm `pleiades-desktop = "0.1.0"` vào dependencies và `.plugin(pleiades_desktop::init())` vào Tauri Builder. Copy Tauri config và capability hẹp từ template, đổi tên ứng dụng, identifier và label. Với source cục bộ, patch crate ở Cargo config. Giữ `core:window:allow-close`, dùng `useBeforeClose` trong cây `WindowFrame` để flush. Xem cấu hình hoàn chỉnh ở [template](templates/tauri-react).

## Chuyển Mộc Notes trên working copy

1. Giữ nguyên identifier của Notes và sao lưu dữ liệu trước thử nghiệm migration. Giữ SQLite, save queue, export/import, schema editor và Tiptap ở Notes.
2. Đăng ký plugin Rust và chuyển từng permission sang các permission của template. Giữ permission gắn với tính năng Notes. Gỡ đăng ký chrome và IME cũ khi plugin đã sở hữu chúng, để tránh cài cùng adapter hai lần.
3. Thay frame và nút cửa sổ bằng `WindowFrame`, `HeaderBar` và `WindowControls`. Lắp toolbar vào slots và giữ hành vi thu gọn cột của Notes.
4. Chuyển zoom và bảo vệ đóng cửa sổ sang hook SDK. Đọc preference cũ bằng `normalizeZoom`, chuyển sang key zoom mới trong working copy, rồi đăng ký `useBeforeClose(() => saveQueue.flush())`. Bảo vệ browser unload theo nhu cầu của app.
5. Bọc UI bằng `ThemeProvider` và `tauriThemeSource()`. Migrate lựa chọn Light/Dark cũ thành app override nếu người dùng đã chọn. Dùng `SplitView` với kích thước hiện có. Chuyển token và control từng nhóm để kiểm tra hồi quy.
6. Tích hợp caret tùy chọn cho Tiptap qua `CaretAdapter`. Cho phép lấy tọa độ model khi selection đồng bộ. Nếu đang composition, SDK lấy tọa độ DOM. Chạy lại flow Việt, focus-out, zoom và resize trên máy đích.

Migration này là hướng dẫn tích hợp, chưa được chạy trên working copy Notes.

## Phiên bản và cập nhật

Shared theme thay đổi trong lúc chạy. SDK logic thay đổi khi app cập nhật version, chạy test và build lại. Dùng SemVer và ghi rõ thay đổi ảnh hưởng consumer trong CHANGELOG. Trong 0.x, minor có thể đổi API. Duy trì đường chuyển đổi qua ít nhất một minor khi có thể và ghi phiên bản xóa dự kiến. Renovate mở PR frontend/native theo nhóm và giữ automerge tắt. Dùng CI artifacts để kiểm tra tarball/crate và gói Gallery trước khi phát hành.

# Hiệu năng

## Số đo ban đầu

Arch Linux x86_64, GNOME Shell 51.2 Wayland, GTK 3.24.52, WebKitGTK 2.54.4. Ba lượt quan sát binary debug Tauri với frontend nhúng và XDG tạm.

| Đại lượng | Quan sát |
| --- | --- |
| Wayland buffer hiển thị đầu tiên | 201–301 ms, lấy mẫu theo chu kỳ 100 ms |
| PSS cộng cả cây tiến trình sau khoảng 5 giây | 421.968–426.112 KiB, khoảng 412–416 MiB |
| PSS Gallery | 157.516–157.967 KiB |
| PSS WebKitWebProcess | 225.832–229.516 KiB |
| PSS WebKitNetworkProcess | 32.741–32.819 KiB |
| Danh sách 50.000 dòng | Playwright xác minh số DOM row được giới hạn khi cuộn |

Thời gian buffer là phép đo khung đầu, chưa đo thời điểm UI chấp nhận tương tác. Mỗi lượt lấy một mẫu PSS của bản debug. Chưa có cold-start median, idle CPU, 144 Hz frame trace, baseline release hoặc so sánh Electron.

## Đo lại

- Chạy `python3 tests/native-gallery.py` sau bản debug nhúng assets để lấy cùng hai số đo.
- Build bằng `npm run gallery:tauri -- build --no-bundle`. Ghi cấu hình máy, màn hình, compositor, WebKitGTK, kiểu build và trạng thái cache. Tách lần chạy cold và warm. Đánh dấu lúc đầu tiên thao tác trong UI thành công.
- Lấy `Pss:` từ `/proc/<pid>/smaps_rollup` cho Gallery và toàn bộ cây con còn sống. Dùng cùng khoảng chờ và cùng chế độ view cho nhiều lần đo. Ghi median và khoảng dao động.
- Mở Diagnostics → Sample frames để thu 60 khoảng `requestAnimationFrame`. Ở 144 Hz, ngân sách một frame là 6,94 ms. Đo riêng khi thao tác resize, cuộn danh sách và nhập chữ.
- Layout dùng ResizeObserver, theme dùng GIO events và caret chỉ yêu cầu frame khi có thay đổi. UI tránh gửi IPC theo từng ký tự và danh sách chỉ mount visible range với overscan.

# Kiến trúc

Kho SDK dùng npm workspace cho package frontend và Cargo workspace cho plugin cùng binary Gallery. Ứng dụng tiêu thụ qua package có phiên bản. Gallery là ví dụ tích hợp. Template được tạo ra bên ngoài workspace để dùng cùng đường import.

## Ranh giới

- [Pleiades Core](core/README.md) chứa thông số khung cửa sổ chung. Các package hiện tại cùng plugin Rust tạo thành Balanced SDK.
- `packages/design/balanced.json` cung cấp token riêng của Balanced. `npm run tokens` kết hợp Core để sinh tokens.json công khai, TS, CSS theme, CSS desktop và GTK. Build kiểm tra tất cả đầu ra.
- `theme` xử lý schema và thứ tự ưu tiên defaults → shared → app → reduced motion. Tauri transport nằm tại `@pleiades/theme/tauri`. Provider ghi CSS variables lên document để dialog và phần ứng dụng tự vẽ chia sẻ theme.
- `ui` dùng React và CSS variables. Hành vi mặc định dựa trên HTML chuẩn. Các panel có thể lồng nhau, mỗi SplitView đo phần diện tích được bố trí. Focus, label và trạng thái được công khai qua API.
- `desktop` dùng Tauri JS cho điều khiển cửa sổ, zoom, trạng thái native và close guard. Browser preview dùng CSS zoom và vô hiệu hóa control native.
- `editor` là package tùy chọn. Caret overlay chỉ đo vị trí, dùng animation frame khi có thay đổi. Editor engine, selection và composition thuộc ứng dụng.
- `pleiades-desktop` phụ trách native IPC, window state, GIO watcher, close gate và adapter WebKitGTK. Không có IPC cho từng phím hay sự kiện di chuột.

## Shared theme runtime

Đặt tệp tại `$XDG_CONFIG_HOME/pleiades/theme.json`, fallback `~/.config/pleiades/theme.json`. Tệp JSON dùng schema phiên bản 1. Trường vắng mặt nhận mặc định. Migration v0 nhận `mode`, `accent`, `density` ở root rồi chuyển về `appearance`.

```json
{
  "schemaVersion": 1,
  "appearance": { "mode": "dark", "accent": "#d9b653", "density": "compact", "controlRadius": 0 },
  "window": { "radius": 8, "controlPlacement": "system" },
  "motion": { "enabled": true, "durationMs": 120, "caretDurationMs": 150 }
}
```

Native đọc tệp UTF-8 tối đa 64 KiB và theo dõi thư mục qua GIO, debounce 90 ms. Watcher bám thư mục cha khi chưa có thư mục cấu hình, xử lý atomic rename và gửi event có revision theo từng managed window. Frontend đăng ký event trước khi lấy snapshot. Revision cũ bị bỏ qua. JSON sai schema giữ theme hợp lệ gần nhất, xóa tệp áp defaults. Gallery hiển thị nguồn theme và các điều khiển override trong phiên.

Màu, chế độ sáng/tối, density, control/panel radius, font và motion cập nhật trong WebView khi app sử dụng token tương ứng. `window.radius` chỉ đổi góc trong WebView. Bóng và radius ngoài của GTK cố định. `controlPlacement`, caret và smooth scroll được truyền từ theme vào component bởi app. Các giá trị truyền qua schema có kiểu, giới hạn và định dạng cụ thể. Theme runtime chỉ đọc cấu hình.

## Cửa sổ và bảo mật

Mặc định, header theo `gtk-decoration-layout` trên Linux. GTK báo thứ tự, vị trí
và bộ nút đang bật. Cửa sổ nhận thay đổi qua sự kiện native khi đang mở.
Giá trị `controlPlacement` là tùy chọn ghi đè vị trí cho ứng dụng.

Trên GTK Wayland, plugin áp CSS riêng cho từng window qua titlebar hiện có của Tao. Tiling và các trạng thái cửa sổ khác được xử lý ở GTK và frame DOM. Compositor sở hữu snap, geometry màn hình, placement và input region. SDK lưu kích thước floating logical và cờ maximized theo app khi đóng bình thường. Có thể cấu hình danh sách label qua Rust `Options`; luồng nhiều cửa sổ chưa qua nghiệm thu tương tác.

Luồng đóng đi qua close event Tauri. Nếu frontend đã đăng ký guard, Rust giữ yêu cầu, gửi ID scoped cho window và chỉ chấp nhận phản hồi của request hiện hành. Guard trả false hoặc throw để giữ cửa sổ mở. Guard phải đợi công việc lưu mới nhất. Thoát tiến trình cưỡng bức, app quit và session shutdown cần cơ chế riêng ở app.

Capability chỉ cấp quyền cho local window được chọn. App production nhúng asset và dùng CSP, giới hạn `connect-src` cho IPC. WebView có nội dung của bên thứ ba cần origin hoặc rendering surface riêng thiếu native capability. Truy cập shell, filesystem, network và xử lý nội dung không tin cậy thuộc ứng dụng.

## Phần hỗ trợ nền tảng

Linux Wayland là đích của native smoke. GTK CSD chỉ chạy khi backend là Wayland và Tao cung cấp client titlebar. Windows, macOS và X11 dùng API Tauri phù hợp ở ranh giới SDK và cần kiểm thử riêng. Shared file watcher ở v0.1 là Linux. Trên nền tảng khác, theme provider vẫn nhận defaults, app overrides hoặc một `ThemeSource` do ứng dụng cung cấp.

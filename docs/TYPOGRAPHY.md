# Typography và mật độ cửa sổ

Title bar mặc định cao **37 px** tại zoom 100%. Đây là mức làm tròn từ 46 px × 80%. Chiều cao này cũng là chiều cao tối thiểu của header tích hợp. Header có thể nở theo cỡ chữ. Nút cửa sổ vẫn có vùng bấm 24 px, với vị trí và thứ tự lấy từ thiết lập desktop. Tùy chọn **Title Bar Height** trong Gallery có các mức 36, 37, 42 và 52 px. Ứng dụng có thể đặt giá trị riêng từ 36 đến 72 px trong theme hoặc dùng `--p-titlebar-height` trên shell. Các token `--p-titlebar-padding`, `--p-titlebar-gap`, `--p-window-control-size` và `--p-window-control-icon-size` chỉnh khoảng cách và nút.

## Theme dùng chung

Trên Linux, chỉnh `${XDG_CONFIG_HOME:-$HOME/.config}/pleiades/theme.json`. Các thuộc tính trong ví dụ đều tùy chọn trong schema v1, ngoại trừ `schemaVersion`.

```json
{
  "schemaVersion": 1,
  "window": {
    "titlebarHeight": 42
  },
  "typography": {
    "ui": { "fontFamily": "system-ui", "fontSize": 13, "fontWeight": 400, "lineHeight": 1.4 },
    "editor": { "fontFamily": "serif", "fontSize": 14, "fontWeight": 550, "lineHeight": 1.6 },
    "code": { "fontFamily": "monospace", "fontSize": 14, "fontWeight": 400, "lineHeight": 1.5, "ligatures": false }
  },
  "motion": {
    "reducedMotion": false
  }
}
```

Thứ tự từ ưu tiên thấp đến cao là mặc định SDK, `ThemeProvider.defaults`, theme chung, rồi `ThemeProvider.overrides`. Ứng dụng có thể ghép bản xem trước cục bộ ở lớp cuối của `overrides`. Ba trường cũ `appearance.fontFamily`, `appearance.fontSize` và `appearance.fontWeight` vẫn dùng được trong tệp hiện có. `typography.ui` có ưu tiên cao hơn nếu cùng một lớp đặt cả hai cách. Gallery chỉ xem trước trong cửa sổ của mình. **Reset** ở mỗi nhóm bỏ các thay đổi xem trước của nhóm đó. **Reset** trên header bỏ toàn bộ thay đổi xem trước, đưa tùy chọn layout về Modern và zoom về 100%.

| Trường | Giá trị |
| --- | --- |
| `fontFamily` | Một tên font hệ thống, hỗ trợ dấu và khoảng trắng. Các tên chung gồm `system-ui`, `sans-serif`, `serif` và `monospace`. SDK thêm font dự phòng khi font cài đặt đã bị xóa. |
| `fontSize` | UI từ 11 đến 22 px. Editor và code từ 10 đến 48 px. |
| `fontWeight` | 100 đến 900. Font tĩnh được WebKit chọn weight gần nhất theo quy tắc CSS. |
| `lineHeight` | Hệ số từ 1 đến 2,4. |
| `code.ligatures` | Boolean. Hiệu lực phụ thuộc vào font và editor sử dụng CSS SDK. |

UI mặc định là 13 px và 400. Editor mặc định là 14 px, 550, dùng font hệ thống. Code mặc định là 14 px, 400, dùng monospace hệ thống. Khi tệp theme hợp lệ được thay thế nguyên tử, các ứng dụng đang chạy nhận cập nhật qua GIO. Khi tệp lỗi, ứng dụng giữ cấu hình hợp lệ gần nhất. `motion.reducedMotion` kết hợp với lựa chọn giảm chuyển động của hệ điều hành.

## Tích hợp vào ứng dụng

Các component UI kế thừa typography từ `AppShell`. Import `@pleiades/editor/styles.css` và gắn `p-editor-typography` lên vùng tài liệu, hoặc `p-code-typography` lên editor mã và line-number gutter. Tích hợp với editor ngoài SDK có thể đọc `useTheme().theme.typography` hoặc các biến CSS `--p-editor-font-*`, `--p-editor-line-height`, `--p-code-font-*` và `--p-code-line-height`. SmoothCaret của SDK đo lại khi typography hoặc font đã tải thay đổi. Thay đổi theme giữ nguyên phần tử editor đang mở và phiên composition.

Trên Linux, `getSystemFonts()` từ `@pleiades/desktop` trả về family, monospace, variable và weight mà Fontconfig tìm được. Ứng dụng cần quyền `pleiades-desktop:allow-system-fonts` cho cửa sổ đó. Plugin gọi `fc-list` qua worker và giữ kết quả trong bộ nhớ cho phiên hiện tại. Gọi `getSystemFonts(true)` sau khi người dùng thêm hoặc xóa font. Gallery tải danh sách lần đầu khi focus ô font, hỗ trợ nhập family thủ công và có nút refresh. Hỗ trợ dò font hiện đã được kiểm tra trên Linux.

Ảnh từ Gallery Tauri chạy trên Mutter tại zoom 100% gồm [title bar 46 px](../artifacts/screenshots/typography/titlebar-before.png), [title bar 37 px](../artifacts/screenshots/typography/titlebar-after.png) và [bản xem trước typography](../artifacts/screenshots/typography/typography-preview.png).

# pleiadesUIKit

[Lightweight SDK](crates/pleiades-lightweight/README.md) dùng Rust và Slint, đọc Pleiades Core khi biên dịch.

pleiadesUIKit cung cấp design tokens, theme dùng chung và các thành phần React cho ứng dụng desktop Tauri 2. Gallery là ứng dụng desktop dùng SDK qua các package `@pleiades/*`. Mỗi ứng dụng có thể phát hành và nâng cấp dependency theo phiên bản riêng.

[Pleiades Core](core/README.md) quy định hình học và hành vi cửa sổ. Bộ package React, Tauri và plugin Rust hiện tại là **Balanced SDK**. Các Tier khác có thể dùng cùng thông số mà không cần React.

Mã SDK thuộc T3 được phát hành theo [Apache-2.0](LICENSE). Tài sản và thư viện bên thứ ba giữ giấy phép riêng. Xem [hướng dẫn đóng góp](CONTRIBUTING.md) và [báo cáo bảo mật](SECURITY.md).

## Chạy Gallery

Môi trường đã kiểm tra dùng Arch Linux x86_64, GNOME 51.2 Wayland, GTK 3.24.52, WebKitGTK 2.54.4, Node 26.14 và Rust 1.100. Node từ 22.12 và WebKitGTK 4.1 từ 2.40 phù hợp với các API dùng trong dự án. Dùng Rust stable đủ mới cho lockfile.

```sh
npm ci
npm run gallery:tauri -- dev
```

`npm run gallery:web` chạy bản xem trước trong trình duyệt. `npm run gallery:tauri -- build --debug --bundles deb` nhúng frontend vào binary và tạo gói `.deb`. Binary ở `target/debug/pleiades-gallery` chạy trực tiếp với các thư viện hệ thống, không cần Vite.

## Tạo ứng dụng độc lập

Xem [khởi tạo từ GitHub Releases](MIGRATION.md) để dùng gói công khai và ghim Rust cùng phiên bản. Để thử thay đổi đang phát triển trên máy, dùng mẫu cục bộ.

```sh
npm ci
npm run pack:sdk
npm run create-app -- ../my-desktop-app --local
cd ../my-desktop-app
npm ci
npm run tauri -- dev
```

Mẫu cài UI từ tarball và dùng Cargo patch cục bộ cho crate native. Mẫu có cửa sổ, thu phóng, shared theme và một bản nháp lưu khi đóng.

## Package

| Package | API |
| --- | --- |
| `@pleiades/design` | JSON tokens, schema, TS tokens và phép tính độ tương phản |
| `@pleiades/theme` | Parser, migration, runtime, React provider và subpath `/tauri` |
| `@pleiades/ui` | Primitives, form controls, menus, dialog, danh sách và bố cục |
| `@pleiades/desktop` | WindowFrame, HeaderBar, WindowControls, App Zoom, BeforeClose |
| `@pleiades/editor` | SmoothCaret và adapter chọn văn bản cho editor |
| `pleiades-desktop` | Plugin Rust cho GTK chrome, IME, watch theme, trạng thái và lifecycle cửa sổ |

Ví dụ import tối thiểu trong React. Cài các dependency SDK dưới dạng tarball hoặc từ registry đã cấu hình. Xem hướng dẫn tích hợp native và cách ghim phiên bản trong [MIGRATION.md](MIGRATION.md).

```tsx
import { ThemeProvider } from '@pleiades/theme';
import { Button } from '@pleiades/ui';
import '@pleiades/theme/styles.css';
import '@pleiades/ui/styles.css';

export function App() {
  return <ThemeProvider><Button onClick={() => console.log('Ready')}>Open</Button></ThemeProvider>;
}
```

## Kiểm thử và tài liệu

```sh
npm run build
npm test
npx playwright install chromium
npm run test:e2e
cargo test --locked --workspace
```

- [Pleiades Modern, cách nhúng preset và ảnh trước/sau](docs/MODERN_UI.md)
- [Title bar, typography, dò font và theme runtime](docs/TYPOGRAPHY.md)
- [Phép đo kéo cửa sổ trên Mutter và Wayland](docs/WINDOW_PERFORMANCE.md)
- [Kiến trúc, shared theme và giới hạn nền tảng](ARCHITECTURE.md)
- [Đối chiếu với mã nguồn Mộc Notes](SOURCE_AUDIT.md)
- [Kết quả build và kiểm thử](docs/VERIFICATION.md)
- [Đo hiệu năng](PERFORMANCE.md)
- [Tích hợp package và migration](MIGRATION.md)
- [Agent instructions](AGENTS.md)
- [Changelog](CHANGELOG.md)

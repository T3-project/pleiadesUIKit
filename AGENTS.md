# pleiadesUIKit agent guide

pleiadesUIKit là SDK polyrepo. App dùng package có phiên bản. Gallery ở `examples/gallery` tiêu thụ API public, template ở `templates/tauri-react` dùng dependency ngoài workspace.

| Thay đổi | Mở trước |
| --- | --- |
| Token, màu, spacing | `packages/design/balanced.json` và `packages/design/tokens.schema.json` |
| Khung cửa sổ dùng chung | `core/README.md`, `core/window/*.json`, `core/schemas/window.schema.json` và hai template CSS .in |
| Theme và override | `packages/theme/src/settings.ts`, `runtime.ts` |
| Control và layout | `packages/ui/src/index.ts` và nhóm liên quan |
| CSD, zoom, close | `packages/desktop/src/index.ts` và `crates/pleiades-desktop/src/lib.rs` |
| Caret và IME | `packages/editor/src/SmoothCaret.tsx`, Rust `linux_ime.rs` và C adapter |
| Mẫu sử dụng và E2E | `examples/gallery/src` và `tests` |

- Chạy `npm ci`, `npm run build`, `npm test`, `npm run test:e2e` và `cargo test --locked --workspace` cho thay đổi ảnh hưởng toàn SDK. Playwright cần Chromium. Native smoke dùng hướng dẫn trong README crate.
- Sửa JSON gốc rồi chạy `npm run tokens`. Component dùng `--p-*` token. Giữ public export ở index. Dùng ESM import tương đối có đuôi `.js` trong TS để consumer đọc được kết quả build.
- Dùng semantic HTML, kiểu prop native phù hợp, accessible name, focus-visible, label và keyboard interaction. Giữ `className` hoặc slot để app mở rộng. Thêm mẫu vào Gallery nếu API mới cần được kiểm chứng ở entrypoint thực tế.
- Bố cục giữ preference độc lập với phần không gian đang có. Animation dừng khi idle, giảm hiệu ứng khi reduced motion. Dùng observer/event rồi cleanup, tránh polling và IPC trong đường nhập liệu.
- GTK shadow active/backdrop phải giữ geometry. Tránh thay GTK titlebar đang sống. Fcitx focus-out phải giữ module guard và thứ tự commit. Caret chỉ đọc selection; tránh dispatch hoặc sửa preedit.
- Giữ capability hẹp và CSP. Native close đi qua lifecycle. Mọi cấu hình theme đi qua schema, không thêm primitive đọc file/shell từ frontend.
- Xem kiến trúc và bản sửa đã kế thừa ở [ARCHITECTURE.md](ARCHITECTURE.md) và [SOURCE_AUDIT.md](SOURCE_AUDIT.md).

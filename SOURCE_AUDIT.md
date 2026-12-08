# Source audit

Phân tích Mộc Notes 0.1.7 tại HEAD `6daf661ad090`, với lịch sử trực tiếp `32ee894` và `d73551d` cho cửa sổ và caret. Lockfile gốc ghim Tauri 2.13.0, Tao 0.38.0, Wry 0.58.2, GTK Rust 0.19.0, WebKitGTK Rust 3.1.0, React 19.3.1, Vite 8.4.1, TypeScript 7.0.2, Vitest 5.1.2 và Playwright 1.65.2. Pleiades giữ cùng đường phiên bản và loại các phụ thuộc nghiệp vụ.

| Mã nguồn Notes | Quyết định và lý do |
| --- | --- |
| `src-tauri/src/window_chrome.{rs,css}` | Giữ Tao titlebar có sẵn trên Wayland, stylesheet GTK scoped theo cửa sổ và các kích thước bóng active/backdrop bằng nhau. Dùng trạng thái per-window và event có đích thay cho state chỉ có cửa sổ main. |
| `src-tauri/src/linux_ime.rs` và `linux_ime_context.{c,h}` | Tái sử dụng adapter GTK/WebKitGTK và thứ tự focus-out riêng cho Fcitx. Giữ inline preedit, underline trong suốt, cursor rectangle native và fallback. Chuyển cấu hình thành `LinuxIme` trong Rust. |
| `src/components/WindowFrame.tsx`, `window-frame.css` | Tổng quát hóa chrome thành frame, header có slot, nút và vùng kéo tùy chỉnh. Giữ xử lý tiled/maximized/fullscreen, snapshot chậm và hit testing theo zoom. |
| `src/lib/app-zoom.ts`, `use-app-zoom.ts` | Giữ chuẩn hóa 75–150%, coalesce thao tác nhanh, áp zoom WebView tuần tự và lưu mức đã áp dụng. Tách key theo app và bỏ qua shortcut khi composition. |
| `src/components/ColumnResizer.tsx`, `src/lib/column-layout.ts` | Giữ pointer capture, quy đổi pixel khi CSS zoom và phân biệt chiều rộng ưu tiên với chiều rộng đang hiển thị. Viết lại phép fit thành SplitView ngang/dọc với chính sách ẩn do ứng dụng quyết định. |
| `src/lib/smooth-scroll.ts` | Giữ cách phân biệt wheel bước thô và trackpad, hủy khi có scroll native và xử lý vùng lồng nhau. Thời lượng do consumer cung cấp. |
| `src/components/SmoothCaret.tsx`, `RichEditor.tsx`, `editor.css` | Giữ nguyên tắc đo DOM Selection sau animation frame khi preedit, đo vùng hiển thị theo zoom và dùng caret native khi không có tọa độ đáng tin. Tách overlay chỉ đọc DOM và adapter cho editor có model. |
| `src/App.tsx`, `src/styles.css` | Rút ra quy ước neutral surfaces, toolbar gọn, focus-visible, panel radius và trạng thái nút. Viết lại các control tái sử dụng theo semantic HTML và JSON tokens, gồm theme System và density. |
| `src/App.tsx`, `src/lib/save-queue.ts` | Giữ yêu cầu đợi flush và hủy đóng khi save lỗi. Viết lại đường đóng thành Rust gate có request ID và guard app. SaveQueue, debounce snapshot và phục hồi ghi lỗi thuộc app Notes. |
| `src-tauri/capabilities/default.json`, `tauri.conf.json`, `src-tauri/src/lib.rs` | Viết lại ACL theo cửa sổ và lệnh cần dùng. Đóng cuối cùng ở Rust sau khi guard chấp thuận. Khả năng xuất qua native dialog thuộc app Notes. |
| `src-tauri/src/storage.rs`, `src/lib/{model,schema,storage,export}.ts`, `src/{seed,types}.ts` | Thuộc Notes. Không chuyển SQLite, model note/folder, phân tích tìm kiếm, backup hay schema rich text vào SDK. |

## Bản sửa cần giữ

- GTK dùng độ lệch, độ nhòe, độ lan và thứ tự shadow layer giống nhau khi focus thay đổi. CSS decoration tắt transition và nằm ngoài WebView. Trước 0.1.7, khác biệt về extents cộng với focus follows mouse có thể làm góc hoặc cạnh chớp.
- Wry mặc định tắt inline preedit. Adapter dùng API GTK/WebKitGTK, giữ chữ và caret offset, thay phần hiển thị underline, chuyển cursor rectangle và tạo đúng thứ tự commit khi module GTK thực tế là Fcitx. Deduplicate chuỗi ở JS sẽ che lỗi và có thể xóa dữ liệu hợp lệ.
- Model selection trong ProseMirror có thể chậm hơn DOM trong quá trình ghép dấu. SDK đo Range sau frame, tiếp tục từ vị trí được vẽ hiện tại, và trả caret native khi selection mở rộng, blur hoặc tọa độ không hợp lệ. Việc quy đổi offset dùng tỷ lệ thực của scroller trong browser và CSS pixel của native WebView.

## Kiểm thử và nợ kỹ thuật

Suite gốc có Vitest cho zoom, fit cột, shadow extents, model, rich text schema và save queue. Playwright có flow Notes, IPC mô phỏng, resize, zoom, wheel và composition tiếng Việt qua CDP. Rust test gốc bao phủ snapshot SQLite và ghi export an toàn. Pleiades kiểm tra lại hành vi SDK với test mới và test thực thi GIO/Wayland. Các kiểm thử riêng của Notes tiếp tục thuộc repository Notes.

Native CSD phụ thuộc vào Tao giữ titlebar rỗng và GTK 3 dùng nút CSS `decoration`. Bản gốc có state theo một cửa sổ và theme riêng từng app. Menu/dialog cũ phụ thuộc vào DOM và logic focus từng screen. Các ràng buộc còn lại của SDK, gồm xác minh IME trực tiếp, được liệt kê trong [docs/VERIFICATION.md](docs/VERIFICATION.md).

# Dùng Pleiades trong ứng dụng riêng

## Khởi tạo từ bản phát hành công khai

Mỗi ứng dụng dùng một repo độc lập. Bốn gói npm của mẫu đến từ [GitHub Releases](https://github.com/T3-project/pleiadesUIKit/releases). Crate Rust ghim đúng commit của tag. Chạy Bash ở thư mục gốc SDK, dùng Node, npm, Git, Python 3.11+, Cargo và gh. Chọn một đường dẫn chưa tồn tại. Đọc [quy trình phát hành](docs/RELEASE.md) và đối chiếu tag với manifest, SHA256SUMS và lượt phát hành trước khi dùng trong sản phẩm.

```bash
set -euo pipefail
tag=v$(node -p 'require("./package.json").version')
repo=T3-project/pleiadesUIKit
rev=$(gh api "repos/$repo/commits/$tag" --jq .sha)
base="https://github.com/$repo/releases/download/$tag"
node scripts/create-app.mjs ../my-editor
cd ../my-editor
printf 'allow-remote=root\n' > .npmrc
npm install --ignore-scripts --save-exact \
  "$base/pleiades-design-${tag#v}.tgz" "$base/pleiades-theme-${tag#v}.tgz" \
  "$base/pleiades-ui-${tag#v}.tgz" "$base/pleiades-desktop-${tag#v}.tgz"

python3 -B - "$rev" "${tag#v}" <<'PY'
from pathlib import Path
import re, sys
rev, version = sys.argv[1:]
if not re.fullmatch("[a-f0-9]{40}", rev):
    raise SystemExit("Unexpected revision")
path = Path("src-tauri/Cargo.toml")
old = f'pleiades-desktop = "{version}"'
new = f'pleiades-desktop = {{ git = "https://github.com/T3-project/pleiadesUIKit", rev = "{rev}", version = "={version}" }}'
text = path.read_text()
if text.count(old) != 1:
    raise SystemExit("Template and SDK versions differ")
path.write_text(text.replace(old, new))
PY
npm ci --ignore-scripts
npm run build
cargo generate-lockfile --manifest-path src-tauri/Cargo.toml
```

Kiểm tra URL và integrity của bốn gói trong package-lock.json, đối chiếu nguồn Git trong src-tauri/Cargo.lock. Commit cả hai lockfile và .npmrc. npm 12 cần cho phép URL của dependency trực tiếp. Chạy `npm run tauri -- dev` khi đã có thư viện hệ thống. Dùng `@pleiades/editor` nếu cần caret.

## Phát triển SDK cục bộ

Chạy `npm ci`, `npm run pack:sdk` rồi `npm run create-app -- ../my-app --local` để thử thay đổi chưa phát hành. Mẫu ghi lockfile trỏ vào tarball và Cargo patch trỏ vào thư mục SDK của máy đó. Kiểm tra `npm ci` và `npm run build` trong ứng dụng mẫu. Chuyển sang dependency công khai trước khi chia sẻ. Với dự án cũ, gỡ patch cục bộ sau khi chuyển sang nguồn Git đã ghim.

## Đưa ứng dụng vào chuỗi cập nhật

1. Thêm app vào [registry T3](https://github.com/T3-project/packages/blob/main/docs/ADDING_APPLICATION.md) với đúng repository_id và tier balanced. Khai báo các nền tảng và kênh thực tế.
2. Cài workflow update-sdk.yml trên main của app. Tham khảo [Notes](https://github.com/T3-project/rs_notes/blob/main/.github/workflows/update-sdk.yml) và [bộ kiểm tra phiên bản](https://github.com/T3-project/rs_notes/blob/main/.github/scripts/update_sdk.py). Thay ID, tên dự án, danh sách manifest, tác vụ đóng gói và kiểm thử cho từng app.
3. Thiết lập [GitHub App và OIDC](https://github.com/T3-project/packages/blob/main/docs/AUTOMATION.md). Kiểm tra ứng dụng chỉ nhận sự kiện đúng Tier, không mở PR khi cùng phiên bản, giữ bản hiện hành khi CI không đạt và có thể thử lại.
4. Phát hành app sau merge. Trong notify-packages.yml gửi ID của app sau khi phát hành thành công. Đối chiếu gói Arch đã ký trên kho T3, liên kết các bộ cài khác và trạng thái từng app qua fleet.py.

## Ví dụ chuyển rs_notes

Notes giữ identifier dev.moc.notes, SQLite cũ, thư mục Markdown, hàng đợi lưu, xuất nhập và Tiptap. Người dùng có thể sao lưu trước khi nâng cấp mà không cần đổi thư mục dữ liệu.

- Plugin Rust xử lý GTK CSD, trạng thái cửa sổ, IME và đóng cửa sổ. Gỡ adapter cũ để tránh đăng ký hai lần. Giữ capability đúng cửa sổ main và CSP cũ.
- WindowFrame, WindowControls và WindowDragRegion dùng SDK. App vẫn chọn vị trí ô tìm kiếm, thanh công cụ và dịch nhãn. Bố cục nút dựa vào môi trường desktop.
- Đặt useBeforeClose bên trong WindowFrame. Đợi ghi xong, trả false khi lỗi hoặc còn thay đổi chưa ghi. Không cấp quyền destroy cho frontend.
- useAppZoom nhận giá trị cũ từ preference của Notes. Các thành phần giữ vị trí caret và menu lắng nghe pleiades:app-zoom.
- Theme, kích thước cột và SmoothCaret tích hợp Tiptap vẫn thuộc Notes. Đối chiếu nhập tiếng Việt, focus, thu phóng và resize trước khi chuyển thêm phần này.

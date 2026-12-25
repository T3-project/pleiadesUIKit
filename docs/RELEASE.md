# Phát hành Balanced SDK

Workflow Balanced SDK chạy khi mở PR, push main hoặc chạy thủ công. Chỉ push main của repo public T3-project/pleiadesUIKit có quyền công bố. PR và workflow_dispatch tạo ứng viên để kiểm tra. Chạy lại riêng workflow pleiadesUIKit checks để kiểm tra phiên bản hiện có.

## Chọn phiên bản

Lần đầu phát hành Core tăng từ 0.1.0 lên 0.2.0. Sau đó workflow so các tệp SDK với tag SemVer mới nhất trên nhánh. Không phát hành khi chỉ thay đổi tài liệu, test hoặc cấu hình CI. Thay đổi SDK mặc định tăng patch. Commit feat tăng minor. Dùng dấu ! trước dấu hai chấm hoặc dòng BREAKING CHANGE trong nội dung commit khi đổi API không tương thích. Khi đó tăng minor trong chuỗi 0.x và tăng major từ 1.0.0 trở đi. Ghi chi tiết chuyển đổi vào mục Unreleased trong CHANGELOG.md trước khi merge.

## Kiểm chứng

Các job tạo cùng commit phiên bản từ cùng mã nguồn. CI kiểm tra manifest, lockfile, build, unit test, E2E, consumer, Rust, Clippy và Gallery. Job package đọc năm tarball cùng crate và kiểm tra version, LICENSE, commit nguồn crate. Artifact balanced-release gồm sáu gói, release-manifest.json, CHANGELOG.md và SHA256SUMS.

Job publish kiểm tra main chưa đổi rồi đẩy commit phiên bản và tag cùng một thao tác Git atomic. GITHUB_TOKEN chỉ có quyền contents write tại job này. Giữ chính sách main và tag tương thích với bước đó. Nếu main đã tiến, để lượt mới xử lý. Không force push để khắc phục.

Sau phát hành, đối chiếu tag, commit trong manifest và chín digest trên GitHub Releases. Với lỗi sau khi đẩy tag nhưng trước khi tạo Release, kiểm tra main còn ở commit phiên bản và chạy lại job publish của cùng lượt khi artifact còn tồn tại. Không thay nội dung một phiên bản đã công bố. Nếu đã có bản lỗi, sửa mã và phát hành phiên bản kế tiếp.

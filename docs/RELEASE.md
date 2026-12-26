# Phát hành Balanced SDK

Workflow Balanced SDK chạy khi mở PR, push main hoặc chạy thủ công. Chỉ push main của repo public T3-project/pleiadesUIKit có quyền công bố. PR và workflow_dispatch tạo ứng viên để kiểm tra. Chạy lại riêng workflow pleiadesUIKit checks để kiểm tra phiên bản hiện có.

## Chọn phiên bản

Lần đầu phát hành Core tăng từ 0.1.0 lên 0.2.0. Sau đó workflow so các tệp SDK với tag SemVer mới nhất trên nhánh. Không phát hành khi chỉ thay đổi tài liệu, test hoặc cấu hình CI. Thay đổi SDK mặc định tăng patch. Chỉ xét thông điệp commit chạm vào các tệp SDK còn thay đổi so với tag. Commit feat trong nhóm đó tăng minor. Dùng dấu ! trước dấu hai chấm hoặc dòng BREAKING CHANGE trong nội dung commit khi đổi API không tương thích. Khi đó tăng minor trong chuỗi 0.x và tăng major từ 1.0.0 trở đi. Ghi chi tiết chuyển đổi vào mục Unreleased trong CHANGELOG.md trước khi merge.

## Kiểm chứng

Các job tạo cùng commit phiên bản từ cùng mã nguồn. CI kiểm tra manifest, lockfile, build, unit test, E2E, consumer, Rust, Clippy và Gallery. Job package đọc năm tarball cùng crate và kiểm tra version, LICENSE, commit nguồn crate. Artifact balanced-release gồm sáu gói, release-manifest.json, CHANGELOG.md và SHA256SUMS.

Job publish kiểm tra main chưa đổi rồi đẩy commit phiên bản và tag cùng một thao tác Git atomic. GITHUB_TOKEN chỉ có quyền contents write tại job này. Giữ chính sách main và tag tương thích với bước đó. Nếu main đã tiến, để lượt mới xử lý. Không force push để khắc phục.

Sau phát hành, đối chiếu tag, commit trong manifest và chín digest trên GitHub Releases. Với lỗi sau khi đẩy tag nhưng trước khi tạo Release, kiểm tra main còn ở commit phiên bản và chạy lại job publish của cùng lượt khi artifact còn tồn tại. Không thay nội dung một phiên bản đã công bố. Nếu đã có bản lỗi, sửa mã và phát hành phiên bản kế tiếp.

## Thông báo ứng dụng

Sau push thành công, workflow Notify Balanced consumers đối chiếu commit cha của tag mới nhất với SHA của lượt phát hành. Nếu khớp, lấy các mục đang bật, không tạm dừng và dùng Balanced từ config/applications.json trong T3-project/packages. Mỗi job xác minh ID, yêu cầu token GitHub App chỉ có quyền Actions write cho một ứng dụng và kích hoạt update-sdk.yml trên main của app đó. Lỗi của một app không hủy các app khác.

Thiết lập biến T3_APP_CLIENT_ID và chính sách OIDC cho workflow notify-consumers.yml trên main. Chỉ cấp quyền cho ứng dụng đã đăng ký. Có thể chạy thủ công trên main để gửi lại thông báo mới nhất khi thêm ứng dụng hoặc phục hồi sau gián đoạn. Ứng dụng phải tự kiểm tra tag, manifest và digest.

## Lightweight SDK

Lightweight dùng tag riêng `lightweight-vX.Y.Z`. Lần đầu dùng version của crate.
Sau đó, đối chiếu nguồn tag trước với Cargo.toml, src của crate và core/window.
Quy tắc tăng SemVer giống Balanced. Commit chỉ đổi version thuộc tag để không
tranh cập nhật main khi cả hai Tier thay đổi. Ghim SHA của tag và phiên bản
ghi trong manifest tại tag. Release đặt latest=false để giữ kênh Balanced.
Consumer CI biên dịch ví dụ từ README bằng đúng commit trước khi phát hành.

Notify SDK consumers dùng chung chính sách OIDC, lọc tier từ đường dẫn workflow
và đối chiếu SHA nguồn. Để gửi lại, chọn tier lightweight khi chạy thủ công.

# Pleiades cho Balanced

Chọn **Palette → Pleiades**, **Density → Comfortable** và **Layout style → Flush** trong Gallery để xem các cột liền nhau. Ứng dụng bật mặc định qua API công khai.

```tsx
import { ThemeProvider, pleiadesThemeDefaults } from '@pleiades/theme';

<ThemeProvider defaults={pleiadesThemeDefaults}>
  <App />
</ThemeProvider>
```

Cấu hình chung và lựa chọn trong ứng dụng có thể thay các giá trị mặc định. Màu tùy chọn giữ nguyên ở `--p-accent`. Dùng `--p-accent-text` cho chữ, `--p-accent-ui` cùng `--p-on-accent` cho nút và `--p-focus` cho tiêu điểm. Classic và Modern giữ thông số cũ.

## Chọn theo vai trò

| Vai trò | Biến CSS | Mặc định |
|---|---|---|
| Điều hướng, danh sách, trang viết | `--p-bg`, `--p-surface`, `--p-surface-raised` | Ba lớp nền, vạch phân cách 1 px |
| Chữ, nội dung, thông tin phụ | `--p-text`, `--p-ink`, `--p-muted` | Độ tương phản chữ từ 4,5∶1 |
| Hàng đang mở và mục con đang chọn | `--p-current`, `--p-selection` | Dùng thêm độ đậm, biểu tượng hoặc viền |
| Khoảng cách | `--p-space-4` đến `--p-space-48` | 4, 8, 12, 16, 24, 32, 48 px |
| Điều khiển, hàng, thanh công cụ | `--p-control-height`, `--p-nav-row-height`, `--p-panel-toolbar-height` | 32 hoặc 28 khi gọn, 36 và 48 px |
| Bo góc | `--p-control-radius`, `--p-panel-radius`, `--p-popup-radius`, `--p-dialog-radius` | 6, 8, 12, 16 px |
| Chữ phụ, trích đoạn, giao diện, tên mục | `--p-font-secondary`, `--p-font-preview`, `--p-font-size`, `--p-font-item` | 12, 13, 14, 15 px |
| Soạn thảo và đề mục | `--p-editor-font-size`, `--p-font-section`, `--p-font-subheading` | 16 px, giãn dòng 1,6. Đề mục 18 và 20 px |
| Phản hồi, menu, chuyển vùng | `--p-duration`, `--p-popover-duration`, `--p-panel-duration` | 100, 150, 250 ms. Tắt khi giảm chuyển động |

Giữ thanh trên và nút cửa sổ theo Core. Bộ mặc định này đặt chiều cao thanh trên ở 48 px cho ứng dụng có ô tìm kiếm. Thao tác kéo dùng vùng bắt 8 px và phản hồi ngay. Khi chọn bằng bàn phím, hiển thị viền 2 px. Giữ nguyên độ rộng người dùng chọn khi cửa sổ co lại.

Ứng dụng quyết định tỉ lệ từng vùng. Với Notes, hai cột điều hướng chiếm khoảng 38,2% khi đủ chỗ. Giới hạn chiều dài dòng và cho phép ẩn vùng phụ trước khi làm chật nơi viết. Không dùng tỉ lệ này cho mọi loại ứng dụng.

## Kiểm chứng

Nguồn dữ liệu nằm ở `packages/design/balanced.json`. Chạy `npm run tokens` rồi `npm run tokens:check`. Thử cả sáng và tối, màu nhấn tùy chọn, cỡ chữ riêng, di chuyển bằng bàn phím và giảm chuyển động. Kiểm tra chữ có nhiều dấu tiếng Việt khi phóng to.

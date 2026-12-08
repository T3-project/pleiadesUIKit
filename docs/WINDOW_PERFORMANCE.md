# Kéo cửa sổ trên GNOME Wayland

Người dùng ghi nhận hiện tượng giật biến mất khi tắt màn hình phụ. Lúc kiểm tra máy thật, `gdctl show` chỉ thấy HDMI-1 hoạt động ở 1920 × 1080, 60,000 Hz và scale 100%. eDP-1 chưa hoạt động. Focus mode là `sloppy` (focus follows mouse). Vì vậy chưa đo được độ trễ trình bày của cấu hình hai màn hình vật lý gặp lỗi. Mixed refresh rate và fractional scaling là các biến cần đối chiếu trên cấu hình đó.

## Phép đo

Mutter 51.2 chạy trên Wayland headless riêng, với GTK 3.24.52 và WebKitGTK 2.54.4 trên Arch Linux. Mỗi lượt dùng một profile ứng dụng mới, 64 sự kiện di chuột tương đối trong khoảng 0,8 giây. Mỗi phép thử lặp hai lần cho title bar và hai lần cho Super + chuột trái. Trace dùng `WAYLAND_DEBUG=1`. So sánh một đầu ra 60 Hz với hai đầu ra 144/60 Hz ở scale 100%/125%. Chế độ hai đầu ra bao gồm kéo trong một đầu ra và kéo qua ranh giới. Phiên thử dùng D-Bus/XDG riêng và giữ cấu hình desktop thật.

- Kéo bằng title bar gửi một `xdg_toplevel.move`. Mutter khởi tạo trực tiếp khi dùng Super. Cả hai đường đều có 0 `xdg_toplevel.configure` và một giá trị geometry duy nhất trong mỗi lượt kéo. Có các thông báo chuyển đầu ra ở lượt kéo qua ranh giới. Sự kiện focus được quan sát ở hai đầu lượt kéo. Ở lượt một đầu ra, focus theo chuột và click-to-focus cho số commit tương đương.
- Trong Diagnostics trên hai đầu ra 144/60 Hz và 100%/125%, Gallery trước thay đổi và bản cuối cùng đều có 5–6 `wl_surface.commit` trong đoạn chuột đang di chuyển. Bản thử có Appearance dài và bị tràn đạt 46–49. Trên chính bản thử đó, ẩn Appearance đưa số đếm về 5–6. Bản cuối thu gọn Appearance ở chiều cao mặc định. Khi cưỡng bức tràn vùng cuộn trên bản cuối, số commit tăng lên 10–12. Kết quả khoanh vùng phần cập nhật phát sinh trong Gallery.
- So sánh debug và release với cùng trang khởi động ở hai đầu ra 144/60 Hz và 100%/125% cho 5–6 commit ở cả hai. Starter tạo từ template cho 5–6 commit. Gallery ở trang Diagnostics cho 5–6 commit khi bật quay qua PipeWire/VP8, tương đương khi tắt quay trong lượt thử. Ở một đầu ra 60 Hz với trang Components, các bản thử cũ cho khoảng 48–52 commit. GTK có thể gửi lại cùng geometry với lần commit buffer mới.

| Hai đầu ra ảo, kéo qua ranh giới trong Diagnostics | Commit trong đoạn di chuyển |
| --- | ---: |
| 60/60 Hz và scale 100%/100% | 1–2 |
| 60/60 Hz và scale 100%/125% | 6–7 |
| 144/60 Hz và scale 100%/100% | 1–2 |
| 144/60 Hz và scale 100%/125% | 5–6 |

Trong phép thử này, vượt ranh giới fractional scale đi kèm thêm một số commit. Thay tần số riêng lẻ không tạo khác biệt cùng mức trên chỉ số này.

`wl_surface.commit` đo cập nhật từ client Wayland. Độ đều của vị trí cửa sổ trên màn hình phụ thuộc mốc trình bày của compositor và GPU. Mutter lập lịch frame theo từng đầu ra, vì vậy số commit tách biệt với nhịp trình bày màn hình vật lý. [Thiết kế frame clock theo monitor của Mutter](https://blogs.gnome.org/shell-dev/2020/07/02/splitting-up-the-frame-clock/)

## Thay đổi trong SDK

Mộc Notes lọc sự kiện GDK và chỉ gửi trạng thái khi cờ tile đổi. Pleiades trước đây phát sự kiện trên mỗi `window-state-event`, còn frontend truy vấn lại maximize và fullscreen. SDK giờ phát khi tile, maximize hoặc fullscreen thực sự đổi, gửi cả ba giá trị cùng lúc và giữ đường tương thích khi plugin cũ thiếu trường. Regression test xác minh thay đổi focus riêng lẻ không phát sự kiện frame và frontend dùng snapshot/sự kiện GTK mà không gửi thêm IPC trạng thái. Phép đo drag chưa tìm được một chuỗi IPC hoặc geometry chạy theo từng lần con trỏ di chuyển.

## Mẫu CPU và bộ nhớ lúc rảnh

So sánh build debug trước và sau ở trang Components, trong cùng Mutter headless một đầu ra 60 Hz. Mỗi bản chạy ba lượt xen kẽ với profile mới, đợi 3 giây và lấy chênh lệch CPU của cây tiến trình trong 4 giây tiếp theo. PSS mỗi lượt lấy trung bình hai mẫu đầu và cuối khoảng đo.

| Chỉ số | Trước | Sau |
| --- | ---: | ---: |
| CPU của cây tiến trình, trung vị theo một lõi | 31,15% | 1,00% |
| PSS cây tiến trình, trung vị | 334,4 MiB | 339,0 MiB |

Trang Components cũ chạy spinner minh họa liên tục. Bản mới tạm dừng các spinner tĩnh. Bộ nhớ tăng 4,6 MiB trong mẫu này. Đây là phép đo ngắn trên một trang Gallery, với font catalog chưa được mở. [Số đo từng lượt](../artifacts/diagnostics/window-drag/idle.log)

## Giới hạn và cách đo lại

Trace headless ở hai đầu ra ảo kiểm tra giao thức, trạng thái, thay đổi đầu ra và workload client. Cần trace compositor hoặc thời gian presentation trên hai màn hình thật để quy trách nhiệm cho mixed refresh, scale, Mutter, GTK hay WebKitGTK. Chưa xác định nguyên nhân gốc khiến cửa sổ giật trên phần cứng. Chưa chạy biến thể CSD mặc định hoặc shadow tắt theo phạm vi điều tra đã thống nhất.

Để lặp lại phép đo bốn lần kéo, dùng binary Gallery debug có frontend nhúng, Mutter, `gdctl`, Python PyGObject và Node 22 trở lên. Bản release và Starter tối giản dùng `PLEIADES_PROBE_NO_INSPECTOR=1` để giữ trang khởi động. Các biến `PLEIADES_PROBE_RATE` và `PLEIADES_PROBE_SCALE` điều chỉnh Hz màn hình chính và scale màn hình phụ.

```sh
PLEIADES_PROBE_DUAL=1 PLEIADES_PROBE_CROSS=1 PLEIADES_PROBE_IDLE=1 \
  dbus-run-session -- python3 artifacts/diagnostics/window-drag/probe.py \
  artifacts/pleiades-gallery sloppy
```

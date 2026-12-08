# Pleiades Modern

Modern là preset giao diện của `@pleiades/ui`. Nó dùng nền chung phía sau các panel, khe mặc định 6 px, viền 1 px và bo góc 8 px. Chọn preset `flush` để các panel vuông góc ghép trực tiếp qua đường phân cách. `Panel` nhận slot cho tiêu đề, công cụ, nội dung và footer. Các slot của AppShell và HeaderBar cho phép mỗi ứng dụng tự bố trí thanh công cụ.

Panel và thanh công cụ của Mộc Notes 0.1.7 có nền xám gần nhau, khe hẹp, nhãn khoảng 13–16 px và màu vàng cho thao tác đang chọn. Pleiades giữ nền xám trung tính và mật độ đó, với hổ phách dành cho các điểm cần nhấn. Cách VS Code Modern UI tách nền workbench khỏi các surface, và giữ lựa chọn mật độ compact, là tham chiếu cho hai bố cục. [Modernizing the VS Code UI](https://code.visualstudio.com/blogs/2026/10/15/modern-ui)

## Dùng trong ứng dụng

```tsx
import { HeaderBar, WindowFrame } from '@pleiades/desktop';
import { modernThemeDefaults, ThemeProvider } from '@pleiades/theme';
import { tauriThemeSource } from '@pleiades/theme/tauri';
import { AppShell, Button, Panel, Sidebar, SidebarItem, SplitView, Toolbar } from '@pleiades/ui';
import '@pleiades/theme/styles.css';
import '@pleiades/desktop/styles.css';
import '@pleiades/ui/styles.css';

const source = tauriThemeSource();

export function Workspace() {
  return (
    <ThemeProvider source={source} defaults={modernThemeDefaults}>
      <WindowFrame>
        <AppShell preset="modern" header={<HeaderBar>Workspace</HeaderBar>}>
          <SplitView label="Navigation width" defaultSize={180} collapseBelow={420}
            storageKey="app.navigation" primary={
              <Panel aria-label="Navigation">
                <Sidebar aria-label="Folders"><SidebarItem selected>Projects</SidebarItem></Sidebar>
              </Panel>
            }>
            <Panel header={<h2>Projects</h2>} toolbar={
              <Toolbar aria-label="Project actions"><Button>New project</Button></Toolbar>
            }>
              {/* Application content */}
            </Panel>
          </SplitView>
        </AppShell>
      </WindowFrame>
    </ThemeProvider>
  );
}
```

Bỏ slot sidebar để có một vùng duy nhất. Dùng `PanelGroup` cho các panel cùng kích thước hoặc lồng `SplitView` để chỉnh kích thước độc lập. `collapsed` và `collapseBelow` điều khiển ẩn panel. Resize có thể dùng chuột hoặc bàn phím. Ứng dụng có thể đặt CSS custom property ở cấp panel, split hay shell để điều chỉnh cục bộ. Với một layout độc lập ngoài AppShell, dùng `WorkspaceLayout preset="modern" inset`.

`modernThemeDefaults` chọn bảng màu Modern và mật độ Compact. File theme dùng chung có quyền ưu tiên hơn giá trị mặc định của ứng dụng. Các trường `appearance.palette`, `appearance.workspaceGap` và `appearance.workspaceInset` có thể thay đổi khi ứng dụng đang chạy. Override riêng của ứng dụng có thể áp lên các giá trị đó.

## Đánh giá trực quan

Các PNG trong `artifacts/screenshots` được chụp từ binary chạy trong phiên Mutter Wayland tách biệt, với GTK CSD và bóng native. Các ảnh Mộc Notes dùng dữ liệu mẫu trong profile tạm. Ảnh Gallery trước và sau dùng cùng kích thước hiển thị và vùng trình diễn Components.

- Sáng · [trước](../artifacts/screenshots/gallery-before-light.png) · [sau](../artifacts/screenshots/gallery-after-light.png)
- Tối · [trước](../artifacts/screenshots/gallery-before-dark.png) · [sau](../artifacts/screenshots/gallery-after-dark.png)
- Tham chiếu Mộc Notes · [sáng](../artifacts/screenshots/moc-notes-reference-light.png) · [tối ba panel](../artifacts/screenshots/moc-notes-reference-dark-three.png)
- Full Workspace Preview · [Notes](../artifacts/screenshots/gallery-preview-notes.png) · [IDE](../artifacts/screenshots/gallery-preview-ide.png) · [Canvas](../artifacts/screenshots/gallery-preview-canvas.png) · [Mail](../artifacts/screenshots/gallery-preview-mail.png)
- Bố cục phẳng · [Mail Flush](../artifacts/screenshots/gallery-flush-light.png)

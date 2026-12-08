# @pleiades/ui

React controls and desktop layouts built on Pleiades CSS variables. Import the
theme and UI styles once per application. The desktop package provides the
Tauri window frame separately.

```tsx
import { Button, Panel, Sidebar, SidebarItem, SplitView } from '@pleiades/ui';
import '@pleiades/theme/styles.css';
import '@pleiades/ui/styles.css';

export function Workspace() {
  return (
    <SplitView
      label="Navigation width"
      defaultSize={220}
      minSize={148}
      maxSize={380}
      secondaryMinSize={220}
      collapseBelow={500}
      storageKey="my-app.sidebar-width"
      primary={<Sidebar aria-label="Workspace"><SidebarItem selected>Inbox</SidebarItem></Sidebar>}
    >
      <Panel aria-label="Inbox"><Button>New item</Button></Panel>
    </SplitView>
  );
}
```

Provide a container with available width and height for SplitView. It supports
vertical stacking, controlled size, end placement and collapse. The separator
uses directional arrows, Home, End and double-click reset. Multiple splits can
nest with independent storage keys.

Use accessible names for controls with icon-only content. Input, TextArea,
Select, Checkbox and Switch accept native value and event props. Tabs and
menus support keyboard selection. Dialog and AlertDialog use a modal
`<dialog>`, which also makes WebView titlebar buttons inert while open.

VirtualizedList renders fixed-height rows. Give it a constrained height,
stable item keys where needed and a named list region. ScrollArea can animate
coarse wheel events through `smooth` and `durationMs`. Precise wheel movement,
keyboard scrolling and reduced-motion behavior use native scroll.

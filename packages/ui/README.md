# @pleiades/ui

React controls and desktop layouts built on Pleiades CSS variables. Import the
theme and UI styles once per application. The desktop package provides the
Tauri window frame separately.

## Desktop layout presets

```tsx
import { AppShell, Button, Panel, Sidebar, SidebarItem, SplitView, Toolbar } from '@pleiades/ui';
import '@pleiades/theme/styles.css';
import '@pleiades/ui/styles.css';

export function Workspace() {
  return (
    <AppShell preset="modern">
      <SplitView
        label="Navigation width"
        defaultSize={220}
        minSize={148}
        maxSize={380}
        secondaryMinSize={220}
        collapseBelow={500}
        storageKey="my-app.sidebar-width"
        primary={
          <Panel tone="subtle" header={<h2>Workspace</h2>}>
            <Sidebar aria-label="Workspace"><SidebarItem selected>Inbox</SidebarItem></Sidebar>
          </Panel>
        }
      >
        <Panel header={<h1>Inbox</h1>} toolbar={<Toolbar aria-label="Inbox actions"><Button>New item</Button></Toolbar>}>
          {/* Document content */}
        </Panel>
      </SplitView>
    </AppShell>
  );
}
```

`preset="modern"` adds window insets, shared gutters and rounded panels.
`preset="flush"` places flat panels edge-to-edge with a divider between them.
An omitted preset retains existing layout styles or inherits the nearest
explicit preset. You can set a local preset on Panel, PanelGroup, SplitView
or WorkspaceLayout. Use `<WorkspaceLayout preset="modern" inset>` when you
want a standalone inset workspace.

AppShell accepts an optional HeaderBar from `@pleiades/desktop` and an optional
footer. Panel accepts independent header and toolbar slots in the same compact
row. A panel body uses flex column layout, so an application can use ScrollArea
or add its own content styles through `bodyClassName`. Use `tone="subtle"` for
navigation, the default tone for documents or `tone="raised"` for a brighter
surface. Each component accepts `className` and `style` for local customization.

Set `--p-workspace-gap` and `--p-workspace-inset` on the preset root to change
spacing locally, or use the shared theme layout settings for all apps.
PanelGroup accepts horizontal or vertical flow and WorkspaceLayout offers
sidebar, workspace and inspector slots. Use SplitView when a boundary needs a
resizer. It supports vertical stacking, controlled size, end placement and
collapse. The separator uses directional arrows, Home, End and double-click
reset. Multiple splits can nest with independent storage keys.

Use accessible names for controls with icon-only content. Input, TextArea,
Select, Checkbox and Switch accept native value and event props. Tabs and
menus support keyboard selection. Dialog and AlertDialog use a modal
`<dialog>`, which also makes WebView titlebar buttons inert while open.

VirtualizedList renders fixed-height rows. Give it a constrained height,
stable item keys where needed and a named list region. ScrollArea can animate
coarse wheel events through `smooth` and `durationMs`. Precise wheel movement,
keyboard scrolling and reduced-motion behavior use native scroll.

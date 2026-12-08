# @pleiades/desktop

This package provides window chrome and application zoom. Install the Rust
`pleiades-desktop` plugin and enable its capabilities for each managed window.
The Tauri application template contains both configurations.

```tsx
import { HeaderBar, WindowFrame, useAppZoom, useBeforeClose } from '@pleiades/desktop';
import '@pleiades/desktop/styles.css';

function Workspace() {
  useBeforeClose(async () => {
    await savePendingChanges();
  });
  return <main>{/* App content */}</main>;
}

export function App() {
  const zoom = useAppZoom({ storageKey: 'my-app.zoom' });
  return (
    <WindowFrame onError={console.error}>
      <HeaderBar trailing={
        <button type="button" onClick={zoom.resetZoom}>{Math.round(zoom.zoom * 100)}%</button>
      }>
        <nav aria-label="Workspace">{/* Tabs or breadcrumbs */}</nav>
      </HeaderBar>
      <Workspace />
    </WindowFrame>
  );
}
```

`HeaderBar` accepts `leading`, `children`, and `trailing` slots. Put
`data-window-no-drag` on any custom interactive region. Set `controls={false}`
to place a separate `WindowControls` within the frame. The default
`controlPlacement="system"` uses the GTK window button layout, including
button visibility, order and split placement. The frame applies GTK layout
changes while open. On platforms without a reported layout, a close button
is shown. An explicit left or right override moves the displayed buttons.

`WindowFrame` exposes native focus as `data-window-focused`. The default
header dims foreground colors when the window loses focus, preserving
the layout and content colors. Custom slot icons can use `--p-header-accent`. For a custom header set
`draggable={false}` and use `WindowDragRegion` around the area that should drag.

Close guards run in registration order and share one in-flight decision.
Return `false` to cancel. Throwing keeps the window open and reports through
`WindowFrame.onError`. To flush pending edits, the guard must await an app
storage operation that covers both in-flight and queued writes.

Mount `useAppZoom` once per webview. It accepts zoom steps from 75% to 150%,
stores applied levels under an optional app key and ignores composition
keystrokes. `--p-app-zoom` is the applied level. `--p-css-zoom` is the scale
for browser preview coordinates. Native WebView coordinates use a scale of 1.

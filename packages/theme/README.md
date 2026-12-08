# @pleiades/theme

Load `@pleiades/theme/styles.css` and mount one ThemeProvider per webview.
Pass a shared source and app-specific overrides separately. Outside Tauri,
`tauriThemeSource()` yields no source and defaults apply.

```tsx
import { ThemeProvider } from '@pleiades/theme';
import { tauriThemeSource } from '@pleiades/theme/tauri';
import '@pleiades/theme/styles.css';

const source = tauriThemeSource();
const overrides = { window: { controlPlacement: 'left' as const } };

export function Root({ children }: { children: React.ReactNode }) {
  return <ThemeProvider source={source} overrides={overrides}>{children}</ThemeProvider>;
}
```

`useTheme()` provides the resolved configuration and shared source status.
You can pass `theme.motion.smoothCaret` to SmoothCaret and
`theme.motion.smoothScrolling` to ScrollArea. Pass
`theme.window.controlPlacement` to HeaderBar. Native GTK shadow and radius are
fixed in the first release.

Use `parseTheme(text)` for schema validation and migration. The schema is
exported as `@pleiades/theme/theme.schema.json`. Changes arrive as revisioned
snapshots. Invalid updates preserve the previous valid settings. A deleted
file selects defaults. The Tauri bridge watches the Linux XDG theme path via
the native SDK. Custom hosts can implement the event-based `ThemeSource`.

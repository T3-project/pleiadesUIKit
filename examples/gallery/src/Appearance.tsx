import { useTheme } from '@pleiades/theme';
import type { ThemeOverrides } from '@pleiades/theme';
import { Button } from '@pleiades/ui';

type AppearanceSettings = NonNullable<ThemeOverrides['appearance']>;
type WindowSettings = NonNullable<ThemeOverrides['window']>;
type MotionSettings = NonNullable<ThemeOverrides['motion']>;

export function Appearance({ setOverrides }: { setOverrides: (update: ThemeOverrides) => void }) {
  const { theme, shared } = useTheme();
  const { appearance, window, motion } = theme;
  const appearanceChange = (value: AppearanceSettings) => setOverrides({ appearance: value });
  const windowChange = (value: WindowSettings) => setOverrides({ window: value });
  const motionChange = (value: MotionSettings) => setOverrides({ motion: value });
  const sourceStatus = {
    default: 'Built-in defaults', shared: 'Shared theme loaded',
    invalid: 'Keeping last valid theme', unavailable: 'Shared theme unavailable',
  }[shared.status];

  return <aside className="appearance" aria-labelledby="appearance-title">
    <div className="section-heading">
      <h2 id="appearance-title">Appearance</h2>
      <Button variant="ghost" onClick={() => setOverrides({})}>Reset</Button>
    </div>
    <label className="setting">Color mode
      <select value={appearance.mode} onChange={event => appearanceChange({ mode: event.target.value as AppearanceSettings['mode'] })}>
        <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
      </select>
    </label>
    <label className="setting">Accent
      <span className="color-setting"><input type="color" aria-label="Accent color" value={appearance.accent} onChange={event => appearanceChange({ accent: event.target.value })} />
        <output>{appearance.accent.toUpperCase()}</output></span>
    </label>
    <label className="setting">Density
      <select value={appearance.density} onChange={event => appearanceChange({ density: event.target.value as AppearanceSettings['density'] })}>
        <option value="compact">Compact</option><option value="comfortable">Comfortable</option>
      </select>
    </label>
    <label className="setting">Control radius <output>{appearance.controlRadius}px</output>
      <input type="range" aria-label="Control radius" min={0} max={16} value={appearance.controlRadius} onChange={event => appearanceChange({ controlRadius: event.target.valueAsNumber })} />
    </label>
    <label className="setting">Panel radius <output>{appearance.panelRadius}px</output>
      <input type="range" aria-label="Panel radius" min={0} max={24} value={appearance.panelRadius} onChange={event => appearanceChange({ panelRadius: event.target.valueAsNumber })} />
    </label>
    <label className="setting">Window controls
      <select value={window.controlPlacement} onChange={event => windowChange({ controlPlacement: event.target.value as WindowSettings['controlPlacement'] })}>
        <option value="system">System</option><option value="left">Left</option><option value="right">Right</option>
      </select>
    </label>
    <div className="settings-divider">
      <label className="check-row"><input type="checkbox" checked={motion.enabled} onChange={event => motionChange({ enabled: event.target.checked })} /> Animation</label>
      <label className="check-row"><input type="checkbox" checked={motion.smoothCaret} disabled={!motion.enabled} onChange={event => motionChange({ smoothCaret: event.target.checked })} /> Smooth caret</label>
      <label className="check-row"><input type="checkbox" checked={motion.smoothScrolling} disabled={!motion.enabled} onChange={event => motionChange({ smoothScrolling: event.target.checked })} /> Smooth scrolling</label>
      <label className="setting">Duration <output>{motion.durationMs}ms</output>
        <input type="range" aria-label="Animation duration" min={0} max={500} value={motion.durationMs} disabled={!motion.enabled} onChange={event => motionChange({ durationMs: event.target.valueAsNumber })} />
      </label>
    </div>
    <div className="settings-divider shared-status">
      <h3>Shared theme</h3>
      <span role="status" title={shared.error}>{sourceStatus}</span>
      <code>pleiades/theme.json</code>
    </div>
  </aside>;
}

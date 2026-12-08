import { useTheme } from '@pleiades/theme';
import type { ThemeOverrides } from '@pleiades/theme';
import { Button, Checkbox, Divider, Panel, ScrollArea, Select, Slider } from '@pleiades/ui';
import type { GalleryPreset } from './Gallery.js';

type AppearanceSettings = NonNullable<ThemeOverrides['appearance']>;
type WindowSettings = NonNullable<ThemeOverrides['window']>;
type MotionSettings = NonNullable<ThemeOverrides['motion']>;

export function Appearance({ setOverrides, preset, setPreset }: {
  setOverrides: (update: ThemeOverrides) => void;
  preset: GalleryPreset;
  setPreset: (preset: GalleryPreset) => void;
}) {
  const { theme, shared } = useTheme();
  const { appearance, window, motion } = theme;
  const appearanceChange = (value: AppearanceSettings) => setOverrides({ appearance: value });
  const windowChange = (value: WindowSettings) => setOverrides({ window: value });
  const motionChange = (value: MotionSettings) => setOverrides({ motion: value });
  const sourceStatus = {
    default: 'Built-in defaults', shared: 'Shared theme loaded',
    invalid: 'Keeping last valid theme', unavailable: 'Shared theme unavailable',
  }[shared.status];

  return <Panel aria-labelledby="appearance-title" header={<h2 id="appearance-title">Appearance</h2>}
    toolbar={<Button variant="ghost" onClick={() => { setOverrides({}); setPreset('modern'); }}>Reset</Button>}>
    <ScrollArea className="appearance" smooth={motion.smoothScrolling} durationMs={motion.durationMs}>
      <div className="settings-group">
        <label className="setting">Color mode
          <Select value={appearance.mode} onChange={event => appearanceChange({ mode: event.target.value as AppearanceSettings['mode'] })}>
            <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
          </Select>
        </label>
        <label className="setting">Palette
          <Select value={appearance.palette} onChange={event => appearanceChange({ palette: event.target.value as AppearanceSettings['palette'] })}>
            <option value="modern">Modern</option><option value="default">Classic</option>
          </Select>
        </label>
        <label className="setting">Accent
          <span className="color-setting">
            <input type="color" aria-label="Accent color" value={appearance.accent}
              onChange={event => appearanceChange({ accent: event.target.value })} />
            <output>{appearance.accent.toUpperCase()}</output>
          </span>
        </label>
      </div>
      <Divider />
      <div className="settings-group">
        <label className="setting">Layout style
          <Select value={preset} onChange={event => setPreset(event.target.value as GalleryPreset)}>
            <option value="modern">Modern</option><option value="flush">Flush</option>
          </Select>
        </label>
        <label className="setting">Density
          <Select value={appearance.density} onChange={event => appearanceChange({ density: event.target.value as AppearanceSettings['density'] })}>
            <option value="compact">Compact</option><option value="comfortable">Comfortable</option>
          </Select>
        </label>
        {preset === 'modern' && <label className="setting">Panel gap <output>{appearance.workspaceGap}px</output>
          <Slider aria-label="Panel gap" min={4} max={8} value={appearance.workspaceGap}
            onChange={event => appearanceChange({ workspaceGap: event.target.valueAsNumber })} />
        </label>}
        <label className="setting">Window controls
          <Select value={window.controlPlacement} onChange={event => windowChange({ controlPlacement: event.target.value as WindowSettings['controlPlacement'] })}>
            <option value="system">System</option><option value="left">Left</option><option value="right">Right</option>
          </Select>
        </label>
        <label className="setting">Control radius <output>{appearance.controlRadius}px</output>
          <Slider aria-label="Control radius" min={0} max={16} value={appearance.controlRadius}
            onChange={event => appearanceChange({ controlRadius: event.target.valueAsNumber })} />
        </label>
        <label className="setting">Panel radius <output>{appearance.panelRadius}px</output>
          <Slider aria-label="Panel radius" min={0} max={24} value={appearance.panelRadius}
            onChange={event => appearanceChange({ panelRadius: event.target.valueAsNumber })} />
        </label>
      </div>
      <Divider />
      <div className="settings-group">
        <Checkbox checked={motion.enabled} onChange={event => motionChange({ enabled: event.target.checked })}>Animation</Checkbox>
        <Checkbox checked={motion.smoothCaret} disabled={!motion.enabled}
          onChange={event => motionChange({ smoothCaret: event.target.checked })}>Smooth caret</Checkbox>
        <Checkbox checked={motion.smoothScrolling} disabled={!motion.enabled}
          onChange={event => motionChange({ smoothScrolling: event.target.checked })}>Smooth scrolling</Checkbox>
        <label className="setting">Duration <output>{motion.durationMs}ms</output>
          <Slider aria-label="Animation duration" min={0} max={500} value={motion.durationMs} disabled={!motion.enabled}
            onChange={event => motionChange({ durationMs: event.target.valueAsNumber })} />
        </label>
      </div>
      <Divider />
      <div className="settings-group shared-status">
        <h3>Shared theme</h3>
        <span role="status" title={shared.error}>{sourceStatus}</span>
        <code>pleiades/theme.json</code>
      </div>
    </ScrollArea>
  </Panel>;
}

import { useEffect, useId, useLayoutEffect, useState } from 'react';
import { getSystemFonts } from '@pleiades/desktop';
import type { SystemFont } from '@pleiades/desktop';
import { isFontFamily, useTheme } from '@pleiades/theme';
import type { FontTypography, ThemeOverrides, TypographyOverrides } from '@pleiades/theme';
import { Button, Checkbox, Input, Slider } from '@pleiades/ui';

export function SettingRange({ label, value, min, max, step = 1, unit = '', disabled, onValue }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  onValue: (value: number) => void;
}) {
  // Theme changes are batched per frame. Keep the input synchronous so React
  // does not restore the previous slider position between two key presses.
  const [position, setPosition] = useState(value);
  useLayoutEffect(() => setPosition(value), [value]);
  return <label className="setting">{label} <output>{position}{unit}</output>
    <Slider aria-label={label} min={min} max={max} step={step} value={position} disabled={disabled}
      onChange={event => {
        const next = event.target.valueAsNumber;
        setPosition(next);
        onValue(next);
      }} />
  </label>;
}

function FamilyField({ label, value, list, load, onApply }: {
  label: string;
  value: string;
  list: string;
  load: () => void;
  onApply: (family: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const candidate = draft.trim();
  const invalid = Boolean(candidate) && !isFontFamily(candidate);
  const apply = () => {
    if (candidate && !invalid) onApply(candidate);
    else setDraft(value);
  };
  return <label className="setting font-family-field">{label}
    <Input aria-label={label} list={list} value={draft} aria-invalid={invalid || undefined}
      onFocus={load} onChange={event => {
        const next = event.target.value;
        setDraft(next);
        // A datalist selection arrives as a replacement; apply it without a second click.
        const input = event.nativeEvent as InputEvent;
        if (input.inputType === 'insertReplacementText' && isFontFamily(next.trim())) onApply(next.trim());
      }}
      onBlur={apply} onKeyDown={event => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
        event.preventDefault();
        apply();
      }} />
  </label>;
}

const groups = [
  { key: 'ui', title: 'UI', min: 11, max: 22 },
  { key: 'editor', title: 'Editor', min: 10, max: 48 },
  { key: 'code', title: 'Code', min: 10, max: 48 },
] as const;

export function TypographySettings({ setOverrides, onReset }: {
  setOverrides: (value: ThemeOverrides) => void;
  onReset: () => void;
}) {
  const { theme: { typography } } = useTheme();
  const [catalog, setCatalog] = useState<readonly SystemFont[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'empty' | 'error'>('idle');
  const familyList = useId();
  const codeList = useId();
  const load = (refresh = false) => {
    if (status === 'loading' || (!refresh && status !== 'idle')) return;
    setStatus('loading');
    void getSystemFonts(refresh).then(fonts => {
      setCatalog(fonts.filter(font => isFontFamily(font.family)));
      setStatus(fonts.length ? 'ready' : 'empty');
    }, () => setStatus('error'));
  };

  return <details className="settings-group settings-details">
    <summary>Typography</summary>
    <Button variant="ghost" onClick={() => load(true)} disabled={status === 'loading'}>Refresh system fonts</Button>
    {status !== 'idle' && <span role="status" className="font-status">{
      {
        loading: 'Loading installed fonts…',
        ready: `${catalog.length} installed families`,
        empty: 'Font list unavailable. Enter a family name.',
        error: 'Could not load installed fonts. Enter a family name.',
      }[status]
    }</span>}
    <datalist id={familyList}>
      {['system-ui', 'sans-serif', 'serif'].map(family => <option key={family} value={family} />)}
      {catalog.map(font => <option key={font.family} value={font.family}
        label={font.variable ? 'Variable' : undefined} />)}
    </datalist>
    <datalist id={codeList}>
      <option value="monospace" />
      {catalog.filter(font => font.monospace).map(font => <option key={font.family} value={font.family}
        label={font.variable ? 'Variable monospace' : 'Monospace'} />)}
    </datalist>
    {groups.map(({ key, title, min, max }) => {
      const current = typography[key];
      const change = (value: FontTypography) => setOverrides({ typography: { [key]: value } });
      const font = catalog.find(item => item.family === current.fontFamily);
      return <fieldset className="typography-group" key={key}>
        <legend>{title}</legend>
        <FamilyField label={key === 'code' ? 'Monospace font family' : `${title} font family`}
          value={current.fontFamily} list={key === 'code' ? codeList : familyList}
          load={() => load()} onApply={fontFamily => change({ fontFamily })} />
        <SettingRange label={`${title} font size`} min={min} max={max} unit="px" value={current.fontSize}
          onValue={fontSize => change({ fontSize })} />
        <SettingRange label={`${title} font weight`} min={100} max={900} step={10} value={current.fontWeight}
          onValue={fontWeight => change({ fontWeight })} />
        {font && <span className="font-status">{font.variable ? 'Variable weight' :
          font.weights.length ? `Available weights ${font.weights.join(', ')}` : 'Weight metadata unavailable'}</span>}
        <SettingRange label={`${title} line height`} min={1} max={2.4} step={0.05} value={current.lineHeight}
          onValue={lineHeight => change({ lineHeight })} />
        {key === 'code' && <Checkbox checked={typography.code.ligatures}
          onChange={event => setOverrides({ typography: { code: { ligatures: event.target.checked } } satisfies TypographyOverrides })}>
          Font ligatures
        </Checkbox>}
      </fieldset>;
    })}
    <Button variant="ghost" onClick={onReset}>Reset typography</Button>
  </details>;
}

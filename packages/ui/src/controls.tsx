import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { classes } from './primitives.js';

export type ButtonProps = ComponentProps<'button'> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
};

export function Button({
  variant = 'secondary', loading = false, disabled, type = 'button', className, children, ...props
}: ButtonProps) {
  return <button {...props} className={classes('p-button', className)} type={type} data-variant={variant}
    disabled={disabled || loading} aria-busy={loading || undefined}>
    {loading && <span className="p-spinner" aria-hidden="true" />}
    {children}
  </button>;
}

export function IconButton({ label, title = label, variant = 'ghost', className, ...props }: ButtonProps & { label: string }) {
  return <Button {...props} title={title} aria-label={label} variant={variant} className={classes('p-icon-button', className)} />;
}

export function ToggleButton({ pressed, defaultPressed = false, onPressedChange, onClick, ...props }: ButtonProps & {
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
}) {
  const [local, setLocal] = useState(defaultPressed);
  const active = pressed ?? local;
  return <Button {...props} aria-pressed={active} onClick={event => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (pressed === undefined) setLocal(!active);
    onPressedChange?.(!active);
  }} />;
}

export function ButtonGroup({ className, ...props }: ComponentProps<'div'>) {
  return <div role="group" {...props} className={classes('p-button-group', className)} />;
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input {...props} className={classes('p-field', className)} />;
}

export function TextArea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea {...props} className={classes('p-field', 'p-textarea', className)} />;
}

export function SearchField({ label, ...props }: Omit<ComponentProps<'input'>, 'type'> & { label?: string }) {
  return <Input {...props} type="search" aria-label={label ?? props['aria-label']} />;
}

type ChoiceProps = Omit<ComponentProps<'input'>, 'type' | 'children'> & { children?: ReactNode };

export function Checkbox({ children, ...props }: ChoiceProps) {
  const input = <input {...props} className={classes('p-choice-input', props.className)} type="checkbox" />;
  return children === undefined ? input : <label className="p-choice">{input}<span>{children}</span></label>;
}

export function Switch({ children, ...props }: ChoiceProps) {
  const input = <input {...props} className={classes('p-switch', props.className)} type="checkbox" role="switch" />;
  return children === undefined ? input : <label className="p-choice">{input}<span>{children}</span></label>;
}

export type RadioOption = { value: string; label: ReactNode; disabled?: boolean };

export function RadioGroup({
  label, options, value, defaultValue, onValueChange, name, className, ...props
}: ComponentProps<'fieldset'> & {
  label: ReactNode;
  options: readonly RadioOption[];
  value?: string;
  defaultValue?: string;
  name?: string;
  onValueChange?: (value: string) => void;
}) {
  const id = useId();
  return <fieldset {...props} className={classes('p-radio-group', className)}>
    <legend>{label}</legend>
    {options.map(option => <label key={option.value} className="p-choice">
      <input type="radio" className="p-choice-input" name={name ?? id} value={option.value}
        disabled={option.disabled}
        checked={value === undefined ? undefined : value === option.value}
        defaultChecked={value === undefined ? defaultValue === option.value : undefined}
        onChange={() => onValueChange?.(option.value)} />
      <span>{option.label}</span>
    </label>)}
  </fieldset>;
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select {...props} className={classes('p-field', className)} />;
}

export function Slider({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  return <input {...props} type="range" className={classes('p-slider', className)} />;
}

export function Badge({ className, tone = 'neutral', ...props }: ComponentProps<'span'> & {
  tone?: 'neutral' | 'accent' | 'danger';
}) {
  return <span {...props} className={classes('p-badge', className)} data-tone={tone} />;
}

export function ProgressBar({ className, label, max = 100, ...props }: ComponentProps<'progress'> & { label?: string }) {
  return <progress {...props} max={max} className={classes('p-progress', className)} aria-label={label ?? props['aria-label']} />;
}

export function Spinner({ label, className, ...props }: ComponentProps<'span'> & { label?: string }) {
  return <span {...props} className={classes('p-spinner', className)} role="status" aria-label={label ?? props['aria-label'] ?? 'Loading'} />;
}

export function Toast({ children, onDismiss, dismissLabel = 'Dismiss notification', tone = 'status', className, ...props }: ComponentProps<'div'> & {
  onDismiss?: () => void;
  dismissLabel?: string;
  tone?: 'status' | 'alert';
}) {
  return <div {...props} className={classes('p-toast', className)}>
    <span role={tone}>{children}</span>
    {onDismiss && <IconButton label={dismissLabel} onClick={onDismiss}><span aria-hidden="true">×</span></IconButton>}
  </div>;
}

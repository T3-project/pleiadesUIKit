import { cloneElement, useEffect, useImperativeHandle, useRef, type ComponentProps, type CSSProperties, type ReactElement } from 'react';
import { installSmoothScroll } from './smooth-scroll.js';

export function classes(...values: (string | false | undefined)[]) {
  return values.filter(Boolean).join(' ');
}

export function Box(props: ComponentProps<'div'>) {
  return <div {...props} />;
}

type Space = 2 | 4 | 6 | 8 | 12 | 16 | 20 | 24 | 32;
type StackProps = ComponentProps<'div'> & {
  direction?: 'horizontal' | 'vertical';
  gap?: Space;
  align?: CSSProperties['alignItems'];
  justify?: CSSProperties['justifyContent'];
  wrap?: boolean;
};

export function Stack({ direction = 'vertical', gap = 8, align, justify, wrap, style, className, ...props }: StackProps) {
  return <div {...props} className={classes('p-stack', className)} style={{
    flexDirection: direction === 'horizontal' ? 'row' : 'column',
    gap: `var(--p-space-${gap})`,
    alignItems: align,
    justifyContent: justify,
    flexWrap: wrap ? 'wrap' : undefined,
    ...style,
  }} />;
}

export function HStack(props: Omit<StackProps, 'direction'>) {
  return <Stack {...props} direction="horizontal" />;
}

export function VStack(props: Omit<StackProps, 'direction'>) {
  return <Stack {...props} direction="vertical" />;
}

type TextProps = Omit<ComponentProps<'span'>, 'ref'> & {
  as?: 'span' | 'p' | 'div' | 'small';
  tone?: 'normal' | 'muted' | 'danger';
  size?: 'default' | 'small';
};

export function Text({ as: Tag = 'span', tone = 'normal', size = 'default', className, ...props }: TextProps) {
  return <Tag {...props} className={classes('p-text', className)} data-tone={tone} data-size={size} />;
}

export function Surface({ className, raised, ...props }: ComponentProps<'div'> & { raised?: boolean }) {
  return <div {...props} className={classes('p-surface', className)} data-raised={raised || undefined} />;
}

export function Divider({ orientation = 'horizontal', className, ...props }: ComponentProps<'div'> & {
  orientation?: 'horizontal' | 'vertical';
}) {
  return <div {...props} className={classes('p-divider', className)} role="separator" aria-orientation={orientation} />;
}

export const focusRingClassName = 'p-focus-ring';

export function FocusRing({ children }: { children: ReactElement<{ className?: string }> }) {
  return cloneElement(children, { className: classes(focusRingClassName, children.props.className) });
}

export function ScrollArea({
  smooth = false, durationMs, className, ref, tabIndex = 0, ...props
}: ComponentProps<'div'> & { smooth?: boolean; durationMs?: number }) {
  const element = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => element.current!, []);
  useEffect(() => {
    if (smooth && element.current) return installSmoothScroll(element.current, { durationMs });
  }, [smooth, durationMs]);

  return <div role={props['aria-label'] || props['aria-labelledby'] ? 'region' : undefined} {...props}
    tabIndex={tabIndex} className={classes('p-scroll-area', className)} ref={element} />;
}

export function InteractiveSurface({ type = 'button', className, ...props }: ComponentProps<'button'>) {
  return <button {...props} type={type} className={classes('p-interactive-surface', className)} />;
}

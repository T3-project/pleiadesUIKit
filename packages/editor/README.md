# @pleiades/editor

`SmoothCaret` is an optional overlay for DOM contenteditable editors. It
observes the browser selection, measures the caret on animation frames and
falls back to the native caret on blur, range selection and unknown geometry.
When the overlay settles, the native caret handles idle blinking.

```tsx
import { useRef } from 'react';
import { SmoothCaret } from '@pleiades/editor';
import '@pleiades/editor/styles.css';

export function Editor() {
  const scroll = useRef<HTMLDivElement>(null);
  const editable = useRef<HTMLDivElement>(null);
  return (
    <div ref={scroll} style={{ position: 'relative', overflow: 'auto' }}>
      <div ref={editable} contentEditable role="textbox" aria-label="Document" aria-multiline />
      <SmoothCaret scrollRef={scroll} editableRef={editable} />
    </div>
  );
}
```

Keep the overlay directly inside the positioned scroller, outside the editable
DOM. Use the `enabled` prop for an app preference and `--p-caret-duration`
for theme timing. CSS reduced motion and forced colors use the native caret.

Model-based editors can supply a stable `CaretAdapter` with `isSelectionReady`
to verify model and DOM agreement, `getCaretRect` for model coordinates in
viewport CSS pixels and `subscribe` to observe changes. During composition the
overlay reads the browser's collapsed selection on the next frame. Native
GTK preedit and Fcitx focus routing come from the Rust desktop plugin.

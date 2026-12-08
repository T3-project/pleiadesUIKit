export interface CaretRect {
  left: number;
  top: number;
  bottom: number;
}

export function selectionCaretRect(selection: Selection): CaretRect | null {
  if (!selection.rangeCount || !selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  // A collapsed Range is a read-only source of preedit geometry. Some engines
  // expose an empty rect for a temporary or element-level selection.
  const rectangles = Array.from(range.getClientRects());
  return rectangles.reverse().find(rect => rect.bottom > rect.top) ?? range.getBoundingClientRect();
}

export function caretPosition(rect: CaretRect, scroll: HTMLElement, node: Node) {
  if (![rect.left, rect.top, rect.bottom].every(Number.isFinite) || rect.bottom <= rect.top) return null;

  const scrollRect = scroll.getBoundingClientRect();
  // CSS zoom scales client rects in a browser preview; native WebView zoom
  // changes the viewport and leaves these local CSS coordinates consistent.
  const scaleX = scroll.offsetWidth ? scrollRect.width / scroll.offsetWidth : 1;
  const scaleY = scroll.offsetHeight ? scrollRect.height / scroll.offsetHeight : 1;
  if (scaleX <= 0 || scaleY <= 0) return null;
  const originX = scrollRect.left + scroll.clientLeft * scaleX;
  const originY = scrollRect.top + scroll.clientTop * scaleY;
  let left = originX;
  let right = originX + scroll.clientWidth * scaleX;
  let top = originY;
  let bottom = originY + scroll.clientHeight * scaleY;

  // A sibling overlay must honor the nested scroll and clipping regions that
  // would apply to the native caret in code blocks, tables or other editors.
  const win = scroll.ownerDocument.defaultView!;
  let ancestor = node.nodeType === Node.ELEMENT_NODE ? node as Element : node.parentElement;
  while (ancestor && ancestor !== scroll) {
    const style = win.getComputedStyle(ancestor);
    const clipsX = /^(auto|scroll|hidden|clip|overlay)$/.test(style.overflowX);
    const clipsY = /^(auto|scroll|hidden|clip|overlay)$/.test(style.overflowY);
    if (clipsX || clipsY) {
      const bounds = ancestor.getBoundingClientRect();
      const element = ancestor as HTMLElement;
      const nestedScaleX = element.offsetWidth ? bounds.width / element.offsetWidth : scaleX;
      const nestedScaleY = element.offsetHeight ? bounds.height / element.offsetHeight : scaleY;
      if (clipsX) {
        left = Math.max(left, bounds.left + ancestor.clientLeft * nestedScaleX);
        right = Math.min(right, bounds.left + (ancestor.clientLeft + ancestor.clientWidth) * nestedScaleX);
      }
      if (clipsY) {
        top = Math.max(top, bounds.top + ancestor.clientTop * nestedScaleY);
        bottom = Math.min(bottom, bounds.top + (ancestor.clientTop + ancestor.clientHeight) * nestedScaleY);
      }
    }
    ancestor = ancestor.parentElement;
  }

  if (rect.left < left || rect.left + 2 * scaleX > right || rect.top < top || rect.bottom > bottom) return null;
  return {
    x: (rect.left - originX) / scaleX + scroll.scrollLeft,
    y: (rect.top - originY) / scaleY + scroll.scrollTop,
    height: (rect.bottom - rect.top) / scaleY,
  };
}

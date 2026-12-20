import type { JSX } from 'preact';
import { GripVertical } from 'lucide-preact';
import { useEffect, useRef } from 'preact/hooks';

interface DragState {
  from: number;
  to: number;
  startDocY: number;
  lastClientY: number;
  rects: { top: number; height: number }[];
  raf: number;
}

const EDGE = 90;
const SPEED = 10;

/**
 * List reorderable by dragging the grip handle (Pointer Events, works with
 * touch and mouse; only the handle captures the gesture, so scrolling the
 * page is unaffected). The handle also accepts ArrowUp / ArrowDown.
 */
export function SortableList<T>({
  items,
  keyOf,
  labelOf,
  onMove,
  render,
}: {
  items: readonly T[];
  keyOf: (item: T, index: number) => string;
  labelOf: (item: T) => string;
  onMove: (from: number, to: number) => void;
  render: (item: T, index: number, handle: JSX.Element) => JSX.Element;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  const drag = useRef<DragState | null>(null);
  const focusKey = useRef<string | null>(null);

  useEffect(() => {
    if (!focusKey.current) return;
    listRef.current?.querySelector<HTMLElement>(`[data-handle="${CSS.escape(focusKey.current)}"]`)?.focus();
    focusKey.current = null;
  });

  const rows = () => Array.from(listRef.current?.children ?? []) as HTMLElement[];

  const update = () => {
    const d = drag.current;
    if (!d) return;
    const dy = d.lastClientY + window.scrollY - d.startDocY;
    const r = d.rects[d.from];
    const center = r.top + r.height / 2 + dy;
    let to = d.from;
    for (let i = d.from + 1; i < d.rects.length; i++) if (center > d.rects[i].top + d.rects[i].height / 2) to = i;
    for (let i = d.from - 1; i >= 0; i--) if (center < d.rects[i].top + d.rects[i].height / 2) to = i;
    d.to = to;
    rows().forEach((li, i) => {
      let y = 0;
      if (i === d.from) y = dy;
      else if (d.from < to && i > d.from && i <= to) y = -r.height;
      else if (d.from > to && i < d.from && i >= to) y = r.height;
      li.style.transform = y ? `translateY(${y}px)` : '';
    });
  };

  const tick = () => {
    const d = drag.current;
    if (!d) return;
    if (d.lastClientY < EDGE) window.scrollBy(0, -SPEED);
    else if (d.lastClientY > window.innerHeight - EDGE - 120) window.scrollBy(0, SPEED);
    update();
    d.raf = requestAnimationFrame(tick);
  };

  const finish = (commit: boolean) => {
    const d = drag.current;
    if (!d) return;
    cancelAnimationFrame(d.raf);
    drag.current = null;
    for (const li of rows()) {
      li.style.transform = '';
      li.classList.remove('dragging', 'shifting');
    }
    if (commit && d.to !== d.from) onMove(d.from, d.to);
  };

  const handleFor = (item: T, index: number) => {
    const key = keyOf(item, index);
    return (
      <button
        type="button"
        class="btn-icon handle"
        data-handle={key}
        aria-label={`Sposta ${labelOf(item)} (trascina o usa le frecce)`}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          const sy = window.scrollY;
          const lis = rows();
          drag.current = {
            from: index,
            to: index,
            startDocY: e.clientY + sy,
            lastClientY: e.clientY,
            rects: lis.map((li) => {
              const b = li.getBoundingClientRect();
              return { top: b.top + sy, height: b.height };
            }),
            raf: 0,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          lis.forEach((li, i) => li.classList.add(i === index ? 'dragging' : 'shifting'));
          drag.current.raf = requestAnimationFrame(tick);
        }}
        onPointerMove={(e) => {
          if (drag.current) drag.current.lastClientY = e.clientY;
        }}
        onPointerUp={() => finish(true)}
        onPointerCancel={() => finish(false)}
        onKeyDown={(e) => {
          const to = e.key === 'ArrowUp' ? index - 1 : e.key === 'ArrowDown' ? index + 1 : -1;
          if (to < 0 || to >= items.length) return;
          e.preventDefault();
          focusKey.current = key;
          onMove(index, to);
        }}
      >
        <GripVertical size={20} />
      </button>
    );
  };

  return (
    <ul class="list sortable" ref={listRef}>
      {items.map((item, i) => (
        <li key={keyOf(item, i)}>{render(item, i, handleFor(item, i))}</li>
      ))}
    </ul>
  );
}

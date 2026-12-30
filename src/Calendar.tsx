import { useState, useRef, type PointerEvent, type CSSProperties } from "react";
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Check,
  X,
  Ban,
  CircleDot,
} from "lucide-react";
import { sessionMark } from "./tracking";
import { iso, add, date, fmt, days, week } from "./model";
import {
  colors,
  clock,
  lanes,
  range,
  type Event,
  type Lesson,
} from "./schedule";
export const short = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
export const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
export function monthMove(s: string, n: number) {
  const d = date(s);
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return iso(d);
}
export function Mini({
  focus,
  pick,
  today,
}: {
  focus: string;
  pick: (s: string) => void;
  today: string;
}) {
  const start = week(focus.slice(0, 8) + "01");
  return (
    <div className="mini">
      <header>
        <b>{fmt(focus, { month: "long", year: "numeric" })}</b>
        <button
          aria-label="Önceki ay"
          onClick={() => pick(monthMove(focus, -1))}
        >
          <ChevronLeft />
        </button>
        <button
          aria-label="Sonraki ay"
          onClick={() => pick(monthMove(focus, 1))}
        >
          <ChevronRight />
        </button>
      </header>
      <div>
        {short.map((d) => (
          <small key={d}>{d}</small>
        ))}
        {seq(42).map((i) => {
          const s = add(start, i);
          return (
            <button
              key={s}
              aria-label={s}
              onClick={() => pick(s)}
              className={
                (week(s) === week(focus) ? "highlight " : "") +
                (s === today
                  ? "today "
                  : s === focus
                    ? "chosen "
                    : s.slice(0, 7) !== focus.slice(0, 7)
                      ? "faint"
                      : "")
              }
            >
              {date(s).getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}
type Drag = {
  event: Event;
  x: number;
  y: number;
  resize: boolean;
  preview?: Lesson;
};
type Props = {
  items: Event[];
  focus: string;
  now: Date;
  indices: number[];
  open: (event: Event) => void;
  create: (day: number, start: number) => void;
  move: (e: Event, l: Lesson) => void;
  choose: (s: string) => void;
  compact: boolean;
};
export function Calendar({
  items,
  focus,
  now,
  indices,
  open,
  create,
  move,
  choose,
  compact,
}: Props) {
  const w = week(focus),
    today = iso(now),
    time = now.getHours() * 60 + now.getMinutes();
  const [low, high] = range(items);
  const showTime = indices.some((i) => add(w, i) === today);
  const first = showTime ? Math.min(low, now.getHours()) : low;
  const last = showTime ? Math.max(high, now.getHours() + 1) : high;
  const [drag, set] = useState<Drag>();
  const dragged = useRef(false);
  const body = useRef<HTMLDivElement>(null);
  const hour = compact ? 66 : 72;
  const height = (last - first) * hour;
  const pos = (m: number) => (m / 60 - first) * hour;
  function begin(e: PointerEvent<HTMLButtonElement>, event: Event) {
    if (e.button !== 0) return;
    dragged.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    set({
      event,
      x: e.clientX,
      y: e.clientY,
      resize: (e.target as HTMLElement).closest(".handle") !== null,
    });
  }
  function slide(e: PointerEvent) {
    if (!drag || !body.current) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y,
      l = drag.event.l;
    if (Math.hypot(dx, dy) < 6 && !drag.preview) return;
    const offset = Math.round((dy / hour) * 4) * 15;
    const clamp = (n: number, min: number, max: number) =>
      Math.max(min, Math.min(max, n));
    const start = clamp(
      l.start + offset,
      first * 60,
      last * 60 - (l.end - l.start),
    );
    const d =
      indices[
        clamp(
          indices.indexOf(l.day) +
            Math.round((dx * indices.length) / body.current.clientWidth),
          0,
          indices.length - 1,
        )
      ];
    set({
      ...drag,
      preview: drag.resize
        ? {
            ...l,
            end: clamp(
              l.end + offset,
              Math.min(l.end, l.start + 15),
              last * 60,
            ),
          }
        : { ...l, day: d, start, end: start + l.end - l.start },
    });
  }
  const position = (l: Lesson) =>
    ({
      top: pos(l.start) + 1,
      height: Math.max(12, ((l.end - l.start) * hour) / 60 - 3),
      "--tone": colors[l.color],
    }) as CSSProperties;
  return (
    <div
      className={"calendar " + (indices.length === 1 ? "single" : "")}
      style={
        { "--cols": indices.length, "--hour": hour + "px" } as CSSProperties
      }
    >
      <div className="dates">
        <div />
        {indices.map((i) => {
          const s = add(w, i);
          return (
            <button
              key={i}
              aria-label={fmt(s)}
              className={s === today ? "today" : ""}
              onClick={() => choose(s)}
            >
              <span>{compact && indices.length > 1 ? short[i] : days[i]}</span>
              <b>{date(s).getDate()}</b>
            </button>
          );
        })}
      </div>
      <div className="body" style={{ height }}>
        <div className="hours">
          {seq(last - first).map((i) => (
            <small key={i} style={{ top: i * hour }}>
              {clock((first + i) * 60)}
            </small>
          ))}
        </div>
        <div className="columns" ref={body}>
          {indices.map((i) => {
            const s = add(w, i);
            return (
              <div
                key={i}
                className={"column " + (s === today ? "current" : "")}
              >
                {seq(last - first).map((h) => (
                  <button
                    key={h}
                    className="emptySlot"
                    aria-label={days[i] + " " + clock((h + first) * 60)}
                    onClick={(e) => {
                      const y = e.detail
                        ? e.clientY -
                          e.currentTarget.getBoundingClientRect().top
                        : 0;
                      create(i, 60 * (first + h) + (y >= hour / 2 ? 30 : 0));
                    }}
                  />
                ))}
                {lanes(items.filter((x) => x.l.day === i)).map(
                  ({ event, col, count }) => {
                    const mark = sessionMark(event, today);
                    const badge =
                      mark === "present"
                        ? ([Check, "present", "Katıldım"] as const)
                        : mark === "absent"
                          ? ([X, "absent", "Katılmadım"] as const)
                          : mark === "cancelled"
                            ? ([
                                Ban,
                                "cancelledMark",
                                "Ders iptal edildi",
                              ] as const)
                            : typeof mark === "number"
                              ? ([
                                  CircleDot,
                                  "partial",
                                  "Kısmen katıldım",
                                ] as const)
                              : undefined;
                    const Icon = badge?.[0];
                    const l = event.l,
                      small = l.end - l.start < 55 || count > 1;
                    return (
                      <button
                        key={event.id}
                        className={
                          "lesson " +
                          (l.cancelled ? "cancelled " : "") +
                          (small ? "short " : "") +
                          (drag?.preview && drag.event.id === event.id
                            ? "moving"
                            : "")
                        }
                        style={{
                          ...position(l),
                          left: "calc(" + (col * 100) / count + "% + 2px)",
                          width: "calc(" + 100 / count + "% - 4px)",
                        }}
                        title={[
                          l.name,
                          l.code,
                          l.type,
                          l.teacher,
                          l.room,
                          clock(l.start) + " – " + clock(l.end),
                          l.notes,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        onPointerDown={(e) => begin(e, event)}
                        onPointerMove={slide}
                        onPointerCancel={() => set(undefined)}
                        onPointerUp={() => {
                          const l = drag?.preview;
                          set(undefined);
                          dragged.current = !!l;
                          if (l) {
                            if (
                              l.start !== event.l.start ||
                              l.end !== event.l.end ||
                              l.day !== i
                            )
                              move(event, l);
                          }
                        }}
                        onClick={(e) => {
                          // A touch click follows pointerup. Opening earlier can activate
                          // a menu item under the finger with the same tap.
                          if (!dragged.current || e.detail === 0) open(event);
                        }}
                      >
                        {badge && Icon && (
                          <Icon
                            role="img"
                            aria-label={badge[2]}
                            className={"badge " + badge[1]}
                          />
                        )}
                        <b>
                          {l.cancelled
                            ? "İptal · "
                            : l.makeup
                              ? "Telafi · "
                              : ""}
                          {compact && indices.length > 1 && l.code
                            ? l.code
                            : l.name}
                        </b>
                        <span>
                          {clock(l.start)}
                          <span className="end"> – {clock(l.end)}</span>
                        </span>
                        {l.room && (
                          <span className="room">
                            <MapPin />
                            {l.room}
                          </span>
                        )}
                        {!small && l.type === "Uygulamalı" && (
                          <span>Uygulama</span>
                        )}
                        <i className="handle" aria-label="Süreyi değiştir" />
                      </button>
                    );
                  },
                )}
                {drag?.preview?.day === i && (
                  <div className="lesson ghost" style={position(drag.preview)}>
                    {clock(drag.preview.start)} – {clock(drag.preview.end)}
                  </div>
                )}
                {s === today && time >= first * 60 && time < last * 60 && (
                  <div className="now" style={{ top: pos(time) }}>
                    <span>{clock(time)}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

import { add, fmt, days } from "./model";
import { range, colors, lanes, clock, type Event } from "./schedule";
export function renderWeek(
  items: Event[],
  w: string,
  count: number,
  title: string,
) {
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d")!;
  const [first, last] = range(items),
    left = 76,
    width = 210,
    top = 106,
    hour = 84;
  const widthAll = left + count * width + 16,
    height = top + (last - first) * hour + 20;
  canvas.width = widthAll * 2;
  canvas.height = height * 2;
  ctx.scale(2, 2);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, widthAll, height);
  const text = (
    str: string,
    x: number,
    y: number,
    size = 14,
    bold = false,
    color = "#212038",
    max = width - 18,
  ) => {
    ctx.fillStyle = color;
    ctx.font = (bold ? "600 " : "") + size + 'px "Inter Variable",sans-serif';
    ctx.fillText(str, x, y, max);
  };
  text(title, 16, 35, 21, true, "#252239", widthAll - 350);
  text("Yoklamatik", widthAll - 130, 35, 17, true, "#6442c9");
  for (let j = 0; j <= last - first; j++) {
    const y = top + j * hour;
    text(clock((j + first) * 60), 14, y + 4, 13);
    ctx.fillStyle = "#e5e5ec";
    ctx.fillRect(left, y, count * width, 1);
  }
  for (let i = 0; i < count; i++) {
    const x = left + i * width;
    text(days[i], x + 8, 70, 15, true);
    text(
      fmt(add(w, i), { day: "numeric", month: "long", year: "numeric" }),
      x + 8,
      90,
      13,
    );
    ctx.fillStyle = "#e5e5ec";
    ctx.fillRect(x, top, 1, height - top - 20);
    for (const {
      event: { l },
      col,
      count: n,
    } of lanes(items.filter((x) => x.l.day === i))) {
      const color = l.cancelled ? "#777777" : colors[l.color];
      const y = top + (l.start / 60 - first) * hour + 1,
        box = width / n - 5,
        a = x + (col * width) / n + 3,
        h = Math.max(6, ((l.end - l.start) / 60) * hour - 2);
      ctx.save();
      ctx.beginPath();
      ctx.rect(a, y, box, h);
      ctx.clip();
      ctx.fillStyle = color + "20";
      ctx.fillRect(a, y, box, h);
      ctx.fillStyle = color;
      ctx.fillRect(a, y, 3, h);
      const lines = [
        (l.cancelled ? "İptal · " : l.makeup ? "Telafi · " : "") + l.name,
        clock(l.start) + " – " + clock(l.end) + "  " + l.room,
        [l.code, l.teacher].filter(Boolean).join(" · "),
        l.type,
      ];
      lines.forEach((line, k) =>
        text(
          line,
          a + 8,
          y + Math.min(19, h * 0.8) + k * 19,
          k ? 13 : Math.min(15, h * 0.7),
          !k,
          "#212038",
          Math.max(1, box - 14),
        ),
      );
      ctx.restore();
    }
  }
  return canvas.toDataURL("image/png");
}
export function download(href: string, name: string) {
  const a = document.createElement("a");
  a.download = name;
  a.href = href;
  a.click();
}

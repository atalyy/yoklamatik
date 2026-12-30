import { useState } from "react";
import {
  Trash2,
  Check,
  CodeXml,
  Calculator,
  Atom,
  Languages,
  Network,
  BookOpen,
} from "lucide-react";
import {
  type Course,
  type Session,
  days,
  part,
  day,
  statuses,
  fmt,
  compute,
  add,
} from "./model";
export const icons = [CodeXml, Calculator, Atom, Languages, Network, BookOpen];
export function Badge({ c }: { c: Course }) {
  const Icon = icons[c.color];
  return (
    <span className={"badge tone" + c.color}>
      <Icon />
    </span>
  );
}
export function Editor({
  initial,
  save,
  remove,
}: {
  initial: Course;
  save: (c: Course) => void;
  remove?: () => void;
}) {
  const [c, set] = useState(() => structuredClone(initial));
  const refresh = () => set({ ...c });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (
          !c.name.trim() ||
          c.start > c.end ||
          add(c.start, 730) < c.end ||
          c.parts.some(
            (p) => add(c.start, (p.day - day(c.start) + 7) % 7) > c.end,
          )
        )
          return alert(
            "Dönem en fazla 730 gün olmalı ve her ders gününü içermeli.",
          );
        const next = structuredClone(c);
        next.name = c.name.trim();
        let lost = 0;
        next.parts.forEach((p, i) => {
          const prev = initial.parts[i];
          if (
            prev &&
            p.hours !== prev.hours &&
            Object.keys(prev.marks).length
          ) {
            alert(
              "Kayıtlı derslerin süresini değiştirmek için önce yoklamaları temizleyin.",
            );
            lost = -1;
            return;
          }
          for (const s in p.marks)
            if (day(s) !== p.day || s < c.start || s > c.end) {
              delete p.marks[s];
              if (lost >= 0) lost++;
            }
        });
        if (
          lost < 0 ||
          (lost &&
            !confirm(
              lost +
                " yoklama yeni programın dışında kalacak ve silinecek. Devam edilsin mi?",
            ))
        )
          return;
        save(next);
      }}
    >
      <label>
        Ders adı
        <input
          required
          maxLength={100}
          placeholder="Örn. Veri Yapıları"
          value={c.name}
          onChange={(e) => set({ ...c, name: e.target.value })}
        />
      </label>
      <label>
        Öğretim görevlisi
        <input
          maxLength={100}
          placeholder="İsteğe bağlı"
          value={c.teacher}
          onChange={(e) => set({ ...c, teacher: e.target.value })}
        />
      </label>
      <div className="flex gap-2">
        {icons.map((I, i) => (
          <button
            type="button"
            aria-label={"Simge " + (i + 1)}
            key={i}
            className={"badge tone" + i + (c.color === i ? " selected" : "")}
            onClick={() => set({ ...c, color: i })}
          >
            <I />
          </button>
        ))}
      </div>
      <div className="fields">
        {(["start", "end"] as const).map((key, i) => (
          <label key={key}>
            {i ? "Dönem sonu" : "Dönem başı"}
            <input
              type="date"
              required
              min="1900-01-01"
              max="2200-12-31"
              value={c[key]}
              onChange={(e) => set({ ...c, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <label>
        Ders türü
        <select
          value={c.parts.length === 2 ? 2 : +c.practiceOnly}
          onChange={(e) => {
            const v = +e.target.value;
            if (
              c.parts[1] &&
              Object.keys(c.parts[1].marks).length &&
              !confirm("Uygulama yoklamaları silinsin mi?")
            )
              return;
            set({
              ...c,
              practiceOnly: v === 1,
              parts:
                v === 2
                  ? [
                      c.parts[0],
                      {
                        ...part(c.start || initial.start),
                        percent: 80,
                        time: "13:00",
                      },
                    ]
                  : [c.parts[0]],
            });
          }}
        >
          <option value={0}>Teorik</option>
          <option value={1}>Uygulamalı</option>
          <option value={2}>Teori ve uygulama</option>
        </select>
      </label>
      {c.parts.map((p, i) => (
        <fieldset key={i}>
          <b>{i || c.practiceOnly ? "Uygulama" : "Teori"}</b>
          <div className="fields">
            <label>
              Gün
              <select
                value={p.day}
                onChange={(e) => {
                  p.day = +e.target.value;
                  refresh();
                }}
              >
                {days.map((d, j) => (
                  <option value={j} key={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Başlangıç
              <input
                required
                type="time"
                value={p.time}
                onChange={(e) => {
                  p.time = e.target.value;
                  refresh();
                }}
              />
            </label>
            {(["hours", "percent", "manual"] as const).map((k, j) => (
              <label key={k}>
                {["Haftalık saat", "Devam (%)", "Manuel hak (saat)"][j]}
                <input
                  type="number"
                  min={j ? 0 : 1}
                  max={[24, 100, 10000][j]}
                  required={j !== 2}
                  placeholder="Otomatik"
                  value={p[k] ?? ""}
                  onChange={(e) => {
                    if (k === "manual" && !e.target.value) p.manual = null;
                    else p[k] = +e.target.value;
                    refresh();
                  }}
                />
              </label>
            ))}
            <small className="self-end pb-3">
              Manuel hak yüzdeye göre önceliklidir.
            </small>
          </div>
        </fieldset>
      ))}
      <div className="flex gap-3">
        {remove && (
          <button className="danger" type="button" onClick={remove}>
            <Trash2 /> Sil
          </button>
        )}
        <button className="primary grow">Kaydet</button>
      </div>
    </form>
  );
}
export function Mark({
  event: x,
  save,
}: {
  event: Session;
  save: (h?: number) => void;
}) {
  const [status, choose] = useState(x.status),
    [n, set] = useState(x.status === 3 ? x.missed : 1);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save([undefined, 0, x.p.hours, n, -1][status]);
      }}
    >
      <p>
        {fmt(x.s)} · {x.p.time} · {x.kind} · {x.p.hours} saat
      </p>
      {[1, 2, 3, 4, 0].map((i) => (
        <button
          type="button"
          key={i}
          disabled={i === 3 && x.p.hours === 1}
          className={"choice " + (i === status ? "active" : "")}
          onClick={() => choose(i)}
        >
          {statuses[i]}
          {status === i && <Check />}
        </button>
      ))}
      {status === 3 && (
        <label>
          Katılmadığın saat
          <input
            type="number"
            required
            min={1}
            max={x.p.hours - 1}
            value={n}
            onChange={(e) => set(+e.target.value)}
          />
        </label>
      )}
      <button className="primary">Kaydet</button>
    </form>
  );
}

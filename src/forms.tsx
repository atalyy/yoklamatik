import { useRef, useState, useEffect, type ReactNode } from "react";
import { X, Check, Trash2, Copy } from "lucide-react";
import { days, fmt, add } from "./model";
import {
  colors,
  clock,
  minutes,
  type Lesson,
  type Slot,
  type Period,
} from "./schedule";
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <button aria-label="Kapat" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export type Draft = { lesson: Lesson; slot?: Slot; single: boolean };
export function Editor({
  draft,
  w,
  close,
  commit,
  duplicate,
}: {
  draft: Draft;
  w: string;
  close: () => void;
  commit: (l: Lesson | null, single: boolean, extra?: number[]) => void;
  duplicate: (l: Lesson, makeup: boolean) => void;
}) {
  const { slot } = draft;
  const [l, set] = useState(draft.lesson),
    [single, scope] = useState(draft.single),
    [extra, more] = useState<number[]>([]);
  const update = (patch: Partial<Lesson>) => set({ ...l, ...patch });
  const field = (k: "name" | "room" | "teacher" | "code", title: string) => (
    <label>
      {title}
      <input
        required={k === "name"}
        maxLength={120}
        value={l[k]}
        onChange={(e) => update({ [k]: e.target.value })}
      />
    </label>
  );
  return (
    <Modal
      title={slot ? "Dersi düzenle" : l.makeup ? "Telafi dersi" : "Ders ekle"}
      close={close}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!l.name.trim()) return alert("Ders adını gir.");
          if (!(l.end > l.start))
            return alert("Bitiş başlangıçtan sonra olmalı.");
          commit(
            { ...l, cancelled: single && l.cancelled, name: l.name.trim() },
            single,
            extra,
          );
        }}
      >
        <div className="pair wide">
          {field("name", "Ders adı")}
          {field("code", "Ders kodu")}
        </div>
        <div className="pair">
          {field("teacher", "Öğretim görevlisi")}
          {field("room", "Derslik / Amfi")}
        </div>
        <div className="pair">
          <label>
            Gün
            <select
              value={l.day}
              onChange={(e) => {
                update({ day: +e.target.value });
                more(extra.filter((d) => d !== +e.target.value));
              }}
            >
              {days.map((d, i) => (
                <option key={d} value={i}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label>
            Ders türü
            <select
              value={l.type}
              onChange={(e) =>
                update({ type: e.target.value as Lesson["type"] })
              }
            >
              <option>Teorik</option>
              <option>Uygulamalı</option>
            </select>
          </label>
        </div>
        <div className="pair">
          {(["start", "end"] as const).map((k) => (
            <label key={k}>
              {k === "start" ? "Başlangıç" : "Bitiş"}
              <input
                required
                type="time"
                value={Number.isFinite(l[k]) ? clock(l[k] % 1440) : ""}
                onChange={(e) => {
                  const m = e.target.value ? minutes(e.target.value) : NaN;
                  update({ [k]: k === "end" && m === 0 ? 1440 : m });
                }}
              />
            </label>
          ))}
        </div>
        {l.end === 1440 && <small>Gece yarısında biter.</small>}
        {!l.makeup && !slot?.once ? (
          <label>
            Tekrar
            <select
              value={single ? "once" : "weekly"}
              onChange={(e) => scope(e.target.value === "once")}
            >
              <option value="weekly">
                {slot ? "Tüm haftalar" : "Her hafta"}
              </option>
              <option value="once">
                Sadece bu hafta · {fmt(add(w, l.day))}
              </option>
            </select>
          </label>
        ) : (
          <small>
            Tek sefer ·{" "}
            {fmt(add(w, l.day), {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </small>
        )}
        {!slot && !l.makeup && (
          <details>
            <summary>
              Başka günlere de ekle
              {extra.length ? " (" + extra.length + ")" : ""}
            </summary>
            <div className="swatches">
              {days.map((d, i) => (
                <button
                  type="button"
                  key={i}
                  disabled={i === l.day}
                  aria-pressed={i === l.day || extra.includes(i)}
                  onClick={() =>
                    more(
                      extra.includes(i)
                        ? extra.filter((x) => x !== i)
                        : [...extra, i],
                    )
                  }
                >
                  {["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"][i]}
                </button>
              ))}
            </div>
          </details>
        )}
        <div className="swatches" aria-label="Ders rengi">
          {colors.map((c, i) => (
            <button
              type="button"
              key={c}
              style={{ background: c }}
              aria-label={"Renk " + (i + 1)}
              aria-pressed={l.color === i}
              onClick={() => update({ color: i })}
            >
              {l.color === i && <Check />}
            </button>
          ))}
        </div>
        <label>
          Notlar
          <textarea
            maxLength={2000}
            rows={2}
            value={l.notes}
            onChange={(e) => update({ notes: e.target.value })}
          />
        </label>
        {slot && (
          <div className="actions">
            <button
              type="button"
              onClick={() =>
                commit(
                  { ...draft.lesson, cancelled: !draft.lesson.cancelled },
                  true,
                )
              }
            >
              {draft.lesson.cancelled ? "İptali kaldır" : "Bu dersi iptal et"}
            </button>
            <button type="button" onClick={() => duplicate(l, true)}>
              Telafi ekle
            </button>
            <button type="button" onClick={() => duplicate(l, false)}>
              <Copy />
              Kopyala
            </button>
          </div>
        )}
        <footer>
          {slot && (
            <button
              className="danger"
              type="button"
              onClick={() => {
                if (
                  confirm(
                    single || slot.once
                      ? "Bu haftaki ders silinsin mi?"
                      : "Tüm haftalardaki ders ve özel değişiklikleri silinsin mi?",
                  )
                )
                  commit(null, single);
              }}
            >
              <Trash2 />
              Sil
            </button>
          )}
          <button type="button" onClick={close}>
            Vazgeç
          </button>
          <button className="primary">Kaydet</button>
        </footer>
      </form>
    </Modal>
  );
}
export function PeriodForm({
  initial,
  close,
  save,
}: {
  initial?: Period;
  close: () => void;
  save: (t: Period) => void;
}) {
  const [t, set] = useState<Period>(initial ?? { name: "", slots: [] });
  return (
    <Modal title={initial ? "Dönemi düzenle" : "Yeni dönem"} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!t.name.trim() || (t.from && t.until && t.from > t.until))
            return alert("Dönem adını ve tarihleri kontrol et.");
          save({ ...t, name: t.name.trim() });
        }}
      >
        <label>
          Dönem adı
          <input
            required
            maxLength={120}
            value={t.name}
            onChange={(e) => set({ ...t, name: e.target.value })}
          />
        </label>
        <div className="pair">
          {(["from", "until"] as const).map((k) => (
            <label key={k}>
              {k === "from" ? "Başlangıç" : "Bitiş"}
              <input
                type="date"
                min="1900-01-01"
                max="2200-12-31"
                value={t[k] || ""}
                onChange={(e) =>
                  set({ ...t, [k]: e.target.value || undefined })
                }
              />
            </label>
          ))}
        </div>
        <p>Tarihler isteğe bağlı. Tarih aralığı dışındaki dersler gizlenir.</p>
        <button className="primary">Kaydet</button>
      </form>
    </Modal>
  );
}

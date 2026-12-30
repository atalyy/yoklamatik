import { useState, useMemo } from "react";
import { Check, X, Ban, RotateCcw, Pencil } from "lucide-react";
import { attendance, fmt } from "./model";
import { clock, colors, type Period, type Event } from "./schedule";
import { Modal } from "./forms";
import { identity, report, record, sessionMark } from "./tracking";
import "./attendance.css";

const num = (n: number) =>
  n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const hours = (m: number) => num(m / 60) + " sa";
const dateLabel = (d: string) =>
  fmt(d, { day: "numeric", month: "short", year: "numeric" });
type Course = ReturnType<typeof report>["courses"][number];
type Props = { term: Period; today: string; change: (t: Period) => boolean };
export function AttendanceMenu({
  event: e,
  term,
  today,
  change,
  close,
  edit,
}: Props & { event: Event; close: () => void; edit: () => void }) {
  const mark = sessionMark(e, today);
  const future = e.date > today;
  function choose(action: Parameters<typeof record>[2]) {
    if (change(record(term, e, action))) close();
  }
  return (
    <Modal title={e.l.name} close={close}>
      <p>
        {dateLabel(e.date)} · {clock(e.l.start)} – {clock(e.l.end)}
      </p>
      {future && <small>Katılımı ders günü işaretleyebilirsin.</small>}
      <div className="menu attendanceMenu">
        <button
          disabled={future}
          aria-pressed={mark === "present"}
          onClick={() => choose("present")}
        >
          <Check className="badge present" />
          Katıldım
        </button>
        <button
          disabled={future}
          aria-pressed={mark === "absent"}
          onClick={() => choose("absent")}
        >
          <X className="badge absent" />
          Katılmadım
        </button>
        <button aria-pressed={e.l.cancelled} onClick={() => choose("cancel")}>
          <Ban className="badge cancelledMark" />
          {e.l.cancelled ? "İptali kaldır" : "Ders iptal edildi"}
        </button>
        <button onClick={() => choose("clear")}>
          <RotateCcw />
          Yoklamayı sıfırla
        </button>
        <button onClick={edit}>
          <Pencil />
          Dersi düzenle
        </button>
      </div>
    </Modal>
  );
}

function Card({ course: c, term, today, change }: Props & { course: Course }) {
  const [selected, select] = useState("");
  const e =
    c.sessions.find((s) => s.id === selected) ??
    c.sessions.filter((s) => s.date <= today).at(-1) ??
    c.sessions[0];
  const mark = e && sessionMark(e, today);
  const future = e?.date > today;
  const cancelled = mark === "cancelled";
  const status = cancelled
    ? "Ders iptal edildi"
    : future
      ? "Henüz gerçekleşmedi"
      : mark === undefined
        ? "İşaretlenmedi"
        : mark === "present"
          ? "Katıldım"
          : mark === "absent"
            ? "Katılmadım"
            : hours(mark) + " devamsızlık";
  const left = c.limit - c.missed;
  function setPercent(percent: number) {
    return change({
      ...term,
      slots: term.slots.map((s) =>
        identity(s.base) === c.id ? { ...s, percent, manual: null } : s,
      ),
    });
  }
  return (
    <article className="rollCard">
      <header>
        <i style={{ background: colors[c.lesson.color] }} />
        <div>
          <h2>{c.lesson.name}</h2>
          <small>
            {[c.lesson.code, c.lesson.type].filter(Boolean).join(" · ")}
          </small>
        </div>
        <label>
          Devam zorunluluğu
          <select
            value={c.percent}
            onChange={(ev) => setPercent(+ev.target.value)}
          >
            {Array.from({ length: 101 }, (_, i) => (
              <option key={i} value={i}>
                %{i}
              </option>
            ))}
          </select>
        </label>
      </header>
      {c.manual != null && (
        <button onClick={() => setPercent(c.percent)}>
          Manuel hak {hours(c.limit)} · %{c.percent} uygula
        </button>
      )}
      <dl>
        {[
          ["Planlanan", c.total],
          ["Katıldığın", c.logged - c.missed],
          ["Devamsızlık", c.missed],
          ["Kalan hak", Math.max(0, left)],
        ].map(([title, value]) => (
          <div key={title}>
            <dt>{title}</dt>
            <dd>{hours(Number(value))}</dd>
          </div>
        ))}
      </dl>
      <div className="rollLine">
        <span>Devamsızlık oranı</span>
        <b>%{num(c.absence)}</b>
      </div>
      <div className="rollLine">
        <span>Hak kullanımı · {hours(c.limit)} hak</span>
        <b>
          {Number.isFinite(c.usage) ? "%" + num(c.usage) : "Hak yok · aşıldı"}
        </b>
      </div>
      <div className="rollTrack">
        <div
          style={{
            width: Math.min(100, c.usage) + "%",
            background: ["#18a372", "#e6b51b", "#ed862b", "#dc424b"][c.level],
          }}
        />
      </div>
      {c.level >= 2 && (
        <strong>
          {left < 0
            ? hours(-left) + " sınır aşımı"
            : left === 0
              ? "Hak tükendi"
              : "Riskli ders"}
        </strong>
      )}
      {e ? (
        <>
          <label>
            Oturum
            <select value={e.id} onChange={(ev) => select(ev.target.value)}>
              {c.sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {dateLabel(s.date)} · {clock(s.l.start)}–{clock(s.l.end)}
                  {s.l.cancelled ? " · İptal" : s.l.makeup ? " · Telafi" : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="rollLine">
            <small>
              {e.l.name !== c.lesson.name && e.l.name + " · "}
              {status}
            </small>
            {!cancelled && mark !== undefined && (
              <button onClick={() => change(record(term, e, "clear"))}>
                <RotateCcw />
                Temizle
              </button>
            )}
          </div>
          <div className="rollButtons">
            <button
              disabled={future || cancelled}
              aria-pressed={!cancelled && mark === "present"}
              onClick={() => change(record(term, e, "present"))}
            >
              <Check />
              Derse katıldım
            </button>
            <button
              disabled={future || cancelled}
              aria-pressed={!cancelled && mark === "absent"}
              onClick={() => change(record(term, e, "absent"))}
            >
              <X />
              Katılmadım
            </button>
            <button
              aria-pressed={cancelled}
              onClick={() => change(record(term, e, "cancel"))}
            >
              <Ban />
              {cancelled ? "İptali kaldır" : "Ders iptal"}
            </button>
          </div>
        </>
      ) : (
        <p>Bu dönemde oturum yok.</p>
      )}
    </article>
  );
}
export function Attendance({
  dates,
  program,
  ...props
}: Props & { dates: () => void; program: () => void }) {
  const { term, today } = props;
  const data = useMemo(() => report(term, today), [term, today]);
  return (
    <div className="page roll">
      <header>
        <h1>Yoklama</h1>
        <button className="todayButton" onClick={dates}>
          Dönemi düzenle
        </button>
      </header>
      <p>
        {term.name} · {dateLabel(data.from)} – {dateLabel(data.until)}
        {(!term.from || !term.until) && " · Tahmini aralık"}
      </p>
      <dl className="rollStats">
        {[
          ["Genel devam oranı", attendance(data.logged, data.missed)],
          ["Toplam devamsızlık", hours(data.missed)],
          ["Riskli ders sayısı", data.risk],
          ["Toplam ders sayısı", data.courses.length],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {data.courses.length ? (
        <>
          <p>
            Genel devam yalnızca işaretli oturumlara göre hesaplanır.
            Devamsızlık oranı planlanan süreye, hak kullanımı izin verilen
            süreye göredir. %80 ve üzeri kullanım risklidir.
          </p>
          <div className="rollGrid">
            {data.courses.map((c) => (
              <Card key={c.id} course={c} {...props} />
            ))}
          </div>
        </>
      ) : (
        <>
          <p>Programa eklediğin dersler burada görünür.</p>
          <button className="primary" onClick={program}>
            Ders Programı’na git
          </button>
        </>
      )}
    </div>
  );
}

/// <reference types="vite/client" />
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  ClipboardCheck,
  CalendarDays,
  BookOpen,
  Settings,
  Moon,
  Sun,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Plus,
  Download,
  Printer,
  Upload,
  Check,
  X,
  Pencil,
  MoreHorizontal,
} from "lucide-react";
import { iso, day, days, week, fmt, add } from "./model";
import {
  initial,
  restore,
  key,
  schedule,
  events,
  resolve,
  conflict,
  revise,
  blank,
  clock,
  colors,
  type State,
  type Event,
  type Period,
  type Lesson,
  type Slot,
} from "./schedule";
import { Editor, Modal, PeriodForm, type Draft } from "./forms";
import { Calendar, Mini, seq } from "./Calendar";
import { renderWeek, download } from "./export";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { Attendance, AttendanceMenu } from "./Attendance";
import { prepare } from "./tracking";
const pages = ["Ders Programı", "Yoklama", "Derslerim", "Ayarlar"];
function read() {
  const raw =
    localStorage.getItem(key) ?? localStorage.getItem("yoklamatik-v1");
  const state = raw ? restore(JSON.parse(raw)) : initial();
  if (
    prepare(state, localStorage.getItem("yoklamatik-v1")) ||
    !localStorage.getItem(key)
  )
    localStorage.setItem(key, JSON.stringify(state));
  return state;
}
function landing(t: Period) {
  const today = iso();
  return t.from && today < t.from
    ? t.from
    : t.until && today > t.until
      ? t.until
      : today;
}
const dateText = (s: string) =>
  fmt(s, { day: "numeric", month: "short", year: "numeric" });
function App({ seed }: { seed: State }) {
  const [state, set] = useState(seed),
    [now, tick] = useState(new Date()),
    [page, go] = useState(0),
    [focus, select] = useState(() => landing(seed.terms[seed.active])),
    [daily, mode] = useState(false),
    [selectedEvent, open] = useState<Event>(),
    [draft, edit] = useState<Draft>(),
    [drag, ask] = useState<Draft>(),
    [modal, show] = useState(""),
    [compact, resize] = useState(innerWidth <= 760),
    [print, setPrint] = useState("");
  const term = state.terms[state.active],
    today = iso(now),
    w = week(focus),
    items = events(term, w);
  const count = state.weekends ? 7 : 5;
  const indices = daily ? [day(focus)] : seq(count);
  const last = add(w, count - 1),
    month = (s: string) => fmt(s, { month: "long" }),
    year = (s: string) => s.slice(0, 4);
  const heading = daily
    ? dateText(focus)
    : month(w) +
      (year(w) !== year(last) ? " " + year(w) : "") +
      (month(w) === month(last) ? "" : " – " + month(last)) +
      " " +
      year(last);
  useEffect(() => {
    const timer = setInterval(() => tick(new Date()), 15000);
    const change = () => resize(innerWidth <= 760);
    const sync = (e: StorageEvent) => {
      if (e.key === key) location.reload();
    };
    const end = () => setPrint("");
    window.addEventListener("storage", sync);
    window.addEventListener("resize", change);
    window.addEventListener("afterprint", end);
    return () => {
      clearInterval(timer);
      window.removeEventListener("resize", change);
      window.removeEventListener("storage", sync);
      window.removeEventListener("afterprint", end);
    };
  }, []);
  useEffect(() => {
    if (print) {
      const img = document.querySelector<HTMLImageElement>("#paper");
      img
        ?.decode()
        .then(() => window.print())
        .catch(() => setPrint(""));
    }
  }, [print]);
  function update(patch: Partial<State>) {
    try {
      const d = schedule.parse({ ...state, ...patch });
      prepare(d, null, w);
      localStorage.setItem(key, JSON.stringify(d));
      set(d);
      return true;
    } catch {
      alert(
        "Kayıt yapılamadı. Alanları ve tarayıcı depolama iznini kontrol et.",
      );
      return false;
    }
  }
  function change(t: Period, patch: Partial<State> = {}) {
    return update({
      terms: state.terms.map((a, i) => (i === state.active ? t : a)),
      ...patch,
    });
  }
  function navigate(i: number) {
    go(i);
    window.scrollTo(0, 0);
  }
  function jump(s: string) {
    select(s);
    navigate(0);
    if (day(s) >= 5 && !state.weekends) mode(true);
  }
  function step(direction: number) {
    let s = add(focus, direction * (daily ? 1 : 7));
    if (daily && !state.weekends) while (day(s) >= 5) s = add(s, direction);
    select(s);
  }
  function create(
    d = daily || day(focus) < count ? day(focus) : 0,
    m = 540,
    makeup = false,
  ) {
    edit({
      lesson: { ...blank(d, m, term.slots.length % colors.length), makeup },
      single: makeup,
    });
  }
  function editLesson(e: Event) {
    open(undefined);
    edit({
      slot: e.slot,
      lesson: e.l,
      single: !!e.slot.once || Object.hasOwn(e.slot.exceptions, w),
    });
  }
  function commit(
    draft: Draft,
    l: Lesson | null,
    single: boolean,
    extra: number[] = [],
  ) {
    const { slot } = draft;
    const slots = term.slots.filter((s) => s !== slot);
    const changed: Slot[] = [];
    if (slot) {
      const revision = revise(slot, w, l, single);
      if (revision) changed.push(revision);
    } else if (l)
      for (const d of [l.day, ...extra])
        changed.push({
          id: crypto.randomUUID(),
          base: { ...l, day: d },
          once: single ? w : undefined,
          exceptions: {},
        });
    for (const s of changed) {
      if (l && !resolve(s, w, term)) {
        alert("Bu gün dönem veya ders tarihleri dışında. Farklı bir gün seç.");
        return;
      }
      const other =
        l && !l.cancelled && conflict({ ...term, slots }, s, w, single);
      if (
        other &&
        !confirm(
          other.l.name +
            " ile çakışıyor (" +
            dateText(other.date) +
            " " +
            clock(other.l.start) +
            "). Yine de kaydedilsin mi?",
        )
      )
        return;
      slots.push(s);
    }
    if (
      change(
        { ...term, slots },
        {
          intro: false,
          weekends:
            state.weekends || (!!l && [l.day, ...extra].some((d) => d > 4)),
        },
      )
    ) {
      edit(undefined);
      ask(undefined);
      if (l) select(add(w, l.day));
    }
  }
  function savePeriod(t: Period) {
    if (
      modal === "new"
        ? update({ terms: [t, ...state.terms], active: 0 })
        : change(t)
    ) {
      show("");
      jump(landing(t));
    }
  }
  function exportWeek(asPrint: boolean) {
    const img = renderWeek(
      items,
      w,
      count,
      term.name + "   /   " + dateText(w) + " – " + dateText(last),
    );
    if (asPrint) setPrint(img);
    else download(img, "Yoklamatik-" + w + ".png");
    show("");
  }
  const theme = (
    <button
      aria-label="Tema değiştir"
      onClick={() => update({ dark: !state.dark })}
    >
      {state.dark ? <Sun /> : <Moon />}
      <span>{state.dark ? "Açık" : "Koyu"} tema</span>
    </button>
  );
  const brand = (
    <div className="brand">
      <img src="./logo.svg" alt="" />
      Yoklamatik
    </div>
  );
  const switcher = (
    <button className="term" onClick={() => show("terms")}>
      <span>{term.name}</span>
      <ChevronsUpDown />
    </button>
  );
  const exports = (
    <>
      <button onClick={() => exportWeek(false)}>
        <Download />
        PNG indir
      </button>
      <button onClick={() => exportWeek(true)}>
        <Printer />
        Yazdır
      </button>
    </>
  );
  const weekends = (
    <label className="toggle">
      Hafta sonunu göster
      <input
        type="checkbox"
        checked={state.weekends}
        onChange={() => {
          if (state.weekends && day(focus) > 4) select(w);
          update({ weekends: !state.weekends });
        }}
      />
    </label>
  );
  const addButton = (
    <button className="primary" onClick={() => create()}>
      <Plus />
      Ders ekle
    </button>
  );
  const list = term.slots
    .map((slot) => {
      const current = resolve(slot, w, term);
      const l = current?.l ?? slot.base;
      const target =
        slot.once ??
        (slot.from && add(w, l.day) < slot.from
          ? week(slot.from)
          : slot.until && add(w, l.day) > slot.until
            ? week(slot.until)
            : w);
      return { slot, l, target, current };
    })
    .sort((a, b) => a.l.day - b.l.day || a.l.start - b.l.start);
  return (
    <div className={"app" + (state.dark ? " dark" : "")}>
      <aside>
        {brand}
        {switcher}
        <nav>
          {[CalendarDays, ClipboardCheck, BookOpen, Settings].map((Icon, i) => (
            <button
              key={i}
              className={page === i ? "active" : ""}
              onClick={() => navigate(i)}
            >
              <Icon />
              {pages[i]}
            </button>
          ))}
        </nav>
        <Mini focus={focus} today={today} pick={jump} />
        <div className="bottom">{theme}</div>
      </aside>
      <main>
        <div className="mobile">
          {brand}
          {switcher}
          <button aria-label="Seçenekler" onClick={() => show("options")}>
            <MoreHorizontal />
          </button>
        </div>
        {page === 0 ? (
          <>
            <header className="toolbar">
              <div className="dateNav">
                <button className="todayButton" onClick={() => jump(today)}>
                  Bugün
                </button>
                <button
                  aria-label={daily ? "Önceki gün" : "Önceki hafta"}
                  onClick={() => step(-1)}
                >
                  <ChevronLeft />
                </button>
                <button
                  aria-label={daily ? "Sonraki gün" : "Sonraki hafta"}
                  onClick={() => step(1)}
                >
                  <ChevronRight />
                </button>
                <h1>{heading}</h1>
              </div>
              <div className="tools">
                <div className="tabs">
                  {["Gün", "Hafta"].map((n, i) => (
                    <button
                      className={daily === (i === 0) ? "selected" : ""}
                      key={n}
                      onClick={() => {
                        mode(i === 0);
                        if (i === 1 && day(focus) > 4 && !state.weekends)
                          update({ weekends: true });
                      }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <button
                  className="desktop"
                  aria-label="Seçenekler"
                  onClick={() => show("options")}
                >
                  <MoreHorizontal />
                </button>
                {addButton}
              </div>
            </header>
            {state.intro && (
              <div className="tip">
                <span>
                  Boş bir saate dokunarak ders ekle. Dersi taşımak için kutuyu,
                  süresini değiştirmek için alt kenarını sürükle.
                </span>
                <button
                  aria-label="İpucunu kapat"
                  onClick={() => update({ intro: false })}
                >
                  <X />
                </button>
              </div>
            )}
            <Calendar
              items={items}
              now={now}
              focus={focus}
              indices={indices}
              compact={compact}
              open={open}
              create={create}
              choose={(s) => {
                select(s);
                mode(true);
              }}
              move={(e, l) => {
                const d = { slot: e.slot, lesson: l, single: true };
                if (e.slot.once) commit(d, l, true);
                else ask(d);
              }}
            />
          </>
        ) : page === 1 ? (
          <Attendance
            term={term}
            today={today}
            change={change}
            dates={() => show("period")}
            program={() => navigate(0)}
          />
        ) : page === 2 ? (
          <div className="page">
            <header>
              <h1>Derslerim</h1>
              {addButton}
            </header>
            <p>
              {term.name} · {term.slots.length} ders kaydı
            </p>
            {!list.length && <p className="notice">Henüz ders eklemedin.</p>}
            {list.map(({ slot, l, target, current }) => (
              <button
                key={slot.id}
                className="course"
                onClick={() => {
                  select(add(target, l.day));
                  edit({
                    slot,
                    lesson: l,
                    single:
                      !!slot.once || Object.hasOwn(slot.exceptions, target),
                  });
                }}
              >
                <i style={{ background: colors[l.color] }} />
                <span>
                  <b>
                    {l.name} {l.code && " · " + l.code}
                  </b>
                  <small>
                    {[l.type, l.teacher, l.room].filter(Boolean).join(" · ")}
                  </small>
                  <small>
                    {slot.once
                      ? dateText(add(slot.once, l.day))
                      : slot.from && slot.until
                        ? dateText(slot.from) + " – " + dateText(slot.until)
                        : "Her hafta"}
                    {l.makeup
                      ? " · Telafi"
                      : current?.l.cancelled
                        ? " · İptal"
                        : !current
                          ? " · Bu hafta yok"
                          : ""}
                  </small>
                </span>
                <span>
                  {days[l.day]}
                  <small>
                    {clock(l.start)} – {clock(l.end)}
                  </small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
        ) : (
          <div className="page settings">
            <h1>Ayarlar</h1>
            <section>
              <h2>Program</h2>
              <button onClick={() => show("terms")}>
                Dönemler · {term.name}
                <ChevronRight />
              </button>
              {weekends}
              {theme}
              <button
                onClick={() => {
                  update({ intro: true });
                  navigate(0);
                }}
              >
                İpucunu göster
              </button>
            </section>
            <section>
              <h2>Haftalık program</h2>
              {exports}
              <p>Seçili hafta ve görünür günler kullanılır.</p>
            </section>
            <section>
              <h2>Yedekleme</h2>
              <button
                onClick={() =>
                  download(
                    "data:application/json;charset=utf-8," +
                      encodeURIComponent(JSON.stringify(state)),
                    "Yoklamatik-" + today + ".json",
                  )
                }
              >
                <Download />
                JSON indir
              </button>
              <button onClick={() => document.getElementById("file")?.click()}>
                <Upload />
                Yedeği geri yükle
              </button>
              <input
                type="file"
                hidden
                id="file"
                accept=".json"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  try {
                    const data = restore(JSON.parse(await f.text()));
                    if (
                      confirm(
                        "Mevcut programlar yedekteki dönemlerle değiştirilsin mi?",
                      ) &&
                      update(data)
                    ) {
                      select(landing(data.terms[data.active]));
                      navigate(0);
                      mode(false);
                    }
                  } catch {
                    alert("Geçersiz yedek.");
                  }
                }}
              />
              <p>
                Verilerin bu tarayıcıda saklanır. Site verilerini silmeden önce
                yedek al.
              </p>
            </section>
            <section>
              <h2>Ana ekrana ekle</h2>
              <p>
                iPhone’da Safari’nin paylaşım menüsünden “Ana Ekrana Ekle”,
                Android’de Chrome menüsünden “Uygulamayı yükle” seçeneğini
                kullan.
              </p>
            </section>
          </div>
        )}
      </main>

      {selectedEvent && (
        <AttendanceMenu
          event={selectedEvent}
          term={term}
          today={today}
          change={change}
          close={() => open(undefined)}
          edit={() => editLesson(selectedEvent)}
        />
      )}
      {draft && (
        <Editor
          key={draft.slot?.id || "new"}
          draft={draft}
          w={w}
          close={() => edit(undefined)}
          commit={(l, single, extra) => commit(draft, l, single, extra)}
          duplicate={(l, makeup) =>
            edit({ lesson: { ...l, cancelled: false, makeup }, single: makeup })
          }
        />
      )}
      {drag && (
        <Modal title="Programı güncelle" close={() => ask(undefined)}>
          <p>
            {drag.lesson.name} · {days[drag.lesson.day]}{" "}
            {clock(drag.lesson.start)} – {clock(drag.lesson.end)}
          </p>
          <div className="menu">
            <button onClick={() => commit(drag, drag.lesson, true)}>
              Sadece bu hafta
            </button>
            <button onClick={() => commit(drag, drag.lesson, false)}>
              Tüm haftalar
            </button>
          </div>
        </Modal>
      )}
      {modal === "options" && (
        <Modal title="Program seçenekleri" close={() => show("")}>
          <div className="menu">
            {weekends}
            <button
              onClick={() => {
                show("");
                create(undefined, 540, true);
              }}
            >
              <Plus />
              Telafi dersi ekle
            </button>
            {exports}
          </div>
        </Modal>
      )}
      {modal === "terms" && (
        <Modal title="Dönemler" close={() => show("")}>
          <div className="menu">
            {state.terms.map((t, i) => (
              <div className="period" key={i}>
                <button
                  onClick={() => {
                    update({ active: i });
                    show("");
                    mode(false);
                    jump(landing(t));
                  }}
                >
                  {i === state.active && <Check />}
                  {t.name}
                </button>
                {i === state.active && (
                  <button
                    aria-label="Dönemi düzenle"
                    onClick={() => show("period")}
                  >
                    <Pencil />
                  </button>
                )}
              </div>
            ))}
            <button className="primary" onClick={() => show("new")}>
              <Plus />
              Yeni dönem
            </button>
          </div>
        </Modal>
      )}
      {(modal === "new" || modal === "period") && (
        <PeriodForm
          initial={modal === "period" ? term : undefined}
          close={() => show("terms")}
          save={savePeriod}
        />
      )}
      {print && <img id="paper" src={print} alt="Haftalık ders programı" />}
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
try {
  root.render(<App seed={read()} />);
} catch {
  root.render(
    <main>
      Program açılamadı. Tarayıcının depolama iznini kontrol et. Mevcut kayıtlar
      korunuyor.
    </main>,
  );
}
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js");

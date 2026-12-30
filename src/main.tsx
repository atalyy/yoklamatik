/// <reference types="vite/client" />
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  Settings,
  Plus,
  Moon,
  Sun,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  Pencil,
  X,
  GraduationCap,
  Check,
  CalendarPlus,
  Download,
  Upload,
  Bell,
  Archive,
  ChevronDown,
} from "lucide-react";
import {
  type Data,
  type Session,
  type Course,
  add,
  week,
  date,
  iso,
  fmt,
  days,
  blank,
  compute,
  attendance,
  statuses,
  empty,
  example,
  fresh,
  schema,
} from "./model";
import { Badge, Editor, Mark } from "./forms";
import "@fontsource-variable/inter/index.css";

import "./style.css";
const key = "yoklamatik-v1";
const pages = ["Bugün", "Derslerim", "Takvim", "İstatistikler", "Ayarlar"];
const navigation = [
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  Settings,
];
const levels = ["Güvenli", "Yaklaşıyor", "Son haklar", "Sınır aşıldı"];
const warning = "Kişisel takip içindir. Resmî yoklama kaydı yerine geçmez.";
function download(file: string, data: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], {
      type: file.endsWith("csv")
        ? "text/csv;charset=utf-8"
        : "application/json",
    }),
  );
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function csv(events: Session[]) {
  download(
    "yoklamatik-" + iso() + ".csv",
    "\uFEFF" +
      [
        ["Tarih", "Ders", "Tür", "Saat", "Süre", "Durum", "Devamsızlık (saat)"],
        ...events.map((x) => [
          x.s,
          x.c.name,
          x.kind,
          x.p.time,
          x.p.hours,
          statuses[x.status],
          Math.max(0, x.missed),
        ]),
      ]
        .map((row) =>
          row
            .map(
              (v) =>
                '"' +
                String(v)
                  .replace(/^[=+@-]/, "'$&")
                  .replaceAll('"', '""') +
                '"',
            )
            .join(";"),
        )
        .join("\r\n"),
  );
}
let damaged = false;
function read() {
  try {
    const raw = localStorage.getItem(key);
    return raw ? schema.parse(JSON.parse(raw)) : fresh();
  } catch {
    damaged = true;
    return fresh();
  }
}
function Modal({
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
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <header className="row mb-5">
        <h2>{title}</h2>
        <button aria-label="Kapat" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
function App() {
  const [data, set] = useState(read),
    [page, go] = useState(0),
    [index, switchTerm] = useState(0),
    [today, tick] = useState(() => iso()),
    [focus, pick] = useState(today),
    [month, monthly] = useState(false),
    [edit, editor] = useState<Course>(),
    [event, mark] = useState<Session>(),
    [detail, view] = useState(""),
    [modal, open] = useState(""),
    [step, next] = useState(0),
    [missOnly, filter] = useState(false),
    [risk, onlyRisk] = useState(false);
  const term = data.terms[index],
    courses = term.courses;
  const rows = courses.flatMap((c) =>
    c.parts.map((p) => ({ ...compute(c, p, term.holidays), c, p })),
  );
  const events = rows
    .flatMap((r) => r.events)
    .sort((a, b) => (a.s + a.p.time).localeCompare(b.s + b.p.time));
  const history = events
    .filter((x) => x.status && !term.holidays[x.s])
    .reverse();
  const used = rows.reduce((a, r) => a + r.used, 0),
    logged = rows.reduce((a, r) => a + r.logged, 0);
  const selected = courses.find((c) => c.id === detail);
  const active = courses.filter((c) => c.start <= today && today <= c.end);
  const atRisk = new Set(
    rows.filter((r) => r.level && active.includes(r.c)).map((r) => r.c),
  );
  const shown =
    page === 0 || !month ? week(focus) : week(focus.slice(0, 8) + "01");
  function update(patch: Partial<Data>) {
    const d = { ...data, ...patch };
    try {
      if (damaged) throw Error();
      localStorage.setItem(key, JSON.stringify(schema.parse(d)));
      set(d);
      return true;
    } catch {
      alert(
        "Kayıt yapılamadı. Depolama alanını, izinleri ve verileri kontrol edin.",
      );
      return false;
    }
  }
  function change(patch: Partial<typeof term>) {
    return update({
      terms: data.terms.map((t, i) =>
        i === index ? { ...term, ...patch } : t,
      ),
    });
  }
  function save(c: Course) {
    if (
      change({
        courses: courses.some((k) => k.id === c.id)
          ? courses.map((k) => (k.id === c.id ? c : k))
          : [...courses, c],
      })
    )
      editor(undefined);
  }
  function navigate(n: number) {
    go(n);
    pick(iso());
    onlyRisk(false);
    view("");
    filter(false);
    window.scrollTo(0, 0);
  }
  function select(i: number) {
    switchTerm(i);
    navigate(0);
    open("");
  }
  function addCourse() {
    const c = blank(today);
    c.color = courses.length % 6;
    if (courses.length) {
      c.start = courses[0].start;
      c.end = courses[0].end;
      c.parts[0].day = courses[0].parts[0].day;
    }
    editor(c);
  }
  useEffect(() => {
    const id = setInterval(() => {
      const s = iso();
      if (s !== today) {
        tick(s);
        pick((f) => (f === today ? s : f));
      }
    }, 15000);
    const reload = (e: StorageEvent) => {
      if (e.key === key) location.reload();
    };
    window.addEventListener("storage", reload);
    return () => {
      clearInterval(id);
      window.removeEventListener("storage", reload);
    };
  }, [today]);
  useEffect(() => {
    if (
      !data.notify ||
      !("Notification" in window) ||
      Notification.permission !== "granted"
    )
      return;
    const current = data.terms[0];
    const upcoming =
      index === 0
        ? events
        : current.courses.flatMap((c) =>
            c.parts.flatMap((p) => compute(c, p, current.holidays).events),
          );
    function notify() {
      for (const x of upcoming) {
        const delta = +new Date(x.s + "T" + x.p.time) - Date.now();
        const tag = x.c.id + x.s + x.p.time + x.kind;
        if (
          !x.status &&
          delta > 0 &&
          delta <= 600000 &&
          !sessionStorage.getItem(tag)
        ) {
          sessionStorage.setItem(tag, "1");
          const title = x.c.name + " · " + x.p.time;
          if ("serviceWorker" in navigator)
            navigator.serviceWorker
              .getRegistration()
              .then((r) =>
                r
                  ? r.showNotification(title, {
                      body: "Dersin yaklaşıyor.",
                      tag,
                    })
                  : void new Notification(title),
              )
              .catch(() => {});
          else new Notification(title);
        }
      }
    }
    notify();
    const id = setInterval(notify, 30000);
    return () => clearInterval(id);
  }, [data, index, today]);
  async function toggle() {
    if (data.notify) return update({ notify: false });
    if (
      !("Notification" in window) ||
      (await Notification.requestPermission()) !== "granted"
    )
      return alert("Bildirim desteği veya izni yok.");
    update({ notify: true });
  }
  function sessions(list: Session[]) {
    return list.length ? (
      list.map((x) => (
        <button
          className="session"
          key={x.s + x.c.id + x.kind}
          onClick={() => mark(x)}
        >
          <time>
            {x.p.time}
            <small>{x.p.hours} saat</small>
          </time>
          <i className={"tone" + x.c.color} />
          <span className="grow text-left">
            <b>{x.c.name}</b>
            <small>
              {list === daily
                ? x.kind
                : fmt(x.s, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  }) +
                  " · " +
                  x.kind}{" "}
              ·{" "}
              {x.status
                ? statuses[x.status] +
                  (x.missed > 0 ? " (" + x.missed + " sa.)" : "")
                : "Yoklama gir"}
            </small>
          </span>
          {x.status === 1 ? <Check className="good" /> : <ChevronRight />}
        </button>
      ))
    ) : (
      <p className="empty">Gösterilecek kayıt yok.</p>
    );
  }
  const daily = events.filter((x) => x.s === focus);
  const calendar = (
    <section className="card agenda">
      <div className="row">
        <h2>
          {page === 0
            ? "Program"
            : fmt(focus, { month: "long", year: "numeric" })}
        </h2>
        <div className="flex items-center gap-1">
          {focus !== today && (
            <button className="link" onClick={() => pick(today)}>
              Bugün
            </button>
          )}
          {[-1, 1].map((n) => (
            <button
              key={n}
              className="arrow"
              aria-label={n < 0 ? "Önceki" : "Sonraki"}
              onClick={() => {
                if (page === 2 && month) {
                  const d = date(focus);
                  d.setDate(1);
                  d.setMonth(d.getMonth() + n);
                  pick(iso(d));
                } else pick(add(focus, n * 7));
              }}
            >
              {n < 0 ? <ChevronLeft /> : <ChevronRight />}
            </button>
          ))}
        </div>
      </div>
      <div className={"week " + (page === 2 && month ? "month" : "")}>
        {days.map((d) => (
          <small key={d}>
            {["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"][days.indexOf(d)]}
          </small>
        ))}
        {Array.from({ length: page === 2 && month ? 42 : 7 }, (_, i) => {
          const s = add(shown, i),
            items = events.filter((x) => x.s === s && x.status !== 4);
          return (
            <button
              key={s}
              aria-label={s}
              className={
                (s === focus ? "chosen " : s === today ? "now " : "") +
                (page === 2 && month && s.slice(0, 7) !== focus.slice(0, 7)
                  ? "dim"
                  : "")
              }
              onClick={() => pick(s)}
            >
              {date(s).getDate()}
              <span>
                {term.holidays[s]
                  ? "★"
                  : items
                      .slice(0, 3)
                      .map((x, j) => (
                        <i key={j} className={"tone" + x.c.color} />
                      ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="row pt-5 pb-2">
        <h3>{today === focus ? "Bugün" : fmt(focus, { weekday: "long" })}</h3>
        <small>
          {fmt(focus, { day: "numeric", month: "long", year: "numeric" })}
        </small>
      </div>
      {term.holidays[focus] ? (
        <p className="empty">Tatil · {term.holidays[focus]}</p>
      ) : daily.length ? (
        sessions(daily)
      ) : (
        <p className="empty">
          {focus === today ? "Bugün ders yok." : "Ders yok."}
        </p>
      )}
      {page === 0 ? (
        <button className="link w-full pt-5" onClick={() => go(2)}>
          Takvimi aç <ArrowRight />
        </button>
      ) : (
        <button
          className="secondary mt-3"
          onClick={() => {
            const holidays = { ...term.holidays };
            if (holidays[focus]) delete holidays[focus];
            else {
              const name = prompt("Tatil adı", "Resmî tatil")?.trim();
              if (!name) return;
              holidays[focus] = name;
            }
            change({ holidays });
          }}
        >
          <CalendarPlus />
          {term.holidays[focus] ? "Tatili kaldır" : "Tatil ekle"}
        </button>
      )}
    </section>
  );
  function courseRows(list: typeof rows, graph = false) {
    return list.map((r) => {
      const { c, p, used, limit, left, level, logged } = r;
      const value = graph
        ? logged
          ? ((logged - used) * 100) / logged
          : 0
        : limit
          ? Math.min(100, (100 * used) / limit)
          : used
            ? 100
            : 0;
      return (
        <button
          key={c.id + c.parts.indexOf(p)}
          className="course"
          onClick={() => view(c.id)}
        >
          <Badge c={c} />
          <span className="grow min-w-0">
            <span className="row gap-2">
              <b>
                {c.name}
                {c.parts.length > 1
                  ? p === c.parts[0]
                    ? " · Teori"
                    : " · Uyg."
                  : ""}
              </b>
              <strong className={"pill risk" + (graph ? 0 : level)}>
                {graph
                  ? attendance(logged, used)
                  : left === 0
                    ? "Sınırda"
                    : levels[level]}
              </strong>
            </span>
            {page === 1 && (
              <small>
                {days[p.day]} · {p.time} · {p.hours} saat · {c.teacher || "—"}
              </small>
            )}
            <span className="track">
              <i
                className={"risk" + (graph ? 0 : level)}
                style={{ width: value + "%" }}
              />
            </span>
            <span className="row">
              <small>
                {graph
                  ? logged - used + " / " + logged + " saat katılım"
                  : used + " / " + limit + " saat kullanıldı"}
              </small>
              <small>
                {graph
                  ? used + " saat eksik"
                  : Math.abs(left) + " saat " + (left < 0 ? "aşıldı" : "kaldı")}
              </small>
            </span>
          </span>
        </button>
      );
    });
  }
  const count = events.filter((x) => x.s === today && x.status !== 4).length;
  const intro = () => {
    next(0);
    update({ intro: true });
  };
  const closeIntro = () => update({ intro: false });
  const theme = (
    <button
      aria-label="Tema değiştir"
      onClick={() => update({ dark: !data.dark })}
    >
      {data.dark ? <Sun /> : <Moon />}
      <span>{data.dark ? "Açık" : "Koyu"} tema</span>
    </button>
  );
  const brand = (
    <div className="brand">
      <img src="./logo.svg" alt="" />
      Yoklamatik
    </div>
  );
  if (damaged)
    return (
      <main>
        Yerel veriler okunamadı. Üzerine yazılmadı. Tarayıcı depolama izinlerini
        kontrol edin.{" "}
        <button
          onClick={() =>
            download("kurtarma.json", localStorage.getItem(key) || "")
          }
        >
          Ham veriyi indir
        </button>
      </main>
    );
  return (
    <div className={data.dark ? "app dark" : "app"}>
      <aside>
        {brand}
        <button className="term" onClick={() => open("Dönemler")}>
          <GraduationCap />
          <span>{term.name}</span>
          <ChevronDown />
        </button>
        <nav>
          {navigation.map((Icon, i) => (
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
        <div className="bottom">{theme}</div>
      </aside>
      <main>
        <div className="mobile row">
          {brand}
          {theme}
        </div>
        <button className="mobile term" onClick={() => open("Dönemler")}>
          <GraduationCap />
          {term.name}
          <ChevronDown />
        </button>
        <header className="row heading">
          <div>
            <h1>
              {page === 0
                ? fmt(today, { day: "numeric", month: "long", weekday: "long" })
                : pages[page]}
            </h1>
            {index > 0 && <small>Arşiv</small>}
          </div>
          {page < 2 && (
            <button className="primary" onClick={addCourse}>
              <Plus />
              Ders ekle
            </button>
          )}
        </header>
        {page === 0 && (
          <div className="summary">
            <button onClick={() => navigate(2)}>Bugün {count} ders</button>
            <button onClick={() => navigate(1)}>
              {active.length} aktif ders
            </button>
            <button
              onClick={() => {
                navigate(3);
                filter(true);
              }}
            >
              {used} saat devamsızlık
            </button>
            {atRisk.size > 0 && (
              <button
                onClick={() => {
                  navigate(1);
                  onlyRisk(true);
                }}
              >
                {atRisk.size} riskli ders
              </button>
            )}
          </div>
        )}
        {page < 2 && (
          <div className={page ? "" : "columns overview"}>
            <section className="card">
              <div className="row mb-2">
                <h2>
                  {page
                    ? risk
                      ? "Riskli dersler"
                      : "Tüm dersler"
                    : "Devamsızlık"}
                </h2>
                {page === 0 ? (
                  <button className="link" onClick={() => navigate(1)}>
                    Derslerim <ChevronRight />
                  </button>
                ) : risk ? (
                  <button className="link" onClick={() => onlyRisk(false)}>
                    Tümünü göster
                  </button>
                ) : (
                  <small>{courses.length} ders</small>
                )}
              </div>
              {!courses.length ? (
                <div className="empty">
                  <p>Ders eklediğinde kalan hakkını burada görebilirsin.</p>
                  {!index && (
                    <button
                      className="link"
                      onClick={() =>
                        update({ terms: [example(today), ...data.terms] })
                      }
                    >
                      Örnek dönemi aç
                    </button>
                  )}
                </div>
              ) : risk && !atRisk.size ? (
                <p className="empty">Riskli aktif ders yok.</p>
              ) : page ? (
                courseRows(risk ? rows.filter((r) => atRisk.has(r.c)) : rows)
              ) : (
                <div className="ledger">
                  <div className="ledgerRow">
                    <small>Ders</small>
                    <small>Kullanılan</small>
                    <small>Kalan</small>
                  </div>
                  {rows.map(({ c, p, level, used, left, limit }) => (
                    <button
                      className="ledgerRow course"
                      key={c.id + c.parts.indexOf(p)}
                      onClick={() => view(c.id)}
                    >
                      <span>
                        {c.name}
                        {c.parts.length > 1 && (
                          <small>
                            {p === c.parts[0] ? "Teori" : "Uygulama"}
                          </small>
                        )}
                      </span>
                      <span>
                        {used} / {limit}{" "}
                        <span className="track">
                          <i
                            className={"risk" + level}
                            style={{
                              width:
                                (limit
                                  ? Math.min(100, (100 * used) / limit)
                                  : used
                                    ? 100
                                    : 0) + "%",
                            }}
                          />
                        </span>
                      </span>
                      <span
                        className={"balance risk" + level}
                        title={levels[level]}
                      >
                        {left === 0
                          ? "Sınırda"
                          : left < 0
                            ? -left + " sa. aşıldı"
                            : left + " saat"}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
            {!page && calendar}
          </div>
        )}
        {page === 2 && (
          <>
            <div className="flex gap-2 mb-4">
              {["Haftalık", "Aylık"].map((n, i) => (
                <button
                  className={month === !!i ? "primary" : "secondary"}
                  key={n}
                  onClick={() => monthly(!!i)}
                >
                  {n}
                </button>
              ))}
              <input
                className="ml-auto"
                type="date"
                aria-label="Tarih"
                value={focus}
                onChange={(e) => e.target.value && pick(e.target.value)}
              />
            </div>
            {calendar}
          </>
        )}
        {page === 3 && (
          <div className="columns">
            <section className="card">
              <h2>Genel devam · {attendance(logged, used)}</h2>
              <p>
                {logged} saat işaretlendi · {used} saat devamsızlık
              </p>
              {courseRows(rows, true)}
            </section>
            <section className="card">
              <h2>Yoklama geçmişi</h2>
              <label className="flex gap-2 py-3">
                <input
                  type="checkbox"
                  checked={missOnly}
                  onChange={() => filter(!missOnly)}
                />{" "}
                Sadece devamsızlıklar
              </label>
              {sessions(history.filter((x) => !missOnly || x.missed > 0))}
            </section>
          </div>
        )}
        {page === 4 && (
          <div className="columns">
            <section className="card stack">
              <h2>Tercihler</h2>
              {theme}
              <button onClick={toggle}>
                <Bell />
                Ders bildirimleri · {data.notify ? "Açık" : "Kapalı"}
              </button>
              <p>
                Desteklenen cihazlarda uygulama açıkken güncel dönemin
                derslerinden 10 dakika önce hatırlatır. Arka planda gecikebilir.
              </p>
              <button onClick={() => open("Dönemler")}>
                <Archive />
                Dönemleri yönet
              </button>
              <button onClick={intro}>
                <GraduationCap />
                Tanıtımı göster
              </button>
              <h3>Ana ekrana yükle</h3>
              <p>
                iOS’ta Safari paylaşım menüsünden “Ana Ekrana Ekle”, Android’de
                tarayıcı menüsünden “Uygulamayı yükle” seçeneğini kullan.
              </p>
            </section>
            <section className="card stack">
              <h2>Verilerim</h2>
              <button
                onClick={() =>
                  download(
                    "yoklamatik-" + today + ".json",
                    JSON.stringify(data),
                  )
                }
              >
                <Download />
                JSON yedeği indir
              </button>
              <button
                onClick={() => document.getElementById("restore")?.click()}
              >
                <Upload />
                JSON yedeğini geri yükle
              </button>
              <input
                hidden
                id="restore"
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  try {
                    const d = schema.parse(JSON.parse(await f.text()));
                    if (
                      confirm(
                        "Tüm dönemler ve ayarlar yedekle değiştirilsin mi?",
                      )
                    ) {
                      update({ ...d, notify: false });
                      select(0);
                    }
                  } catch {
                    alert("Geçersiz Yoklamatik yedeği.");
                  }
                }}
              />
              <button onClick={() => csv(history)}>
                <Download />
                Dönem geçmişini indir (CSV)
              </button>
              <p>
                Veriler yalnızca bu tarayıcıda saklanır. Site verilerini
                silmeden veya cihaz değiştirmeden önce yedek al.
              </p>
              <p>Üniversite sistemine bağlanılmaz. {warning}</p>
            </section>
          </div>
        )}
        <footer>{warning}</footer>
      </main>
      {modal && (
        <Modal title={modal} close={() => open("")}>
          <div className="stack">
            {data.terms.map((t, i) => (
              <div key={i} className="row">
                <button onClick={() => select(i)}>
                  {index === i && <Check />}
                  {t.name} · {i ? "Arşiv" : "Güncel"}
                </button>
                <button
                  aria-label="Dönemi düzenle"
                  onClick={() => {
                    const name = prompt("Dönem adı", t.name)?.trim();
                    if (name)
                      update({
                        terms: data.terms.map((k, j) =>
                          j === i ? { ...k, name } : k,
                        ),
                      });
                  }}
                >
                  <Pencil />
                </button>
              </div>
            ))}
            <button
              className="primary"
              onClick={() => {
                const name = prompt(
                  "Güncel dönem arşivlenecek. Yeni dönemin adı?",
                )?.trim();
                if (name && update({ terms: [empty(name), ...data.terms] }))
                  select(0);
              }}
            >
              <Plus />
              Yeni döneme geç
            </button>
          </div>
        </Modal>
      )}
      {selected && !edit && !event && (
        <Modal title={selected.name} close={() => view("")}>
          <div className="row">
            <p>
              {selected.teacher} · {selected.start} – {selected.end}
            </p>
            <button className="link" onClick={() => editor(selected)}>
              <Pencil />
              Düzenle
            </button>
          </div>
          {rows
            .filter((r) => r.c === selected)
            .map((r) => (
              <p className="py-2" key={r.events[0].kind}>
                {r.events[0].kind} · {r.total} saat · %{r.p.percent} devam ·{" "}
                {r.limit} saat hak{r.p.manual !== null ? " (manuel)" : ""}
              </p>
            ))}
          <h3 className="mt-4">Yoklamalar</h3>
          {sessions(
            events
              .filter((x) => x.c === selected && !term.holidays[x.s])
              .sort(
                (a, b) =>
                  Math.abs(+date(a.s) - +date(today)) -
                  Math.abs(+date(b.s) - +date(today)),
              ),
          )}
        </Modal>
      )}
      {edit && (
        <Modal
          title={selected ? "Dersi düzenle" : "Ders ekle"}
          close={() => editor(undefined)}
        >
          <Editor
            initial={edit}
            save={save}
            remove={
              selected
                ? () => {
                    if (
                      confirm("Ders ve tüm yoklamaları silinsin mi?") &&
                      change({ courses: courses.filter((c) => c !== selected) })
                    ) {
                      view("");
                      editor(undefined);
                    }
                  }
                : undefined
            }
          />
        </Modal>
      )}
      {event && (
        <Modal title={event.c.name} close={() => mark(undefined)}>
          <Mark
            event={event}
            save={(h) => {
              const c = structuredClone(event.c),
                p = c.parts[event.c.parts.indexOf(event.p)];
              if (h === undefined) delete p.marks[event.s];
              else p.marks[event.s] = h;
              save(c);
              mark(undefined);
            }}
          />
        </Modal>
      )}
      {data.intro && (
        <Modal title="Yoklamatik" close={closeIntro}>
          <div className="welcome">
            <small>{step + 1} / 3</small>
            <h2>{["Ders programı", "Yoklama", "Devamsızlık hakkı"][step]}</h2>
            <p>
              {
                [
                  "Her ders için günü, saati ve zorunlu devam yüzdesini gir.",
                  "Takvimde dersine dokun. Kısmen katıldıysan yalnızca kaçırdığın saatleri gir.",
                  "Kalan hakkını saat olarak görebilirsin. " + warning,
                ][step]
              }
            </p>
            <button
              className="primary w-full"
              onClick={() => (step === 2 ? closeIntro() : next(step + 1))}
            >
              {step === 2 ? "Başla" : "Devam"}
              <ArrowRight />
            </button>
            {!courses.length && !index && (
              <button
                className="link mt-4"
                onClick={() =>
                  update({
                    intro: false,
                    terms: [example(today), ...data.terms],
                  })
                }
              >
                Örnek dönemi aç
              </button>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js");

import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
const browser = await chromium.launch({
  args: ["--disable-background-networking"],
});
const url = process.argv[2] || "http://localhost:4191/yoklamatik/";
const errors = [],
  messages = [];
mkdirSync("screenshots", { recursive: true });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 970 } });
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", async (d) => {
    messages.push(d.message());
    await d.accept();
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const field = (name) => p.getByLabel(name, { exact: false }).first();
  const lesson = p.locator(".lesson").first();
  const save = () => click("Kaydet");
  const shot = async (name) => {
    await p.mouse.move(0, 0);
    await p.waitForTimeout(350);
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await p.screenshot({ path: "screenshots/" + name + ".png" });
  };
  assert.equal(
    (await p.goto(url, { waitUntil: "domcontentloaded" })).status(),
    200,
  );
  await click("Pazartesi 09:00");
  await field("Ders adı").fill("Yazılım");
  await field("Başlangıç").fill("09:00");
  await field("Bitiş").fill("10:30");
  await field("Derslik / Amfi").fill("B-203");
  await save();
  await lesson.waitFor();
  await click("Yoklama");
  const card = p.locator(".rollCard");
  assert.match(await card.innerText(), /Yazılım/);
  await field("Devam zorunluluğu").selectOption("80");
  await field("Oturum").selectOption({ index: 0 });
  await click("Katılmadım");
  assert.match(await card.innerText(), /1,5 sa/);
  await p.reload();
  await click("Yoklama");
  assert.equal(await field("Devam zorunluluğu").inputValue(), "80");
  await field("Oturum").selectOption({ index: 0 });
  assert.equal(
    await card.locator("[aria-pressed=true]").innerText(),
    "Katılmadım",
  );
  await click("Ders iptal");
  assert.match(await card.innerText(), /19,5 sa/);
  await click("İptali kaldır");
  await click("Derse katıldım");
  assert.match(await p.locator(".rollStats").innerText(), /%100/);
  await click("Temizle");
  await field("Oturum").selectOption({ index: 13 });
  assert(await card.getByRole("button", { name: "Katılmadım" }).isDisabled());
  await p.setViewportSize({ width: 360, height: 760 });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.screenshot({ path: "test-results/roll.png", fullPage: true });
  await p.setViewportSize({ width: 1440, height: 970 });
  await click("Ders Programı");
  await click("Sonraki hafta");
  await lesson.click();
  await click("Dersi düzenle");
  await field("Tekrar").selectOption("once");
  await field("Ders adı").fill("Bu haftaya özel");
  await save();
  await click("Önceki hafta");
  assert.match(await lesson.innerText(), /Yazılım/);
  async function drag(el, x, y) {
    const box = await el.boundingBox();
    const a = box.x + box.width / 2,
      b = box.y + box.height / 2;
    await p.mouse.move(a, b);
    await p.mouse.down();
    await p.mouse.move(a + x, b + y, { steps: 8 });
    await p.mouse.up();
    await click("Sadece bu hafta");
  }
  const width = (await p.locator(".column").first().boundingBox()).width;
  await drag(lesson, width, 72);
  assert.match(await lesson.innerText(), /10:00/);
  await drag(lesson.locator(".handle"), 0, 36);
  assert.match(await lesson.innerText(), /12:00/);
  await click("Salı 12:00");
  await field("Başlangıç").fill("11:00");
  await field("Ders adı").fill("Çakışan");
  await save();
  assert(messages.some((m) => m.includes("çakışıyor")));
  await lesson.click();
  await click("Dersi düzenle");
  await click("Bu dersi iptal et");
  await p.locator(".cancelled").waitFor();
  await p.locator(".cancelled").click();
  await click("Dersi düzenle");
  await click("Telafi ekle");
  await p.locator("dialog select").first().selectOption("3");
  await save();
  await p.getByText("Telafi · Yazılım").waitFor();
  await click("Sonraki hafta");
  assert.equal(await p.locator(".lesson").count(), 2);
  await click("Önceki hafta");
  await p.locator(".cancelled").click();
  await click("Dersi düzenle");
  await click("Sil");
  await click("Ayarlar");
  const download = async (name) => {
    const promise = p.waitForEvent("download");
    await click(name);
    return (await promise).path();
  };
  const backup = await download("JSON indir");
  const json = JSON.parse(readFileSync(backup, "utf8"));
  assert.equal(json.terms[0].slots.length, 3);
  await click("Ders Programı");
  await p.locator("aside .term").click();
  await click("Yeni dönem");
  await field("Dönem adı").fill("Bahar");
  await save();
  assert.equal(await p.locator(".lesson").count(), 0);
  await click("Ayarlar");
  await p.locator("#file").setInputFiles(backup);
  await p.locator(".lesson").first().waitFor();
  console.log(
    "OK: create, repeat, scoped edit, move, resize, conflict, cancel, makeup, delete, terms, restore",
  );
  const courses = [
    ["Veri Yapıları", "BLM 201", "B-204", 0, 540, 650, 0],
    ["Lineer Cebir", "MAT 203", "A-102", 0, 780, 870, 1],
    ["Fizik II", "FİZ 102", "Amfi 3", 1, 600, 710, 2],
    ["İngilizce", "İNG 201", "D-106", 1, 840, 930, 4],
    ["Veri Yapıları", "BLM 201", "Lab 2", 2, 540, 660, 0],
    ["Olasılık", "MAT 211", "A-205", 2, 840, 950, 3],
    ["Lineer Cebir", "MAT 203", "A-102", 3, 630, 720, 1],
    ["Fizik II", "FİZ 102", "Lab 1", 3, 780, 900, 2],
    ["Bilgisayar Ağları", "BLM 305", "C-201", 4, 540, 660, 5],
    ["Olasılık", "MAT 211", "A-205", 4, 750, 840, 3],
  ];
  json.terms = [
    {
      name: "Güz dönemi",
      slots: courses.map(([name, code, room, day, start, end, color], i) => ({
        id: crypto.randomUUID(),
        base: {
          name,
          code,
          room,
          day,
          start,
          end,
          color,
          teacher: "",
          notes: "",
          type: i === 4 || i === 7 ? "Uygulamalı" : "Teorik",
          cancelled: false,
          makeup: false,
        },
        exceptions: {},
      })),
    },
  ];
  json.weekends = false;
  await click("Ayarlar");
  await p.locator("#file").setInputFiles({
    name: "dersler.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(json)),
  });
  await lesson.waitFor();
  await shot("masaustu");
  await click("Seçenekler");
  const png = readFileSync(await download("PNG indir"));
  assert.equal(png.toString("ascii", 1, 4), "PNG");
  assert(png.length > 20000);
  await p.evaluate(() => {
    window.print = () => (document.body.dataset.printed = "yes");
  });
  await click("Seçenekler");
  await click("Yazdır");
  await p.waitForSelector("body[data-printed=yes]");
  await p.emulateMedia({ media: "print" });
  assert(await p.locator("#paper").isVisible());
  await p.emulateMedia({ media: "screen" });
  await p.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("mobil");
  await click("Gün");
  await click("Hafta");
  await p.locator(".dates button").first().click();
  await p.locator(".single").waitFor();
  await click("Ayarlar");
  await click("Tema değiştir");
  await click("Ders Programı");
  await shot("gun");
  await click("Seçenekler");
  await field("Hafta sonunu göster").check();
  await click("Kapat");
  await click("Hafta");
  await p.setViewportSize({ width: 360, height: 800 });
  assert.equal(await p.locator(".column").count(), 7);
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await p.context().setOffline(true);
  await p.reload({ waitUntil: "domcontentloaded" });
  await lesson.waitFor();
  assert.equal(await p.locator(".lesson").count(), 10);
  assert.deepEqual(errors, []);
  console.log(
    "OK: PNG, print layout, mobile, dark, day/week, weekends, offline reload",
  );
} finally {
  await browser.close();
}

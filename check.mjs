import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const url = process.argv[2] || "http://localhost:4173/yoklamatik/";
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
mkdirSync("screenshots", { recursive: true });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (e) => {
    if (e.type() === "error") console.log(e.text());
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const snap = async (name) => {
    await p.mouse.move(1, 1);
    await p.waitForTimeout(600);
    await p.screenshot({
      path: "screenshots/" + name + ".png",
      fullPage: false,
    });
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  };
  await p.goto(url);
  await p.getByRole("dialog").getByText("Örnek dönemi aç").click();
  await snap("masaustu");
  await p.setViewportSize({ width: 390, height: 844 });
  await snap("mobil");
  await click("Tema değiştir");
  await click("Takvim");
  await click("Aylık");
  await snap("takvim");
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, {
    timeout: 12000,
  });
  await p.context().setOffline(true);
  await p.reload();
  await p.getByText("Veri Yapıları").first().waitFor();
  await p.context().setOffline(false);
  console.log("OK: responsive, dark, calendar, offline");
  const q = await browser.newPage({ viewport: { width: 360, height: 800 } });
  q.setDefaultTimeout(4500);
  q.on("pageerror", (e) => errors.push(e.message));
  q.on("dialog", (d) =>
    d.accept(d.type() === "prompt" ? "Yeni dönem" : undefined),
  );
  await q.goto(url);
  const press = (name) =>
    q.getByRole("button", { name, exact: true }).first().click();
  await press("Devam");
  await press("Devam");
  await press("Başla");
  await press("Ders ekle");
  await q.getByLabel("Ders adı").fill("Türk Dili");
  await q.getByLabel("Ders türü").selectOption("2");
  await press("Kaydet");
  await q.locator(".session").first().click();
  await press("Kısmen katıldım");
  await press("Kaydet");
  await q.reload();
  await q.getByText("1 / 12").waitFor();
  await q.locator(".session").last().click();
  await press("Ders iptal edildi");
  await press("Kaydet");
  await press("Takvim");
  await press("Tatil ekle");
  await q.getByText("Tatil · Yeni dönem").waitFor();
  await press("Tatili kaldır");
  await press("İstatistikler");
  await q.getByText("Genel devam · %66,7").waitFor();
  await press("Ayarlar");
  async function save(label) {
    const d = q.waitForEvent("download");
    await press(label);
    return (await d).path();
  }
  const backup = await save("JSON yedeği indir");
  const file = await save("Dönem geçmişini indir (CSV)");
  assert(
    (await import("node:fs"))
      .readFileSync(file, "utf8")
      .includes("Kısmen katıldım"),
  );
  await press("Dönemleri yönet");
  await press("Yeni döneme geç");
  await q
    .getByText("Ders eklediğinde kalan hakkını burada görebilirsin.")
    .waitFor();
  await press("Ayarlar");
  await q.locator("#restore").setInputFiles(backup);
  await q.locator(".course").first().click();
  await press("Düzenle");
  await q.getByLabel("Ders adı").fill("Türkçe");
  await press("Kaydet");
  await q.getByRole("heading", { name: "Türkçe" }).waitFor();
  await press("Düzenle");
  await press("Sil");
  await q
    .getByText("Ders eklediğinde kalan hakkını burada görebilirsin.")
    .waitFor();
  console.log(
    "OK: onboarding, CRUD, partial, cancel, holiday, stats, CSV, archive, JSON restore",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

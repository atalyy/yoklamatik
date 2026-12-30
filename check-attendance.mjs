import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const url = process.argv[2] || "http://localhost:4196/yoklamatik/";
const browser = await chromium.launch();
mkdirSync("test-results", { recursive: true });
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1320, height: 900 },
      hasTouch: mobile,
      locale: "tr-TR",
    });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    const press = (locator) => (mobile ? locator.tap() : locator.click());
    const button = (name) =>
      p.getByRole("button", { name, exact: true }).first();
    const click = (name) => press(button(name));
    const first = p.locator(".lesson").filter({ hasText: "Matematik" });
    const badge = (name) =>
      first.getByRole("img", { name, exact: true }).waitFor();
    await p.goto(url);
    for (const [time, name] of [
      ["09:00", "Matematik"],
      ["11:00", "Fizik"],
    ]) {
      await click("Pazartesi " + time);
      await p.getByLabel("Ders adı").first().fill(name);
      await p.getByLabel("Başlangıç").first().fill(time);
      await p
        .getByLabel("Bitiş")
        .first()
        .fill(time === "09:00" ? "10:30" : "12:30");
      await click("Kaydet");
      await p.locator(".lesson").filter({ hasText: name }).waitFor();
    }
    await press(first);
    for (const label of [
      "Katıldım",
      "Katılmadım",
      "Ders iptal edildi",
      "Yoklamayı sıfırla",
      "Dersi düzenle",
    ])
      await button(label).waitFor();
    await click("Katıldım");
    await badge("Katıldım");
    await press(p.locator(".lesson").filter({ hasText: "Fizik" }));
    await click("Katılmadım");
    await p.reload();
    await badge("Katıldım");
    await p.locator(".lesson .absent").waitFor();
    if (mobile) await press(p.locator(".dates button").first());
    await first.evaluate((el) =>
      window.scrollBy(0, el.getBoundingClientRect().top - 310),
    );
    const prefix = "test-results/" + (mobile ? "mobil" : "masaustu");
    await p.mouse.move(0, 0);
    await p.screenshot({
      animations: "disabled",
      path: prefix + "-kartlar.png",
    });
    await press(first);
    await button("Dersi düzenle").waitFor();
    await p.screenshot({ animations: "disabled", path: prefix + "-menu.png" });
    await click("Katılmadım");
    await badge("Katılmadım");
    await click("Yoklama");
    const stats = p.locator(".rollStats");
    assert.match(await stats.innerText(), /%0/);
    assert.match(await stats.innerText(), /3 sa/);
    await click("Ders Programı");
    if (mobile) await click("Hafta");
    await click("Önceki hafta");
    assert.equal(await first.locator(".badge").count(), 0);
    await press(first);
    await click("Katıldım");
    await badge("Katıldım");
    await click("Sonraki hafta");
    await badge("Katılmadım");
    await press(first);
    await click("Ders iptal edildi");
    await badge("Ders iptal edildi");
    await press(first);
    await click("Yoklamayı sıfırla");
    assert.equal(await first.locator(".badge").count(), 0);
    await click("Yoklama");
    assert.match(await stats.innerText(), /%50/);
    await click("Ders Programı");
    await click("Önceki hafta");
    await badge("Katıldım");
    assert.deepEqual(errors, []);
    console.log(url, mobile ? "mobile" : "desktop", "OK");
    await p.close();
  }
} finally {
  await browser.close();
}

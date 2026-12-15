const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
function journey(type, scenario) {
  test(type + " · путь владельца", async ({ page }, info) => {
    test.setTimeout(60000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("https://telegram.org/**", (r) => r.abort());
    await page.goto("/#business");
    await page.evaluate(() => {
      state.paused = true;
      state.cash = 1e10;
      render();
    });
    const click = (id) =>
      page
        .locator('[data-action="' + id + '"]:visible')
        .first()
        .click({ timeout: 3500 });
    const fill = (id, n) => page.locator("#" + id).fill(String(n));
    const select = (id, n) => page.locator("#" + id).selectOption(String(n));
    const read = (fn) => page.evaluate(fn);
    const day = async (n = 1) => {
      for (let i = 0; i < n; i++)
        await page.locator("#nextDay").click({ timeout: 3500 });
    };
    const jump = (id) => click("jump:" + id),
      op = (id) => click("op:" + id),
      act = (id) => click("do:" + id);
    const fund = async (n) => {
      await fill("bizAmount", n);
      await click("bizfund");
    };
    const snap = async (name = type) => {
      expect(
        await read(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(1);
      if (process.env.CAPTURE && info.project.name === "mobile") {
        fs.mkdirSync("docs/screens", { recursive: true });
        const overlay = await page.addStyleTag({
          content: "#toast,#mobileNav{display:none!important}",
        });
        await page.screenshot({
          path: "docs/screens/" + name + ".png",
          fullPage: true,
          style: "#toast,#mobileNav {visibility:hidden !important}",
        });
        await overlay.evaluate((el) => el.remove());
      }
    };
    await click("start:" + type);
    await page.locator("#confirmModal").click();
    await scenario({
      page,
      click,
      fill,
      select,
      read,
      day,
      jump,
      op,
      act,
      fund,
      snap,
      expect,
    });
    const before = await read(() => {
      const b = state.businesses[0];
      return [b.type, b.account, b.total, b.age];
    });
    await page.reload();
    expect(
      await read(() => {
        const b = state.businesses[0];
        return [b.type, b.account, b.total, b.age];
      }),
    ).toEqual(before);
    expect(errors).toEqual([]);
  });
}
module.exports = journey;

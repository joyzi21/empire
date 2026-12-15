const { test } = require("@playwright/test");
test("audit", async ({ page }) => {
  await page.route("https://telegram.org/**", (r) => r.abort());
  await page.goto("/");
  console.log(
    await page.evaluate(() => {
      state.cash = 2e10;
      return CATALOG.map((c) => {
        startBusiness(c.id);
        return [
          c.id,
          document.querySelectorAll("#view button").length,
          document.documentElement.scrollHeight,
          document.documentElement.scrollWidth - innerWidth,
        ];
      });
    }),
  );
});

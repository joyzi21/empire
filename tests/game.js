const vm = require("node:vm");
const fs = require("node:fs");
function game(dev = true) {
  const ctx = vm.createContext({
    window: {},
    document: { addEventListener() {} },
    localStorage: { getItem: () => null },
  });
  const run = (s) => vm.runInContext(s, ctx);
  for (const [, file] of fs
    .readFileSync("index.html", "utf8")
    .matchAll(/src="(js\/[^"?]+)(?:\?[^"]*)?"/g)) {
    if (file === "js/app.js") break;
    run(fs.readFileSync(file, "utf8"));
    if (file === "js/catalog.js") ctx.window.EMPIRE_DEV = dev;
  }
  return run;
}
module.exports = game;

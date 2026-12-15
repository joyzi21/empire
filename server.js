const port = Number(process.env.EMPIRE_PORT || 4173);
const http = require("node:http");
const fs = require("node:fs");
http
  .createServer((req, res) => {
    const path = req.url.split("?")[0];
    const file = path === "/" ? "index.html" : path.slice(1);
    if (!/^(index\.html|style\.css|js\/[a-z]+\.js)$/.test(file))
      return res.writeHead(404).end();
    fs.readFile(file, (err, data) => {
      if (err) return res.writeHead(404).end();
      const mime = {
        html: "text/html",
        css: "text/css",
        js: "text/javascript",
      };
      res
        .writeHead(200, {
          "Content-Type": mime[file.split(".").pop()] + "; charset=utf-8",
        })
        .end(data);
    });
  })
  .listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}`));

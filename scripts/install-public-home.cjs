const { copyFileSync, mkdirSync, statSync } = require("node:fs");
const { join } = require("node:path");

const source = join(__dirname, "../site-public");
const output = join(__dirname, "../out");
const assets = join(output, "site-2");

// Preserve every Next export route. Only the public landing page and its
// namespaced assets are deployed from the reviewed standalone home.
if (!statSync(join(output, "index.html")).isFile() ||
    !statSync(join(output, "admin/login/index.html")).isFile()) {
  throw new Error("Expected completed Next export with the existing Admin.");
}
mkdirSync(assets, { recursive: true });
for (const file of ["mapa.svg", "menu.js", "site.css", "tmj-marca-rosa.png"]) {
  copyFileSync(join(source, file), join(assets, file));
}
copyFileSync(join(source, "index.html"), join(output, "index.html"));

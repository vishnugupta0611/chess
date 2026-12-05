const fs = require("node:fs"),
  path = require("node:path");
const { createRequire } = require("node:module");
const sharp = createRequire(
  fs.realpathSync("apps/web/node_modules/next/package.json"),
)("sharp");
const dir = "apps/web/public";
fs.mkdirSync(dir, { recursive: true });
const icon = fs.readFileSync("apps/web/app/icon.svg", "utf8");
async function render() {
  const padded = icon
    .replace('viewBox="0 0 64 64"', 'viewBox="-10 -10 84 84"')
    .replace(
      '<rect width="64" height="64" rx="14"',
      '<rect x="-10" y="-10" width="84" height="84"',
    );
  for (const size of [180, 192, 512])
    await sharp(Buffer.from(padded))
      .resize(size, size)
      .png()
      .toFile(path.join(dir, "mark-" + size + ".png"));
  const og =
    '<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><rect width="1200" height="630" fill="#101114"/><g font-family="Arial" font-weight="bold"><text x="72" y="125" font-size="38" fill="#b6f04c">BAKCHODCHESS</text><text x="72" y="290" font-size="96" fill="#f4f5f7">Chess toh</text><text x="72" y="390" font-size="96" fill="#b6f04c">bahana hai.</text></g><text x="72" y="512" font-size="40" fill="#c5a5ff" font-family="Georgia">Asli daav izzat ka hai.</text>' +
    icon.replace("<svg ", '<svg x="805" y="165" width="300" height="300" ') +
    "</svg>";
  await sharp(Buffer.from(og)).png().toFile(path.join(dir, "club-card.png"));
}
render().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

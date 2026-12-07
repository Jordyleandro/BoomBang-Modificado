const fs = require("node:fs");
const vm = require("node:vm");
const html = fs.readFileSync("public/index.html", "utf8");
const start = html.indexOf("<script>");
const end = html.indexOf("</script>", start + 8);
if (start < 0 || end < 0) throw new Error("No inline client script found");
const source = html.slice(start + 8, end);
new vm.Script(source, { filename: "public/index.html" });
console.log("Client JavaScript syntax OK");

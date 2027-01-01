const http = require("node:http");
const fs = require("node:fs");
const root = __dirname + "/../app/src/main/assets/";
const files = { "/":"index.html", "/panel.js":"panel.js", "/craft.svg":"craft.svg", "/panel.css":"panel.css" };
const port = Number(process.argv[2] || 4557);
for(const name of ['language.js','dictionary.js','layouts.js','voice.js','merge.js','sync.js','landing.js','room.js','peerjs.js','internet.js','crew.js','recognizer.js']) files['/'+name]=name;
const mime = {css:"text/css", html:"text/html",js:"text/javascript",svg:"image/svg+xml"};
http.createServer((req, res) => {
  const path = files[req.url];
  if (!path) return res.writeHead(404).end();
  res.writeHead(200, {"Content-Type": mime[path.split('.').pop()] + "; charset=UTF-8","Cache-Control":"no-store"});
  fs.createReadStream(root + path).pipe(res);
}).listen(port, "127.0.0.1",()=>console.log("http://127.0.0.1:"+port+"/"));

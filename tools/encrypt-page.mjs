// Encrypts one self-contained HTML page into <outDir>/index.html (code loader) + payload.json, and keeps its source
// encrypted in <outDir>/src.vault.json. Same scheme as the test site: PBKDF2-SHA256 600k + AES-256-GCM, in the browser.
// pack:   TEST_CODE=... node tools/encrypt-page.mjs pack <page.html> <outDir> "<title>"
// unpack: TEST_CODE=... node tools/encrypt-page.mjs unpack <outDir> <page.html>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"; import { webcrypto as c } from "node:crypto";
const [mode, a, b, title = "Baseload AI Energy · Test"] = process.argv.slice(2), code = (process.env.TEST_CODE || "").trim().toUpperCase();
if (!code || !a || !b) { console.error("usage: see header"); process.exit(1); }
const B = u => Buffer.from(u).toString("base64"), U = s => Buffer.from(s, "base64"), te = new TextEncoder();
async function key(salt, iter, use) { const k = await c.subtle.importKey("raw", te.encode(code), "PBKDF2", false, ["deriveKey"]);
  return c.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, k, { name: "AES-GCM", length: 256 }, false, [use]); }
async function enc(text) { const salt = c.getRandomValues(new Uint8Array(16)), iv = c.getRandomValues(new Uint8Array(12)), iter = 600000;
  const ct = new Uint8Array(await c.subtle.encrypt({ name: "AES-GCM", iv }, await key(salt, iter, "encrypt"), te.encode(text)));
  return JSON.stringify({ v: 1, kdf: { salt: B(salt), iter }, iv: B(iv), ct: B(ct) }); }
if (mode === "unpack") { const P = JSON.parse(readFileSync(a + "/src.vault.json"));
  const pt = await c.subtle.decrypt({ name: "AES-GCM", iv: U(P.iv) }, await key(U(P.kdf.salt), P.kdf.iter, "decrypt"), U(P.ct));
  writeFileSync(b, new TextDecoder().decode(pt)); console.log("unpacked", b); process.exit(0); }
const html = readFileSync(a, "utf8"); mkdirSync(b, { recursive: true });
writeFileSync(b + "/payload.json", await enc(html)); writeFileSync(b + "/src.vault.json", await enc(html));
const t = title.replace(/[<>&"]/g, "");
writeFileSync(b + "/index.html", `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#070d19"><title>${t}</title>
<style>html,body{margin:0;height:100%;background:#070d19;color:#e6ebf5;font:15px system-ui,-apple-system,"Segoe UI",sans-serif}
.w{min-height:100%;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box}
form{background:#111a2e;border:1px solid #24314f;border-radius:18px;padding:28px;width:100%;max-width:380px}
h1{font-size:17px;margin:0 0 6px}p{color:#8d9ab5;margin:0 0 16px;font-size:13px}
input{width:100%;box-sizing:border-box;background:#0b1220;border:1px solid #24314f;border-radius:10px;color:#e6ebf5;padding:12px;font:15px ui-monospace,monospace;margin-bottom:10px}
button{width:100%;height:48px;background:#4fd1c5;color:#0b1220;border:0;border-radius:10px;font-weight:600;font-size:15px;cursor:pointer}#m{color:#f6ad55;min-height:18px;margin:10px 0 0}</style></head>
<body><div class="w"><form id="f"><h1>${t}</h1><p>Encrypted test build. Enter the code.</p>
<input id="c" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="PA-XXXX-XXXX-XXXX" aria-label="Code"><button>Open</button><div id="m"></div></form></div>
<script>(function(){var K="bae-test-code",u=function(s){return Uint8Array.from(atob(s),function(x){return x.charCodeAt(0)})};
async function open(code){var P=await (await fetch("payload.json",{cache:"no-cache"})).json(),s=crypto.subtle,
b=await s.importKey("raw",new TextEncoder().encode(code),"PBKDF2",false,["deriveKey"]),
k=await s.deriveKey({name:"PBKDF2",hash:"SHA-256",salt:u(P.kdf.salt),iterations:P.kdf.iter},b,{name:"AES-GCM",length:256},false,["decrypt"]),
h=new TextDecoder().decode(await s.decrypt({name:"AES-GCM",iv:u(P.iv)},k,u(P.ct)));try{localStorage.setItem(K,code)}catch(e){}
document.open();document.write(h);document.close();}
var f=document.getElementById("f"),m=document.getElementById("m");
f.onsubmit=function(e){e.preventDefault();var v=document.getElementById("c").value.trim().toUpperCase();if(!v)return;m.textContent="Opening…";
open(v).catch(function(){m.textContent="Wrong code.";try{localStorage.removeItem(K)}catch(e){}});};
var saved=null;try{saved=localStorage.getItem(K)}catch(e){}if(saved){m.textContent="Opening…";open(saved).catch(function(){m.textContent="";try{localStorage.removeItem(K)}catch(e){}});}})();</script></body></html>`);
console.log("built", b);

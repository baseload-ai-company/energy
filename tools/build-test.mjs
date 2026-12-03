// Builds the encrypted TEST site: inlines src-test (html+css+js) into one page, encrypts it (PBKDF2-SHA256 600k + AES-256-GCM)
// and writes <out>/test/index.html (password loader) + <out>/test/payload.json. Usage: TEST_CODE=... node build-test.mjs <srcDir> <outDir>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { webcrypto as c } from "node:crypto";
const [src, out] = process.argv.slice(2), code = (process.env.TEST_CODE || "").trim().toUpperCase();
if (!src || !out || !code) { console.error("usage: TEST_CODE=... node build-test.mjs <src> <out>"); process.exit(1); }
let html = readFileSync(src + "/index.html", "utf8");
const css = readFileSync(src + "/energy.css", "utf8"), js = readFileSync(src + "/energy.js", "utf8");
html = html.replace('<link rel="stylesheet" href="assets/energy.css">', () => "<style>" + css + ".testbar{position:fixed;top:0;right:0;z-index:99;background:#f6ad55;color:#0b1220;font:600 11px ui-monospace,monospace;padding:3px 10px;border-bottom-left-radius:8px;letter-spacing:1px}</style>")
           .replace('<script src="assets/energy.js"></script>', () => "<script>" + js + "</script>")
           .replace("<body>", '<body><div class="testbar">TEST</div>')
           .replace("<title>", '<meta name="robots" content="noindex,nofollow"><title>TEST · ');
if (html.includes("assets/energy")) throw new Error("asset not inlined");
const te = new TextEncoder(), salt = c.getRandomValues(new Uint8Array(16)), iv = c.getRandomValues(new Uint8Array(12)), iter = 600000;
const base = await c.subtle.importKey("raw", te.encode(code), "PBKDF2", false, ["deriveKey"]);
const key = await c.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const ct = new Uint8Array(await c.subtle.encrypt({ name: "AES-GCM", iv }, key, te.encode(html)));
const b = (u) => Buffer.from(u).toString("base64");
mkdirSync(out + "/test", { recursive: true });
writeFileSync(out + "/test/payload.json", JSON.stringify({ v: 1, kdf: { salt: b(salt), iter }, iv: b(iv), ct: b(ct) }));
writeFileSync(out + "/test/index.html", `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Baseload AI Energy · Test</title>
<style>html,body{margin:0;height:100%;background:#0b1220;color:#e6ebf5;font:15px system-ui,-apple-system,"Segoe UI",sans-serif}
.w{min-height:100%;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box}
form{background:#111a2e;border:1px solid #24314f;border-radius:14px;padding:28px;width:100%;max-width:380px}
h1{font-size:17px;margin:0 0 6px}p{color:#8d9ab5;margin:0 0 16px;font-size:13px}
input{width:100%;box-sizing:border-box;background:#0b1220;border:1px solid #24314f;border-radius:8px;color:#e6ebf5;padding:10px;font:14px ui-monospace,monospace;margin-bottom:10px}
button{width:100%;background:#4fd1c5;color:#0b1220;border:0;border-radius:8px;padding:10px;font-weight:600;cursor:pointer}#m{color:#f6ad55;min-height:18px;margin:10px 0 0}</style></head>
<body><div class="w"><form id="f"><h1>Baseload AI Energy · Test</h1><p>Encrypted test build. Enter the code.</p>
<input id="c" autocomplete="off" spellcheck="false" placeholder="PA-XXXX-XXXX-XXXX" aria-label="Code"><button>Open</button><div id="m"></div></form></div>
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
console.log("test built:", ct.length, "bytes ciphertext");

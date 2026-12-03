// Keeps the TEST site's plaintext source encrypted inside this public repo (test/src.vault.json).
// pack:   TEST_CODE=... node tools/src-vault.mjs pack <srcDir>     (index.html, energy.css, energy.js)
// unpack: TEST_CODE=... node tools/src-vault.mjs unpack <outDir>   then edit, pack, and run build-test.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"; import { webcrypto as c } from "node:crypto";
const [mode, dir] = process.argv.slice(2), code = (process.env.TEST_CODE || "").trim().toUpperCase(), F = ["index.html", "energy.css", "energy.js"];
const V = new URL("../test/src.vault.json", import.meta.url), b = u => Buffer.from(u).toString("base64"), u = s => Buffer.from(s, "base64");
async function key(salt, iter, use) { const k = await c.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveKey"]);
  return c.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, k, { name: "AES-GCM", length: 256 }, false, [use]); }
if (!code || !dir) { console.error("usage: TEST_CODE=... node tools/src-vault.mjs pack|unpack <dir>"); process.exit(1); }
if (mode === "pack") { const salt = c.getRandomValues(new Uint8Array(16)), iv = c.getRandomValues(new Uint8Array(12)), iter = 600000;
  const pt = JSON.stringify(Object.fromEntries(F.map(f => [f, readFileSync(dir + "/" + f, "utf8")])));
  const ct = new Uint8Array(await c.subtle.encrypt({ name: "AES-GCM", iv }, await key(salt, iter, "encrypt"), new TextEncoder().encode(pt)));
  writeFileSync(V, JSON.stringify({ v: 1, kdf: { salt: b(salt), iter }, iv: b(iv), ct: b(ct) })); console.log("packed"); }
else { const P = JSON.parse(readFileSync(V)); const pt = await c.subtle.decrypt({ name: "AES-GCM", iv: u(P.iv) }, await key(u(P.kdf.salt), P.kdf.iter, "decrypt"), u(P.ct));
  const o = JSON.parse(new TextDecoder().decode(pt)); mkdirSync(dir, { recursive: true }); F.forEach(f => writeFileSync(dir + "/" + f, o[f])); console.log("unpacked to", dir); }

# Baseload AI Energy

- **Live:** https://baseload-ai-company.github.io/energy/ — the app (phone + desktop layouts), only the content of the daily LinkedIn posts: D+1 outlook, D-1 scorecard and news per market (TR, GB). Data is read live from the power-analytics feed. Source: `index.html` (plain, the same app as `test/app` minus the test label).
- **Test:** https://baseload-ai-company.github.io/energy/test/ — the full site, encrypted (PBKDF2-SHA256 600k + AES-256-GCM). The repo holds only ciphertext (`test/payload.json`); the plaintext source is kept outside this public repo.

Updating the test site: `TEST_CODE=<admin code> node tools/src-vault.mjs unpack /tmp/src` → edit → `... pack /tmp/src` → `TEST_CODE=<admin code> node tools/build-test.mjs /tmp/src .` → commit.

App (mobile-first, test only): https://baseload-ai-company.github.io/energy/test/app/ — same code. Update: `TEST_CODE=<admin code> node tools/encrypt-page.mjs unpack test/app /tmp/app.html` → edit → `... pack /tmp/app.html test/app "Baseload AI Energy · App (test)"`.

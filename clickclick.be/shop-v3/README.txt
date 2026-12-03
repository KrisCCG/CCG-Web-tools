SHOP v3 — TEST copy of the live shop + the optional FILE CHECK (3 Dec 2026)
============================================================================
This folder is a copy of shop-v2 (which is byte-for-byte what runs online in /shop/ today: index.html,
lib/i18n.js, site-chrome and maintenance.html were compared on 3 Dec 2026; PHP files cannot be compared
from a browser). The live shop is NOT touched. Server place for this test shop: /sites/clickclick.be/shop-v3/
(address https://clickclick.be/shop-v3/, behind the same login as the calculator, see .htaccess).

WHAT IS NEW IN v3
  - Step 4 (upload): every uploaded PDF gets a button "Check your file" (EN / FR / NL). It is optional:
    an order goes through without it. The check shows size, bleed, fonts, images, colours (only when not CMYK)
    and the colour profile, with a preview (click = large, all pages, magnifier).
  - When something is not OK the customer chooses: send a new file / Click Click fixes it / print as it is.
    "Click Click fixes it" + confirm makes a corrected PDF in the browser (bleed added by mirroring, size adjusted
    when the proportions are the same) and uploads it next to the original. Both files are kept.
    Colour (RGB, spot colours, profile) is never changed in the shop: it goes on the to-do list for prepress.
  - The result travels with the order: items[].filecheck in the order JSON (file, status, decision, corrected file,
    to-do list). The internal mail to shop@ shows it under each item. The customer mail is unchanged.
  - Paper type for the profile line: MultiArt = coated; every other paper line (Biotop, RecyStar, Arena, Woodstock)
    = uncoated (COATED_LINES in index.html).
  - Fixed on the way: "Remove" next to an uploaded file did nothing (the click was only listened for inside the
    drop zone, while the file list sits under it). Same fault in the live shop as of 3 Dec 2026.

ORDERS AND FILES: SAME PLACE AS THE LIVE SHOP (3 Dec 2026)
  Kris: orders of v3 must show in the Dashboard and the files must sit where the live shop keeps them.
  - api/lib/paths.php (new) sets CCG_ORDERS_DIR to <site>/shop/api/orders/ — the live shop's folder — when that
    folder exists. Every script in api/ now takes the folder from there (pay, upload, webhook, thankyou, csrf, quote,
    calc log, cleanup, backup, retention, admin/erase, api-dashboard, lib/audit, lib/ratelimit).
  - So v3 orders (JSON), invoice counters, uploaded artwork (orders/temp/ before payment, orders/<number>/artwork/
    after) and the logs all land in /shop/api/orders/. The Dashboard reads /shop/api/api-dashboard.php, which lists
    that folder: v3 orders appear there without any change to the Dashboard or to the live shop.
  - With a Mollie TEST key the orders are numbered TEST-2026-0xx and carry test_mode: the Dashboard shows them only
    when its "test" box is ticked, and leaves them out of the revenue figures.
  - Without a /shop/ folder next to it (local copy), v3 falls back to its own api/orders/.
    If this folder is later uploaded AS /shop/, both paths are the same folder: nothing to change.
  - NOT shared: api/data/ (price file, self-test, express on/off, holiday). v3 has its own copy. A price update or an
    express / holiday switch in the Dashboard reaches the live shop only, not v3, until v3's api/data/ is updated too.
  - The file check result is in the order (items[].filecheck) and in the internal mail; the Dashboard table does not
    show it yet.

FILES CHANGED COMPARED WITH shop-v2
  index.html                 styles .upload-check / .file-check, <div id="fileCheck">, the "File check" block in the script,
                             uploadFile(file, meta), removeFile(), renderUpload(), items[].filecheck in the pay payload
  lib/i18n.js                keys check.* in EN / FR / NL (page loads it as i18n.js?v=20261203)
  api/lib/paths.php (new)    where orders and files live (see above); all api scripts use it
  api/pay.php                clean_filecheck(): takes items[].filecheck, keeps only short plain text, stores it in the order
  api/webhook.php            internal mail: "File check" lines per item
  .htaccess                  maintenance page path /shop-v3/
  lib/filecheck/ (new)       ccg-filecheck.js (the check), pdf-lib.min.js 1.17.1, pdf.min.js + pdf.worker.min.js 3.11.174,
                             INTEGRATION.md (notes). The three libraries are loaded only when the button is used.

TO PUT IT ONLINE AS A TEST
  1. Upload this whole folder to /sites/clickclick.be/shop-v3/ (with the hidden dot-files, see below).
  2. Create api/secrets.php on the server (copy of secrets.example.php with a Mollie TEST key). Never the live key.
  3. Test: upload a PDF, check it, choose "Click Click corrige", order with a Mollie test payment. Look at the internal mail
     and, in the LIVE shop's folder, at shop/api/orders/<number>.json (items[].filecheck) and the artwork folder
     (original + corrected file). In the Dashboard: tick "test" to see the TEST order.
  Not done yet: showing the file check result in the calculator-v2 Dashboard table.

TESTED (3 Dec 2026, on Claude's side, not on the server)
  The page with the real pdf.js 3.11.174 and the shop's own security rules (Content-Security-Policy from .htaccess):
  check, preview, corrected file, upload of the corrected file, remove, edit an item, language switch, pay payload.
  The server answers (calc.php, upload.php, pay.php) were imitated. PHP: syntax check + clean_filecheck() on sample input.
  Shared order folder: lib/paths.php tried on an imitation of the server folders (with and without /shop/); audit log and
  cleanup wrote into the live folder as intended. All PHP files pass a syntax check.
  Not tested: a real order on the server, the internal mail, real customer files.

---------------------------------------------------------------------------
Below: the README of shop-v2, unchanged.
---------------------------------------------------------------------------

SHOP v2 — the new online shop (TEST, 16 Oct 2026)
==================================================
Copy of the current shop (look, cart, file upload, EN/FR/NL), with:
  - products, sizes, papers, quantities and prices from the NEW price file
    (pricing/print-calculator-values_*.xlsx -> "Update prices")
  - the same price calculation as the internal calculator (calculator-v2)
  - the folder: new tile icon + fold choice with icons
    (folded in half / roll fold / zigzag fold) showing the folded size
  - a red TEST SHOP bar; online payment is switched off (api/config.php)
  - brochures (17 Oct 2026): A4 / A5 closed, 8-32 pages, cover 250 g of the same paper
    line as the inside paper, 25-150 copies, both sides, 1 version. VAT 21 % like every product (it was 6 % until
    21 Oct 2026; each item still carries its own VAT rate: calc.php "vatRate", pay.php "vat_rate").

The live shop (/shop/ + /calculator/) is NOT touched.

WHERE ON THE SERVER
  This whole folder  ->  /sites/clickclick.be/shop-v2/
  Address: https://clickclick.be/shop-v2/   (login: same as the calculator)

  Hidden dot-files that MUST be uploaded (FileZilla: Server > Force showing hidden files):
    .htaccess            login gate + stops WordPress
    api/.htaccess        blocks secrets/config/xlsx
    api/.user.ini        upload size limits (100 MB)
    api/data/.htaccess   blocks the price file (costs and margins) — never upload without it

HOW THE PRICES STAY CORRECT
  1. Change the Excel in pricing/, close Excel.
  2. Double-click "Update prices.command" in pricing/.
     It checks the Excel, calculates 7,000+ test prices and fills pricing/upload/.
  3. Upload the content of pricing/upload/ onto /sites/clickclick.be/ (overwrite).
     That updates the shop AND the internal calculator in one go.
  The shop recalculates all test prices with its own copy of the formula before it
  answers. If even one differs, it shows "prices temporarily unavailable" instead of
  a wrong price. The internal calculator shows a green or red bar for the same check.

FILES
  index.html, lib/i18n.js         the shop page and its texts (EN/FR/NL)
  lib/site-chrome/, fonts/, *.svg, logo.png, maintenance.html   copied from the live shop
  api/calc.php                    prices + product list (no costs ever leave the server)
  api/pay.php                     checks and prices the cart; payment OFF while testing
  api/upload.php, csrf.php, quote.php, cleanup.php   as in the live shop
  api/lib/engine.php              the price formula (same as engine.js / check_prices.py)
  api/lib/items.php               what may be ordered (from the Products tab)
  api/config.php                  payments_enabled => false
  api/data/                       price-data.xlsx + selftest.json (from Update prices)

MOLLIE TEST MODE (prepared 20 Oct 2026)
  Added to api/: webhook.php, thankyou.php, invoice.php, fpdf.php, font/ (receipt PDF fonts).
  1. Upload api/ (all of it, incl. font/ and the hidden .htaccess) and config.php.
  2. Create api/secrets.php ON THE SERVER ONLY (copy secrets.example.php): put a Mollie TEST
     key (test_...) in 'mollie_key', leave 'mollie_webhook_ips' out. Never copy the live key.
  3. Order in the shop, pay with Mollie's test page (choose "Paid"). Check: thank-you page with
     TEST banner, receipt mail with [TEST] subject and a PDF marked TEST, internal mail to shop@.
  Safety built in:
    - a live_ key is refused unless config.php has 'allow_live' => true (go-live step only)
    - test orders are numbered TEST-2026-001... (own counter, no clash with the live shop)
    - test payments are NEVER mailed to WinAuditor (the accountant)
    - test orders live in shop-v2/api/orders/, so the Dashboard (live orders) does not show them
  webhook.php has no login (api/.htaccess exempts it) because Mollie must reach it. It trusts
  nothing in the POST: it asks Mollie's API for the payment status with our key.

BROWSE STATS (21 Oct 2026)
  index.html sends the configuration being looked at to api/calc.php?log=1 (3 s after the last change,
  only after a click/keypress); calc.php writes one anonymous line to api/orders/calc_log.jsonl.
  api/api-dashboard.php serves orders + that log to the calculator-v2 Dashboard.

BACKUP / RETENTION / ERASURE (21 Oct 2026)
  api/backup.php, api/retention.php, api/admin/erase.php ported from the old /calculator/ (with fixes for
  cart orders). Setup, schedule and restore: BACKUP.md (local, do not upload).

MAILS (20 Oct 2026)
  - Customer mail + thank-you page follow the language chosen in the shop (NL / FR / EN, stored
    in the order as "lang"). The internal mail to shop@ and the PDF receipt stay English
    (the PDF already carries FR/NL alt-lines).
  - Mails landed in spam: PHP mail() from clickclick.be is not DKIM-signed and its sender domain
    fails SPF. Fix = secrets.php 'smtp_user' + 'smtp_pass' (mailbox shop@clickclickgraphics.com,
    app password): mails then go through Infomaniak's SMTP, signed. Also encoded subject + MIME.

BEFORE GOING LIVE (not done yet)
  - LAST STEP before the final upload (decided 21 Oct 2026): rate limit on api/calc.php so nobody can read all
    prices in bulk: about 60 requests per 10 min per IP (lib/ratelimit.php, key 'calc:'+ip, 429 + audit line when it trips)
    and ITEM_MAX_COUNT in lib/items.php from 10 to about 6. Test locally (loop of requests), then upload.
  - decide how the Dashboard reads orders of this shop (it reads /calculator/orders now)
  - set 'allow_live' => true and a live_ key in secrets.php, remove the TEST SHOP bar and the
    login (keep webhook reachable), then move to /shop/.

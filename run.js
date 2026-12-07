// Bot harian: baca senarai chat dari Google Sheet, buka link chat TikTok, taip & hantar mesej.
const { chromium } = require('playwright');
const { APPS_URL, APPS_TOKEN, TIKTOK_COOKIES, MSG } = process.env;
const msg = MSG || '👑';
const TZ = 'Asia/Kuala_Lumpur';
const ymd = t => new Date(t).toLocaleDateString('en-CA', { timeZone: TZ });
const today = ymd(Date.now()), yest = ymd(Date.now() - 864e5);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const post = async b => (await fetch(APPS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ token: APPS_TOKEN, ...b }) })).json();
const SS = { no_restriction: 'None', lax: 'Lax', strict: 'Strict', none: 'None' };
const BOX = '[data-e2e="message-input-area"] [contenteditable],div[contenteditable="true"]';

(async () => {
  if (!APPS_URL || !APPS_TOKEN || !TIKTOK_COOKIES) throw new Error('Secret APPS_URL / APPS_TOKEN / TIKTOK_COOKIES belum diisi');
  const r = await post({ action: 'load' });
  if (!r.ok) throw new Error('Gagal baca Sheet: ' + r.err);
  const friends = r.friends;
  const pend = friends.filter(f => f.href && f.last !== today);
  console.log(`Chat: ${friends.length}, belum hidup (ada link): ${pend.length}`);
  if (!pend.length) return;

  const cookies = JSON.parse(TIKTOK_COOKIES).map(c => ({
    name: c.name, value: c.value, domain: c.domain, path: c.path || '/', httpOnly: !!c.httpOnly, secure: !!c.secure,
    sameSite: SS[String(c.sameSite || 'lax').toLowerCase()] || 'Lax',
    ...(c.expirationDate ? { expires: Math.floor(c.expirationDate) } : {})
  }));
  const br = await chromium.launch();
  const ctx = await br.newContext({ locale: 'en-US', viewport: { width: 1280, height: 900 } });
  await ctx.addCookies(cookies);
  const page = await ctx.newPage();
  const log = []; let fail = 0;

  for (const f of pend) {
    try {
      await page.goto(f.href, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await sleep(3000);
      if (/login/i.test(page.url())) throw new Error('SESI_TAMAT');
      const box = page.locator(BOX).first();
      await box.waitFor({ timeout: 20000 });
      await box.click();
      await page.keyboard.insertText(msg);
      await sleep(700);
      await page.keyboard.press('Enter');
      await sleep(1500);
      f.streak = f.last === yest ? (+f.streak || 0) + 1 : 1;
      f.last = today;
      log.push({ t: new Date().toISOString(), n: f.name, s: f.streak, e: 'github-action' });
      console.log('OK  ', f.name);
    } catch (e) {
      fail++;
      console.log('GAGAL', f.name, e.message);
      await page.screenshot({ path: `err-${fail}.png` }).catch(() => {});
      if (e.message === 'SESI_TAMAT') break;
    }
    await sleep(5000 + Math.random() * 5000);
  }
  await br.close();
  await post({ action: 'sync', tt: r.tt, friends: friends.map(f => ({ name: f.name, streak: f.streak, last: f.last, lit: f.last === today ? 1 : 0, href: f.href })), log });
  if (fail) process.exit(1);
})().catch(e => { console.error(e.message); process.exit(1); });

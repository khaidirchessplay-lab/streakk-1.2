// Tampal dalam Google Sheet baharu: Extensions > Apps Script. Deploy > New deployment > Web app
// (Execute as: Me, Access: Anyone). Salin URL /exec ke tetapan app.
const TOKEN = 'GANTI_TOKEN_ANDA';
const out = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
function sh(n, head) {
  const ss = SpreadsheetApp.getActive();
  const s = ss.getSheetByName(n) || ss.insertSheet(n);
  if (s.getLastRow() === 0) s.appendRow(head);
  return s;
}
function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  if (d.token !== TOKEN) return out({ ok: false, err: 'token salah' });
  const F = sh('Friends', ['Nama', 'Streak', 'Last', 'Hidup', 'Href']);
  if (d.action === 'sync') {
    F.clearContents(); F.appendRow(['Nama', 'Streak', 'Last', 'Hidup', 'Href']);
    if (d.friends.length) {
      const r = d.friends.map(f => [f.name, f.streak, f.last, f.lit, f.href || '']);
      F.getRange(2, 1, r.length, 5).setNumberFormat('@').setValues(r);
    }
    const A = sh('Akaun', ['Kunci', 'Nilai']);
    A.clearContents();
    A.getRange(1, 1, 4, 2).setValues([['Kunci', 'Nilai'], ['TikTok', d.tt || ''], ['Jumlah chat', d.friends.length], ['Sync terakhir', new Date().toISOString()]]);
    const L = sh('Log', ['Masa', 'Nama', 'Streak', 'Peristiwa']);
    (d.log || []).forEach(x => L.appendRow([x.t, x.n, x.s, x.e]));
    return out({ ok: true });
  }
  if (d.action === 'load') {
    const v = F.getDataRange().getValues().slice(1).filter(r => r[0]);
    const A = SpreadsheetApp.getActive().getSheetByName('Akaun');
    return out({ ok: true, tt: A ? A.getRange('B2').getValue() : '', friends: v.map(r => ({ name: String(r[0]), streak: r[1], last: String(r[2]), href: String(r[4] || '') })) });
  }
  return out({ ok: false, err: 'action tidak dikenali' });
}

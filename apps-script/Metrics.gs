// ISSUE 40 metrics and mailing administration
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action === 'subscribeForm') return issue40SubscribeForm_();
  if (p.action === 'counts' || p.action === 'track') {
    const cb = /^(issue40MetricsReceive|issue40CountsReceive)$/.test(p.callback || '') ? p.callback : '';
    let result = {};
    try {
      if (p.action === 'track') issue40Track_(p);
      result = {counts: issue40Counts_()};
    } catch (err) { result = {error:'통계를 불러오지 못했습니다.'}; }
    return ContentService.createTextOutput(cb ? cb + '(' + JSON.stringify(result) + ');' : JSON.stringify(result))
      .setMimeType(cb ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON);
  }
  const output = legacyDoGet_(e);
  if ((p.section === 'stats' || p.section === 'mailing') && typeof output.append === 'function') {
    output.append('<script>window.issue40RequestedSection="' + p.section + '";<\/script>');
  }
  return output;
}
function issue40Sheet_(name, headers) {
  const ss = databaseSheet_().getParent();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (!sh.getLastRow()) sh.appendRow(headers);
  return sh;
}
function issue40Track_(p) {
  if (!/^[a-zA-Z0-9_-]{16,100}$/.test(p.session || '')) return;
  const key = p.key === 'home' ? 'home' : String(p.key || '');
  if (key !== 'home' && !/^[a-zA-Z0-9_-]{1,160}$/.test(key)) return;
  const day = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const cache = CacheService.getScriptCache();
  const dedup = 'metric:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, day + ':' + key + ':' + p.session));
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if (cache.get(dedup)) return;
    const sh = issue40Sheet_('MetricsDaily', ['day','key','title','views']);
    const rows = sh.getDataRange().getValues();
    const i = rows.findIndex(function(r,n) { return n > 0 && issue40Day_(r[0]) === day && String(r[1]) === key; });
    const title = String(p.title || (key === 'home' ? '홈페이지' : key)).slice(0,180).replace(/^[=+@-]/,"'$&");
    if (i > 0) sh.getRange(i+1,4).setValue(Number(rows[i][3] || 0) + 1);
    else sh.appendRow([day,key,title,1]);
    cache.put(dedup,'1',21600);
  } finally { lock.releaseLock(); }
}
function issue40Day_(value) {
  return value instanceof Date ? Utilities.formatDate(value,'Asia/Seoul','yyyy-MM-dd') : String(value);
}
function issue40Counts_() {
  const sh = issue40Sheet_('MetricsDaily', ['day','key','title','views']);
  const counts = {};
  sh.getDataRange().getValues().slice(1).forEach(function(r) {
    const key = String(r[1]); if (/^[a-zA-Z0-9_-]{1,160}$/.test(key)) counts[key] = (counts[key] || 0) + Number(r[3] || 0);
  });
  return counts;
}
function getIssue40Stats(token) {
  requireSession_(token);
  const sh = issue40Sheet_('MetricsDaily', ['day','key','title','views']);
  const rows = sh.getDataRange().getValues().slice(1);
  const days = {}, articles = {}, totals = {home:0,articles:0};
  rows.forEach(function(r) {
    const day = issue40Day_(r[0]), key = String(r[1]), n = Number(r[3] || 0);
    if (!days[day]) days[day] = {day:day,home:0,articles:0};
    if (key === 'home') { days[day].home += n; totals.home += n; }
    else {
      days[day].articles += n; totals.articles += n;
      if (!articles[key]) articles[key] = {key:key,title:String(r[2]),views:0};
      articles[key].views += n;
    }
  });
  return {totals:totals,days:Object.values(days).sort(function(a,b){return b.day.localeCompare(a.day);}).slice(0,90),
    articles:Object.values(articles).sort(function(a,b){return b.views-a.views;})};
}
function subscribeIssue40(email, consent, website) {
  if (website) throw new Error('요청을 처리할 수 없습니다.');
  email = String(email || '').trim().toLowerCase();
  if (!consent || /^[=+@-]/.test(email) || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('이메일과 수집 동의를 확인해 주세요.');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const sh = issue40Sheet_('Mailing', ['email','registeredAt','status','consent']);
    const rows = sh.getDataRange().getValues();
    const i = rows.findIndex(function(r,n){return n > 0 && String(r[0]).toLowerCase() === email;});
    const row = [email,new Date().toISOString(),'active','뉴스레터 수신 및 이메일 수집 동의'];
    if (i > 0) sh.getRange(i+1,1,1,4).setValues([row]); else sh.appendRow(row);
    return {ok:true};
  } finally { lock.releaseLock(); }
}
function getIssue40Mailing(token) {
  requireSession_(token);
  return issue40Sheet_('Mailing',['email','registeredAt','status','consent']).getDataRange().getValues().slice(1)
    .map(function(r){return {email:String(r[0]),date:String(r[1]),status:String(r[2])};}).reverse();
}
function setIssue40MailingStatus(token, email, status) {
  requireSession_(token);
  if (status !== 'active' && status !== 'unsubscribed') throw new Error('상태를 확인해 주세요.');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const sh = issue40Sheet_('Mailing',['email','registeredAt','status','consent']);
    const rows = sh.getDataRange().getValues();
    const i = rows.findIndex(function(r,n){return n > 0 && String(r[0]) === String(email);});
    if (i < 1) throw new Error('접수 내역을 찾을 수 없습니다.');
    sh.getRange(i+1,3).setValue(status); return {ok:true};
  } finally { lock.releaseLock(); }
}
function issue40SubscribeForm_() {
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <style>body{margin:0;font:14px system-ui,sans-serif;color:#39352e;background:transparent}input[type=email]{width:100%;box-sizing:border-box;padding:10px;border:1px solid #8c8272;background:#f5f1e8}label{display:block;font-size:11px;margin:10px 0}button{width:100%;padding:11px;background:#292720;color:white;border:0;cursor:pointer}#msg{font-size:12px;margin-top:8px}</style></head>
  <body><form id="f"><input type="email" id="email" required placeholder="이메일 주소를 입력하세요" aria-label="이메일 주소">
  <input id="website" tabindex="-1" autocomplete="off" style="display:none">
  <label><input type="checkbox" id="consent" required> 뉴스레터 발송을 위한 이메일 수집 및 수신에 동의합니다.</label>
  <button id="submit">무료 뉴스레터 구독하기 →</button><div id="msg" role="status"></div></form>
  <script>document.getElementById('f').onsubmit=function(e){e.preventDefault();var b=document.getElementById('submit'),m=document.getElementById('msg');b.disabled=true;m.textContent='접수 중…';
  google.script.run.withSuccessHandler(function(){m.textContent='구독 신청이 접수되었습니다.';document.getElementById('f').reset();b.disabled=false;})
  .withFailureHandler(function(err){m.textContent='접수 실패. 잠시 후 다시 시도해 주세요.';b.disabled=false;})
  .subscribeIssue40(document.getElementById('email').value,document.getElementById('consent').checked,document.getElementById('website').value);};</script></body></html>`;
  return HtmlService.createHtmlOutput(html).setTitle('뉴스레터 구독').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

import fs from 'node:fs/promises';

const DAY = 86400000;
const KST = 9 * 3600000;
const candidates = [
  '40대 남자 코디','40대 남자 패션','40대 남자 겨울 코디','40대 남자 코트',
  '남자 겨울 코디','남자 코트','남자 패딩','남자 니트','남자 청바지',
  '남자 출근룩','남자 블레이저','남자 가디건','남자 운동화','남자 가방',
  '남자 셔츠','남자 비즈니스 캐주얼','남자 와이드 팬츠','남자 스니커즈'
];
const date = d => new Date(d + KST).toISOString().slice(0, 10);
function cutoff(now = Date.now()) {
  const local = new Date(now + KST);
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  let t = midnight - ((local.getUTCDay() + 1) % 7) * DAY;
  if (now + KST < t + 9 * 3600000) t -= 7 * DAY;
  return t - KST + 9 * 3600000;
}
const boundary = cutoff();
const end = boundary - 9 * 3600000 - 1;
const start = end - 13 * DAY;
const week = date(boundary);
if (process.argv.includes('--week-key')) {
  console.log(week);
  process.exit(0);
}
async function json(url, options = {}) {
  const r = await fetch(url, {...options, signal: AbortSignal.timeout(25000)});
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
const signals = new Map(candidates.map(k => [k, {}]));
const sources = {naver:'미설정', youtube:'미설정', google:'확인 전'};
const naverId = process.env.NAVER_CLIENT_ID;
const naverSecret = process.env.NAVER_CLIENT_SECRET;
if (naverId && naverSecret) {
  try {
    for (let i = 0; i < candidates.length; i += 4) {
      const batch = candidates.slice(i, i + 4);
      const terms = [...batch, '남자 패션'];
      const data = await json('https://openapi.naver.com/v1/datalab/search', {
        method:'POST', headers:{'Content-Type':'application/json','X-Naver-Client-Id':naverId,'X-Naver-Client-Secret':naverSecret},
        body:JSON.stringify({startDate:date(start),endDate:date(end),timeUnit:'date',
          keywordGroups:terms.map(k => ({groupName:k,keywords:[k]})),ages:['7','8'],device:'',gender:''})
      });
      for (const result of data.results || []) {
        if (!batch.includes(result.title)) continue;
        const values = (result.data || []).sort((a,b) => a.period.localeCompare(b.period)).map(x => Number(x.ratio) || 0);
        if (values.length !== 14) continue;
        const previous = values.slice(0,7).reduce((a,b) => a+b,0)/7;
        const current = values.slice(7).reduce((a,b) => a+b,0)/7;
        signals.get(result.title).naver = {previous,current,growth:previous > 0 ? (current/previous-1)*100 : null};
      }
    }
    sources.naver = '40대 검색지수';
  } catch (e) {
    sources.naver = '수집 실패';
    for (const v of signals.values()) delete v.naver;
    console.warn('Naver collection failed:', e.message);
  }
}
const ytKey = process.env.YOUTUBE_API_KEY;
if (ytKey) {
  try {
    const params = new URLSearchParams({part:'snippet',type:'video',regionCode:'KR',relevanceLanguage:'ko',
      q:'40대 남자 패션',publishedAfter:new Date(boundary - 14*DAY).toISOString(),
      publishedBefore:new Date(boundary).toISOString(),order:'viewCount',maxResults:'50',key:ytKey});
    const data = await json('https://www.googleapis.com/youtube/v3/search?' + params);
    for (const video of data.items || []) {
      const title = video.snippet?.title || '';
      for (const k of candidates) if (title.includes(k)) {
        const v = signals.get(k);
        v.youtube = (v.youtube || 0) + 1;
      }
    }
    sources.youtube = '관련 영상 제목';
  } catch (e) {
    sources.youtube = '수집 실패';
    console.warn('YouTube collection failed:', e.message);
  }
}
try {
  const response = await fetch('https://trends.google.com/trending/rss?geo=KR', {signal:AbortSignal.timeout(25000)});
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const xml = await response.text();
  const titles = [...xml.matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>/g)].map(m => m[1].replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&amp;/g,'&').trim());
  for (const k of candidates) if (titles.some(t => t.includes(k))) signals.get(k).google = true;
  sources.google = '한국 인기 급상승 검색어';
} catch (e) {
  sources.google = '수집 실패';
  console.warn('Google Trends collection failed:', e.message);
}
const ranked = [...signals].filter(([,v]) => v.naver?.current > 0 || v.youtube || v.google)
  .sort((a,b) => {
    const score = v => v.naver && v.naver.current > 0 ? (v.naver.growth === null ? 100 : Math.max(-100,Math.min(300,v.naver.growth))) + Math.min(3,v.youtube || 0)*2 + (v.google ? 3 : 0) : -1000 + (v.youtube || 0)*2 + (v.google ? 3 : 0);
    return score(b[1])-score(a[1]);
  }).slice(0,5).map(([keyword,v]) => {
    const labels = [];
    if (v.naver?.current > 0) labels.push(v.naver.growth === null ? '네이버 40대 검색지수 신규' : '네이버 40대 전주 대비 ' + (v.naver.growth >= 0 ? '+' : '') + Math.round(v.naver.growth) + '%');
    if (v.youtube) labels.push('유튜브 관련 영상 ' + v.youtube + '건');
    if (v.google) labels.push('구글 인기 검색어 확인');
    return {keyword,label:labels.join(' · ')};
  });
const output = {week,updatedAt:new Date().toISOString(),period:date(start+7*DAY)+' ~ '+date(end),
  sources, note:'네이버 40대 검색지수 중심 · 유튜브 영상 제목과 구글 한국 급상승 검색어 참고. 유튜브·구글은 연령별 검색량을 제공하지 않습니다.',
  items:ranked};
await fs.mkdir('data',{recursive:true});
await fs.writeFile('data/trends.json',JSON.stringify(output,null,2)+'\n');
if (process.env.GITHUB_OUTPUT) {
  const cacheable = sources.naver === '40대 검색지수' && sources.youtube === '관련 영상 제목' && sources.google !== '수집 실패';
  await fs.appendFile(process.env.GITHUB_OUTPUT,'cacheable='+cacheable+'\n');
}
console.log('Trend sources:',sources,'keywords:',ranked.length);

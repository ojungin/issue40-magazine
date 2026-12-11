const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'articles.json'), 'utf8'));
const base = data.baseUrl.replace(/\/$/, '');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const articles = (data.articles || []).filter(article => article.status === 'published');
const articlesDir = path.join(root, 'articles');
fs.mkdirSync(articlesDir, { recursive: true });
const urls = [`${base}/`];
for (const article of articles) {
  const url = `${base}/articles/${article.slug}.html`;
  urls.push(url);
  const body = (article.body || []).map(section => `<h2>${esc(section.heading)}</h2><p>${esc(section.text)}</p>`).join('');
  const sources = (article.sources || []).map(source => `<li><a href="${esc(source.url)}" rel="noopener noreferrer" target="_blank">${esc(source.title || source.url)}</a></li>`).join('');
  const sourceBlock = sources ? `<section class="source-list"><strong>확인 자료</strong><ul>${sources}</ul></section>` : '';
  const note = `<aside class="article-note"><strong>에디터 노트</strong><br>${esc(article.editorNote)}</aside>`;
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': url + '#article',
    headline: article.title,
    description: article.summary,
    articleSection: article.category,
    keywords: (article.tags || []).join(', '),
    inLanguage: 'ko-KR',
    datePublished: article.date,
    isAccessibleForFree: true,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    author: { '@type': 'Organization', name: 'ISSUE 40 편집부', url: base + '/' },
    publisher: { '@type': 'Organization', name: 'ISSUE 40', url: base + '/' },
    ...(article.image ? { image: article.image } : {})
  };
  const schemaJson = JSON.stringify(schema).replace(/</g, '\\u003c');
  const page = `<!doctype html><html lang="ko-KR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="${esc(article.summary)}"><meta name="robots" content="index,follow,max-image-preview:large"><meta name="author" content="ISSUE 40 편집부"><link rel="canonical" href="${esc(url)}"><link rel="alternate" hreflang="ko-KR" href="${esc(url)}"><meta property="og:type" content="article"><meta property="og:site_name" content="ISSUE 40"><meta property="og:locale" content="ko_KR"><meta property="og:url" content="${esc(url)}"><meta property="og:title" content="${esc(article.title)} | ISSUE 40"><meta property="og:description" content="${esc(article.summary)}"><meta name="twitter:card" content="summary"><meta name="twitter:title" content="${esc(article.title)} | ISSUE 40"><meta name="twitter:description" content="${esc(article.summary)}"><script type="application/ld+json">${schemaJson}</script><link rel="stylesheet" href="../assets/style.css"><title>${esc(article.title)} | ISSUE 40</title></head><body><header class="masthead"><a class="wordmark" href="../">ISSUE <span>40</span></a><span class="eyebrow">${esc(article.category)}</span><a class="about-link" href="../">HOME</a></header><main class="article-page"><a class="back" href="../">← BACK TO ISSUE 40</a><p class="eyebrow" style="margin-top:35px">${esc(article.category)} · ${esc(article.date)}</p><h1>${esc(article.title)}</h1><p class="article-deck" aria-label="핵심 답변">${esc(article.summary)}</p><div class="article-body">${body}${note}${sourceBlock}<p class="disclosure">${esc(article.disclosure)}</p></div></main><footer><a class="wordmark" href="../">ISSUE <span>40</span></a><span>GOOD CLOTHES, GOOD DAYS.</span></footer></body></html>`;
  fs.writeFileSync(path.join(articlesDir, `${article.slug}.html`), page, 'utf8');
}
fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(url => `<url><loc>${esc(url)}</loc></url>`).join('')}</urlset>\n`, 'utf8');
fs.writeFileSync(path.join(root, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`, 'utf8');
console.log(`Built ${urls.length - 1} article pages and search files.`);

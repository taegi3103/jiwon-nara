
import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

const SITE = 'https://jiwonara.com';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);
}

export async function onRequestGet({ params, env }) {
  const slug = params.slug;

  if (!/^[a-zA-Z0-9_-]+$/.test(slug)) {
    return new Response('Not Found', { status: 404 });
  }

  const response = await fetch(
    `${SITE}/posts/${slug}.md`,
    { cache: 'no-store' }
  );

  if (!response.ok) {
    return new Response('게시글을 불러올 수 없습니다.', {
      status: response.status
    });
  }

  const markdown = await response.text();
  const match = markdown.match(
    /^---\s*\r?\n([\s\S]*?)\r?\n---\s*/
  );

  if (!match) {
    return new Response('Not Found', { status: 404 });
  }

  const meta = {};

  for (const line of match[1].split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i < 0) continue;

    meta[line.slice(0, i).trim()] =
      line.slice(i + 1).trim()
        .replace(/^["']|["']$/g, '');
  }

  const title = escapeHtml(meta.title || slug);
  const description = escapeHtml(meta.description || '');
  const date = escapeHtml(meta.date || '');
  const image = /^https:\/\//i.test(meta.image || '')
    ? escapeHtml(meta.image)
    : '';

  const url = `${SITE}/article/${slug}`;

  const body = markdown.slice(match[0].length)
    .replace(/^#\s+.+\r?\n/, '')
    .trim();

  const content = sanitizeHtml(marked.parse(body), {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img']),
    allowedAttributes: {
      a: ['href', 'title'],
      img: ['src', 'alt', 'title']
    }
  });

  const templateResponse = await env.ASSETS.fetch(
    `${SITE}/index.html`
  );

  if (!templateResponse.ok) {
    return new Response('Template error', { status: 500 });
  }

  const template = await templateResponse.text();
  const styles = template.match(
    /<style>[\s\S]*?<\/style>/
  )?.[0] || '';

  const html = `<!DOCTYPE html>
<html lang="ko" data-theme="light">
<head>
<link rel="icon" type="image/x-icon" href="/favicon.ico">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | 지원나라</title>
<meta name="description" content="${description}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="지원나라">
<meta name="twitter:card" content="summary_large_image">
${date ? `<meta property="article:published_time" content="${date}">` : ''}
<meta property="og:type" content="article">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
${image ? `<meta property="og:image" content="${image}">` : ''}
<link rel="stylesheet" href="/css/pico.min.css">
${styles}
</head>
<body>
<header>
  <div class="header-inner">
    <a class="brand" href="/">지원나라</a>
    <p class="tagline">대한민국 정부 지원금과 복지정책을 한눈에</p>
  </div>
</header>
<main>
  <article class="article">
    <a class="back-link" href="/">← 전체 글 목록</a>
    <h1 class="article-title">${title}</h1>
    <div class="post-date">${date}</div>
    ${image ? `<img class="article-image" src="${image}" alt="${title}">` : ''}
    <div class="article-body">${content}</div>
    <p class="post-date">이 글은 참고 정보입니다. 신청 전 담당 기관의 최신 안내를 확인하세요. <a href="/disclaimer/">정책 정보 이용 안내</a></p>
    <div id="ad-article" hidden aria-label="광고"></div>
    <div class="share-actions"><button type="button" class="outline" id="share-post">공유하기</button><button type="button" class="outline" id="copy-post">링크 복사</button></div>
    <section class="related" id="related-posts" hidden><h2>관련 정책</h2></section>
  </article>
</main>
<footer class="site-footer"><strong>지원나라</strong><p><a href="/about/">사이트 소개</a> · <a href="/privacy/">개인정보처리방침</a> · <a href="/contact/">문의하기</a> · <a href="/disclaimer/">정책 정보 이용 안내</a></p><p>정부 공식기관이 아닌 정책 정보 제공 블로그입니다. 신청 전 공식 기관의 최신 안내를 확인하세요.</p><p>© 2026 지원나라 · <a href="/admin/">관리자 로그인</a></p></footer>
<script>
const copy = async button => { try { await navigator.clipboard.writeText(location.href); button.textContent = '링크 복사 완료'; } catch { button.textContent = '주소창에서 링크를 복사하세요'; } };
document.getElementById('copy-post').onclick = event => copy(event.currentTarget);
document.getElementById('share-post').onclick = async event => { const button = event.currentTarget; try { if (navigator.share) await navigator.share({title:document.title,url:location.href}); else await copy(button); } catch(error) { if(error.name !== 'AbortError') button.textContent = '공유할 수 없습니다'; } };
for (const table of document.querySelectorAll('.article-body table')) { const wrapper = document.createElement('div'); wrapper.className = 'table-wrap'; table.before(wrapper); wrapper.append(table); }
let applicationSection = false;
for (const element of document.querySelector('.article-body').children) {
  if (/^H[1-3]$/.test(element.tagName)) applicationSection = element.textContent.includes('공식 신청 바로가기');
  for (const link of element.querySelectorAll('a')) { if (link.origin !== location.origin) { link.target = '_blank'; link.rel = 'noopener noreferrer'; } if (applicationSection && /(^|\\.)go\\.kr$/i.test(link.hostname)) link.classList.add('apply-link'); }
}
(async () => {
 try {
  const response = await fetch('/sitemap.xml');
  if (!response.ok) return;
  const xml = new DOMParser().parseFromString(await response.text(),'application/xml');
  const urls = Array.from(xml.getElementsByTagName('loc')).map(node => node.textContent).filter(url => url.startsWith(location.origin + '/article/') && url !== location.origin + location.pathname).reverse().slice(0,3);
  const section = document.getElementById('related-posts');
  for (const url of urls) {
   const response = await fetch(url); if (!response.ok) continue;
   const doc = new DOMParser().parseFromString(await response.text(),'text/html');
   const title = doc.querySelector('h1')?.textContent; if (!title) continue;
   const link = document.createElement('a'); link.href = url; link.textContent = title; section.append(link);
  }
  if (section.querySelector('a')) section.hidden = false;
 } catch {}
})();
</script>
<script src="/js/blog-stats.js" defer></script>
</body>
</html>`;

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=UTF-8',
      'Cache-Control': 'no-cache'
    }
  });
}

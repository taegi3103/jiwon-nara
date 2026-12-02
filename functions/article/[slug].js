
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
<html lang="ko">
<head>
<link rel="icon" type="image/x-icon" href="/favicon.ico">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | 지원나라</title>
<meta name="description" content="${description}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
${image ? `<meta property="og:image" content="${image}">` : ''}
${styles}
</head>
<body>
<header>
  <div class="header-inner">
    <a class="brand" href="/">지원나라</a>
  </div>
</header>
<main>
  <article class="article">
    <a class="back-link" href="/">← 전체 글 목록</a>
    <h1 class="article-title">${title}</h1>
    <div class="post-date">${date}</div>
    ${image ? `<img class="article-image" src="${image}" alt="${title}">` : ''}
    <div class="article-body">${content}</div>
  </article>
</main>
</body>
</html>`;

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=UTF-8',
      'Cache-Control': 'no-cache'
    }
  });
}

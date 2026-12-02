export async function onRequestGet({ env }) {
  const site = 'https://jiwonara.com';

  const response = await fetch(
    'https://api.github.com/repos/taegi3103/jiwon-nara/contents/posts?ref=main',
    {
      headers: {
        'Authorization': `Bearer ${env.GITHUB_TOKEN}`,
        'User-Agent': 'jiwonara-sitemap',
        'Accept': 'application/vnd.github+json'
      }
    }
  );

  if (!response.ok) {
    return new Response('GitHub API error: ' + response.status, {
      status: 503
    });
  }

  const files = await response.json();

  const urls = [
    `${site}/`,
    ...["about","privacy","contact","disclaimer"].map(page => `${site}/${page}/`),
    ...files
      .filter(file =>
        file.type === 'file' &&
        /^[a-zA-Z0-9_-]+\.md$/.test(file.name)
      )
      .map(file =>
        `${site}/article/${file.name.replace(/\.md$/, '')}`
      )
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(url => `  <url><loc>${url}</loc></url>`),
    '</urlset>'
  ].join('\n');

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=UTF-8',
      'Cache-Control': 'public, max-age=3600'
    }
  });
}

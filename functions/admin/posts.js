const API =
  'https://api.github.com/repos/taegi3103/jiwon-nara/contents/posts';

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store'
    }
  });
}

function validFilename(name) {
  return typeof name === 'string' &&
    /^[a-zA-Z0-9_-]+\.md$/.test(name);
}

function encodeContent(content) {
  const bytes = new TextEncoder().encode(content);
  let binary = '';

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
}

function decodeContent(content) {
  const bytes = Uint8Array.from(
    atob(content.replace(/\s/g, '')),
    c => c.charCodeAt(0)
  );

  return new TextDecoder().decode(bytes);
}

export async function onRequest(context) {
  const { request, env, data } = context;

  if (!data.email) {
    return json({ error: '인증이 필요합니다.' }, 401);
  }

  if (!env.GITHUB_TOKEN) {
    return json({ error: 'GitHub 설정이 없습니다.' }, 500);
  }

  const headers = {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'jiwonara-admin',
    'X-GitHub-Api-Version': '2022-11-28'
  };

  const url = new URL(request.url);
  const filename = url.searchParams.get('filename');

  if (filename !== null && !validFilename(filename)) {
    return json({ error: '잘못된 파일 이름입니다.' }, 400);
  }

  try {
    // 게시글 목록 및 개별 게시글 조회
    if (request.method === 'GET') {
      const endpoint = filename
        ? `${API}/${encodeURIComponent(filename)}?ref=main`
        : `${API}?ref=main`;

      const response = await fetch(endpoint, {
  headers,
  cache: 'no-store'
});

      if (!response.ok) {
        return json({
          error: '게시글 조회 실패',
          status: response.status
        }, response.status);
      }

      const result = await response.json();

      if (!filename) {
        const posts = result
          .filter(file =>
            file.type === 'file' &&
            validFilename(file.name)
          )
          .map(file => ({
            filename: file.name,
            sha: file.sha
          }))
          .sort((a, b) =>
            b.filename.localeCompare(a.filename)
          );

        return json(posts);
      }

      return json({
        filename: result.name,
        sha: result.sha,
        content: decodeContent(result.content)
      });
    }

    // 수정 및 삭제 요청 확인
    if (!['PUT', 'DELETE'].includes(request.method)) {
      return json({ error: '허용되지 않은 요청입니다.' }, 405);
    }

    if (!filename) {
      return json({ error: '파일 이름이 필요합니다.' }, 400);
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return json({ error: '잘못된 요청 데이터입니다.' }, 400);
    }

    if (!body || !/^[a-f0-9]{40}$/.test(body.sha || '')) {
      return json({ error: '유효한 SHA가 필요합니다.' }, 400);
    }

    const payload = {
      sha: body.sha,
      branch: 'main'
    };

    // 게시글 수정
    if (request.method === 'PUT') {
      if (
        typeof body.content !== 'string' ||
        !body.content.trim()
      ) {
        return json({ error: '본문을 입력하세요.' }, 400);
      }

      payload.message = `Update post: ${filename}`;
      payload.content = encodeContent(body.content);
    }

    // 게시글 삭제
    if (request.method === 'DELETE') {
      payload.message = `Delete post: ${filename}`;
    }

    const response = await fetch(
      `${API}/${encodeURIComponent(filename)}`,
      {
        method: request.method,
        headers,
        body: JSON.stringify(payload)
      }
    );

    if (!response.ok) {
      return json({
        error: response.status === 409
          ? '게시글이 변경되었습니다. 다시 불러오세요.'
          : 'GitHub 처리 실패',
        status: response.status
      }, response.status);
    }

    return json({
      success: true,
      message: request.method === 'DELETE'
        ? '게시글이 삭제되었습니다.'
        : '게시글이 수정되었습니다.'
    });

  } catch {
    return json({ error: '서버 처리 오류입니다.' }, 500);
  }
}

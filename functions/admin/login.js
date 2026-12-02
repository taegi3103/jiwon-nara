
const encoder = new TextEncoder();

export async function onRequest({ request, env }) {
  const headers = {
    'Content-Type': 'text/html; charset=UTF-8',
    'Cache-Control': 'no-store'
  };

  if (request.method === 'GET') {
    return new Response(`<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>지원나라 관리자 로그인</title>
<style>
body {
  font-family: sans-serif;
  background: #f5f7fa;
  display: grid;
  place-items: center;
  min-height: 100vh;
  margin: 0;
}
form {
  width: min(340px, 80vw);
  background: white;
  padding: 32px;
  border: 1px solid #ddd;
  border-radius: 12px;
}
h2 { color: #087e99; }
input, button {
  box-sizing: border-box;
  width: 100%;
  padding: 14px;
  margin-top: 14px;
  border-radius: 6px;
  font-size: 16px;
}
input { border: 1px solid #ccc; }
button {
  background: #087e99;
  color: white;
  border: 0;
  cursor: pointer;
}
a { color: #666; }
</style>
</head>
<body>
<form method="POST">
<h2>지원나라 관리자</h2>
<p>관리자 비밀번호를 입력하세요.</p>
<input type="password" name="password"
 autocomplete="current-password"
 placeholder="비밀번호" required>
<button type="submit">로그인</button>
<p><a href="/">홈페이지로 돌아가기</a></p>
</form>
</body>
</html>`, { headers });
  }

  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', {
      status: 405
    });
  }

  if (request.headers.get('Origin') !==
      'https://jiwonara.com') {
    return new Response('Forbidden', { status: 403 });
  }

  if (!env.ADMIN_PASSWORD || !env.ADMIN_SESSION_SECRET) {
    return new Response('인증 설정 오류', {
      status: 500,
      headers
    });
  }

  const form = await request.formData();
  const password = String(form.get('password') || '');

  const hash = async value => new Uint8Array(
    await crypto.subtle.digest(
      'SHA-256', encoder.encode(value)
    )
  );

  const a = await hash(password);
  const b = await hash(env.ADMIN_PASSWORD);

  let difference = 0;

  for (let i = 0; i < a.length; i++) {
    difference |= a[i] ^ b[i];
  }

  if (difference !== 0) {
    return new Response(
      '비밀번호가 올바르지 않습니다. <a href="/admin/login">다시 시도</a>',
      { status: 401, headers }
    );
  }

  const expires = Math.floor(Date.now() / 1000) + 86400;

  const payload = `${expires}.${crypto.randomUUID()}`;

  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(env.ADMIN_SESSION_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = new Uint8Array(
    await crypto.subtle.sign(
      'HMAC', key, encoder.encode(payload)
    )
  );

  const token = payload + '.' +
    Array.from(signature, byte =>
      byte.toString(16).padStart(2, '0')
    ).join('');

  return new Response(null, {
    status: 303,
    headers: {
      'Location': '/admin/',
      'Cache-Control': 'no-store',
      'Set-Cookie':
        `admin_session=${token}; Path=/admin/; Max-Age=86400; HttpOnly; Secure; SameSite=Strict`
    }
  });
}

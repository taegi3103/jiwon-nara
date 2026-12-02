
const SITE = 'https://jiwonara.com';
const encoder = new TextEncoder();

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);

  if (url.origin !== SITE) {
    return new Response('Forbidden', { status: 403 });
  }

  if (!['GET', 'HEAD'].includes(request.method)) {
    if (request.headers.get('Origin') !== SITE) {
      return new Response('Forbidden', { status: 403 });
    }
  }

  if (!env.ADMIN_PASSWORD || !env.ADMIN_SESSION_SECRET) {
    return new Response('Authentication configuration error', {
      status: 500
    });
  }

  if (url.pathname === '/admin/login') {
    return next();
  }

  const cookie = request.headers.get('Cookie') || '';

  const token = cookie
    .split(';')
    .map(value => value.trim())
    .find(value => value.startsWith('admin_session='))
    ?.slice('admin_session='.length);

  let valid = false;

  if (token) {
    try {
      const [expires, nonce, signature, ...rest] =
        token.split('.');

      const now = Math.floor(Date.now() / 1000);

      if (
        rest.length === 0 &&
        /^\d+$/.test(expires) &&
        Number(expires) > now &&
        Number(expires) <= now + 86400 &&
        /^[a-f0-9-]{36}$/.test(nonce) &&
        /^[a-f0-9]{64}$/.test(signature)
      ) {
        const key = await crypto.subtle.importKey(
          'raw',
          encoder.encode(env.ADMIN_SESSION_SECRET),
          { name: 'HMAC', hash: 'SHA-256' },
          false,
          ['verify']
        );

        const bytes = Uint8Array.from(
          signature.match(/.{2}/g),
          value => parseInt(value, 16)
        );

        valid = await crypto.subtle.verify(
          'HMAC',
          key,
          bytes,
          encoder.encode(`${expires}.${nonce}`)
        );
      }
    } catch {
      valid = false;
    }
  }

  if (!valid) {
    if (url.pathname === '/admin/posts') {
      return Response.json(
        { error: '로그인이 필요합니다.' },
        {
          status: 401,
          headers: { 'Cache-Control': 'no-store' }
        }
      );
    }

    return new Response(null, {
      status: 303,
      headers: {
        'Location': '/admin/login',
        'Cache-Control': 'no-store'
      }
    });
  }

  context.data.email = 'admin';

  const response = await next();
  const headers = new Headers(response.headers);

  headers.set('Cache-Control', 'no-store');

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

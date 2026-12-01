function decodeBase64Url(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

function decodeJSON(value) {
  return JSON.parse(
    new TextDecoder().decode(decodeBase64Url(value))
  );
}

export async function onRequest(context) {
  const { request, env, next } = context;

  const url = new URL(request.url);

  if (url.hostname !== 'jiwonara.com') {
    return new Response('Forbidden', { status: 403 });
  }

  const token = request.headers.get('Cf-Access-Jwt-Assertion');

  if (!token) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const issuer = `https://${env.CF_ACCESS_TEAM_DOMAIN}`;
    const audience = env.CF_ACCESS_AUD;

    if (!env.CF_ACCESS_TEAM_DOMAIN || !audience) {
      throw new Error('Missing authentication configuration');
    }

    const parts = token.split('.');

    if (parts.length !== 3) {
      throw new Error('Invalid token');
    }

    const [headerPart, payloadPart, signaturePart] = parts;

    const header = decodeJSON(headerPart);
    const payload = decodeJSON(payloadPart);

    if (header.alg !== 'RS256' || !header.kid) {
      throw new Error('Invalid algorithm');
    }

    const now = Math.floor(Date.now() / 1000);

    if (
      payload.iss !== issuer ||
      !Array.isArray(payload.aud) ||
      !payload.aud.includes(audience) ||
      typeof payload.exp !== 'number' ||
      payload.exp <= now ||
      (payload.nbf && payload.nbf > now)
    ) {
      throw new Error('Invalid token claims');
    }

    const response = await fetch(
      `${issuer}/cdn-cgi/access/certs`
    );

    if (!response.ok) {
      throw new Error('Unable to retrieve public keys');
    }

    const { keys } = await response.json();

    const jwk = keys.find(key => key.kid === header.kid);

    if (!jwk) {
      throw new Error('Unknown signing key');
    }

    const publicKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      {
        name: 'RSASSA-PKCS1-v1_5',
        hash: 'SHA-256'
      },
      false,
      ['verify']
    );

    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      publicKey,
      decodeBase64Url(signaturePart),
      new TextEncoder().encode(
        `${headerPart}.${payloadPart}`
      )
    );

    if (!valid || !payload.email) {
      throw new Error('Invalid authentication');
    }

    if (!['GET', 'HEAD'].includes(request.method)) {
      if (request.headers.get('Origin') !== 'https://jiwonara.com') {
        return new Response('Forbidden', { status: 403 });
      }
    }

    context.data.email = payload.email;

  } catch {
    return new Response('Unauthorized', {
      status: 401
    });
  }

  const response = await next();
  const headers = new Headers(response.headers);

  headers.set('Cache-Control', 'no-store');

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

export async function onRequestPost({ request }) {
  if (request.headers.get('Origin') !==
      'https://jiwonara.com') {
    return new Response('Forbidden', { status: 403 });
  }

  return new Response(null, {
    status: 303,
    headers: {
      'Location': '/',
      'Cache-Control': 'no-store',
      'Set-Cookie':
        'admin_session=; Path=/admin/; Max-Age=0; HttpOnly; Secure; SameSite=Strict'
    }
  });
}

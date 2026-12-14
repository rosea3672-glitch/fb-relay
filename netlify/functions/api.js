const FIREBASE_ORIGIN =
  'https://firebuffalo-7a459-default-rtdb.asia-southeast1.firebasedatabase.app';

const ALLOWED_ROOTS = new Set([
  'users',
  'deposits',
  'withdrawals',
  'support_chats',
  'rooms',
  'admin_config',
]);

const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

exports.handler = async (event) => {
  const method = (event.httpMethod || 'GET').toUpperCase();

  if (method === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }

  if (!ALLOWED_METHODS.has(method)) {
    return {
      statusCode: 405,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  const cleanedPath = (event.path || '/').replace(
    /^\/\.netlify\/functions\/api(?=\/|$)/,
    ''
  );
  const segments = cleanedPath.split('/').filter(Boolean);
  const rootName = (segments[0] || '').replace(/\.json$/, '');
  const isAllowedPath =
    segments.length > 0 &&
    ALLOWED_ROOTS.has(rootName) &&
    cleanedPath.endsWith('.json');

  if (!isAllowedPath) {
    return {
      statusCode: 403,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Path not allowed' }),
    };
  }

  const search = event.rawQuery ? `?${event.rawQuery}` : '';
  const targetUrl = FIREBASE_ORIGIN + cleanedPath + search;
  const hasBody = method !== 'GET' && method !== 'HEAD' && event.body != null;
  const body = hasBody
    ? event.isBase64Encoded
      ? Buffer.from(event.body, 'base64')
      : Buffer.from(event.body, 'utf8')
    : undefined;

  const upstream = await fetch(targetUrl, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body,
    redirect: 'follow',
  });

  const data = Buffer.from(await upstream.arrayBuffer());
  return {
    statusCode: upstream.status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
    body: data.toString('utf8'),
  };
};

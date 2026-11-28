exports.handler = async (event) => {
  const reply = (statusCode, data) => ({statusCode, headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control': statusCode === 200 ? 'public, max-age=60, s-maxage=300' : 'no-store'}, body: JSON.stringify(data)});
  if (event.httpMethod !== 'GET') return reply(405,{error:'Method not allowed'});
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  const id = process.env.INSTAGRAM_ACCOUNT_ID;
  const version = process.env.INSTAGRAM_API_VERSION || 'v24.0';
  if (!token || !/^\d+$/.test(id || '') || !/^v\d+\.\d+$/.test(version)) return reply(503,{error:'Instagram configuration missing or invalid'});
  // Unified Login uses the Facebook Graph API. Never return the token to the browser.
  const url = new URL(`https://graph.facebook.com/${version}/${id}/media`);
  url.searchParams.set('fields','id,caption,media_type,permalink,timestamp');
  url.searchParams.set('limit','12');
  try {
    const response = await fetch(url,{headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(10000)});
    const result = await response.json();
    if (!response.ok || !Array.isArray(result.data)) {
      return reply(502,{error:'Instagram API request failed',metaCode:result.error?.code,metaSubcode:result.error?.error_subcode});
    }
    const posts = result.data.filter(p => typeof p.permalink === 'string' && p.timestamp).sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp)).slice(0,3).map(({id,caption,media_type,permalink,timestamp})=>({id,caption,media_type,permalink,timestamp}));
    return reply(200,{posts});
  } catch { return reply(502,{error:'Instagram connection failed'}); }
};

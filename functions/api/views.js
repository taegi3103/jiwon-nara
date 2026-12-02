// Optional D1 binding: BLOG_STATS. No visitor identifiers are stored.
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function onRequestGet({env}) {
  if (!env.BLOG_STATS) return json({enabled:false,posts:[]});
  const {results} = await env.BLOG_STATS.prepare("SELECT slug, SUM(views) AS views FROM daily_views WHERE day >= date('now','-29 days') AND slug <> '__home__' GROUP BY slug ORDER BY views DESC, slug LIMIT 20").all();
  return json({enabled:true,posts:results});
}
export async function onRequestPost({request,env}) {
  if (!env.BLOG_STATS) return json({enabled:false});
  if (request.headers.get('Origin') !== 'https://jiwonara.com') return json({},403);
  let slug; try { ({slug}=await request.json()); } catch { return json({},400); }
  if (typeof slug !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(slug)) return json({},400);
  if (slug !== '__home__') {
    const asset=await env.ASSETS.fetch('https://jiwonara.com/posts/'+slug+'.md');
    if (!asset.ok || !(await asset.text()).startsWith('---')) return json({},404);
  }
  await env.BLOG_STATS.prepare("INSERT INTO daily_views(day,slug,views) VALUES(date('now'),?,1) ON CONFLICT(day,slug) DO UPDATE SET views=views+1").bind(slug).run();
  return json({enabled:true});
}

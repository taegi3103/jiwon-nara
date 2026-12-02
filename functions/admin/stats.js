export async function onRequestGet({env,data}) {
 if (!data.email) return new Response('Unauthorized',{status:401});
 if (!env.BLOG_STATS) return Response.json({enabled:false});
 const {results}=await env.BLOG_STATS.prepare("SELECT day, SUM(views) AS views FROM daily_views WHERE day >= date('now','-29 days') GROUP BY day ORDER BY day DESC").all();
 return Response.json({enabled:true,daily:results},{headers:{'Cache-Control':'no-store'}});
}

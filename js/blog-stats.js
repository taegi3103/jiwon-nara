(() => {
 const match=location.pathname.match(/^\/article\/([a-zA-Z0-9_-]+)\/?$/);
 const legacy=location.hash.match(/^#post=([a-zA-Z0-9_-]+)\.md$/);
 const slug=match?.[1] || legacy?.[1] || (location.pathname==='/'?'__home__':null);
 if (!slug) return;
 fetch('/api/views',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug}),keepalive:true}).catch(()=>{});
})();

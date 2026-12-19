export async function onRequestGet({env}){
 if(!env.SUBS)return Response.json({ok:false});
 const [v,s]=await Promise.all([env.SUBS.get('official-status'),env.SUBS.get('committee-schedule')]);
 const out=v?JSON.parse(v):{ok:false};
 out.schedule=s?JSON.parse(s):null;
 return Response.json(out);}

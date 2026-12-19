export async function onRequestGet({env}){
 // 預覽站只讀公開議事資料，不連正式站的訂閱資料庫。
 if(env.PUBLIC_STATUS_URL)return fetch(env.PUBLIC_STATUS_URL);
 if(!env.SUBS)return Response.json({ok:false});
 const [v,s]=await Promise.all([env.SUBS.get('official-status'),env.SUBS.get('committee-schedule')]);
 const out=v?JSON.parse(v):{ok:false};
 out.schedule=s?JSON.parse(s):null;
 return Response.json(out);}

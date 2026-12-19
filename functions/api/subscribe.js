export async function onRequestGet({request,env}){
 const id=new URL(request.url).searchParams.get('id')||'';
 if(!env.SUBS||!id)return Response.json({ok:false,items:[]});
 const v=await env.SUBS.get('sub:'+id);return Response.json({ok:true,items:v?JSON.parse(v):[]});}
export async function onRequestPost({request,env}){
 const {id,items}=await request.json().catch(()=>({}));
 if(!env.SUBS||!id||!Array.isArray(items))return Response.json({ok:false},{status:400});
 await env.SUBS.put('sub:'+id,JSON.stringify(items.slice(0,100)));
 return Response.json({ok:true,count:items.length});}

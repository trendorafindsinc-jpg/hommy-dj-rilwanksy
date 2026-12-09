import {schema,db,body,json,requireAdmin} from "./_lib.js";
export default async function handler(req,res){
 try{
  await schema();const s=db();
  if(req.method==="GET"){
   const kind=String(req.query.kind||"");
   if(!["music","event","gallery"].includes(kind))return json(res,400,{error:"Invalid content type"});
   const wantsAdmin=String(req.query.admin||"")==="1";
   const user=wantsAdmin?await requireAdmin(req,res):null;
   if(wantsAdmin&&!user)return;
   let items;
   if(kind==="music"&&user)items=await s`SELECT id,kind,title,detail,url,description,event_date AS date,artist,category,artwork_url,platform,featured,published FROM content_items WHERE kind=${kind} ORDER BY featured DESC,created_at DESC`;
   else if(kind==="music")items=await s`SELECT id,kind,title,detail,url,description,event_date AS date,artist,category,artwork_url,platform,featured,published FROM content_items WHERE kind=${kind} AND published=TRUE ORDER BY featured DESC,created_at DESC`;
   else if(user)items=await s`SELECT id,kind,title,detail,url,description,event_date AS date,published FROM content_items WHERE kind=${kind} ORDER BY created_at DESC`;
   else items=await s`SELECT id,kind,title,detail,url,description,event_date AS date FROM content_items WHERE kind=${kind} AND published=TRUE ORDER BY created_at DESC`;
   return json(res,200,{items});
  }
  const user=await requireAdmin(req,res);if(!user)return;
  if(req.method==="POST"){
   const b=await body(req);
   if(!["music","event","gallery"].includes(b.kind)||!String(b.title||"").trim())return json(res,400,{error:"A title and valid content type are required"});
   const date=b.kind==="event"&&b.url?b.url:null;
   const url=b.kind==="event"?"":(b.url||"");
   const rows=await s`INSERT INTO content_items(kind,title,detail,url,description,event_date,artist,category,artwork_url,platform,featured,published) VALUES(${b.kind},${String(b.title).trim()},${b.detail||""},${url},${b.description||""},${date},${b.artist||"Hommy DJ Rilwanksy"},${b.category||b.detail||"Mix"},${b.artwork_url||""},${b.platform||"Audiomack"},${Boolean(b.featured)},${b.published!==false}) RETURNING id`;
   return json(res,201,{ok:true,id:rows[0].id});
  }
  if(req.method==="PATCH"){
   const b=await body(req);if(!b.id)return json(res,400,{error:"Item id required"});
   const featured=typeof b.featured==="boolean"?b.featured:null;
   const published=typeof b.published==="boolean"?b.published:null;
   const rows=await s`UPDATE content_items SET featured=COALESCE(${featured},featured),published=COALESCE(${published},published),updated_at=NOW() WHERE id=${b.id} AND kind='music' RETURNING id`;
   if(!rows.length)return json(res,404,{error:"Music item not found"});
   return json(res,200,{ok:true});
  }
  if(req.method==="DELETE"){
   const b=await body(req);if(!b.id)return json(res,400,{error:"Item id required"});
   await s`DELETE FROM content_items WHERE id=${b.id}`;return json(res,200,{ok:true});
  }
  return json(res,405,{error:"Method not allowed"});
 }catch(e){console.error(e);return json(res,500,{error:"Content service unavailable"});}
}
import {schema,db,body,json,requireAdmin} from "./_lib.js";
const statuses=["requested","approved","active","paused","completed","rejected"];
const payments=["unpaid","pending","paid","refunded"];
export default async function handler(req,res){
 try{
  await schema();const s=db();
  if(req.method==="POST"){
   const b=await body(req);
   const required=["artist_name","contact_name","email","phone","song_title","streaming_url"];
   if(required.some(k=>!String(b[k]||"").trim()))return json(res,400,{error:"Please complete all required artist, contact and track details"});
   let u;try{u=new URL(b.streaming_url)}catch{return json(res,400,{error:"Enter a valid streaming link"});}
   if(u.protocol!=="https:")return json(res,400,{error:"Streaming links must use HTTPS"});
   const days=Math.max(1,Math.min(90,Number.parseInt(b.duration_days,10)||7));
   const budget=Math.max(0,Math.min(100000000,Number.parseInt(b.budget_ngn,10)||0));
   const rows=await s`INSERT INTO ad_campaigns(artist_name,contact_name,email,phone,song_title,streaming_url,artwork_url,campaign_type,budget_ngn,duration_days) VALUES(${String(b.artist_name).trim()},${String(b.contact_name).trim()},${String(b.email).trim().toLowerCase()},${String(b.phone).trim()},${String(b.song_title).trim()},${u.toString()},${b.artwork_url||""},${b.campaign_type||"featured"},${budget},${days}) RETURNING id`;
   return json(res,201,{ok:true,id:rows[0].id,message:"Your promotion request has been received. RLS Nation will contact you to confirm the package and price before payment."});
  }
  if(req.method==="GET"&&String(req.query.admin||"")!=="1"){const items=await s`SELECT id,artist_name,song_title,streaming_url,artwork_url,campaign_type,ends_at FROM ad_campaigns WHERE status='active' AND payment_status='paid' AND (starts_at IS NULL OR starts_at<=CURRENT_DATE) AND (ends_at IS NULL OR ends_at>=CURRENT_DATE) ORDER BY created_at DESC`;return json(res,200,{items});}
  const user=await requireAdmin(req,res);if(!user)return;
  if(req.method==="GET"){
   const items=await s`SELECT id,artist_name,contact_name,email,phone,song_title,streaming_url,artwork_url,campaign_type,budget_ngn,duration_days,status,payment_status,starts_at,ends_at,created_at FROM ad_campaigns ORDER BY created_at DESC`;
   return json(res,200,{items});
  }
  if(req.method==="PATCH"){
   const b=await body(req);if(!b.id)return json(res,400,{error:"Campaign id required"});
   if(b.status&&!statuses.includes(b.status))return json(res,400,{error:"Invalid campaign status"});
   if(b.payment_status&&!payments.includes(b.payment_status))return json(res,400,{error:"Invalid payment status"});
   const rows=await s`UPDATE ad_campaigns SET status=COALESCE(${b.status||null},status),payment_status=COALESCE(${b.payment_status||null},payment_status),starts_at=COALESCE(${b.starts_at||null},starts_at),ends_at=COALESCE(${b.ends_at||null},ends_at) WHERE id=${b.id} RETURNING id`;
   if(!rows.length)return json(res,404,{error:"Campaign not found"});
   return json(res,200,{ok:true});
  }
  return json(res,405,{error:"Method not allowed"});
 }catch(e){console.error(e);return json(res,500,{error:"Promotion service unavailable"});}
}
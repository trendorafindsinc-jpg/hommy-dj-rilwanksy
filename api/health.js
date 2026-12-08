import {schema,db,json} from "./_lib.js";
export default async function handler(req,res){try{await schema();const r=await db()`SELECT NOW() AS time`;return json(res,200,{ok:true,database:"connected",time:r[0].time});}catch(e){console.error(e);return json(res,503,{ok:false,database:"unavailable"});}}

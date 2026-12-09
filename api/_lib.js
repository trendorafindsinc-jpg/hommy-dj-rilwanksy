import postgres from "postgres";
import bcrypt from "bcryptjs";
import { randomBytes, createHash } from "node:crypto";

let client;
export function db(){
  if(!process.env.DATABASE_URL)throw new Error("DATABASE_URL is not configured");
  if(!client)client=postgres(process.env.DATABASE_URL,{max:1,idle_timeout:20,connect_timeout:10,prepare:false});
  return client;
}

// Schema changes are deployed only through reviewed, versioned SQL migrations.
export async function schema(){db();}
export async function json(res,status,data){res.status(status).setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(data));}
export async function body(req){
  if(req.body&&typeof req.body==="object")return req.body;
  let raw="";
  for await(const c of req){raw+=c;if(raw.length>16384)throw new Error("Request body too large");}
  try{return JSON.parse(raw||"{}");}catch{return {};}
}
export const tokenDigest=value=>createHash("sha256").update(value).digest("hex");
export async function createSession(user){
  const token=randomBytes(32).toString("base64url");
  const expiresAt=new Date(Date.now()+7*24*60*60*1000);
  await db()`INSERT INTO admin_sessions(admin_user_id,token_hash,expires_at) VALUES(${user.id},${tokenDigest(token)},${expiresAt})`;
  return {token,expiresAt};
}
function requestToken(req){
  return (req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("rls_session="))?.slice("rls_session=".length)||"";
}
export async function auth(req){
  const token=requestToken(req);
  if(!token)return null;
  const hash=tokenDigest(token);
  const rows=await db()`SELECT u.id,u.email FROM admin_sessions s JOIN admin_users u ON u.id=s.admin_user_id WHERE s.token_hash=${hash} AND s.revoked_at IS NULL AND s.expires_at>NOW() AND u.is_active=TRUE LIMIT 1`;
  if(!rows.length)return null;
  await db()`UPDATE admin_sessions SET last_seen_at=NOW() WHERE token_hash=${hash}`;
  return {id:rows[0].id,email:rows[0].email};
}
export async function revokeSession(req){
  const token=requestToken(req);
  if(token)await db()`UPDATE admin_sessions SET revoked_at=NOW() WHERE token_hash=${tokenDigest(token)} AND revoked_at IS NULL`;
}
export async function revokeAllSessions(userId){
  await db()`UPDATE admin_sessions SET revoked_at=NOW() WHERE admin_user_id=${userId} AND revoked_at IS NULL`;
}
export async function requireAdmin(req,res){
  const user=await auth(req);
  if(!user){await json(res,401,{error:"Please sign in to continue"});return null;}
  return user;
}
export async function hashPassword(password){return bcrypt.hash(password,12);}
export async function checkPassword(password,hash){return bcrypt.compare(password,hash);}

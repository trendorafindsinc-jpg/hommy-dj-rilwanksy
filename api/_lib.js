import postgres from "postgres";
import bcrypt from "bcryptjs";
import { randomBytes, createHash } from "node:crypto";

let client;
export function db(){
  if(!process.env.DATABASE_URL)throw new Error("DATABASE_URL is not configured");
  if(!client)client=postgres(process.env.DATABASE_URL,{max:1,idle_timeout:20,connect_timeout:10,prepare:false});
  return client;
}
export async function schema(){
  const s=db();
  await s.unsafe("CREATE TABLE IF NOT EXISTS admin_users(id BIGSERIAL PRIMARY KEY,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),password_changed_at TIMESTAMPTZ,last_login_at TIMESTAMPTZ,is_active BOOLEAN NOT NULL DEFAULT TRUE)");
  await s.unsafe("CREATE UNIQUE INDEX IF NOT EXISTS admin_users_single_owner_idx ON admin_users ((TRUE))");
  await s.unsafe("CREATE TABLE IF NOT EXISTS admin_sessions(id BIGSERIAL PRIMARY KEY,admin_user_id BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,token_hash CHAR(64) NOT NULL UNIQUE,expires_at TIMESTAMPTZ NOT NULL,revoked_at TIMESTAMPTZ,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),last_seen_at TIMESTAMPTZ)");
  await s.unsafe("CREATE INDEX IF NOT EXISTS admin_sessions_active_lookup_idx ON admin_sessions(token_hash,expires_at) WHERE revoked_at IS NULL");
  await s.unsafe("CREATE TABLE IF NOT EXISTS auth_login_attempts(id BIGSERIAL PRIMARY KEY,email TEXT NOT NULL,ip_address INET,succeeded BOOLEAN NOT NULL DEFAULT FALSE,attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
  await s.unsafe("CREATE INDEX IF NOT EXISTS auth_login_attempts_email_time_idx ON auth_login_attempts(email,attempted_at DESC)");
  await s.unsafe("CREATE TABLE IF NOT EXISTS content_items(id BIGSERIAL PRIMARY KEY,kind TEXT NOT NULL CHECK(kind IN ('music','event','gallery')),title TEXT NOT NULL,detail TEXT DEFAULT '',url TEXT DEFAULT '',description TEXT DEFAULT '',event_date DATE,created_at TIMESTAMPTZ DEFAULT NOW(),updated_at TIMESTAMPTZ DEFAULT NOW())");
  await s.unsafe("ALTER TABLE content_items ADD COLUMN IF NOT EXISTS artist TEXT DEFAULT 'Hommy DJ Rilwanksy', ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'Mix', ADD COLUMN IF NOT EXISTS artwork_url TEXT DEFAULT '', ADD COLUMN IF NOT EXISTS platform TEXT DEFAULT 'Audiomack', ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT FALSE, ADD COLUMN IF NOT EXISTS published BOOLEAN NOT NULL DEFAULT TRUE");
  await s.unsafe("CREATE TABLE IF NOT EXISTS ad_campaigns(id BIGSERIAL PRIMARY KEY,artist_name TEXT NOT NULL,contact_name TEXT NOT NULL,email TEXT NOT NULL,phone TEXT NOT NULL,song_title TEXT NOT NULL,streaming_url TEXT NOT NULL,artwork_url TEXT DEFAULT '',campaign_type TEXT NOT NULL DEFAULT 'featured',budget_ngn INTEGER NOT NULL DEFAULT 0,duration_days INTEGER NOT NULL DEFAULT 7,status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','approved','active','paused','completed','rejected')),payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid','pending','paid','refunded')),starts_at DATE,ends_at DATE,created_at TIMESTAMPTZ DEFAULT NOW())");
  await s.unsafe("CREATE TABLE IF NOT EXISTS booking_enquiries(id BIGSERIAL PRIMARY KEY,name TEXT NOT NULL,phone TEXT NOT NULL,event_type TEXT NOT NULL,event_date DATE,message TEXT DEFAULT '',status TEXT NOT NULL DEFAULT 'new',created_at TIMESTAMPTZ DEFAULT NOW())");
}
export async function json(res,status,data){res.status(status).setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(data));}
export async function body(req){if(req.body&&typeof req.body==="object")return req.body;let raw="";for await(const c of req)raw+=c;try{return JSON.parse(raw||"{}")}catch{return {}}}
const digest=value=>createHash("sha256").update(value).digest("hex");
export async function createSession(user){
  const token=randomBytes(32).toString("base64url");
  const expiresAt=new Date(Date.now()+7*24*60*60*1000);
  await db()`INSERT INTO admin_sessions(admin_user_id,token_hash,expires_at) VALUES(${user.id},${digest(token)},${expiresAt})`;
  return {token,expiresAt};
}
function requestToken(req){
  const authorization=req.headers.authorization||"";
  const bearer=authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if(bearer)return bearer.trim();
  return (req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("rls_session="))?.slice("rls_session=".length)||"";
}
export async function auth(req){
  const token=requestToken(req);
  if(!token)return null;
  const rows=await db()`SELECT u.id,u.email FROM admin_sessions s JOIN admin_users u ON u.id=s.admin_user_id WHERE s.token_hash=${digest(token)} AND s.revoked_at IS NULL AND s.expires_at>NOW() AND u.is_active=TRUE LIMIT 1`;
  if(!rows.length)return null;
  await db()`UPDATE admin_sessions SET last_seen_at=NOW() WHERE token_hash=${digest(token)}`;
  return {id:rows[0].id,email:rows[0].email};
}
export async function revokeSession(req){
  const token=requestToken(req);
  if(token)await db()`UPDATE admin_sessions SET revoked_at=NOW() WHERE token_hash=${digest(token)} AND revoked_at IS NULL`;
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

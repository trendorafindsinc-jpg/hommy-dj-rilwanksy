import postgres from "postgres";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
let client;
export function db(){if(!process.env.DATABASE_URL)throw new Error("DATABASE_URL is not configured");if(!client)client=postgres(process.env.DATABASE_URL,{max:1,idle_timeout:20,connect_timeout:10,prepare:false});return client;}
export async function schema(){const s=db();
await s.unsafe("CREATE TABLE IF NOT EXISTS admin_users(id BIGSERIAL PRIMARY KEY,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('dj','lucia')),created_at TIMESTAMPTZ DEFAULT NOW())");
await s.unsafe("CREATE TABLE IF NOT EXISTS content_items(id BIGSERIAL PRIMARY KEY,kind TEXT NOT NULL CHECK(kind IN ('music','event','gallery')),title TEXT NOT NULL,detail TEXT DEFAULT '',url TEXT DEFAULT '',description TEXT DEFAULT '',event_date DATE,created_at TIMESTAMPTZ DEFAULT NOW(),updated_at TIMESTAMPTZ DEFAULT NOW())");
await s.unsafe("ALTER TABLE content_items ADD COLUMN IF NOT EXISTS artist TEXT DEFAULT 'Hommy DJ Rilwanksy', ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'Mix', ADD COLUMN IF NOT EXISTS artwork_url TEXT DEFAULT '', ADD COLUMN IF NOT EXISTS platform TEXT DEFAULT 'Audiomack', ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT FALSE, ADD COLUMN IF NOT EXISTS published BOOLEAN NOT NULL DEFAULT TRUE");
await s.unsafe("CREATE TABLE IF NOT EXISTS ad_campaigns(id BIGSERIAL PRIMARY KEY,artist_name TEXT NOT NULL,contact_name TEXT NOT NULL,email TEXT NOT NULL,phone TEXT NOT NULL,song_title TEXT NOT NULL,streaming_url TEXT NOT NULL,artwork_url TEXT DEFAULT '',campaign_type TEXT NOT NULL DEFAULT 'featured',budget_ngn INTEGER NOT NULL DEFAULT 0,duration_days INTEGER NOT NULL DEFAULT 7,status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','approved','active','paused','completed','rejected')),payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid','pending','paid','refunded')),starts_at DATE,ends_at DATE,created_at TIMESTAMPTZ DEFAULT NOW())");
await s.unsafe("CREATE TABLE IF NOT EXISTS booking_enquiries(id BIGSERIAL PRIMARY KEY,name TEXT NOT NULL,phone TEXT NOT NULL,event_type TEXT NOT NULL,event_date DATE,message TEXT DEFAULT '',status TEXT NOT NULL DEFAULT 'new',created_at TIMESTAMPTZ DEFAULT NOW())");
}
export async function json(res,status,data){res.status(status).setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(data));}
export async function body(req){if(req.body&&typeof req.body==="object")return req.body;let raw="";for await(const c of req)raw+=c;try{return JSON.parse(raw||"{}")}catch{return {}}}
export async function tokenFor(user){const secret=new TextEncoder().encode(process.env.SESSION_SECRET);return new SignJWT({sub:String(user.id),email:user.email,role:user.role}).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime("7d").sign(secret);}
export async function auth(req){let t=(req.headers.authorization||"").replace(/^Bearer\\s+/i,"");if(!t){const c=req.headers.cookie||"";t=c.split(";").map(x=>x.trim()).find(x=>x.startsWith("rls_session="))?.slice(12)||"";}if(!t||!process.env.SESSION_SECRET)return null;try{const {payload}=await jwtVerify(t,new TextEncoder().encode(process.env.SESSION_SECRET));return {id:payload.sub,email:payload.email,role:payload.role};}catch{return null;}}
export async function requireAdmin(req,res){const user=await auth(req);if(!user){await json(res,401,{error:"Please sign in to continue"});return null;}return user;}
export async function hashPassword(password){return bcrypt.hash(password,12);}
export async function checkPassword(password,hash){return bcrypt.compare(password,hash);}

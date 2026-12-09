import {schema,db,body,json,createSession,revokeSession,hashPassword,checkPassword,tokenDigest} from "./_lib.js";
import {timingSafeEqual} from "node:crypto";

const emailPattern=/^\S+@\S+\.\S+$/;
function secretMatches(a,b){
  if(typeof a!=="string"||typeof b!=="string"||!a||a.length!==b.length)return false;
  return timingSafeEqual(Buffer.from(a),Buffer.from(b));
}
function setSessionCookie(res,token,maxAge=604800){
  res.setHeader("Set-Cookie","rls_session="+token+"; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age="+maxAge);
}
export default async function handler(req,res){
  try{
    await schema();
    const s=db();
    if(req.method!=="POST")return json(res,405,{error:"Method not allowed"});
    const b=await body(req);

    if(b.action==="setup"){
      if(!secretMatches(b.setupKey,process.env.SETUP_TOKEN))return json(res,403,{error:"Invalid setup key"});
      const email=String(b.ownerEmail||"").trim().toLowerCase().slice(0,254);
      const password=String(b.ownerPassword||"");
      if(!emailPattern.test(email)||password.length<12||password.length>1024)
        return json(res,400,{error:"Enter a valid owner email and a password between 12 and 1024 characters"});
      const created=await s.begin(async tx=>{
        await tx`SELECT pg_advisory_xact_lock(981274)`;
        const count=await tx`SELECT COUNT(*)::int AS n FROM admin_users`;
        if(count[0].n>0)return false;
        await tx`INSERT INTO admin_users(email,password_hash,password_changed_at) VALUES(${email},${await hashPassword(password)},NOW())`;
        return true;
      });
      if(!created)return json(res,409,{error:"Initial owner setup has already been completed"});
      return json(res,201,{ok:true,message:"Owner account created. Sign in to continue."});
    }

    if(b.action==="login"){
      const email=String(b.email||"").trim().toLowerCase().slice(0,254);
      const password=String(b.password||"");
      if(password.length>1024)return json(res,401,{error:"Email or password is incorrect"});
      await s`DELETE FROM auth_login_attempts WHERE attempted_at<NOW()-INTERVAL '30 days'`;
      const recent=await s`SELECT COUNT(*)::int AS n FROM auth_login_attempts WHERE email=${email} AND succeeded=FALSE AND attempted_at>NOW()-INTERVAL '15 minutes'`;
      if(recent[0].n>=8)return json(res,429,{error:"Too many sign-in attempts. Try again later."});
      const rows=await s`SELECT id,email,password_hash FROM admin_users WHERE email=${email} AND is_active=TRUE LIMIT 1`;
      const valid=rows.length>0&&await checkPassword(password,rows[0].password_hash);
      await s`INSERT INTO auth_login_attempts(email,succeeded) VALUES(${email},${valid})`;
      if(!valid)return json(res,401,{error:"Email or password is incorrect"});
      const user={id:rows[0].id,email:rows[0].email};
      const {token}=await createSession(user);
      await s`UPDATE admin_users SET last_login_at=NOW() WHERE id=${user.id}`;
      setSessionCookie(res,token);
      return json(res,200,{ok:true,user});
    }

    if(b.action==="password-reset"){
      const token=String(b.resetToken||"");
      const password=String(b.newPassword||"");
      if(token.length<32||token.length>200||password.length<12||password.length>1024)
        return json(res,400,{error:"Enter a valid reset code and a new password of at least 12 characters"});
      const result=await s.begin(async tx=>{
        const rows=await tx`SELECT id,admin_user_id FROM password_reset_tokens WHERE token_hash=${tokenDigest(token)} AND used_at IS NULL AND expires_at>NOW() FOR UPDATE`;
        if(!rows.length)return false;
        const reset=rows[0];
        const updated=await tx`UPDATE admin_users SET password_hash=${await hashPassword(password)},password_changed_at=NOW(),updated_at=NOW() WHERE id=${reset.admin_user_id} AND is_active=TRUE RETURNING id`;\n        if(!updated.length)return false;
        await tx`UPDATE admin_sessions SET revoked_at=NOW() WHERE admin_user_id=${reset.admin_user_id} AND revoked_at IS NULL`;
        await tx`UPDATE password_reset_tokens SET used_at=NOW() WHERE id=${reset.id}`;
        return true;
      });
      if(!result)return json(res,400,{error:"This reset code is invalid, expired, or already used"});
      setSessionCookie(res,"",0);
      return json(res,200,{ok:true,message:"Password changed. All previous sessions have been signed out. Please sign in again."});
    }

    if(b.action==="logout"){
      await revokeSession(req);
      setSessionCookie(res,"",0);
      return json(res,200,{ok:true});
    }
    return json(res,400,{error:"Unknown action"});
  }catch(e){console.error(e);return json(res,500,{error:"Authentication service unavailable"});}
}

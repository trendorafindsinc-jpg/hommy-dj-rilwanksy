import {schema,db,body,json,createSession,revokeSession,hashPassword,checkPassword} from "./_lib.js";

const emailPattern=/^\S+@\S+\.\S+$/;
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
      if(!process.env.SETUP_TOKEN||b.setupKey!==process.env.SETUP_TOKEN)return json(res,403,{error:"Invalid setup key"});
      const count=await s`SELECT COUNT(*)::int AS n FROM admin_users`;
      if(count[0].n>0)return json(res,409,{error:"Initial owner setup has already been completed"});
      const email=String(b.ownerEmail||"").trim().toLowerCase();
      const password=String(b.ownerPassword||"");
      if(!emailPattern.test(email)||password.length<12)return json(res,400,{error:"Enter a valid owner email and a password of at least 12 characters"});
      const rows=await s`INSERT INTO admin_users(email,password_hash) VALUES(${email},${await hashPassword(password)}) RETURNING id,email`;
      return json(res,201,{ok:true,message:"Owner account created. Sign in to continue."});
    }

    if(b.action==="login"){
      const email=String(b.email||"").trim().toLowerCase().slice(0,254);
      const password=String(b.password||"");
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

    if(b.action==="logout"){
      await revokeSession(req);
      setSessionCookie(res,"",0);
      return json(res,200,{ok:true});
    }
    return json(res,400,{error:"Unknown action"});
  }catch(e){console.error(e);return json(res,500,{error:"Authentication service unavailable"});}
}

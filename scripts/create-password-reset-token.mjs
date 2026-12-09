import postgres from "postgres";
import {createHash,randomBytes} from "node:crypto";

if(!process.env.DATABASE_URL)throw new Error("DATABASE_URL is required");
const sql=postgres(process.env.DATABASE_URL,{max:1,prepare:false});
try{
  const owners=await sql`SELECT id FROM admin_users WHERE is_active=TRUE ORDER BY id LIMIT 2`;
  if(owners.length!==1)throw new Error("Expected exactly one active owner account; found "+owners.length);
  await sql`UPDATE password_reset_tokens SET used_at=NOW() WHERE admin_user_id=${owners[0].id} AND used_at IS NULL`;\n  const token=randomBytes(32).toString("base64url");
  const tokenHash=createHash("sha256").update(token).digest("hex");
  await sql`INSERT INTO password_reset_tokens(admin_user_id,token_hash,expires_at) VALUES(${owners[0].id},${tokenHash},NOW()+INTERVAL '30 minutes')`;
  console.log("\nOne-time Lucia Care reset code (valid for 30 minutes):\n"+token+"\n");
  console.log("Send this code to the verified owner. Never ask for or receive their password.");
}finally{await sql.end();}

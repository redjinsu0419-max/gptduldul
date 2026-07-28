import { isAuthorized } from "../../../lib/access";
import { database } from "../../../lib/runtime";

const ids=new Set(["jinsu","hyeonju","jinbeom","eunhye"]);
async function ensure(){
 const db=database();
 await db.prepare("CREATE TABLE IF NOT EXISTS user_presence(profile_id TEXT PRIMARY KEY,connected_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,disconnected_at TEXT,device_id TEXT NOT NULL DEFAULT '',visit_count INTEGER NOT NULL DEFAULT 0)").run();
 try{await db.prepare("ALTER TABLE user_presence ADD COLUMN visit_count INTEGER NOT NULL DEFAULT 0").run()}catch{}
}
export async function GET(request:Request){
 if(!isAuthorized(request))return Response.json({error:"입장 코드가 필요해요."},{status:401});
 await ensure();
 const rows=await database().prepare("SELECT profile_id,connected_at,last_seen_at,disconnected_at,visit_count,CASE WHEN disconnected_at IS NULL AND last_seen_at >= datetime('now','-90 seconds') THEN 1 ELSE 0 END AS online FROM user_presence ORDER BY last_seen_at DESC").all();
 return Response.json({presence:rows.results});
}
export async function POST(request:Request){
 if(!isAuthorized(request))return Response.json({error:"입장 코드가 필요해요."},{status:401});
 await ensure();
 const p=await request.json().catch(()=>({})) as Record<string,unknown>,profileId=String(p.profileId??""),deviceId=String(p.deviceId??"").slice(0,80),action=String(p.action??"heartbeat");
 if(!ids.has(profileId))return Response.json({error:"사용자를 확인해 주세요."},{status:400});
 const db=database();
 if(action==="close")await db.prepare("UPDATE user_presence SET last_seen_at=CURRENT_TIMESTAMP,disconnected_at=CURRENT_TIMESTAMP WHERE profile_id=?").bind(profileId).run();
 else if(action==="open")await db.prepare("INSERT INTO user_presence(profile_id,connected_at,last_seen_at,disconnected_at,device_id,visit_count) VALUES(?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,NULL,?,1) ON CONFLICT(profile_id) DO UPDATE SET connected_at=CURRENT_TIMESTAMP,last_seen_at=CURRENT_TIMESTAMP,disconnected_at=NULL,device_id=excluded.device_id,visit_count=visit_count+1").bind(profileId,deviceId).run();
 else await db.prepare("INSERT INTO user_presence(profile_id,connected_at,last_seen_at,disconnected_at,device_id) VALUES(?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,NULL,?) ON CONFLICT(profile_id) DO UPDATE SET last_seen_at=CURRENT_TIMESTAMP,disconnected_at=NULL,device_id=excluded.device_id").bind(profileId,deviceId).run();
 return Response.json({ok:true});
}

import { isAuthorized } from "../../../lib/access";
import { database } from "../../../lib/runtime";

const ids = ["jinsu","hyeonju","jinbeom","eunhye"] as const;
const idSet = new Set(ids);

async function ensure() {
  const db = database();
  await db.prepare("CREATE TABLE IF NOT EXISTS point_balances(profile_id TEXT PRIMARY KEY,balance INTEGER NOT NULL DEFAULT 0,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS point_transactions(id INTEGER PRIMARY KEY AUTOINCREMENT,from_profile_id TEXT,to_profile_id TEXT,amount INTEGER NOT NULL,kind TEXT NOT NULL,memo TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS point_transactions_created_idx ON point_transactions(created_at)").run();
  for (const id of ids) await db.prepare("INSERT OR IGNORE INTO point_balances(profile_id,balance) VALUES(?,0)").bind(id).run();
}
async function snapshot() {
  const db = database();
  const balances = await db.prepare("SELECT profile_id,balance,updated_at FROM point_balances ORDER BY profile_id").all();
  const transactions = await db.prepare("SELECT * FROM point_transactions ORDER BY id DESC LIMIT 50").all();
  const losses = await db.prepare("SELECT from_profile_id AS profile_id,COALESCE(SUM(amount),0) AS loss,MAX(created_at) AS last_loss_at FROM point_transactions WHERE kind='game' AND date(created_at)=date('now') GROUP BY from_profile_id").all();
  return { balances: balances.results, transactions: transactions.results, losses: losses.results };
}
export async function GET(request: Request) {
  if (!isAuthorized(request)) return Response.json({error:"입장 코드가 필요해요."},{status:401});
  await ensure(); return Response.json(await snapshot());
}
export async function POST(request: Request) {
  if (!isAuthorized(request)) return Response.json({error:"입장 코드가 필요해요."},{status:401});
  await ensure();
  const p = await request.json().catch(()=>({})) as Record<string,unknown>;
  const action=String(p.action??""), from=String(p.fromProfileId??""), to=String(p.toProfileId??"");
  const amount=Math.round(Number(p.amount));
  if (!Number.isInteger(amount)||amount<1||amount>100000) return Response.json({error:"포인트를 다시 확인해 주세요."},{status:400});
  const db=database();
  if(action==="mint"){
    if(from!=="jinsu"||!idSet.has(to)) return Response.json({error:"진수 관리자만 배포할 수 있어요."},{status:403});
    await db.batch([
      db.prepare("UPDATE point_balances SET balance=balance+?,updated_at=CURRENT_TIMESTAMP WHERE profile_id=?").bind(amount,to),
      db.prepare("INSERT INTO point_transactions(from_profile_id,to_profile_id,amount,kind,memo) VALUES(NULL,?,?,'mint','관리자 배포')").bind(to,amount),
    ]);
  } else if(action==="revoke"){
    if(from!=="jinsu"||!idSet.has(to)) return Response.json({error:"진수 관리자만 회수할 수 있어요."},{status:403});
    const target=await db.prepare("SELECT balance FROM point_balances WHERE profile_id=?").bind(to).first<{balance:number}>();
    if((target?.balance??0)<amount) return Response.json({error:"회수할 포인트보다 잔액이 적어요."},{status:400});
    await db.batch([
      db.prepare("UPDATE point_balances SET balance=balance-?,updated_at=CURRENT_TIMESTAMP WHERE profile_id=?").bind(amount,to),
      db.prepare("INSERT INTO point_transactions(from_profile_id,to_profile_id,amount,kind,memo) VALUES(?,NULL,?,'revoke','관리자 회수')").bind(to,amount),
    ]);
  } else {
    if(!idSet.has(from)||!idSet.has(to)||from===to) return Response.json({error:"보내는 사람과 받는 사람을 확인해 주세요."},{status:400});
    const current=await db.prepare("SELECT balance FROM point_balances WHERE profile_id=?").bind(from).first<{balance:number}>();
    if((current?.balance??0)<amount) return Response.json({error:"포인트가 부족해요."},{status:400});
    if(action==="game"){
      const loss=await db.prepare("SELECT COALESCE(SUM(amount),0) AS loss FROM point_transactions WHERE from_profile_id=? AND kind='game' AND date(created_at)=date('now')").bind(from).first<{loss:number}>();
      if((loss?.loss??0)+amount>10000) return Response.json({error:"하루 게임 손실 한도는 10,000P예요.",locked:true},{status:429});
    } else if(action!=="transfer") return Response.json({error:"요청을 확인해 주세요."},{status:400});
    await db.batch([
      db.prepare("UPDATE point_balances SET balance=balance-?,updated_at=CURRENT_TIMESTAMP WHERE profile_id=?").bind(amount,from),
      db.prepare("UPDATE point_balances SET balance=balance+?,updated_at=CURRENT_TIMESTAMP WHERE profile_id=?").bind(amount,to),
      db.prepare("INSERT INTO point_transactions(from_profile_id,to_profile_id,amount,kind,memo) VALUES(?,?,?,?,?)").bind(from,to,amount,action,action==="game"?String(p.memo??"게임 정산").slice(0,80):"포인트 보내기"),
    ]);
  }
  return Response.json(await snapshot());
}

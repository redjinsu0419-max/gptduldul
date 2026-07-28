"use client";
import { Copy, Radio, Users } from "lucide-react";
import { useCallback,useEffect,useState } from "react";
type P="jinsu"|"hyeonju"|"jinbeom"|"eunhye";
type Room={id:string;game_id:string;host_id:P;players:P[];ready:P[];status:string;stake:number;result:Array<{id:P;label:string}>;actions:Record<string,{total:number;stand:boolean}>;settled:number};
const names:Record<string,string>={jinsu:"진수",hyeonju:"현주",jinbeom:"진범",eunhye:"은혜"},labels:Record<string,string>={seotda:"10초 섯다",blackjack:"미니 블랙잭",ladder:"사다리",bomb:"폭탄 돌리기",stopwatch:"7.77초 스톱"};
export default function MultiplayerRooms({me}:{me:P}){
 const [room,setRoom]=useState<Room|null>(null),[code,setCode]=useState(""),[gameId,setGameId]=useState("blackjack"),[stake,setStake]=useState(500),[error,setError]=useState("");
 const [solo,setSolo]=useState<{mine:number;ai:number;done:boolean}|null>(null);
 const [invitees,setInvitees]=useState<P[]>([]);
 const roomId=room?.id;
 const act=useCallback(async(body:Record<string,unknown>)=>{setError("");const r=await fetch("/api/game-rooms",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...body,profileId:me})}),d=await r.json();if(!r.ok){setError(d.error??"처리하지 못했어요.");return}setRoom(d.room);setCode(d.room.id)},[me]);
 useEffect(()=>{
  if(!roomId)return;
  let controller:AbortController|null=null,running=false;
  const load=async()=>{if(document.visibilityState!=="visible"||running)return;running=true;controller?.abort();controller=new AbortController();try{const r=await fetch(`/api/game-rooms?id=${roomId}`,{signal:controller.signal});const d=r.ok?await r.json():null;if(d?.room)setRoom(d.room)}catch(error){if((error as Error).name!=="AbortError")console.warn("게임방 확인 실패")}finally{running=false}};
  const onVisible=()=>{if(document.visibilityState==="visible")void load()};
  document.addEventListener("visibilitychange",onVisible);void load();
  const t=window.setInterval(()=>void load(),3000);
  return()=>{clearInterval(t);controller?.abort();document.removeEventListener("visibilitychange",onVisible)}
 },[roomId]);
 useEffect(()=>{const saved=localStorage.getItem("duldul-active-room");if(saved)fetch(`/api/game-rooms?id=${saved}`).then(r=>r.ok?r.json():null).then(d=>{if(d?.room){setRoom(d.room);setCode(d.room.id)}localStorage.removeItem("duldul-active-room")})},[]);
 function soloHit(){setSolo(s=>{if(!s)return s;const mine=s.mine+1+Math.floor(Math.random()*10);return{...s,mine,done:mine>=21}})}
 function soloStand(){setSolo(s=>s?{...s,ai:17+Math.floor(Math.random()*5),done:true}:s)}
 return <section className="multi-card"><div className="multi-head"><div><span><Radio/> LIVE MULTI</span><h2>실시간 게임방</h2></div>{room&&<button onClick={()=>{setRoom(null);setCode("")}}>나가기</button>}</div>
 {!room?<><p>각자 휴대폰에서 같은 4자리 코드로 참가해요.</p><div className="invite-picker"><strong>초대할 사람 선택</strong>{(Object.keys(names) as P[]).filter(id=>id!==me).map(id=><button key={id} className={invitees.includes(id)?"active":""} onClick={()=>setInvitees(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id])}>{names[id]}</button>)}</div><div className="multi-create"><select value={gameId} onChange={e=>setGameId(e.target.value)}>{Object.entries(labels).map(([id,n])=><option value={id} key={id}>{n}</option>)}</select><input type="number" min="0" max="10000" value={stake} onChange={e=>setStake(Number(e.target.value))}/><button onClick={()=>act({action:"create",gameId,stake,invitees})}>방 만들고 선택한 사람 초대</button></div><div className="multi-join"><input inputMode="numeric" maxLength={4} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))} placeholder="방 코드"/><button onClick={()=>act({action:"join",roomId:code})}>참가</button></div><button className="solo-open" onClick={()=>setSolo({mine:10+Math.floor(Math.random()*8),ai:0,done:false})}>혼자 하기 · AI 블랙잭 연습</button></>:<>
 <div className="room-code"><small>{labels[room.game_id]}</small><strong>{room.id}</strong><button onClick={()=>navigator.clipboard?.writeText(room.id)}><Copy/> 복사</button></div>
 <div className="room-players"><h3><Users/> 참가자</h3>{room.players.map(id=><p key={id}><b>{names[id]}{id===room.host_id?" 👑":""}</b><span className={room.ready.includes(id)?"ready":""}>{room.ready.includes(id)?"준비 완료":"준비 중"}</span></p>)}</div>
 {room.status==="waiting"?<div className="room-actions"><button onClick={()=>act({action:"ready",roomId:room.id})}>{room.ready.includes(me)?"준비 취소":"준비하기"}</button>{room.host_id===me&&<button onClick={()=>act({action:"start",roomId:room.id})}>동시 시작</button>}</div>:room.status==="playing"&&room.game_id==="blackjack"?<div className="blackjack-live"><h3>내 카드 합계: {room.actions[me]?.total??"-"}</h3><p>{room.actions[me]?.stand?"선택 완료 · 다른 사람을 기다리는 중":"다음 패를 받을까요?"}</p><div><button disabled={room.actions[me]?.stand} onClick={()=>act({action:"blackjack",roomId:room.id,choice:"hit"})}>Hit · 한 장 받기</button><button disabled={room.actions[me]?.stand} onClick={()=>act({action:"blackjack",roomId:room.id,choice:"stand"})}>Stand · 멈추기</button></div></div>:<div className="room-results"><h3>모두에게 같은 결과</h3>{room.result.map((x,i)=><p key={x.id}><b>{i===0?"🏆 ":""}{names[x.id]}</b><span>{x.label}</span></p>)}{room.host_id===me&&!room.settled&&<button onClick={()=>act({action:"settle",roomId:room.id})}>{room.stake.toLocaleString()}P 정산</button>}{room.settled===1&&<strong>정산 완료</strong>}</div>}
 </>}{error&&<p className="multi-error">{error}</p>}
 {solo&&<div className="solo-pop"><h3>AI 블랙잭 연습</h3><strong>내 합계 {solo.mine}</strong>{solo.done?<><p>AI {solo.ai||18} · {solo.mine>21?"Bust! AI 승리":solo.mine>=(solo.ai||18)?"내가 승리!":"AI 승리"}</p><button onClick={()=>setSolo(null)}>닫기</button></>:<><p>포인트가 차감되지 않는 연습 모드예요.</p><div><button onClick={soloHit}>Hit</button><button onClick={soloStand}>Stand</button></div></>}</div>}
 </section>
}

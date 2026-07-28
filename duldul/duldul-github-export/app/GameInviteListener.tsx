"use client";
import { useEffect,useState } from "react";
type P="jinsu"|"hyeonju"|"jinbeom"|"eunhye";
type Invite={id:number;room_id:string;from_profile_id:P;game_id:string};
const names:Record<string,string>={jinsu:"진수",hyeonju:"현주",jinbeom:"진범",eunhye:"은혜"},games:Record<string,string>={seotda:"섯다",blackjack:"블랙잭",ladder:"사다리",bomb:"폭탄 돌리기",stopwatch:"7.77초 스톱"};
export default function GameInviteListener({me,onOpenGames}:{me:P;onOpenGames:()=>void}){
 const [invite,setInvite]=useState<Invite|null>(null);
 useEffect(()=>{
  let controller:AbortController|null=null,running=false;
  const load=async()=>{
   if(document.visibilityState!=="visible"||running)return;
   running=true;controller?.abort();controller=new AbortController();
   try{const r=await fetch(`/api/game-rooms?invitesFor=${me}`,{signal:controller.signal});if(r.ok){const d=await r.json();setInvite(d.invites?.[0]??null)}}catch(error){if((error as Error).name!=="AbortError")console.warn("초대 확인 실패")}finally{running=false}
  };
  const onVisible=()=>{if(document.visibilityState==="visible")void load()};
  void load();document.addEventListener("visibilitychange",onVisible);
  const t=window.setInterval(()=>void load(),10000);
  return()=>{clearInterval(t);controller?.abort();document.removeEventListener("visibilitychange",onVisible)}
 },[me]);
 async function answer(accept:boolean){if(!invite)return;const r=await fetch("/api/game-rooms",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"invite",inviteId:invite.id,profileId:me,accept})}),d=await r.json();setInvite(null);if(accept&&r.ok&&d.room){localStorage.setItem("duldul-active-room",d.room.id);onOpenGames()}}
 if(!invite)return null;
 return <div className="invite-pop global-invite"><strong>🔔 {names[invite.from_profile_id]}님이 {games[invite.game_id]} 게임에 초대했어요!</strong><div><button onClick={()=>answer(false)}>거절</button><button onClick={()=>answer(true)}>승낙</button></div></div>
}

"use client";
import { Bomb, ChevronRight, Coins, Gauge, Gift, Shuffle, Spade, Trophy, Users, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import MultiplayerRooms from "./MultiplayerRooms";

type ProfileId="jinsu"|"hyeonju"|"jinbeom"|"eunhye";
type GameId="seotda"|"blackjack"|"ladder"|"bomb"|"stopwatch";
type Balance={profile_id:ProfileId;balance:number};
type Tx={id:number;from_profile_id:ProfileId|null;to_profile_id:ProfileId|null;amount:number;kind:string;memo:string;created_at:string};
type Presence={profile_id:ProfileId;connected_at:string;last_seen_at:string;disconnected_at:string|null;online:number;visit_count:number};
const people=[["jinsu","진수"],["hyeonju","현주"],["jinbeom","진범"],["eunhye","은혜"]] as const;
const names=(id:string|null)=>people.find(p=>p[0]===id)?.[1]??"관리자";
const games:Array<[GameId,string,string,typeof Spade]>=[
  ["seotda","10초 섯다","두 장의 패로 족보 승부",Spade],["blackjack","미니 블랙잭","21에 가장 가까운 사람이 승리",Trophy],
  ["ladder","쫄깃한 사다리","이름을 올리고 결과는 한 명씩 공개",Shuffle],["bomb","폭탄 돌리기","10~30초 사이 무작위로 폭탄!",Bomb],
  ["stopwatch","7.77초 스톱","7.77초에 가장 가깝게 멈추기",Gauge],
];
function shuffled<T>(a:T[]){return [...a].sort(()=>Math.random()-.5)}
function seotda(players:ProfileId[]){const deck=shuffled(Array.from({length:20},(_,i)=>i+1));return players.map((id,i)=>{const cards=[deck[i*2],deck[i*2+1]],score=(cards[0]+cards[1])%10;return{id,label:`${cards[0]}·${cards[1]}패 / ${score?`${score}끗`:"망통"}`,score}}).sort((a,b)=>b.score-a.score)}
function blackjack(players:ProfileId[]){return players.map(id=>{let total=10+Math.floor(Math.random()*12);if(Math.random()>.55&&total<17)total+=2+Math.floor(Math.random()*6);return{id,label:total>21?`${total} Bust`:`${total}`,score:total>21?0:total}}).sort((a,b)=>b.score-a.score)}

export default function GamesView({me}:{me:ProfileId}){
 const [balances,setBalances]=useState<Balance[]>([]),[transactions,setTransactions]=useState<Tx[]>([]),[losses,setLosses]=useState<Record<string,number>>({});
 const [presence,setPresence]=useState<Presence[]>([]);
 const [game,setGame]=useState<GameId|null>(null),[players,setPlayers]=useState<ProfileId[]>(["jinsu","hyeonju"]),[stake,setStake]=useState(500);
 const [result,setResult]=useState<Array<{id:ProfileId;label:string;score:number}>>([]),[message,setMessage]=useState("");
 const [sendTo,setSendTo]=useState<ProfileId>("hyeonju"),[sendAmount,setSendAmount]=useState(500);
 const [adminTarget,setAdminTarget]=useState<ProfileId>("jinsu");
 const [ladderLabels,setLadderLabels]=useState(["당첨","커피 사기","설거지","꽝"]),[revealCount,setRevealCount]=useState(0);
 const [stopIndex,setStopIndex]=useState(0),[stopStart,setStopStart]=useState<number|null>(null),[stopDisplay,setStopDisplay]=useState(0),[stopRows,setStopRows]=useState<Array<{id:ProfileId;seconds:number}>>([]);
 const [bombHolder,setBombHolder]=useState(0),[bombLeft,setBombLeft]=useState(0),[bombRunning,setBombRunning]=useState(false);
 const load=useCallback(()=>Promise.all([
  fetch("/api/points").then(r=>r.json()).then(d=>{setBalances(d.balances??[]);setTransactions(d.transactions??[]);setLosses(Object.fromEntries((d.losses??[]).map((x:{profile_id:string;loss:number})=>[x.profile_id,Number(x.loss)])))}),
  fetch("/api/presence").then(r=>r.json()).then(d=>setPresence(d.presence??[])),
 ]),[]);
 useEffect(()=>{void load()},[load]);
 useEffect(()=>{
  if(!bombRunning)return;
  const timer=window.setInterval(()=>setBombLeft(left=>{
   if(left>1)return left-1;
   window.clearInterval(timer);setBombRunning(false);
   const victim=players[bombHolder%players.length],safe=shuffled(players.filter(id=>id!==victim));
   setResult([...safe.map((id,i)=>({id,label:"살았다!",score:safe.length-i})),{id:victim,label:"💥 폭탄!",score:0}]);
   return 0;
  }),1000);
  return()=>window.clearInterval(timer);
 },[bombRunning,bombHolder,players]);
 useEffect(()=>{if(stopStart===null)return;const timer=window.setInterval(()=>setStopDisplay((performance.now()-stopStart)/1000),30);return()=>window.clearInterval(timer)},[stopStart]);
 const myBalance=balances.find(b=>b.profile_id===me)?.balance??0;
 const validSendTo=sendTo===me?people.find(p=>p[0]!==me)![0]:sendTo;
 const locked=(losses[me]??0)>=10000;
 const selected=useMemo(()=>games.find(g=>g[0]===game),[game]);
 function toggle(id:ProfileId){setPlayers(p=>p.includes(id)?(p.length>2?p.filter(x=>x!==id):p):(p.length<4?[...p,id]:p))}
 function play(){
   if(locked){setMessage("⚠️ 도박 요소 방지 및 건전한 게임 환경을 위해 하루 최대 손실 포인트(10,000P)에 도달했습니다. 2시간 동안 게임 참여가 제한됩니다.");return}
   if(game==="bomb"){setBombHolder(0);setBombLeft(10+Math.floor(Math.random()*21));setBombRunning(true);return}
   if(game==="stopwatch")return;
   let rows;
   if(game==="seotda")rows=seotda(players); else if(game==="blackjack")rows=blackjack(players);
   else {const order=shuffled(players);rows=order.map((id,i)=>({id,label:ladderLabels[i]||`${i+1}번 결과`,score:order.length-i}));setRevealCount(1)}
   setResult(rows);
 }
 function stopTap(){
   if(stopStart===null){setStopDisplay(0);setStopStart(performance.now());return}
   const seconds=(performance.now()-stopStart)/1000,row={id:players[stopIndex],seconds},all=[...stopRows,row];setStopStart(null);setStopDisplay(seconds);
   if(stopIndex<players.length-1){setStopRows(all);setStopIndex(i=>i+1);return}
   const ranked=all.sort((a,b)=>Math.abs(a.seconds-7.77)-Math.abs(b.seconds-7.77));setResult(ranked.map((r,i)=>({id:r.id,label:`${r.seconds.toFixed(2)}초`,score:ranked.length-i})));setStopRows([]);setStopIndex(0);
 }
 async function settle(){if(!result.length)return;const winner=result[0].id,loser=result[result.length-1].id;const r=await fetch("/api/points",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"game",fromProfileId:loser,toProfileId:winner,amount:stake,memo:selected?.[1]})});const d=await r.json();if(!r.ok){setMessage(d.error??"정산하지 못했어요.");return}setBalances(d.balances);setTransactions(d.transactions);setResult([]);setGame(null);setMessage(`${names(loser)} → ${names(winner)} ${stake.toLocaleString()}P 정산 완료`)}
 async function points(action:"transfer"|"mint"|"revoke"){const target=action==="transfer"?validSendTo:adminTarget;const r=await fetch("/api/points",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action,fromProfileId:me,toProfileId:target,amount:sendAmount})});const d=await r.json();if(!r.ok){setMessage(d.error??"처리하지 못했어요.");return}setBalances(d.balances);setTransactions(d.transactions);setMessage(action==="mint"?"포인트를 배포했어요.":action==="revoke"?"포인트를 회수했어요.":"포인트를 보냈어요.")}
 return <section className="games-page">
  <header className="games-title"><span>PLAY TOGETHER</span><h1>게임 / 내기</h1><p>현금이 아닌 둘둘포인트로만 가볍게 즐겨요.</p></header>
  <div className="point-card"><div><Coins/><span>내 둘둘포인트</span><strong>{myBalance.toLocaleString()}P</strong></div><small>오늘 게임 손실 {(losses[me]??0).toLocaleString()} / 10,000P</small><progress max="10000" value={losses[me]??0}/>{locked&&<b>게임 잠금 · 2시간 휴식</b>}</div>
  <MultiplayerRooms me={me}/>
  <div className="game-grid">{games.map(([id,title,copy,Icon])=><button key={id} onClick={()=>{setGame(id);setResult([])}}><Icon/><strong>{title}</strong><small>{copy}</small><ChevronRight/></button>)}</div>
  <section className="points-panel"><h2><Gift/> 포인트 보내기</h2><div><select value={validSendTo} onChange={e=>setSendTo(e.target.value as ProfileId)}>{people.filter(p=>p[0]!==me).map(p=><option value={p[0]} key={p[0]}>{p[1]}</option>)}</select><input type="number" min="1" max="100000" value={sendAmount} onChange={e=>setSendAmount(Number(e.target.value))}/></div><button onClick={()=>points("transfer")}>보내기</button></section>
  {me==="jinsu"&&<section className="admin-panel"><span>👑 JINSU ADMIN</span><h2>포인트 관리자</h2><div className="admin-balances">{people.map(([id,name])=><p key={id}><b>{name}</b><strong>{(balances.find(x=>x.profile_id===id)?.balance??0).toLocaleString()}P</strong></p>)}</div><div className="admin-targets">{people.map(([id,name])=><button key={id} className={adminTarget===id?"active":""} onClick={()=>setAdminTarget(id)}>{name}</button>)}</div><div className="admin-controls"><input type="number" min="1" max="100000" value={sendAmount} onChange={e=>setSendAmount(Number(e.target.value))}/><button onClick={()=>points("mint")}>신규 생성·배포</button><button onClick={()=>points("revoke")}>포인트 회수</button></div></section>}
  {me==="jinsu"&&<section className="presence-panel"><span>ADMIN ONLY</span><h2>접속 현황</h2>{people.map(([id,name])=>{const p=presence.find(x=>x.profile_id===id);return <article key={id}><i className={p?.online?"online":""}/><div><strong>{name}</strong><small>{p?`접속 ${new Date(p.connected_at+"Z").toLocaleString("ko-KR")} · 마지막 활동 ${new Date(p.last_seen_at+"Z").toLocaleTimeString("ko-KR",{hour:"numeric",minute:"2-digit"})}`:"접속 기록 없음"}</small></div><b>{p?.online?"접속 중":"접속 종료"}<em>총 {p?.visit_count??0}회</em></b></article>})}<p>앱을 닫거나 90초 동안 활동이 없으면 접속 종료로 표시돼요.</p></section>}
  <section className="point-history"><h2>최근 포인트 기록</h2>{transactions.slice(0,8).map(t=><p key={t.id}><span>{t.kind==="mint"?"관리자 배포":t.kind==="revoke"?"관리자 회수":t.kind==="game"?"게임 정산":"보내기"}</span><b>{names(t.from_profile_id)} → {names(t.to_profile_id)}</b><em>{t.amount.toLocaleString()}P</em></p>)}</section>
  {game&&<div className="game-modal"><section><header><div><small>MINI GAME</small><h2>{selected?.[1]}</h2></div><button onClick={()=>{setBombRunning(false);setStopStart(null);setGame(null)}}><X/></button></header><h3><Users/> 참가자 2~4명</h3><div className="player-picks">{people.map(([id,name])=><button key={id} disabled={bombRunning||stopStart!==null} className={players.includes(id)?"active":""} onClick={()=>toggle(id)}>{name}</button>)}</div><label>1인 정산 포인트<input type="number" min="100" max="10000" step="100" disabled={bombRunning||stopStart!==null} value={stake} onChange={e=>setStake(Number(e.target.value))}/></label>{game==="ladder"&&!result.length&&<div className="ladder-labels"><h3>결과 내용을 적어주세요</h3>{players.map((_,i)=><input key={i} value={ladderLabels[i]??""} onChange={e=>setLadderLabels(v=>{const n=[...v];n[i]=e.target.value;return n})} placeholder={`${i+1}번 결과`}/>)}</div>}{game==="stopwatch"&&!result.length?<button className="stopwatch-button" onClick={stopTap}><strong>{stopStart===null?names(players[stopIndex]):stopDisplay.toFixed(2)}</strong><span>{stopStart===null?"눌러서 시작":"7.77초에 다시 누르기"}</span></button>:bombRunning?<button className="bomb-button" onClick={()=>setBombHolder(i=>(i+1)%players.length)}><Bomb/><strong>{names(players[bombHolder%players.length])}</strong><span>눌러서 다음 사람에게 넘기기</span><small>{bombLeft}초 안에 어딘가에서 폭발!</small></button>:!result.length?<button className="play-button" onClick={play}>게임 시작</button>:<div className="game-result">{result.slice(0,game==="ladder"?revealCount:result.length).map((r,i)=><p key={r.id}><b>{i===0?"🏆 ":i===result.length-1?"😵 ":""}{names(r.id)}</b><span>{r.label}</span></p>)}{game==="ladder"&&revealCount<result.length?<button className="play-button" onClick={()=>setRevealCount(c=>Math.min(result.length,c+1))}>다음 결과 공개</button>:<button className="play-button" onClick={settle}>둘둘포인트 정산</button>}</div>}</section></div>}
  {message&&<div className="game-alert" onClick={()=>setMessage("")}>{message}<small>눌러서 닫기</small></div>}
 </section>
}

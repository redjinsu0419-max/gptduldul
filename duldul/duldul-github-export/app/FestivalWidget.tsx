"use client";
import { CalendarPlus,CloudSun,ExternalLink,Fuel,Navigation,RefreshCw,Sparkles,X } from "lucide-react";
import { useEffect,useState } from "react";
import { fetchClientWeather } from "./client-weather";
import { readOutingProfile } from "./outing-profile";
type P="jinsu"|"hyeonju"|"jinbeom"|"eunhye";
type Festival={contentid:string;title:string;place:string;startDate:string;endDate:string;image:string;distance:number;minutes:number;routeExact:boolean;sourceUrl:string;lat:number;lng:number};
type Live={weather:null|{label:string;temperature:number;feelsLike:number;rain:number;wind:number;max:number;min:number};route:{distanceKm:number;minutes:number;toll:number;source:"tmap-live"|"estimate"};fuel:{price:number;station:string;source:"tmap-live"|"profile-estimate"}|null;fuelCost:number;tmapConfigured:boolean;checkedAt:string};
// 삼성 인터넷의 설치형 앱에서 큰 축제 사진 여러 장을 동시에 해석하면
// 화면 프로세스가 종료될 수 있어 한 번에 한 장만 안전하게 보여준다.
const PAGE_SIZE=1;
const date=(v:string)=>v&&v.length===8?`${v.slice(0,4)}.${v.slice(4,6)}.${v.slice(6,8)}`:v;
function shuffled<T>(source:T[]){const copy=[...source];for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]]}return copy}
export default function FestivalWidget({me,onRegistered,onDiagnose}:{me:P;onRegistered:()=>void;onDiagnose:(title:string)=>void}){
 const [items,setItems]=useState<Festival[]>([]),[page,setPage]=useState(0),[message,setMessage]=useState(""),[loading,setLoading]=useState(true);
 const [selected,setSelected]=useState<Festival|null>(null),[visitDate,setVisitDate]=useState(""),[visitTime,setVisitTime]=useState("10:00"),[saving,setSaving]=useState(false);
 async function load(){
  setLoading(true);
  setMessage("");
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),12000);
  try{
   const response=await fetch(`/api/festivals?refresh=${Date.now()}`,{cache:"no-store",signal:controller.signal});
   if(!response.ok)throw new Error("festival response");
   const data=await response.json();
   const festivals:Festival[]=Array.isArray(data.festivals)?data.festivals:[];
   setItems(shuffled(festivals));
   setPage(0);
   setMessage(data.message??"");
  }catch{
   setItems([]);
   setMessage("축제 정보를 불러오지 못했어요. 잠시 후 다시 눌러주세요.");
  }finally{window.clearTimeout(timeout);setLoading(false)}
 }
 useEffect(()=>{void load()},[]);
 function openRegister(f:Festival){
  const today=new Date(Date.now()+9*60*60*1000).toISOString().slice(0,10).replaceAll("-","");
  const chosen=f.startDate<today?today:f.startDate;
  setVisitDate(`${chosen.slice(0,4)}-${chosen.slice(4,6)}-${chosen.slice(6,8)}`);
  setVisitTime("10:00");
  setSelected(f);
 }
 function next(){
  if(!items.length){void load();return}
  if(items.length<=PAGE_SIZE){
   setMessage(`현재 관광공사에 등록된 진행·예정 축제가 ${items.length}개라 모두 표시하고 있어요.`);
   return;
  }
  const pages=Math.ceil(items.length/PAGE_SIZE);
  setPage(current=>{
   const following=(current+1)%pages;
   if(following===0)setItems(currentItems=>shuffled(currentItems));
   return following;
  });
  setMessage("");
 }
 async function register(){
  if(!selected||!visitDate||!visitTime)return;
  setSaving(true);
  const r=await fetch("/api/meetings",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({kind:"기타",title:selected.title,eventDate:visitDate,eventTime:visitTime,place:selected.place,memo:`부산·경남 축제 추천에서 등록 · 행사기간 ${date(selected.startDate)}~${date(selected.endDate)}`,withKids:true,proposerId:me})});
  if(r.ok){setMessage(`${selected.title} · ${visitDate} ${visitTime} 약속으로 등록했어요.`);setSelected(null);onRegistered()}else setMessage("약속으로 등록하지 못했어요.");
  setSaving(false);
 }
 const visible=items.slice(page*PAGE_SIZE,page*PAGE_SIZE+PAGE_SIZE);
 return <section className="festival-widget"><header><div><span>BUSAN · GYEONGNAM</span><h2>가족 축제 추천</h2><p>화명동 코오롱아파트 출발</p></div><button onClick={next} disabled={loading}><RefreshCw/> {loading?"불러오는 중":"새로고침"}</button></header>
 {loading?<p className="festival-status">최신 축제를 불러오는 중…</p>:items.length?<div className="festival-scroll">{visible.map(f=><article key={f.contentid}><a className="festival-image-link" href={f.sourceUrl} target="_blank" rel="noreferrer" aria-label={`${f.title} 상세 정보 보기`}>{f.image?<img src={f.image} loading="lazy" decoding="async" fetchPriority="low" referrerPolicy="no-referrer" alt={`${f.title} 대표 이미지`} onError={e=>{e.currentTarget.style.display="none"}}/>:<div className="festival-placeholder">🎉</div>}<span><ExternalLink/> 사진을 눌러 상세보기</span></a><div className="festival-body"><small>🚗 화명동 출발 | 예상 {f.distance}km · 약 {f.minutes}분</small><h3>{f.title}</h3><p>행사기간 {date(f.startDate)} ~ {date(f.endDate)}</p><em>{f.place}</em><LiveFestivalInfo festival={f} me={me}/><button className="festival-ai" onClick={()=>onDiagnose(f.title)}><Sparkles/> AI에게 이 장소 진단받기</button><button onClick={()=>openRegister(f)}><CalendarPlus/> 가족 약속으로 등록</button></div></article>)}</div>:<p className="festival-status">{message||"현재 진행 예정인 부산·경남 축제가 없어요."}</p>}
 {message&&items.length>0&&<p className="festival-note">{message}</p>}
 {selected&&<div className="festival-confirm-backdrop" role="presentation" onClick={()=>!saving&&setSelected(null)}><section className="festival-confirm" role="dialog" aria-modal="true" aria-labelledby="festival-confirm-title" onClick={e=>e.stopPropagation()}><header><div><span>FAMILY PLAN</span><h3 id="festival-confirm-title">가족 약속으로 등록하시겠습니까?</h3></div><button aria-label="닫기" onClick={()=>setSelected(null)} disabled={saving}><X/></button></header><strong>{selected.title}</strong><p>{selected.place}</p><small>행사기간 {date(selected.startDate)} ~ {date(selected.endDate)}</small><div className="festival-date-time"><label>갈 날짜<input type="date" value={visitDate} min={`${selected.startDate.slice(0,4)}-${selected.startDate.slice(4,6)}-${selected.startDate.slice(6,8)}`} max={`${selected.endDate.slice(0,4)}-${selected.endDate.slice(4,6)}-${selected.endDate.slice(6,8)}`} onChange={e=>setVisitDate(e.target.value)}/></label><label>만날 시간<input type="time" value={visitTime} onChange={e=>setVisitTime(e.target.value)}/></label></div><button className="festival-register-confirm" onClick={()=>void register()} disabled={saving||!visitDate||!visitTime}>{saving?"등록하는 중…":`${visitDate} ${visitTime}에 등록`}</button></section></div>}</section>
}

function LiveFestivalInfo({festival,me}:{festival:Festival;me:P}){
 const [live,setLive]=useState<Live|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{
  const p=readOutingProfile(me),controller=new AbortController();
  let cancelled=false;
  const q=new URLSearchParams({lat:String(festival.lat),lng:String(festival.lng),distance:String(festival.distance),minutes:String(festival.minutes),efficiency:String(p.efficiency),fuelPrice:String(p.fuelPrice),fuelType:p.fuelType});
  async function load(){
   try{
    const response=await fetch(`/api/live-trip?${q}`,{cache:"no-store",signal:controller.signal});
    if(!response.ok)throw new Error("live trip");
    const data:Live=await response.json();
    if(!data.weather)data.weather=await fetchClientWeather(festival.lat,festival.lng);
    if(!cancelled)setLive(data);
   }catch{if(!cancelled)setFailed(true)}
  }
  void load();
  return()=>{cancelled=true;controller.abort()};
 },[festival.contentid,festival.distance,festival.lat,festival.lng,festival.minutes,me]);
 const routeLink=`https://map.kakao.com/link/from/${encodeURIComponent("화명동 양달로 80-11")},35.2339,129.0086/to/${encodeURIComponent(festival.title)},${festival.lat},${festival.lng}`;
 if(failed)return <div className="festival-live"><span>실시간 정보를 잠시 불러오지 못했어요.</span></div>;
 if(!live)return <div className="festival-live"><span>날씨·교통·유가 확인 중…</span></div>;
 return <div className="festival-live">
  {live.weather?<span><CloudSun/> 지금 {live.weather.label} {live.weather.temperature}° · 비 {live.weather.rain}%</span>:<span><CloudSun/> 날씨 연결 지연</span>}
  <span><Navigation/> {live.route.source==="tmap-live"?"실시간 교통":"예상 이동"} {live.route.distanceKm}km · {live.route.minutes}분{live.route.toll?` · 통행료 ${live.route.toll.toLocaleString()}원`:""}</span>
  {live.fuel&&<span><Fuel/> {live.fuel.source==="tmap-live"?"주변 최저 유가":"설정 유가"} {live.fuel.price.toLocaleString()}원/L · 왕복 약 {live.fuelCost.toLocaleString()}원</span>}
  {!live.tmapConfigured&&<small>날씨는 실시간 · TMAP 인증이 활성화되기 전까지 교통·유가는 예상값</small>}
  <a href={routeLink} target="_blank" rel="noreferrer"><Navigation/> 지도에서 현재 교통 확인</a>
 </div>
}

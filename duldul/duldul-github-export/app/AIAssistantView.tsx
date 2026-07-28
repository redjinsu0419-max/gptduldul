"use client";
import { Bot, CarFront, Fuel, MapPin, Mic, Send, Sparkles, UsersRound } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { fetchClientWeather } from "./client-weather";
import { OutingProfile, readOutingProfile } from "./outing-profile";

type ProfileId="jinsu"|"hyeonju"|"jinbeom"|"eunhye";
type Result={title:string;place:string;lat?:number;lng?:number;distance:number;minutes:number;fuelCost:number;toll?:number;trafficLive?:boolean;fuelLive?:boolean;weather?:null|{label:string;temperature:number;feelsLike:number;rain:number;wind:number;max:number;min:number};summary:string[]};
type Message={id:number;role:"user"|"assistant";text:string;results?:Result[]};

const names:Record<ProfileId,string>={jinsu:"진수",hyeonju:"현주",jinbeom:"진범",eunhye:"은혜"};
const greetings:Record<ProfileId,string>={
  jinsu:"진수형님, 왔나! 어디 갈지 편하게 말해봐. 내가 친구처럼 솔직하게 같이 골라줄게.",
  hyeonju:"공주님~ 오늘도 너무 반가워요 💜 공주님 마음이 제일 중요하니까 원하는 대로 편하게 말씀해 주세요. 언제나 사랑스럽고 든든하게 공주님 편에서 골라드릴게요.",
  jinbeom:"대장님, 오셨습니까. 원하시는 조건만 말씀해 주십시오. 대장님께서 편하게 결정하실 수 있도록 제가 꼼꼼히 모시겠습니다.",
  eunhye:"이쁜은혜님~ 기다렸어 🧡 우리 이쁜은혜님이 즐겁고 편한 게 제일 중요해. 귀여운 아기 챙기듯 다정하게, 언제나 은혜 편에서 예쁘게 골라줄게!",
};
const vehiclePrompts:Record<ProfileId,string>={
  jinsu:"형님, 교통비 더 정확히 보려면 설정에서 차 이름만 넣어줘. 일단은 하이브리드 연비 18km/L로 계산할게.",
  hyeonju:"공주님~ 교통비를 더 정확하게 알려드리려면 설정에서 차량 이름만 살짝 적어 주세요 💜 지금은 기본 하이브리드 연비 18km/L로 계산해 드릴게요.",
  jinbeom:"대장님, 정확한 교통비 계산을 위해 설정에서 차량 이름을 입력해 주십시오. 우선 기본 하이브리드 연비 18km/L로 계산하겠습니다.",
  eunhye:"이쁜은혜님~ 교통비까지 딱 맞춰 보려면 설정에서 차 이름만 알려줘 🧡 지금은 기본 하이브리드 연비 18km/L로 예쁘게 계산해둘게!",
};

export default function AIAssistantView({me,seed}:{me:ProfileId;seed?:string}){
  const [messages,setMessages]=useState<Message[]>([]);
  const [input,setInput]=useState("");
  const [busy,setBusy]=useState(false);
  const [profile,setProfile]=useState<OutingProfile>(()=>readOutingProfile(me));
  const bottom=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    setProfile(readOutingProfile(me));
    try{setMessages(JSON.parse(localStorage.getItem(`duldul-ai-chat-${me}`)||"[]"))}catch{setMessages([])}
  },[me]);
  useEffect(()=>{if(seed)setInput(`${seed} 여기 우리 가족이 가기 괜찮은지 진단해줘`)},[seed]);
  useEffect(()=>{bottom.current?.scrollIntoView({behavior:"smooth"})},[messages,busy]);
  function keep(next:Message[]){setMessages(next);localStorage.setItem(`duldul-ai-chat-${me}`,JSON.stringify(next.slice(-30)))}
  async function ask(text:string){
    const clean=text.trim();if(!clean||busy)return;
    const mine:Message={id:Date.now(),role:"user",text:clean};
    const next=[...messages,mine];keep(next);setInput("");setBusy(true);
    const needsVehiclePrompt=!profile.vehicleName&&!messages.some(m=>m.text.includes("설정에서 차 이름"));
    try{
      const history=messages.slice(-6).map(message=>({role:message.role,text:message.text}));
      const r=await fetch("/api/ai-outing",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({text:clean,profile,profileId:me,history})});
      const data=await r.json();
      const rawResults:Result[]=Array.isArray(data.results)?data.results:[];
      const results=await Promise.all(rawResults.map(async result=>{
        if(result.weather||!Number.isFinite(result.lat)||!Number.isFinite(result.lng))return result;
        const weather=await fetchClientWeather(Number(result.lat),Number(result.lng));
        if(!weather)return result;
        const summary=[...result.summary];
        if(summary[0]?.includes("날씨 정보"))summary[0]=`지금 ${weather.label} ${weather.temperature}°, 비 올 확률은 ${weather.rain}%예요.`;
        return{...result,weather,summary};
      }));
      const replies:Message[]=[{id:Date.now()+2,role:"assistant",text:data.answer||"추천을 준비하지 못했어요.",results}];
      if(needsVehiclePrompt)replies.push({id:Date.now()+3,role:"assistant",text:vehiclePrompts[me]});
      keep([...next,...replies]);
    }catch{keep([...next,{id:Date.now()+2,role:"assistant",text:"잠시 연결이 불안해요. 다시 한번 물어봐 주세요."}])}
    setBusy(false);
  }
  function voice(){
    const W=window as typeof window & {SpeechRecognition?:new()=>any;webkitSpeechRecognition?:new()=>any};
    const C=W.SpeechRecognition||W.webkitSpeechRecognition;
    if(!C){alert("이 휴대폰에서는 음성 입력을 지원하지 않아요. 글자로 입력해 주세요.");return}
    const r=new C();r.lang="ko-KR";r.onresult=(e:any)=>setInput(e.results[0][0].transcript);r.start();
  }
  function submit(e:FormEvent){e.preventDefault();void ask(input)}
  return <section className="ai-page">
    <header className="ai-title"><span><Sparkles/> DULDUL AI · GEMINI</span><h1>{names[me]}의 나들이 비서</h1><p>인원, 출발지, 원하는 거리와 하고 싶은 일을 편하게 말해 보세요.</p></header>
    <div className="ai-profile-strip"><span><CarFront/>{profile.vehicleName||"차량 미설정"}</span><span><Fuel/>{profile.fuelType} · {profile.efficiency}km/L</span><span><MapPin/>{profile.origin}</span></div>
    <div className="ai-quick">
      {["아이들과 1시간 안쪽 나들이","드라이브하고 맛있는 저녁","비 오는 날 실내 코스"].map(x=><button key={x} onClick={()=>void ask(x)}>{x}</button>)}
    </div>
    <div className="ai-chat">
      {!messages.length&&<article className="ai-bubble assistant"><Bot/><div><strong>둘둘 AI</strong><p>{greetings[me]}</p><p>“이번 주말 아이들과 50km 안쪽 어디 갈까?”처럼 물어보면 거리·이동시간·예상 주유비까지 함께 정리해 줄게요.</p></div></article>}
      {messages.map(m=><article key={m.id} className={`ai-bubble ${m.role}`}><div><strong>{m.role==="user"?names[me]:"둘둘 AI"}</strong><p>{m.text}</p>
        {m.results?.map(r=><section className="ai-result" key={r.title}><h3>{r.title}</h3><p><MapPin/>{r.place}</p><div>{r.weather&&<span>🌤️ 지금 {r.weather.label} {r.weather.temperature}° · 비 {r.weather.rain}%</span>}<span>🚗 {r.trafficLive?"실시간":"예상"} {r.distance}km · 약 {r.minutes}분</span><span>⛽ {r.fuelLive?"실시간 유가":"설정 유가"} · 왕복 약 {r.fuelCost.toLocaleString()}원</span>{Boolean(r.toll)&&<span>🛣️ 통행료 약 {r.toll?.toLocaleString()}원</span>}</div><ol>{r.summary.map(x=><li key={x}>{x}</li>)}</ol></section>)}
      </div></article>)}
      {busy&&<p className="ai-thinking"><Sparkles/> 둘둘이 어울리는 곳을 고르는 중…</p>}<div ref={bottom}/>
    </div>
    <form className="ai-input" onSubmit={submit}><button type="button" onClick={voice} aria-label="음성 입력"><Mic/></button><input value={input} onChange={e=>setInput(e.target.value)} placeholder="어디로 갈지 물어보세요…"/><button aria-label="보내기" disabled={busy||!input.trim()}><Send/></button></form>
    <p className="ai-note"><UsersRound/> Gemini의 대화 능력과 둘둘의 장소·날씨·교통·차량 자료를 함께 사용해요.</p>
  </section>
}

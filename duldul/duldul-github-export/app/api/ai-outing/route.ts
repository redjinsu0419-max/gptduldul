import { isAuthorized } from "../../../lib/access";
import { askGemini } from "../../../lib/gemini";
import { getLiveTrip, resolvePlace } from "../../../lib/live-trip";

const spots=[
 {title:"국립부산과학관",place:"부산 기장군 기장읍",distance:35,minutes:45,lat:35.244,lng:129.228,tags:["아이","실내","비","가족"]},
 {title:"김해가야테마파크",place:"경남 김해시 가야테마길",distance:28,minutes:40,lat:35.279,lng:128.889,tags:["아이","가족","체험"]},
 {title:"다대포 꿈의 낙조분수",place:"부산 사하구 다대동",distance:31,minutes:45,lat:35.048,lng:128.966,tags:["드라이브","저녁","가족"]},
 {title:"양산 황산공원",place:"경남 양산시 물금읍",distance:13,minutes:24,lat:35.307,lng:128.994,tags:["가까운","산책","아이","드라이브"]},
 {title:"부산시민공원",place:"부산 부산진구 시민공원로",distance:18,minutes:30,lat:35.168,lng:129.055,tags:["가까운","산책","아이","가족"]},
 {title:"기장 아홉산숲",place:"부산 기장군 철마면",distance:27,minutes:38,lat:35.287,lng:129.171,tags:["자연","산책","드라이브"]},
 {title:"창원 로봇랜드",place:"경남 창원시 마산합포구",distance:67,minutes:75,lat:35.093,lng:128.656,tags:["아이","체험","가족"]},
 {title:"통영 디피랑",place:"경남 통영시 남망공원길",distance:112,minutes:105,lat:34.841,lng:128.423,tags:["저녁","드라이브","가족"]},
];
export async function POST(request:Request){
 if(!isAuthorized(request))return Response.json({error:"입장 코드가 필요해요."},{status:401});
 const body=await request.json() as any,text=String(body.text||""),p=body.profile||{};
 const history=Array.isArray(body.history)?body.history:[];
 const titles:Record<string,string>={jinsu:"진수형님",hyeonju:"공주님~",jinbeom:"대장님",eunhye:"이쁜은혜님~"};
 const profileId=String(body.profileId||"");
 const title=titles[profileId]||"우리 가족";
 const voices:Record<string,{opening:string;near:string;far:string;care:string;fuel:string}>={
  jinsu:{opening:`${title}, 조건 맞춰서 딱 골라봤어.`,near:"가볍게 다녀오기 좋겠다.",far:"조금 멀지만 여유 있게 가면 괜찮아.",care:"같이 가는 사람 취향도 한번 맞춰보자.",fuel:"기준으로 주유비 계산했어."},
  hyeonju:{opening:`${title} 공주님이 편하고 즐거운 곳으로 예쁘게 골라봤어요 💜`,near:"공주님께서 부담 없이 다녀오기 딱 좋아요.",far:"조금 멀어도 공주님께서 원하시면 충분히 갈 만해요.",care:"공주님 마음이 언제나 우선이에요. 원하시는 분위기에 맞춰 사랑스럽게 다시 골라드릴게요.",fuel:"기준으로 공주님께서 보기 편하게 주유비도 계산했어요."},
  jinbeom:{opening:`${title}, 말씀하신 조건을 기준으로 세 곳을 선정했습니다.`,near:"대장님께서 이동하시기에 부담이 적습니다.",far:"대장님, 거리가 있으므로 반나절 일정으로 여유 있게 계획하시길 권합니다.",care:"대장님께서 만족하실 수 있도록 동행인의 선호도까지 함께 확인하겠습니다.",fuel:"기준으로 대장님께서 보실 예상 주유비를 계산했습니다."},
  eunhye:{opening:`${title} 우리 이쁜은혜님이 좋아할 만한 곳으로 신나게 골라봤어 🧡`,near:"우리 이쁜은혜님이 부담 없이 예쁘게 다녀오기 좋아!",far:"조금 멀어도 이쁜은혜님이 가고 싶으면 그게 정답이지. 천천히 여유 있게 출발하자!",care:"이쁜은혜님 마음이 제일 중요해. 마음에 안 들면 내가 언제나 은혜 편에서 더 예쁘게 다시 골라줄게!",fuel:"기준으로 우리 이쁜은혜님이 보기 쉽게 주유비도 계산했어."},
 };
 const voice=voices[profileId]||voices.jinsu;
 const efficiency=Math.max(1,Number(p.efficiency)||18),fuelPrice=Math.max(0,Number(p.fuelPrice)||1700);
 const clean=text.trim();
 const greeting=/^(안녕|하이|반가워|뭐해|헬로)[!?.~\s]*$/i.test(clean);
 if(greeting){
  const hello:Record<string,string>={
   jinsu:"진수형님, 반갑다! 오늘 어디 갈지든 그냥 궁금한 거든 편하게 말해봐.",
   hyeonju:"공주님~ 반가워요 💜 오늘 공주님 기분에 꼭 맞는 나들이를 같이 골라드릴게요.",
   jinbeom:"대장님, 반갑습니다. 오늘도 원하시는 조건을 말씀해 주시면 정중히 모시겠습니다.",
   eunhye:"이쁜은혜님~ 반가워 🧡 오늘도 우리 이쁜은혜님 편에서 다정하게 같이 골라줄게!",
  };
  return Response.json({answer:hello[profileId]??hello.jinsu,results:[]});
 }
 const maxMatch=clean.match(/(\d+)\s*(km|키로)/i),max=maxMatch?Number(maxMatch[1]):999;
 const distanceOnly=/^\s*\d+\s*(km|키로)\s*[!?.~]*\s*$/i.test(clean);
 if(distanceOnly){
  const ask=max>700
   ?`${title} ${max.toLocaleString()}km는 자동차 나들이 범위를 훨씬 넘어요. 국내 어느 지역을 생각하는지, 누구와 며칠 갈지 알려주세요.`
   :`${title} ${max}km 안쪽으로 찾을게요. 아이들과 갈지, 드라이브·식사·실내 중 무엇을 원하는지 하나만 더 알려주세요.`;
  return Response.json({answer:ask,results:[]});
 }
 const intentWords=["아이","드라이브","실내","비","가족","저녁","산책","자연","체험","커피","식사","맛집","데이트","나들이","놀러","추천"];
 const hasIntent=intentWords.some(x=>clean.includes(x));
 const directPlace=await resolvePlace(clean);
 if(directPlace&&!hasIntent){
  const rad=(x:number)=>x*Math.PI/180,dLat=rad(directPlace.lat-35.2339),dLng=rad(directPlace.lng-129.0086);
  const a=Math.sin(dLat/2)**2+Math.cos(rad(35.2339))*Math.cos(rad(directPlace.lat))*Math.sin(dLng/2)**2;
  const distance=Math.max(0,Number((2*6371*Math.asin(Math.sqrt(a))*1.25).toFixed(1)));
  const minutes=Math.max(1,Math.round(distance/45*60));
  const live=await getLiveTrip({lat:directPlace.lat,lng:directPlace.lng,distance,minutes,efficiency,fuelPrice,fuelType:p.fuelType||"하이브리드"});
  const weatherLine=live.weather?`지금 ${live.weather.label} ${live.weather.temperature}°, 비 올 확률은 ${live.weather.rain}%예요.`:"날씨 정보는 잠시 후 다시 확인해 주세요.";
  const result={title:directPlace.name,place:directPlace.place,lat:directPlace.lat,lng:directPlace.lng,distance:live.route.distanceKm,minutes:live.route.minutes,fuelCost:live.fuelCost,weather:live.weather,toll:live.route.toll,trafficLive:live.route.source==="tmap-live",fuelLive:live.fuel?.source==="tmap-live",summary:[
   weatherLine,
   `${live.route.source==="tmap-live"?"현재 교통 반영":"예상"} 이동시간은 약 ${live.route.minutes}분이에요.`,
   `${p.fuelType||"하이브리드"} 연비 ${efficiency}km/L 기준 왕복 주유비는 약 ${live.fuelCost.toLocaleString()}원이에요.`,
  ]};
  const fallback=`${title} ${directPlace.name} 자체를 바로 진단했어요. 같은 추천 목록을 반복하지 않고 입력한 장소 기준으로 보여드릴게요.`;
  const answer=await askGemini({
   text:clean,profileId,history,
   context:JSON.stringify({목적지:directPlace.name,주소:directPlace.place,출발지:p.origin||"부산 북구 화명동 양달로 80-11",이동거리_km:result.distance,예상시간_분:result.minutes,왕복주유비_원:result.fuelCost,통행료_원:result.toll||0}),
  });
  return Response.json({answer:answer||fallback,results:[result]});
 }
 if(!hasIntent){
  const geminiAnswer=await askGemini({text:clean,profileId,history});
  if(geminiAnswer)return Response.json({answer:geminiAnswer,results:[]});
  const ask:Record<string,string>={
   jinsu:"형님, 그 말만으로는 어디를 찾을지 애매하다. 지역이나 거리, 누구와 뭘 하고 싶은지 하나만 더 말해줘.",
   hyeonju:"공주님~ 원하는 지역이나 거리, 실내·드라이브 중 하나만 더 알려주시면 공주님 마음에 쏙 들게 골라드릴게요 💜",
   jinbeom:"대장님, 지역·거리·동행인·원하시는 활동 중 한 가지만 더 말씀해 주시면 정확히 안내하겠습니다.",
   eunhye:"이쁜은혜님~ 어디쯤에서 누구랑 뭘 하고 싶은지만 살짝 더 알려줘 🧡 은혜한테 딱 맞게 골라줄게!",
  };
  return Response.json({answer:ask[profileId]??ask.jinsu,results:[]});
 }
 const wanted=spots.filter(s=>s.distance<=max).sort((a,b)=>{
  const sa=a.tags.filter(t=>text.includes(t)).length,sb=b.tags.filter(t=>text.includes(t)).length;
  return sb-sa||a.distance-b.distance;
 }).slice(0,3);
 if(!wanted.length)return Response.json({answer:`${title} 조건에 맞는 장소를 아직 찾지 못했어요. 거리를 조금 넓히거나 원하는 지역을 알려주세요.`,results:[]});
 const chosen=wanted.slice(0,3);
 const results=await Promise.all(chosen.map(async s=>{
  const live=await getLiveTrip({lat:s.lat,lng:s.lng,distance:s.distance,minutes:s.minutes,efficiency,fuelPrice,fuelType:p.fuelType||"하이브리드"});
  return {...s,distance:live.route.distanceKm,minutes:live.route.minutes,fuelCost:live.fuelCost,weather:live.weather,toll:live.route.toll,trafficLive:live.route.source==="tmap-live",fuelLive:live.fuel?.source==="tmap-live",summary:[
  `${live.route.minutes}분 안팎이에요. ${live.route.distanceKm<30?voice.near:voice.far}`,
  text.includes("아이")?`${voice.care} 아이 동반 동선과 휴식 시간도 챙겨요.`:voice.care,
  `${p.fuelType||"하이브리드"} 연비 ${efficiency}km/L ${voice.fuel}`,
 ]};
 }));
 const geminiAnswer=await askGemini({
  text:clean,profileId,history,
  context:JSON.stringify({
   출발지:p.origin||"부산 북구 화명동 양달로 80-11",
   차량:{연료:p.fuelType||"하이브리드",연비_kmL:efficiency},
   추천결과:results.map(result=>({장소:result.title,주소:result.place,거리_km:result.distance,시간_분:result.minutes,왕복주유비_원:result.fuelCost,통행료_원:result.toll||0,특징:result.tags})),
  }),
 });
 return Response.json({answer:geminiAnswer||`${voice.opening} ${p.origin||"화명동"} 출발 기준이에요.`,results});
}

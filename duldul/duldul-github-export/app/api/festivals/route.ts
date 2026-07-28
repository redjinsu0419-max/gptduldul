import { isAuthorized } from "../../../lib/access";
type Runtime=typeof globalThis&{__DULDUL_TOUR_API_KEY__?:string};
const start={lat:35.2339,lng:129.0086};
const ROAD_FACTOR=1.25;
const AVERAGE_DRIVING_KMH=45;
const festivalPhotos=[
 "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=80",
 "https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=900&q=80",
 "https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?auto=format&fit=crop&w=900&q=80",
 "https://images.unsplash.com/photo-1524368535928-5b5e00ddc76b?auto=format&fit=crop&w=900&q=80",
];
function km(a:number,b:number,c:number,d:number){const r=6371,p=(x:number)=>x*Math.PI/180,q=Math.sin(p((c-a)/2))**2+Math.cos(p(a))*Math.cos(p(c))*Math.sin(p((d-b)/2))**2;return 2*r*Math.asin(Math.sqrt(q))}
const curated:Record<string,unknown>[]=[
 {contentid:"local-busan-sea",title:"제30회 부산바다축제",eventstartdate:"20260807",eventenddate:"20260813",addr1:"부산광역시 사하구 다대포해수욕장",mapx:128.965,mapy:35.047},
 {contentid:"local-bic",title:"부산인디커넥트페스티벌 2026",eventstartdate:"20260814",eventenddate:"20260816",addr1:"부산광역시 해운대구 벡스코",mapx:129.136,mapy:35.169},
 {contentid:"local-library",title:"2026 세계도서관정보대회",eventstartdate:"20260810",eventenddate:"20260813",addr1:"부산광역시 해운대구 벡스코",mapx:129.136,mapy:35.169},
 {contentid:"local-illustar",title:"일러스타 페스 12",eventstartdate:"20260801",eventenddate:"20260802",addr1:"부산광역시 해운대구 벡스코",mapx:129.136,mapy:35.169},
 {contentid:"local-sup",title:"2026 북항 오션 SUP FESTA",eventstartdate:"20260731",eventenddate:"20260809",addr1:"부산광역시 동구 북항 친수공원",mapx:129.046,mapy:35.117},
 {contentid:"local-balcony",title:"발코니 뮤직쇼 앤 스트릿 페스타",eventstartdate:"20260725",eventenddate:"20261219",addr1:"부산광역시 중구 광복로 일원",mapx:129.031,mapy:35.099},
 {contentid:"local-pokemon",title:"포켓몬 메가페스타 2026 in 부산",eventstartdate:"20260710",eventenddate:"20260809",addr1:"부산광역시 해운대구 일원",mapx:129.158,mapy:35.163},
 {contentid:"local-water",title:"렛츠런파크 부산경남 SUN 더 워터페스티벌",eventstartdate:"20260704",eventenddate:"20260817",addr1:"부산경남 렛츠런파크",mapx:128.875,mapy:35.154},
 {contentid:"local-night",title:"2026 별바다부산 나이트페스타",eventstartdate:"20260701",eventenddate:"20261231",addr1:"부산광역시 주요 야간관광 명소",mapx:129.075,mapy:35.179},
 {contentid:"local-busan-trip",title:"부산행 축제대전",eventstartdate:"20260413",eventenddate:"20261231",addr1:"부산광역시 주요 축제장",mapx:129.075,mapy:35.179},
 {contentid:"local-comedy",title:"제14회 부산국제코미디페스티벌",eventstartdate:"20260821",eventenddate:"20260830",addr1:"부산광역시 해운대구 일원",mapx:129.158,mapy:35.163},
 {contentid:"local-bridges",title:"2026 세븐브릿지 투어",eventstartdate:"20260920",eventenddate:"20260920",addr1:"부산광역시 주요 해상교량 코스",mapx:129.118,mapy:35.153},
 {contentid:"local-rock",title:"2026 부산국제록페스티벌",eventstartdate:"20261002",eventenddate:"20261004",addr1:"부산광역시 사상구 삼락생태공원",mapx:128.973,mapy:35.168},
 {contentid:"local-drone",title:"광안리 M 드론라이트쇼",eventstartdate:"20260101",eventenddate:"20261231",addr1:"부산광역시 수영구 광안리해수욕장",mapx:129.118,mapy:35.153},
 {contentid:"local-miryang",title:"밀양공연예술축제",eventstartdate:"20260721",eventenddate:"20260801",addr1:"경상남도 밀양시 부북면 창밀로 3097-16",mapx:128.735,mapy:35.503},
 {contentid:"local-sacheon-rock",title:"2026 토요상설무대 프러포즈 및 사천 락페스티벌",eventstartdate:"20260725",eventenddate:"20260815",addr1:"경상남도 사천시 삼천포대교공원",mapx:128.065,mapy:34.930},
 {contentid:"local-sancheong",title:"ON산청 빛나는 여름밤 페스티벌",eventstartdate:"20260731",eventenddate:"20260801",addr1:"경상남도 산청군 일원",mapx:127.873,mapy:35.415},
 {contentid:"local-geochang",title:"거창국제연극제",eventstartdate:"20260731",eventenddate:"20260809",addr1:"경상남도 거창군 수승대 일원",mapx:127.834,mapy:35.710},
 {contentid:"local-goseong-night",title:"고성군 문화유산 야행",eventstartdate:"20260828",eventenddate:"20260829",addr1:"경상남도 고성군 일원",mapx:128.323,mapy:34.973},
 {contentid:"local-hansan",title:"제65회 통영한산대첩축제",eventstartdate:"20260812",eventenddate:"20260816",addr1:"경상남도 통영시 통영해안로 267 통영한산대첩광장",mapx:128.424,mapy:34.842},
 {contentid:"local-sacheon-fish",title:"사천시 삼천포항 자연산 전어축제",eventstartdate:"20260724",eventenddate:"20260728",addr1:"경상남도 사천시 팔포음식특화지구",mapx:128.067,mapy:34.930},
 {contentid:"local-dongpirang",title:"2026 동피랑 페인트 페스타",eventstartdate:"20260716",eventenddate:"20260731",addr1:"경상남도 통영시 동호동 117-21",mapx:128.425,mapy:34.846},
 {contentid:"local-sacheon-air",title:"사천에어쇼",eventstartdate:"20261022",eventenddate:"20261025",addr1:"경상남도 사천시 사천읍 정의리",mapx:128.071,mapy:35.088},
];
export async function GET(request:Request){
 if(!isAuthorized(request))return Response.json({error:"입장 코드가 필요해요."},{status:401});
 const runtime=globalThis as Runtime,key=runtime.__DULDUL_TOUR_API_KEY__;
 if(!key)return Response.json({festivals:[],configured:false,message:"TourAPI 인증키 연결이 필요해요."});
 const koreaNow=new Date(Date.now()+9*60*60*1000);
 const today=koreaNow.toISOString().slice(0,10).replaceAll("-","");
 const queryStart=`${koreaNow.getUTCFullYear()}0101`;
 const all:Record<string,unknown>[]=[];
 let apiWarning="";
 // TourAPI 지역코드: 부산 6, 경상남도 36 (38은 전라남도)
 for(const areaCode of ["6","36"]){
  const u=new URL("https://apis.data.go.kr/B551011/KorService2/searchFestival2");
  u.search=new URLSearchParams({serviceKey:key,MobileOS:"ETC",MobileApp:"Duldul",_type:"json",numOfRows:"100",pageNo:"1",arrange:"A",eventStartDate:queryStart,areaCode}).toString();
  const response=await fetch(u);
  const d=await response.json().catch(()=>null);
  if(!response.ok||d?.response?.header?.resultCode!=="0000"){
   apiWarning="관광공사 자료는 잠시 연결되지 않아 공식 지역축제 모음으로 보여드려요.";
   continue;
  }
  const items=d?.response?.body?.items?.item??[];
  all.push(...(Array.isArray(items)?items:items?[items]:[]));
 }
 const byTitle=new Map<string,Record<string,unknown>>();
 for(const item of [...curated,...all]){
  const normalized=String(item.title||"").replace(/\s+/g,"").replace(/제\d+회/g,"");
  byTitle.set(normalized,item);
 }
 const festivals=[...byTitle.values()]
  .filter(x=>String(x.eventenddate||x.eventstartdate||"")>=today)
  .filter(x=>x.mapx&&x.mapy)
  .sort((a,b)=>String(a.eventstartdate).localeCompare(String(b.eventstartdate)))
  .slice(0,40).map(x=>{
  const lat=Number(x.mapy),lng=Number(x.mapx);
  const distance=km(start.lat,start.lng,lat,lng)*ROAD_FACTOR;
  const minutes=Math.max(1,Math.round(distance/AVERAGE_DRIVING_KMH*60));
  const id=String(x.contentid||x.title||"festival");
  const place=String(x.addr1||x.addr2||"장소 확인 필요");
  const local=id.startsWith("local-");
  const sourceUrl=local
   ?(place.includes("부산")||id.includes("busan")||id.includes("bic")||id.includes("sup")||id.includes("pokemon")||id.includes("water")||id.includes("rock")||id.includes("comedy")||id.includes("bridges")||id.includes("drone")||id.includes("balcony")||id.includes("library")||id.includes("illustar")
    ?"https://www.visitbusan.net/schedule/list.do?boardId=BBS_0000009&menuCd=DOM_000000204012000000&month=0&year=2026"
    :"https://festa.gyeongnam.go.kr/index.do?menuCode=001_020001000000&siteCd=001")
   :`https://search.naver.com/search.naver?query=${encodeURIComponent(String(x.title||"부산 경남 축제"))}`;
  const fallbackIndex=[...id].reduce((sum,ch)=>sum+ch.charCodeAt(0),0)%festivalPhotos.length;
  return{contentid:id,title:x.title,place,startDate:x.eventstartdate,endDate:x.eventenddate,image:x.firstimage||x.firstimage2||festivalPhotos[fallbackIndex],distance:Number(distance.toFixed(1)),minutes,routeExact:false,sourceUrl,lat,lng};
 });
 return Response.json({festivals,configured:true,message:apiWarning,origin:"부산 북구 화명동 양달로 80-11",calculation:"Haversine × 1.25 / 평균 45km/h"});
}

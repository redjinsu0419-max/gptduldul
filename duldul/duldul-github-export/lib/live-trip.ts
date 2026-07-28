type Runtime=typeof globalThis&{__DULDUL_TMAP_API_KEY__?:string};
const ORIGIN={lat:35.2339,lng:129.0086,name:"화명동 양달로 80-11"};
const knownPlaces:Record<string,{name:string;place:string;lat:number;lng:number}>={
  화명동:{name:"화명동",place:"부산광역시 북구 화명동",lat:35.2339,lng:129.0086},
  부산:{name:"부산",place:"부산광역시 중구",lat:35.1796,lng:129.0756},
  서울:{name:"서울",place:"서울특별시 중구",lat:37.5665,lng:126.9780},
  제주:{name:"제주",place:"제주특별자치도 제주시",lat:33.4996,lng:126.5312},
  경주:{name:"경주",place:"경상북도 경주시",lat:35.8562,lng:129.2247},
  대구:{name:"대구",place:"대구광역시 중구",lat:35.8714,lng:128.6014},
  울산:{name:"울산",place:"울산광역시 남구",lat:35.5384,lng:129.3114},
  해운대:{name:"해운대",place:"부산광역시 해운대구",lat:35.1587,lng:129.1604},
  광안리:{name:"광안리해수욕장",place:"부산광역시 수영구",lat:35.1532,lng:129.1186},
  통영:{name:"통영",place:"경상남도 통영시",lat:34.8544,lng:128.4332},
  거제:{name:"거제",place:"경상남도 거제시",lat:34.8806,lng:128.6211},
  창원:{name:"창원",place:"경상남도 창원시",lat:35.2279,lng:128.6811},
  김해:{name:"김해",place:"경상남도 김해시",lat:35.2285,lng:128.8894},
  양산:{name:"양산",place:"경상남도 양산시",lat:35.3350,lng:129.0370},
  밀양:{name:"밀양",place:"경상남도 밀양시",lat:35.5038,lng:128.7466},
  진주:{name:"진주",place:"경상남도 진주시",lat:35.1800,lng:128.1076},
  전주:{name:"전주",place:"전북특별자치도 전주시",lat:35.8242,lng:127.1480},
  강릉:{name:"강릉",place:"강원특별자치도 강릉시",lat:37.7519,lng:128.8761},
};

export function tmapKey(){return (globalThis as Runtime).__DULDUL_TMAP_API_KEY__?.trim()??""}

export async function resolvePlace(query:string){
  const compact=query.replace(/\s+/g,"");
  for(const [key,value] of Object.entries(knownPlaces))if(compact.includes(key))return value;
  const key=tmapKey();
  if(!key)return null;
  const cleaned=query.replace(/(어때|어떨까|날씨|가고\s*싶어|가자|추천|진단|알려줘|어디야|갈까|여행|나들이|\?)/g," ").replace(/\s+/g," ").trim();
  if(cleaned.length<2||cleaned.length>35)return null;
  try{
    const u=new URL("https://apis.openapi.sk.com/tmap/pois");
    u.search=new URLSearchParams({version:"1",searchKeyword:cleaned,count:"1",page:"1",reqCoordType:"WGS84GEO",resCoordType:"WGS84GEO"}).toString();
    const r=await fetch(u,{headers:{accept:"application/json",appKey:key}});
    if(!r.ok){console.warn("duldul-poi-status",r.status);return null}
    const d=await r.json() as any,raw=d.searchPoiInfo?.pois?.poi,poi=Array.isArray(raw)?raw[0]:raw;
    const lat=Number(poi?.frontLat??poi?.noorLat),lng=Number(poi?.frontLon??poi?.noorLon);
    if(!Number.isFinite(lat)||!Number.isFinite(lng))return null;
    return{name:String(poi.name??cleaned),place:[poi.upperAddrName,poi.middleAddrName,poi.lowerAddrName].filter(Boolean).join(" "),lat,lng};
  }catch(error){console.error("duldul-poi-error",error instanceof Error?error.message:String(error));return null}
}

export type LiveTrip={
  weather:null|{label:string;temperature:number;feelsLike:number;rain:number;wind:number;max:number;min:number};
  route:{distanceKm:number;minutes:number;toll:number;source:"tmap-live"|"estimate"};
  fuel:{price:number;station:string;source:"tmap-live"|"profile-estimate"}|null;
  fuelCost:number;
  tmapConfigured:boolean;
  checkedAt:string;
};

async function tmapRoute(key:string,lat:number,lng:number){
  try{
    const r=await fetch("https://apis.openapi.sk.com/tmap/routes?version=1&format=json",{
      method:"POST",headers:{"content-type":"application/json","accept":"application/json",appKey:key},
      body:JSON.stringify({startX:ORIGIN.lng,startY:ORIGIN.lat,endX:lng,endY:lat,startName:ORIGIN.name,endName:"추천 목적지",reqCoordType:"WGS84GEO",resCoordType:"WGS84GEO",searchOption:0,trafficInfo:"Y",totalValue:2}),
    });
    if(!r.ok){console.warn("duldul-route-status",r.status);return null}
    const d=await r.json() as any;
    const props=d.features?.find((x:any)=>x?.properties?.totalDistance)?.properties??d.features?.[0]?.properties;
    if(!props?.totalDistance||!props?.totalTime)return null;
    return{distanceKm:Number((Number(props.totalDistance)/1000).toFixed(1)),minutes:Math.max(1,Math.round(Number(props.totalTime)/60)),toll:Number(props.totalFare??0),source:"tmap-live" as const};
  }catch(error){console.error("duldul-route-error",error instanceof Error?error.message:String(error));return null}
}

async function tmapFuel(key:string,fuelType:string){
  if(fuelType==="전기")return null;
  try{
    const u=new URL("https://apis.openapi.sk.com/tmap/oilinfo/aroundOil");
    u.search=new URLSearchParams({version:"1",page:"1",count:"10",categories:"주유소",centerLon:String(ORIGIN.lng),centerLat:String(ORIGIN.lat),radius:"8",reqCoordType:"WGS84GEO",resCoordType:"WGS84GEO",multiPoint:"N",sort:"price"}).toString();
    const r=await fetch(u,{headers:{accept:"application/json",appKey:key}});
    if(!r.ok){console.warn("duldul-fuel-status",r.status);return null}
    const d=await r.json() as any;
    const raw=d.searchPoiInfo?.pois?.poi??[];
    const rows=Array.isArray(raw)?raw:[raw];
    const priceKey=fuelType==="디젤"?"ggPrice":"hhPrice";
    const priced=rows.map((x:any)=>({price:Number(x?.[priceKey]),station:String(x?.name??"화명동 주변 주유소")})).filter((x:any)=>x.price>0).sort((a:any,b:any)=>a.price-b.price);
    return priced[0]?{...priced[0],source:"tmap-live" as const}:null;
  }catch(error){console.error("duldul-fuel-error",error instanceof Error?error.message:String(error));return null}
}

export async function getLiveTrip(input:{lat:number;lng:number;distance:number;minutes:number;efficiency:number;fuelPrice:number;fuelType:string}):Promise<LiveTrip>{
  const key=tmapKey();
  const [liveRoute,liveFuel]=await Promise.all([
    key?tmapRoute(key,input.lat,input.lng):Promise.resolve(null),
    key?tmapFuel(key,input.fuelType):Promise.resolve(null),
  ]);
  const route=liveRoute??{distanceKm:input.distance,minutes:input.minutes,toll:0,source:"estimate" as const};
  const fuel=liveFuel??(input.fuelType==="전기"?null:{price:input.fuelPrice,station:"설정한 계산용 유가",source:"profile-estimate" as const});
  const fuelCost=fuel?Math.round((route.distanceKm*2/Math.max(1,input.efficiency)*fuel.price)/100)*100:0;
  return{weather:null,route,fuel,fuelCost,tmapConfigured:Boolean(key&&liveRoute),checkedAt:new Date().toISOString()};
}

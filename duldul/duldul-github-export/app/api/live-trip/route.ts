import { isAuthorized } from "../../../lib/access";
import { getLiveTrip } from "../../../lib/live-trip";

export async function GET(request:Request){
  if(!isAuthorized(request))return Response.json({error:"입장 코드가 필요해요."},{status:401});
  const q=new URL(request.url).searchParams;
  const lat=Number(q.get("lat")),lng=Number(q.get("lng"));
  if(!Number.isFinite(lat)||!Number.isFinite(lng))return Response.json({error:"목적지 좌표가 필요해요."},{status:400});
  const live=await getLiveTrip({
    lat,lng,distance:Number(q.get("distance"))||0,minutes:Number(q.get("minutes"))||0,
    efficiency:Number(q.get("efficiency"))||18,fuelPrice:Number(q.get("fuelPrice"))||1700,
    fuelType:q.get("fuelType")||"하이브리드",
  });
  return Response.json(live,{headers:{"cache-control":"private, max-age=300"}});
}

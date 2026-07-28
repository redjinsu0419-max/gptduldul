"use client";

import { Camera, ChevronRight, PencilLine, ReceiptText, Trash2, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";

type ProfileId = "jinsu" | "hyeonju" | "jinbeom" | "eunhye";
type Expense = { id: number; profile_id: ProfileId; expense_date: string; amount: number; merchant: string; category: string; memo: string; source: string };
type PointTx = { id:number;from_profile_id:ProfileId|null;to_profile_id:ProfileId|null;amount:number;kind:string;memo:string;created_at:string };
type Draft = { date: string; amount: string; merchant: string; category: string; memo: string; source: "manual" | "ocr" };
const cats = ["식비","카페","생필품","교통","아이","여가","의료","기타"];
const colors: Record<string,string> = { 식비:"#ff9862",카페:"#9b7ee2",생필품:"#5db9ef",교통:"#ff746d",아이:"#ffd166",여가:"#72d6a4",의료:"#ef7db6",기타:"#8d8ca4" };
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0,10);
const money = (n:number) => new Intl.NumberFormat("ko-KR").format(n) + "원";

function inferCategory(text:string) {
  if (/커피|카페|coffee|스타벅스|메가/i.test(text)) return "카페";
  if (/마트|슈퍼|다이소|생활|이마트|홈플러스/i.test(text)) return "생필품";
  if (/주유|택시|버스|철도|고속도로|교통/i.test(text)) return "교통";
  if (/병원|약국|의원|의료/i.test(text)) return "의료";
  if (/식당|치킨|피자|고기|국밥|밥|푸드/i.test(text)) return "식비";
  return "기타";
}
function parseReceipt(text:string): Draft {
  const lines = text.split(/\n/).map((v)=>v.trim()).filter(Boolean);
  const nums = [...text.matchAll(/(?:₩|￦)?\s*(\d{1,3}(?:,\d{3})+|\d{4,8})\s*(?:원)?/g)]
    .map((m)=>Number(m[1].replaceAll(",",""))).filter((n)=>n>100 && n<100000000);
  const rawDate = text.match(/(20\d{2})[.\-/년]\s*(\d{1,2})[.\-/월]\s*(\d{1,2})/);
  const date = rawDate ? `${rawDate[1]}-${rawDate[2].padStart(2,"0")}-${rawDate[3].padStart(2,"0")}` : today();
  const merchant = lines.find((l)=>l.length>=2 && l.length<=30 && !/영수증|receipt|사업자|카드|승인|합계|금액/i.test(l)) ?? "사용처 확인 필요";
  return { date, amount: String(nums.length ? Math.max(...nums) : ""), merchant, category: inferCategory(text), memo:"영수증 자동 인식", source:"ocr" };
}

export default function LedgerView({ me }: { me: ProfileId }) {
  const [items,setItems] = useState<Expense[]>([]), [mode,setMode] = useState<"scan"|"manual"|null>(null);
  const [pointTx,setPointTx] = useState<PointTx[]>([]);
  const [draft,setDraft] = useState<Draft>({date:today(),amount:"",merchant:"",category:"식비",memo:"",source:"manual"});
  const [confirming,setConfirming] = useState(false), [scanning,setScanning] = useState(false), [tab,setTab] = useState<"month"|"year">("month");
  const load = useCallback(() => Promise.all([
    fetch("/api/expenses").then(r=>r.json()).then(d=>setItems(d.expenses??[])),
    fetch("/api/points").then(r=>r.json()).then(d=>setPointTx(d.transactions??[])),
  ]),[]);
  useEffect(()=>{void load()},[load]);
  const now = new Date(), ym = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`, year=String(now.getFullYear());
  const monthly = items.filter(i=>i.expense_date.startsWith(ym)), yearly=items.filter(i=>i.expense_date.startsWith(year));
  const total = monthly.reduce((s,i)=>s+i.amount,0), annual=yearly.reduce((s,i)=>s+i.amount,0);
  const byCat = cats.map(c=>({c,n:monthly.filter(i=>i.category===c).reduce((s,i)=>s+i.amount,0)})).filter(x=>x.n);
  const byMonth = Array.from({length:12},(_,m)=>yearly.filter(i=>Number(i.expense_date.slice(5,7))===m+1).reduce((s,i)=>s+i.amount,0));
  const byDay = Array.from({length:new Date(now.getFullYear(),now.getMonth()+1,0).getDate()},(_,d)=>monthly.filter(i=>Number(i.expense_date.slice(8,10))===d+1).reduce((s,i)=>s+i.amount,0));
  const maxDay=Math.max(...byDay,1), maxMonth=Math.max(...byMonth,1);
  const donut = byCat.length ? `conic-gradient(${byCat.map((x,i)=>`${colors[x.c]} ${byCat.slice(0,i).reduce((s,v)=>s+v.n,0)/total*100}% ${byCat.slice(0,i+1).reduce((s,v)=>s+v.n,0)/total*100}%`).join(",")})` : "#252943";
  function open(next:"scan"|"manual"){setMode(next);setDraft({date:today(),amount:"",merchant:"",category:"식비",memo:"",source:next==="scan"?"ocr":"manual"})}
  async function scan(file:File){
    setScanning(true);
    try { const { recognize } = await import("tesseract.js"); const result=await recognize(file,"kor+eng"); setDraft(parseReceipt(result.data.text)); setMode("scan"); }
    catch { setDraft({...draft,source:"ocr",memo:"자동 인식이 어려워 직접 확인해 주세요."}); setMode("scan"); }
    setScanning(false);
  }
  function review(e:FormEvent){e.preventDefault();if(!draft.date||!draft.amount||!draft.merchant)return;setConfirming(true)}
  async function save(){const r=await fetch("/api/expenses",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({profileId:me,...draft,amount:Number(draft.amount)})});if(r.ok){const d=await r.json();setItems(d.expenses??[]);setConfirming(false);setMode(null)}}
  async function remove(id:number){if(!confirm("이 지출을 삭제할까요?"))return;const r=await fetch(`/api/expenses?id=${id}`,{method:"DELETE"});if(r.ok)setItems((await r.json()).expenses??[])}
  return <section className="ledger-page">
    <div className="ledger-title"><span>SMART LEDGER</span><h1>영수증 장부</h1><p>사진으로 읽거나 직접 적고, 우리 지출을 함께 확인해요.</p></div>
    <div className="ledger-actions"><label><Camera/><strong>{scanning?"영수증 읽는 중…":"영수증 촬영·업로드"}</strong><small>사진은 기기에서 글자만 인식해요</small><input type="file" accept="image/*" capture="environment" disabled={scanning} onChange={e=>e.target.files?.[0]&&scan(e.target.files[0])}/></label>
      <button onClick={()=>open("manual")}><PencilLine/><strong>직접 입력</strong><small>사진 없이 빠르게 기록</small></button></div>
    <div className="ledger-tabs"><button className={tab==="month"?"active":""} onClick={()=>setTab("month")}>월별 통계</button><button className={tab==="year"?"active":""} onClick={()=>setTab("year")}>년별 통계</button></div>
    {tab==="month"?<><div className="total-card"><small>이번 달 총지출</small><strong>{money(total)}</strong><em>{monthly.length}건</em></div>
      <div className="chart-grid"><div className="chart-card"><h3>일별 지출</h3><div className="bars daily">{byDay.map((n,i)=><i key={i} style={{height:`${Math.max(n/maxDay*100,n?5:1)}%`}} title={`${i+1}일 ${money(n)}`}/>)}</div></div>
      <div className="chart-card"><h3>카테고리 비중</h3><div className="donut" style={{background:donut}}><b>{money(total)}</b></div><div className="legend">{byCat.map(x=><span key={x.c}><i style={{background:colors[x.c]}}/>{x.c} {Math.round(x.n/total*100)}%</span>)}</div></div></div></>
      :<><div className="total-card"><small>{year}년 총지출</small><strong>{money(annual)}</strong><em>{yearly.length}건</em></div><div className="chart-card year-chart"><h3>1~12월 지출 추이</h3><div className="bars">{byMonth.map((n,i)=><span key={i}><i style={{height:`${Math.max(n/maxMonth*100,n?5:1)}%`}}/><small>{i+1}월</small></span>)}</div></div></>}
    <div className="expense-list"><h2>최근 지출</h2>{items.slice(0,12).map(i=><article key={i.id}><span style={{background:colors[i.category]}}>{i.category[0]}</span><div><strong>{i.merchant}</strong><small>{i.expense_date} · {i.category} · {i.source==="ocr"?"영수증":"직접 입력"}</small></div><b>{money(i.amount)}</b><button onClick={()=>remove(i.id)}><Trash2/></button></article>)}{!items.length&&<p>아직 등록된 지출이 없어요.</p>}</div>
    <div className="expense-list point-ledger"><h2>둘둘포인트 정산 내역</h2>{pointTx.slice(0,12).map(t=><article key={t.id}><span>🪙</span><div><strong>{t.memo||"포인트 이동"}</strong><small>{t.from_profile_id??"관리자"} → {t.to_profile_id??"회수"} · {t.kind}</small></div><b>{t.amount.toLocaleString()}P</b></article>)}{!pointTx.length&&<p>아직 포인트 내역이 없어요.</p>}</div>
    {mode&&<div className="ledger-modal"><form onSubmit={review}><header><h2>{mode==="scan"?"영수증 인식 결과":"지출 직접 입력"}</h2><button type="button" onClick={()=>setMode(null)}><X/></button></header>
      <label>날짜<input type="date" value={draft.date} onChange={e=>setDraft({...draft,date:e.target.value})}/></label><label>금액<input inputMode="numeric" value={draft.amount} onChange={e=>setDraft({...draft,amount:e.target.value.replace(/\D/g,"")})} placeholder="0"/></label>
      <label>사용처<input value={draft.merchant} onChange={e=>setDraft({...draft,merchant:e.target.value})}/></label><label>카테고리<select value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}>{cats.map(c=><option key={c}>{c}</option>)}</select></label>
      <label>메모<textarea value={draft.memo} onChange={e=>setDraft({...draft,memo:e.target.value})}/></label><button className="ledger-primary">등록 내용 확인 <ChevronRight/></button></form></div>}
    {confirming&&<div className="ledger-modal confirm"><section><ReceiptText/><h2>이 내용으로 등록할까요?</h2><dl><dt>날짜</dt><dd>{draft.date}</dd><dt>사용처</dt><dd>{draft.merchant}</dd><dt>금액</dt><dd>{money(Number(draft.amount))}</dd><dt>카테고리</dt><dd>{draft.category}</dd></dl><div><button onClick={()=>setConfirming(false)}>수정하기</button><button onClick={save}>등록하기</button></div></section></div>}
  </section>
}

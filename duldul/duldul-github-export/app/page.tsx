"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import {
  Bell, CalendarDays, Camera, CarFront, Check, ChevronLeft, ChevronRight,
  Coffee, Download, History, Image as ImageIcon, MapPin,
  Gamepad2, MessageCircle, Pencil, Plus, Search, Send, Settings, Sparkles, Trash2, UsersRound, Utensils, WalletCards, X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import LedgerView from "./LedgerView";
import GamesView from "./GamesView";
import GameInviteListener from "./GameInviteListener";
import FestivalWidget from "./FestivalWidget";
import ClientErrorBoundary from "./ClientErrorBoundary";
import AIAssistantView from "./AIAssistantView";
import { defaultOutingProfile, outingProfileKey, OutingProfile, readOutingProfile } from "./outing-profile";

type ProfileId = "jinsu" | "hyeonju" | "jinbeom" | "eunhye";
type ResponseState = "going" | "pending" | "declined";
type Meeting = {
  id: number; kind: string; title: string; event_date: string; event_time: string;
  place: string; memo: string; with_kids: number; proposer_id: ProfileId;
  latitude: number | null; longitude: number | null; created_at: string; updated_at: string;
};
type Attendance = { meeting_id: number; profile_id: ProfileId; response: ResponseState };
type Photo = { id: string; meeting_id: number; uploader_id: ProfileId; filename: string; captured_at: string };
type PersonState = { id: ProfileId; status: string; statusIcon: string };
type ChatMessage = { id: number; profile_id: ProfileId; body: string; created_at: string };
type Tab = "home" | "ai" | "calendar" | "games" | "ledger" | "history" | "settings";

const profiles: Array<{ id: ProfileId; name: string; family: string; tone: string }> = [
  { id: "jinsu", name: "진수", family: "진수·현주네", tone: "orange" },
  { id: "hyeonju", name: "현주", family: "진수·현주네", tone: "violet" },
  { id: "jinbeom", name: "진범", family: "진범·은혜네", tone: "coral" },
  { id: "eunhye", name: "은혜", family: "진범·은혜네", tone: "sky" },
];
const fallbackProfile = profiles[0];
function safeProfile(id: unknown) {
  return profiles.find((profile) => profile.id === id) ?? fallbackProfile;
}
const kindIcons: Record<string, typeof Coffee> = { 식사: Utensils, 커피: Coffee, 드라이브: CarFront, 기타: CalendarDays };
const responseText: Record<ResponseState, string> = { going: "참석", pending: "미정", declined: "불참" };
const statusOptions = [
  ["지금 가능", "✨"], ["식사 가능", "🍽️"], ["커피 가능", "☕"], ["드라이브 가능", "🚙"],
  ["외출 중", "📍"], ["아이들과 집", "🏠"], ["육아 중", "🧸"], ["오늘은 어려워요", "🌙"], ["상태 없음", "—"],
] as const;
const statusIcon: Record<string, string> = {
  "지금 가능": "sun", "식사 가능": "meal", "커피 가능": "coffee", "드라이브 가능": "car",
  "외출 중": "location", "아이들과 집": "home", "육아 중": "home", "오늘은 어려워요": "moon", "상태 없음": "home",
};

function localIsoDate(date = new Date()) {
  const copy = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return copy.toISOString().slice(0, 10);
}
function dateTime(meeting: Meeting) { return new Date(`${meeting.event_date}T${meeting.event_time}:00`); }
function prettyDate(value: string) {
  const parsed = new Date(`${value}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return value || "날짜 미정";
  return new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "short" }).format(parsed);
}
function profileName(id: string) { return profiles.find((p) => p.id === id)?.name ?? id; }
function profileInitial(id: string) { return id === "jinsu" ? "홍" : profileName(id)[0]; }
function messageTime(value: string) {
  if (!value) return "방금";
  const normalized = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return "시간 미정";
  return new Intl.DateTimeFormat("ko-KR", { hour: "numeric", minute: "2-digit" }).format(parsed);
}
function makeDeviceId() {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch {}
  return `duldul-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function CalendarGrid({ month, meetings, selected, onSelect }: {
  month: Date; meetings: Meeting[]; selected?: string; onSelect: (date: string) => void;
}) {
  const year = month.getFullYear(), mon = month.getMonth();
  const first = new Date(year, mon, 1), days = new Date(year, mon + 1, 0).getDate();
  const cells: Array<number | null> = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return <div className="calendar-grid" aria-label={`${year}년 ${mon + 1}월 달력`}>
    {["일","월","화","수","목","금","토"].map((d) => <span className="weekday" key={d}>{d}</span>)}
    {cells.map((day, index) => {
      if (!day) return <span className="day empty" key={`e-${index}`} />;
      const date = `${year}-${String(mon + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const items = meetings.filter((m) => m.event_date === date);
      return <button className={`day ${selected === date ? "selected" : ""} ${date === localIsoDate() ? "today" : ""}`}
        key={date} onClick={() => onSelect(date)}>
        <span>{day}</span>
        <span className="date-marks">{items.slice(0, 3).map((m) => {
          const Icon = kindIcons[m.kind] ?? CalendarDays;
          return <Icon key={m.id} aria-label={m.kind} />;
        })}</span>
      </button>;
    })}
  </div>;
}

export default function HomePage() {
  const [accessReady, setAccessReady] = useState(false), [locked, setLocked] = useState(true);
  const [accessError, setAccessError] = useState(""), [tab, setTab] = useState<Tab>("home");
  const [me, setMe] = useState<ProfileId>("jinsu"), [profileOpen, setProfileOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [peopleState, setPeopleState] = useState<PersonState[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]), [attendance, setAttendance] = useState<Attendance[]>([]);
  const [editor, setEditor] = useState<Meeting | "new" | null>(null), [detail, setDetail] = useState<Meeting | null>(null);
  const [month, setMonth] = useState(() => new Date()), [selectedDate, setSelectedDate] = useState(localIsoDate());
  const [query, setQuery] = useState(""), [kindFilter, setKindFilter] = useState("전체");
  const [installOpen, setInstallOpen] = useState(false), [privacyOpen, setPrivacyOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [aiSeed, setAiSeed] = useState("");
  const [jinsuOwner, setJinsuOwner] = useState(false);
  const [now] = useState(() => Date.now());

  function navigateTab(next: Tab) {
    if (next === tab) return;
    window.history.pushState({ duldulTab: next }, "", `#${next}`);
    setTab(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const loadMeetings = useCallback(async () => {
    const response = await fetch("/api/meetings");
    if (!response.ok) throw new Error("약속을 불러오지 못했어요.");
    const data = await response.json() as { meetings: Meeting[]; attendance: Attendance[] };
    setMeetings(Array.isArray(data.meetings) ? data.meetings : []);
    setAttendance(Array.isArray(data.attendance) ? data.attendance : []);
  }, []);
  const loadPeopleState = useCallback(async () => {
    const response = await fetch("/api/state");
    if (!response.ok) return;
    const data = await response.json() as { people?: PersonState[] };
    setPeopleState(Array.isArray(data.people) ? data.people : []);
  }, []);

  useEffect(() => {
    window.history.replaceState({ duldulTab: "home" }, "", "#home");
    const handleBack = (event: PopStateEvent) => {
      setProfileOpen(false);
      setStatusOpen(false);
      setEditor(null);
      setDetail(null);
      setInstallOpen(false);
      setPrivacyOpen(false);
      setTab((event.state?.duldulTab as Tab) || "home");
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("popstate", handleBack);
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js");
    const saved = localStorage.getItem("duldul-profile") as ProfileId | null;
    const ownerDevice = localStorage.getItem("duldul-jinsu-owner") === "1" || saved === "jinsu";
    if (ownerDevice) {
      localStorage.setItem("duldul-jinsu-owner", "1");
      queueMicrotask(() => setJinsuOwner(true));
    }
    if (profiles.some((p) => p.id === saved)) queueMicrotask(() => setMe(saved!));
    if (!localStorage.getItem("duldul-install-seen")) queueMicrotask(() => setInstallOpen(true));
    fetch("/api/access").then((r) => r.json()).then((a: { ok: boolean }) => {
      setLocked(!a.ok); setAccessReady(true); if (a.ok) return Promise.all([loadMeetings(), loadPeopleState()]);
    }).catch(() => setAccessReady(true));
    return () => window.removeEventListener("popstate", handleBack);
  }, [loadMeetings, loadPeopleState]);

  useEffect(() => {
    if (locked) return;
    const refresh = () => {
      if (document.visibilityState === "visible") void Promise.all([loadMeetings(), loadPeopleState()]);
    };
    document.addEventListener("visibilitychange", refresh);
    const timer = window.setInterval(refresh, 60000);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [locked, loadMeetings, loadPeopleState]);

  useEffect(() => {
    if (locked) return;
    let deviceId=localStorage.getItem("duldul-device-id");
    if(!deviceId){deviceId=makeDeviceId();localStorage.setItem("duldul-device-id",deviceId)}
    const send=(action:string)=>fetch("/api/presence",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({profileId:me,deviceId,action}),keepalive:true});
    void send("open");
    const heartbeat=()=>{if(document.visibilityState==="visible")void send("heartbeat")};
    const timer=window.setInterval(heartbeat,60000);
    const close=()=>void send("close");
    window.addEventListener("pagehide",close);
    return()=>{clearInterval(timer);window.removeEventListener("pagehide",close);void send("close")};
  },[locked,me]);

  useEffect(() => {
    if (!meetings.length || !("Notification" in window) || Notification.permission !== "granted") return;
    const previous = localStorage.getItem("duldul-meeting-snapshot");
    const snapshot = JSON.stringify(meetings.map((m) => [m.id, m.updated_at]));
    if (previous && previous !== snapshot) {
      try { new Notification("둘둘 약속 소식", { body: "새 약속이 등록됐거나 내용이 변경됐어요.", icon: "/icon-192.png", tag: "meeting-change" }); } catch {}
    }
    localStorage.setItem("duldul-meeting-snapshot", snapshot);
    const nowMs = Date.now();
    for (const meeting of meetings) {
      const gap = +dateTime(meeting) - nowMs;
      const checks = [{ key: "day", within: 24 * 60 * 60 * 1000, label: "내일" }, { key: "hour", within: 60 * 60 * 1000, label: "1시간 뒤" }];
      for (const check of checks) {
        const noticeKey = `duldul-notified-${meeting.id}-${check.key}`;
        if (gap > 0 && gap <= check.within && !localStorage.getItem(noticeKey)) {
          try { new Notification(`${check.label} 약속이 있어요`, { body: `${meeting.title} · ${meeting.event_time} · ${meeting.place}`, icon: "/icon-192.png", tag: noticeKey }); } catch {}
          localStorage.setItem(noticeKey, "1");
        }
      }
    }
  }, [meetings]);

  const upcoming = meetings.filter((m) => +dateTime(m) >= now).sort((a,b) => +dateTime(a)-+dateTime(b));
  const past = meetings.filter((m) => +dateTime(m) < now).sort((a,b) => +dateTime(b)-+dateTime(a));
  const nearest = upcoming[0];
  const selectedMeetings = meetings.filter((m) => m.event_date === selectedDate);
  const filteredPast = past.filter((m) => {
    const text = `${m.event_date} ${m.place} ${m.kind} ${m.title} ${m.memo}`.toLowerCase();
    return text.includes(query.toLowerCase()) && (kindFilter === "전체" || m.kind === kindFilter);
  });

  async function enter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setAccessError("");
    const code = String(new FormData(event.currentTarget).get("code") ?? "");
    const response = await fetch("/api/access", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
    if (!response.ok) { setAccessError("입장 코드가 맞지 않아요."); return; }
    setLocked(false); await Promise.all([loadMeetings(), loadPeopleState()]);
  }
  function chooseProfile(id: ProfileId) {
    if (id === "jinsu" && !jinsuOwner) {
      setToast("진수 프로필은 진수형님 휴대폰에서만 사용할 수 있어요.");
      return;
    }
    setMe(id); localStorage.setItem("duldul-profile", id); setProfileOpen(false); setToast(`${profileName(id)}로 선택했어요.`);
  }
  async function chooseStatus(status: string) {
    const response = await fetch("/api/state", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "status", profileId: me, status, statusIcon: statusIcon[status] ?? "home" }) });
    if (!response.ok) { setToast("상태를 저장하지 못했어요."); return; }
    setPeopleState((current) => current.map((person) => person.id === me ? { ...person, status, statusIcon: statusIcon[status] ?? "home" } : person));
    setStatusOpen(false); setToast(status === "상태 없음" ? "내 상태를 비웠어요." : `${status}(으)로 바꿨어요.`);
  }
  async function respond(meetingId: number, response: ResponseState) {
    const result = await fetch("/api/meetings", { method: "PUT", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "respond", id: meetingId, profileId: me, response }) });
    if (result.ok) { const data = await result.json(); setMeetings(data.meetings); setAttendance(data.attendance); setToast(`${responseText[response]}으로 저장했어요.`); }
  }
  async function removeMeeting(id: number) {
    if (!confirm("이 약속과 사진첩을 삭제할까요?")) return;
    const response = await fetch(`/api/meetings?id=${id}`, { method: "DELETE" });
    if (response.ok) { const data = await response.json(); setMeetings(data.meetings); setAttendance(data.attendance); setDetail(null); setToast("약속을 삭제했어요."); }
  }
  function meetingAttendance(id: number) { return attendance.filter((a) => a.meeting_id === id); }

  if (!accessReady) return <main className="loading"><span /><p>둘둘을 준비하고 있어요</p></main>;
  if (locked) return <main className="access-shell">
    <section className="access-hero"><div className="access-overlay" /><div className="access-copy">
      <span className="brand">둘둘</span><p>우리 넷의 저녁을 잇는 작은 약속</p><h1>오늘은 어디로<br />함께 가볼까요?</h1>
    </div></section>
    <form className="access-card" onSubmit={enter}><span className="kicker">PRIVATE FAMILY APP</span><h2>다시 만나서 반가워요</h2>
      <p>네 사람만 아는 입장 코드를 입력해 주세요.</p><label>입장 코드<input name="code" inputMode="numeric" maxLength={6} placeholder="6자리 숫자" autoFocus /></label>
      <button>둘둘 들어가기 <ChevronRight /></button>{accessError && <em>{accessError}</em>}</form>
  </main>;

  return <div className="app-shell">
    <header className="topbar"><button className="brand-button" onClick={() => navigateTab("home")}>
      <strong>둘둘</strong><i /><UsersRound /><span>우리 가족</span>
    </button><div className="top-actions"><button className="mini-profile" onClick={() => setStatusOpen(true)} aria-label={`${profileName(me)} 상태 변경`}>
      <span className={`avatar ${profiles.find((p) => p.id === me)?.tone}`}>{profileInitial(me)}</span></button>
      <button onClick={() => navigateTab("settings")} aria-label="알림 설정"><Bell /></button></div></header>

    <main className="content">
      {tab === "home" && <HomeView nearest={nearest} meetings={meetings} month={month} setMonth={setMonth}
        selectedDate={selectedDate} setSelectedDate={setSelectedDate} selectedMeetings={selectedMeetings}
        attendance={attendance} me={me} peopleState={peopleState} onRespond={respond} onOpen={setDetail} onNew={() => setEditor("new")}
        onChooseProfile={() => setProfileOpen(true)} onOpenStatus={() => setStatusOpen(true)} onFestivalRegistered={loadMeetings}
        onAiDiagnose={(title:string)=>{setAiSeed(title);navigateTab("ai")}} />}
      {tab === "ai" && <AIAssistantView me={me} seed={aiSeed} />}
      {tab === "calendar" && <CalendarView month={month} setMonth={setMonth} meetings={meetings}
        selectedDate={selectedDate} setSelectedDate={setSelectedDate} selectedMeetings={selectedMeetings} onOpen={setDetail} />}
      {tab === "games" && <GamesView me={me} />}
      {tab === "ledger" && <LedgerView me={me} />}
      {tab === "history" && <HistoryView items={filteredPast} query={query} setQuery={setQuery}
        kindFilter={kindFilter} setKindFilter={setKindFilter} onOpen={setDetail} />}
      {tab === "settings" && <SettingsView me={me} onInstall={() => setInstallOpen(true)}
        onPrivacy={() => setPrivacyOpen(true)} toast={setToast} />}
    </main>

    <nav className="bottom-nav">
      {([["home", CalendarDays, "홈"],["ai", Sparkles, "AI"],["calendar", CalendarDays, "달력"],["games", Gamepad2, "게임"],["ledger", WalletCards, "장부"],["history", History, "지난 약속"],["settings", Settings, "설정"]] as const).map(([id, Icon, label]) =>
        <button key={id} className={tab === id ? "active" : ""} onClick={() => navigateTab(id)}><Icon /><span>{label}</span></button>)}
    </nav>
    <button className="fab" onClick={() => setEditor("new")} aria-label="새 약속"><Plus /></button>
    <GameInviteListener me={me} onOpenGames={()=>navigateTab("games")}/>

    {profileOpen && <Modal title="누구로 사용할까요?" onClose={() => setProfileOpen(false)}>
      <div className="profile-list">{profiles.map((p) => {
        const lockedProfile=p.id==="jinsu"&&!jinsuOwner;
        return <button key={p.id} onClick={() => chooseProfile(p.id)} disabled={lockedProfile} className={`${me === p.id ? "chosen" : ""} ${lockedProfile?"profile-locked":""}`}>
          <span className={`avatar ${p.tone}`}>{profileInitial(p.id)}</span><span><strong>{p.name}</strong><small>{lockedProfile?"진수형님 전용 프로필":p.family}</small></span>{me === p.id && <Check />}</button>;
      })}</div>
      <p className="notice">이 선택은 이 휴대폰에만 저장돼요. 화면 상단에서 언제든 바꿀 수 있어요.</p>
    </Modal>}
    {statusOpen && <Modal title={`${profileName(me)}의 현재 상태`} onClose={() => setStatusOpen(false)}>
      <p className="status-help">지금 상태를 골라 주세요. 네 사람의 휴대폰에 함께 표시되고 4시간 뒤 자동으로 해제돼요.</p>
      <div className="status-picker">{statusOptions.map(([label, emoji]) => {
        const chosen = peopleState.find((person) => person.id === me)?.status === label;
        return <button key={label} className={chosen ? "chosen" : ""} onClick={() => chooseStatus(label)}>
          <span>{emoji}</span><strong>{label}</strong>{chosen && <Check />}
        </button>;
      })}</div>
      <button className="profile-change-link" onClick={() => { setStatusOpen(false); setProfileOpen(true); }}>현재 사용자는 {profileName(me)}예요 · 프로필 바꾸기</button>
    </Modal>}
    {editor && <MeetingEditor meeting={editor === "new" ? null : editor} me={me} onClose={() => setEditor(null)}
      onSaved={async () => { setEditor(null); await loadMeetings(); setToast("네 사람에게 동일하게 저장됐어요."); }} />}
    {detail && <MeetingDetail meeting={detail} attendance={meetingAttendance(detail.id)} me={me}
      onClose={() => setDetail(null)} onEdit={() => { setEditor(detail); setDetail(null); }}
      onDelete={() => removeMeeting(detail.id)} onRespond={respond} />}
    {installOpen && <InstallGuide onClose={() => { localStorage.setItem("duldul-install-seen", "1"); setInstallOpen(false); }} />}
    {privacyOpen && <PrivacyGuide onClose={() => setPrivacyOpen(false)} />}
    {toast && <div className="toast" onAnimationEnd={() => setToast("")}>{toast}</div>}
  </div>;
}

function HomeView({ nearest, meetings, month, setMonth, selectedDate, setSelectedDate, selectedMeetings, attendance, me, peopleState, onRespond, onOpen, onNew, onChooseProfile, onOpenStatus, onFestivalRegistered, onAiDiagnose }: any) {
  return <div className="home-dashboard"><section className="welcome-card">
    <div className="welcome-copy"><span className="kicker">TONIGHT, TOGETHER</span><h1>오늘 우리 뭐 하지?</h1><p>가볍게 만나고, 함께 정해요</p></div>
    <HeroChatPreview me={me} />
  </section>
  <ClientErrorBoundary label="축제 추천"><FestivalWidget me={me} onRegistered={onFestivalRegistered} onDiagnose={onAiDiagnose}/></ClientErrorBoundary>
  <section className="people-card"><div className="section-head compact"><div><span className="kicker">NOW US</span><h2>지금 우리</h2></div><button className="change-profile" onClick={onChooseProfile}>내 프로필 변경</button></div>
    <div className="people-grid">{profiles.map((p) => <button key={p.id} className={p.id === me ? "current" : ""}
      onClick={p.id === me ? onOpenStatus : undefined} aria-label={p.id === me ? "내 상태 변경" : `${p.name} 상태`}>
      <span className={`avatar ${p.tone}`}>{profileInitial(p.id)}</span><strong>{p.name}</strong>
      <small>{peopleState.find((person: PersonState) => person.id === p.id)?.status ?? (p.id === me ? "상태 설정" : "상태 없음")}</small></button>)}</div>
  </section>
  <section className="quick-card"><h2>빠른 선택</h2><div className="quick-grid">
    {[["식사",Utensils,"meal"],["커피",Coffee,"coffee"],["드라이브",CarFront,"drive"]].map(([label,Icon,tone]: any) =>
      <button key={label} className={tone} onClick={onNew}><Icon /><strong>{label}</strong></button>)}</div>
  </section>
  <ChatPanel me={me} />
  <section className="upcoming-card"><span className="kicker">UPCOMING PLAN</span>
    {nearest ? <><div className="upcoming-title"><span className="hero-icon">{(() => { const I = kindIcons[nearest.kind] ?? CalendarDays; return <I />; })()}</span>
      <div><h2>{nearest.title}</h2><p>{prettyDate(nearest.event_date)} · {nearest.event_time}</p></div></div><p className="place-line"><MapPin /> {nearest.place}</p>
      <div className="response-row">{(["going","pending","declined"] as ResponseState[]).map((r) =>
        <button key={r} className={attendance.some((a: Attendance) => a.meeting_id === nearest.id && a.profile_id === me && a.response === r) ? "active" : ""}
          onClick={() => onRespond(nearest.id, r)}>{responseText[r]}</button>)}</div>
      <button className="go-button" onClick={() => onOpen(nearest)}>약속 자세히 보기 <ChevronRight /></button></>
      : <div className="empty-state compact"><h2>다가오는 약속이 없어요</h2><p>새로운 만남을 제안해 볼까요?</p><button onClick={onNew}><Plus /> 약속 만들기</button></div>}
  </section>
  <section className="section-card home-calendar"><div className="section-head"><div><span className="kicker">OUR MONTH</span><h2>이번 달 약속</h2></div>
    <div className="month-nav"><button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth()-1, 1))}><ChevronLeft /></button>
      <strong>{month.getFullYear()}.{String(month.getMonth()+1).padStart(2,"0")}</strong>
      <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth()+1, 1))}><ChevronRight /></button></div></div>
    <CalendarGrid month={month} meetings={meetings} selected={selectedDate} onSelect={setSelectedDate} />
    <DayList items={selectedMeetings} onOpen={onOpen} />
  </section></div>;
}

function HeroChatPreview({ me }: { me: ProfileId }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const load = useCallback(() => fetch("/api/messages").then((r) => r.json()).then((d) => {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const source: ChatMessage[] = Array.isArray(d.messages) ? d.messages : [];
    const recent = source.filter((message: ChatMessage) => {
      const normalized = message.created_at.includes("T") ? message.created_at : `${message.created_at.replace(" ", "T")}Z`;
      return +new Date(normalized) >= cutoff;
    });
    setMessages(recent.slice(-2));
  }), []);
  useEffect(() => {
    const refresh=()=>{if(document.visibilityState==="visible")void load()};
    refresh();document.addEventListener("visibilitychange",refresh);
    const timer = window.setInterval(refresh, 15000);
    return () => {clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
  }, [load]);
  return <div className="hero-chat-preview" aria-label="24시간 이내 최근 대화 2개">
    {messages.slice().reverse().map((message) => {
      const person = safeProfile(message.profile_id);
      const mine = message.profile_id === me;
      return <div className={mine ? "mine" : ""} key={message.id}>
        {!mine && <span className={`avatar ${person.tone}`}>{person.name[0]}</span>}
        <b>{message.body}</b><small>{messageTime(message.created_at)}</small>
        {mine && <span className={`avatar ${person.tone}`}>{person.name[0]}</span>}
      </div>;
    })}
    {messages.length === 0 && <p>아직 대화가 없어요. 아래 토크에서 첫 메시지를 남겨보세요.</p>}
  </div>;
}

function ChatPanel({ me }: { me: ProfileId }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const load = useCallback(() => fetch("/api/messages").then((r) => r.json()).then((d) => setMessages(Array.isArray(d.messages) ? d.messages : [])).catch(() => setMessages([])), []);
  useEffect(() => {
    const refresh=()=>{if(document.visibilityState==="visible")void load()};
    refresh();document.addEventListener("visibilitychange",refresh);
    const timer = window.setInterval(refresh, 15000);
    return () => {clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
  }, [load]);
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = form.elements.namedItem("message") as HTMLInputElement;
    const body = input.value.trim();
    if (!body || sending) return;
    setSending(true);
    const response = await fetch("/api/messages", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ profileId: me, body }) });
    if (response.ok) { const data = await response.json(); setMessages(Array.isArray(data.messages) ? data.messages : []); input.value = ""; }
    setSending(false);
  }
  async function remove(message: ChatMessage) {
    if (!confirm("이 메시지를 삭제할까요?")) return;
    const response = await fetch(`/api/messages?id=${message.id}&profileId=${me}`, { method: "DELETE" });
    if (response.ok) { const data = await response.json(); setMessages(Array.isArray(data.messages) ? data.messages : []); }
  }
  return <section className="chat-card">
    <div className="chat-head"><div><span className="kicker">TONIGHT TALK</span><h2><MessageCircle /> 우리끼리 한마디</h2></div><small>5초마다 새 메시지 확인</small></div>
    <div className="chat-stream">
      {messages.length === 0 && <p className="chat-empty">“오늘 뭐 하지?” 먼저 한마디 남겨보세요.</p>}
      {messages.slice().reverse().map((message) => {
        const mine = message.profile_id === me;
        const person = safeProfile(message.profile_id);
        return <div className={`chat-row ${mine ? "mine" : ""}`} key={message.id}>
          {!mine && <span className={`avatar ${person.tone}`}>{person.name[0]}</span>}
          <div className="bubble-wrap">{!mine && <b>{person.name}</b>}<div className="chat-bubble">{message.body}</div>
            <span className="chat-meta"><small>{messageTime(message.created_at)}</small>{mine&&<button className="chat-delete" onClick={()=>remove(message)} aria-label="내 메시지 삭제"><Trash2/></button>}</span></div>
          {mine && <span className={`avatar ${person.tone}`}>{person.name[0]}</span>}
        </div>;
      })}
    </div>
    <form className="chat-compose" onSubmit={send}><span className={`avatar ${profiles.find((p) => p.id === me)?.tone}`}>{profileName(me)[0]}</span>
      <input name="message" maxLength={300} autoComplete="off" placeholder={`${profileName(me)}로 메시지 입력…`} />
      <button disabled={sending} aria-label="메시지 보내기"><Send /></button></form>
    <p className="chat-tip">내 메시지 아래 휴지통을 누르면 바로 삭제할 수 있어요.</p>
  </section>;
}

function CalendarView({ month, setMonth, meetings, selectedDate, setSelectedDate, selectedMeetings, onOpen }: any) {
  return <section className="page-card"><div className="page-title"><span className="kicker">FULL CALENDAR</span><h1>우리의 달력</h1><p>색상 아이콘이 있는 날을 눌러 약속을 확인해요.</p></div>
    <div className="big-month-head"><button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth()-1, 1))}><ChevronLeft /></button>
      <h2>{month.getFullYear()}년 {month.getMonth()+1}월</h2><button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth()+1, 1))}><ChevronRight /></button></div>
    <CalendarGrid month={month} meetings={meetings} selected={selectedDate} onSelect={setSelectedDate} />
    <h3 className="date-title">{prettyDate(selectedDate)}</h3><DayList items={selectedMeetings} onOpen={onOpen} />
  </section>;
}

function HistoryView({ items, query, setQuery, kindFilter, setKindFilter, onOpen }: any) {
  return <section className="page-card history-page"><div className="page-title"><span className="kicker">OUR MEMORIES</span><h1>지난 약속</h1><p>그날의 약속과 사진을 다시 봐요.</p></div>
    <label className="search"><Search /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="날짜·장소·메모 검색" /></label>
    <div className="chips">{["전체","식사","커피","드라이브","기타"].map((k) => <button key={k} className={kindFilter === k ? "active" : ""} onClick={() => setKindFilter(k)}>{k}</button>)}</div>
    <DayList items={items} onOpen={onOpen} history />
  </section>;
}

function DayList({ items, onOpen, history = false }: { items: Meeting[]; onOpen: (m: Meeting) => void; history?: boolean }) {
  if (!items.length) return <p className="empty-line">이 날짜에는 약속이 없어요.</p>;
  return <div className="meeting-list">{items.map((m) => { const Icon = kindIcons[m.kind] ?? CalendarDays; return <button key={m.id} onClick={() => onOpen(m)}>
    <span className={`kind-icon kind-${m.kind}`}><Icon /></span><span className="meeting-copy"><small>{prettyDate(m.event_date)} · {m.event_time}</small><strong>{m.title}</strong><em><MapPin /> {m.place}</em></span>
    {history && <ImageIcon className="history-photo" />}<ChevronRight /></button>; })}</div>;
}

function MeetingEditor({ meeting, me, onClose, onSaved }: { meeting: Meeting | null; me: ProfileId; onClose: () => void; onSaved: () => void }) {
  const [saving, setSaving] = useState(false), [error, setError] = useState("");
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setSaving(true); setError("");
    const f = new FormData(e.currentTarget);
    const payload = { id: meeting?.id, kind: f.get("kind"), title: f.get("title"), eventDate: f.get("date"), eventTime: f.get("time"),
      place: f.get("place"), memo: f.get("memo"), withKids: f.get("kids") === "on", proposerId: meeting?.proposer_id ?? me };
    const response = await fetch("/api/meetings", { method: meeting ? "PUT" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    setSaving(false); if (!response.ok) { const d = await response.json(); setError(d.error ?? "저장하지 못했어요."); return; } onSaved();
  }
  return <Modal title={meeting ? "약속 수정" : "새 약속 제안"} onClose={onClose} wide><form className="meeting-form" onSubmit={save}>
    <div className="type-picker">{["식사","커피","드라이브","기타"].map((k) => <label key={k}><input type="radio" name="kind" value={k} defaultChecked={(meeting?.kind ?? "식사") === k} /><span>{k}</span></label>)}</div>
    <label>약속 이름<input name="title" required maxLength={80} defaultValue={meeting?.title ?? ""} placeholder="예: 일요일 저녁 드라이브" /></label>
    <div className="two-col"><label>날짜<input type="date" name="date" required defaultValue={meeting?.event_date ?? localIsoDate()} /></label>
      <label>시간<input type="time" name="time" required step={60} defaultValue={meeting?.event_time ?? "18:30"} /></label></div>
    <label>장소<input name="place" required maxLength={160} defaultValue={meeting?.place ?? ""} placeholder="장소를 직접 입력해요" /></label>
    <label>간단한 메모<textarea name="memo" maxLength={500} defaultValue={meeting?.memo ?? ""} placeholder="준비물이나 참고할 내용을 적어요" /></label>
    <label className="check-row"><input type="checkbox" name="kids" defaultChecked={Boolean(meeting?.with_kids)} /><span><UsersRound /> 아이들과 함께</span></label>
    <p className="form-note">제안자: <strong>{profileName(meeting?.proposer_id ?? me)}</strong> · 변경 내용은 네 사람에게 바로 반영돼요.</p>
    {error && <p className="form-error">{error}</p>}<button className="primary" disabled={saving}>{saving ? "저장 중…" : meeting ? "변경 내용 저장" : "약속 등록"}</button>
  </form></Modal>;
}

function MeetingDetail({ meeting, attendance, me, onClose, onEdit, onDelete, onRespond }: {
  meeting: Meeting; attendance: Attendance[]; me: ProfileId; onClose: () => void; onEdit: () => void; onDelete: () => void;
  onRespond: (id: number, r: ResponseState) => void;
}) {
  const [photos, setPhotos] = useState<Photo[]>([]), [photoOpen, setPhotoOpen] = useState<Photo | null>(null);
  const [message, setMessage] = useState("");
  const loadPhotos = useCallback(() => fetch(`/api/photos?meetingId=${meeting.id}`).then((r) => r.json()).then((d) => setPhotos(d.photos ?? [])), [meeting.id]);
  useEffect(() => { void loadPhotos(); }, [loadPhotos]);
  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) { const form = new FormData(); form.set("meetingId", String(meeting.id)); form.set("uploaderId", me); form.set("photo", file); form.set("capturedAt", new Date(file.lastModified || Date.now()).toISOString()); await fetch("/api/photos", { method: "POST", body: form }); }
    await loadPhotos(); setMessage("사진을 공유 앨범에 올렸어요.");
  }
  async function deletePhoto(id: string) { if (!confirm("이 사진을 삭제할까요?")) return; await fetch(`/api/photos?id=${id}`, { method: "DELETE" }); setPhotoOpen(null); await loadPhotos(); }
  return <Modal title={meeting.title} onClose={onClose} wide><div className="detail">
    <div className="detail-meta"><span>{meeting.kind}</span><p><CalendarDays /> {prettyDate(meeting.event_date)} · {meeting.event_time}</p><p><MapPin /> {meeting.place}</p>
      {meeting.memo && <blockquote>{meeting.memo}</blockquote>}<small>제안자 {profileName(meeting.proposer_id)} · {meeting.with_kids ? "아이 동반" : "어른끼리"}</small></div>
    <div className="response-block"><h3>참석 여부</h3><div className="people-response">{profiles.map((p) => {
      const r = attendance.find((a) => a.profile_id === p.id)?.response ?? "pending";
      return <span key={p.id} className={r}><b>{p.name}</b><small>{responseText[r]}</small></span>; })}</div>
      <div className="response-row">{(["going","pending","declined"] as ResponseState[]).map((r) => <button key={r}
        className={(attendance.find((a) => a.profile_id === me)?.response ?? "pending") === r ? "active" : ""} onClick={() => onRespond(meeting.id, r)}>{responseText[r]}</button>)}</div></div>
    <div className="album-head"><div><h3>약속 사진첩</h3><p>{photos.length}장의 추억</p></div><label className="upload"><Camera /> 사진 추가<input type="file" accept="image/*" multiple onChange={upload} /></label></div>
    {photos.length ? <div className="photo-grid">{photos.map((p) => <button key={p.id} onClick={() => setPhotoOpen(p)}><img src={`/api/photos/file/${p.id}`} alt={p.filename} loading="lazy" /></button>)}</div>
      : <p className="empty-album"><ImageIcon /> 아직 사진이 없어요. 함께 찍은 사진을 올려보세요.</p>}
    {message && <p className="notice">{message}</p>}
    <div className="danger-actions"><button onClick={onEdit}><Pencil /> 수정</button><button onClick={onDelete}><Trash2 /> 삭제</button></div>
    {photoOpen && <div className="lightbox" onClick={() => setPhotoOpen(null)}><img src={`/api/photos/file/${photoOpen.id}`} alt={photoOpen.filename} /><button onClick={(e) => { e.stopPropagation(); void deletePhoto(photoOpen.id); }}><Trash2 /> 삭제</button></div>}
  </div></Modal>;
}

function SettingsView({ me, onInstall, onPrivacy, toast }: { me: ProfileId; onInstall: () => void; onPrivacy: () => void; toast: (s: string) => void }) {
  const [settings, setSettings] = useState({ newMeeting: true, changedMeeting: true, responseReminder: true, dayBefore: true, hourBefore: true });
  const [permission, setPermission] = useState(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  useEffect(() => { fetch(`/api/preferences?profileId=${me}`).then((r) => r.json()).then((d) => { const s = d.settings; if (s) setSettings({
    newMeeting: Boolean(s.new_meeting), changedMeeting: Boolean(s.changed_meeting), responseReminder: Boolean(s.response_reminder), dayBefore: Boolean(s.day_before), hourBefore: Boolean(s.hour_before),
  }); }); }, [me]);
  async function save(key: keyof typeof settings, value: boolean) { const next = { ...settings, [key]: value }; setSettings(next);
    await fetch("/api/preferences", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ profileId: me, ...next }) }); toast("알림 설정을 저장했어요."); }
  async function allowNotifications() { if (!("Notification" in window)) return; const result = await Notification.requestPermission(); setPermission(result);
    if (result === "granted") new Notification("둘둘 알림 준비 완료", { body: "새 약속과 변경 소식을 알려드릴게요.", icon: "/icon-192.png" }); }
  return <section className="page-card"><div className="page-title"><span className="kicker">MY SETTINGS</span><h1>{profileName(me)}의 설정</h1><p>이 프로필의 알림과 사진 개인정보를 관리해요.</p></div>
    <OutingProfileSettings me={me} toast={toast}/>
    <div className="settings-group"><h2>휴대폰 알림</h2><p className="setting-desc">설치한 둘둘 앱이 열려 있거나 백그라운드에서 동작할 때 알림을 표시해요.</p>
      <button className="permission" onClick={allowNotifications}><Bell /> {permission === "granted" ? "알림 허용됨" : permission === "denied" ? "알림이 차단됨 · 설정 방법 보기" : "알림 권한 허용하기"}</button>
      {permission === "denied" && <p className="notice">아이폰: 설정 → 알림 → 둘둘 / 갤럭시: 설정 → 알림 → 앱 알림 → 둘둘에서 다시 켜주세요.</p>}
      {([["newMeeting","새 약속"],["changedMeeting","약속 변경"],["responseReminder","응답 요청"],["dayBefore","하루 전 알림"],["hourBefore","1시간 전 알림"]] as const).map(([key,label]) =>
        <label className="toggle" key={key}><span>{label}</span><input type="checkbox" checked={settings[key]} onChange={(e) => void save(key, e.target.checked)} /><i /></label>)}</div>
    <div className="settings-group"><h2>앱과 개인정보</h2><button className="setting-link" onClick={onInstall}><Download /> 둘둘 사용설명서·설치 방법 <ChevronRight /></button>
      <button className="setting-link" onClick={onPrivacy}><UsersRound /> 사진 개인정보 안내 <ChevronRight /></button></div>
  </section>;
}

function OutingProfileSettings({me,toast}:{me:ProfileId;toast:(s:string)=>void}){
  const [value,setValue]=useState<OutingProfile>(defaultOutingProfile);
  useEffect(()=>setValue(readOutingProfile(me)),[me]);
  function save(){
    const next={...value,efficiency:Math.max(1,Number(value.efficiency)||18),fuelPrice:Math.max(0,Number(value.fuelPrice)||1700)};
    localStorage.setItem(outingProfileKey(me),JSON.stringify(next));setValue(next);toast("AI 나들이 차량 설정을 저장했어요.");
  }
  return <div className="settings-group outing-settings"><h2>🚗 AI 나들이 설정</h2><p className="setting-desc">차량 이름은 직접 적고, 기본값은 하이브리드·연비 18km/L예요.</p>
    <label>내 차량<input value={value.vehicleName} onChange={e=>setValue({...value,vehicleName:e.target.value})} placeholder="예: 아반떼, 쏘렌토 (선택)"/></label>
    <div className="two-col"><label>연료 종류<select value={value.fuelType} onChange={e=>setValue({...value,fuelType:e.target.value as OutingProfile["fuelType"]})}><option>하이브리드</option><option>가솔린</option><option>디젤</option><option>전기</option></select></label>
      <label>실제 연비<input type="number" inputMode="decimal" value={value.efficiency} onChange={e=>setValue({...value,efficiency:Number(e.target.value)})}/><small>km/L</small></label></div>
    <label>기본 출발지<input value={value.origin} onChange={e=>setValue({...value,origin:e.target.value})}/></label>
    <label>주로 함께 가는 사람<input value={value.companions} onChange={e=>setValue({...value,companions:e.target.value})} placeholder="예: 현주, 아이 2명"/></label>
    <label>계산용 유가<input type="number" inputMode="numeric" value={value.fuelPrice} onChange={e=>setValue({...value,fuelPrice:Number(e.target.value)})}/><small>원/L · 실시간 유가를 못 불러올 때만 사용</small></label>
    <button className="outing-save" onClick={save}>나들이 설정 저장</button>
  </div>
}

function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return <div className="modal-backdrop"><section className={`modal ${wide ? "wide" : ""}`} role="dialog" aria-modal="true"><header><h2>{title}</h2><button onClick={onClose} aria-label="닫기"><X /></button></header><div className="modal-body">{children}</div></section></div>;
}
function InstallGuide({ onClose }: { onClose: () => void }) {
  return <Modal title="둘둘 사용설명서" onClose={onClose} wide><div className="guide"><div className="app-icon-preview"><span /><span /></div><h3>진수·현주·진범·은혜, 우리 네 사람의 둘둘</h3>
    <section className="chrome-guide"><strong>📱 갤럭시는 반드시 ‘Chrome(크롬)’으로 설치해 주세요</strong>
      <p>삼성 인터넷·네이버·카카오톡 안에서 바로 설치하지 마세요. 화면 오류 없이 최신 버전을 받으려면 링크를 크롬으로 열어야 해요.</p>
      <ol><li>휴대폰에서 <b>Chrome(크롬)</b> 앱 열기</li><li>둘둘 주소를 크롬 주소창에서 열기</li><li>관리자에게 받은 입장 코드 입력</li><li>오른쪽 위 점 3개(⋮) 누르기</li><li>‘홈 화면에 추가’ 또는 ‘앱 설치’ 선택</li></ol>
      <p>예전에 삼성 인터넷으로 설치한 둘둘 아이콘은 지우고, 크롬에서 새로 설치한 아이콘을 사용해 주세요.</p></section>
    <h4>🍎 아이폰 설치</h4><ol><li>Safari에서 둘둘 주소 열기</li><li>관리자에게 받은 입장 코드 입력</li><li>하단 공유 버튼 누르기</li><li>‘홈 화면에 추가’ → 오른쪽 위 ‘추가’ 누르기</li></ol>
    <p className="notice">앱 이름은 ‘둘둘’로 표시돼요. 새 버전은 다시 설치하지 않아도 자동 반영됩니다.</p>
    <h4>👤 처음 접속과 내 프로필</h4><p>입장 후 진수·현주·진범·은혜 중 본인을 선택하세요. 선택은 그 휴대폰에 기억되며, 현재 사용자는 화면 위쪽에 항상 표시됩니다. 상단 내 얼굴이나 ‘내 프로필 변경’을 누르면 프로필과 현재 상태를 바꿀 수 있어요.</p>
    <h4>✨ 지금 우리·빠른 선택</h4><p>‘지금 우리’는 식사 가능·커피 가능·드라이브 가능·외출 중처럼 현재 상황을 서로 보는 곳이에요. 내 카드를 누르면 상태가 저장되고 4시간 후 자동 해제됩니다. ‘빠른 선택’의 식사·커피·드라이브를 누르면 새 약속을 바로 만들 수 있어요.</p>
    <h4>💬 토크와 홈 배경 메시지</h4><p>토크에 메시지를 쓰면 네 사람에게 공유되고, 가장 최근 메시지 2개는 홈의 ‘오늘 우리 뭐 하지?’ 배너에도 보여요. 배너 메시지는 작성 후 24시간이 지나면 자동으로 내려가지만, 아래 토크창에는 삭제하기 전까지 계속 남습니다. 내가 쓴 메시지는 휴지통 버튼으로 삭제할 수 있어요.</p>
    <h4>🎉 부산·경남 축제 추천</h4><p>축제 카드에는 화명동 출발 기준 예상 거리와 이동시간이 표시돼요. ‘새로고침’을 누르면 다음 추천으로 넘어가고, 축제 사진을 누르면 상세 사이트가 열립니다. ‘가족 약속으로 등록’을 누른 뒤 갈 날짜와 만날 시간을 선택하고 마지막 확인을 해야 달력에 등록돼요.</p>
    <h4>📅 약속·달력·다가오는 약속</h4><p>홈에는 가장 가까운 약속이 자동 표시됩니다. 참석·미정·불참을 각자 선택할 수 있고, 달력의 표시된 날짜를 누르면 그날의 약속을 확인해요. 새 약속에서는 종류, 날짜, 자유로운 시간, 장소, 메모, 아이 동반 여부를 저장할 수 있습니다.</p>
    <h4>🎮 게임·내기</h4><p>게임 탭에서 초대할 사람을 직접 선택하고 방을 만들어요. 상대가 승낙한 뒤 같은 방에서 준비를 누르면 실시간으로 함께 시작합니다. 함께할 사람이 없으면 ‘혼자 하기’로 AI 연습을 할 수 있어요. 블랙잭은 각자 Hit 또는 Stand를 직접 선택합니다. 하루 손실이 10,000P에 도달하면 건전한 이용을 위해 2시간 동안 게임 참여가 중단됩니다.</p>
    <h4>🪙 둘둘포인트·장부</h4><p>포인트는 서로 보낼 수 있고 게임 결과도 장부에 기록됩니다. 진수 관리자 화면에서는 네 사람 모두에게 포인트 지급·회수와 접속 횟수 확인이 가능해요. 장부에서는 영수증 촬영 또는 직접 입력으로 지출을 등록하고 월별·연도별 통계를 봅니다.</p>
    <h4>🕰️ 지난 약속·사진첩</h4><p>시간이 지난 약속은 ‘지난 약속’으로 자동 이동해요. 날짜·장소·종류로 찾을 수 있고, 약속을 열면 당시 정보와 함께 올린 사진을 확인하거나 삭제할 수 있습니다.</p>
    <h4>🔔 설정·알림</h4><p>설정에서 알림 권한을 허용하고 새 약속, 약속 변경, 응답 요청, 하루 전, 1시간 전 알림을 각각 켜고 끌 수 있어요. 알림을 거부했다면 휴대폰 설정 → 알림 → 앱 알림 → 둘둘에서 다시 허용하세요.</p>
    <h4>💜 둘둘의 특징</h4><p>약속·참석·토크·포인트·장부·사진은 새로고침하거나 앱을 다시 열어도 네 사람에게 동일하게 유지됩니다. 둘둘은 현재 위치를 추적하거나 공유하지 않아요. 우리 네 사람이 쓰다가 불편한 점이나 추가하고 싶은 기능이 생기면 진수에게 편하게 이야기해 주세요.</p>
  </div></Modal>;
}
function PrivacyGuide({ onClose }: { onClose: () => void }) {
  return <Modal title="사진 개인정보 안내" onClose={onClose}><div className="guide"><h3>네 사람만 보는 둘둘</h3>
    <p>입장 코드를 통과한 사용자만 약속과 사진을 볼 수 있어요.</p><h4>사진</h4><p>약속별 추억을 함께 보기 위해 비공개 서버 저장소에 보관해요. 사진을 올린 사람을 포함해 네 사람 누구나 앱에서 삭제할 수 있어요.</p>
    <h4>위치정보를 사용하지 않아요</h4><p>둘둘은 현재 위치를 요청하거나 저장하거나 공유하지 않아요. 약속 장소는 사용자가 직접 입력한 글자로만 저장됩니다.</p>
    <h4>선택권</h4><p>사진 권한을 허용하지 않아도 약속·달력·참석 기능은 그대로 사용할 수 있어요.</p></div></Modal>;
}

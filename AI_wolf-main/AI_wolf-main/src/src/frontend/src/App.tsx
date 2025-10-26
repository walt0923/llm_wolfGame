import './App.css';
import { useState, useEffect, useRef } from 'react';
import axios from 'axios';

/* ---------- 型別 ---------- */
interface RawEvent {
  type: 'speak' | 'action' | 'death' | 'info' | 'vote';
  playerId?: number | null;
  content: string;
}
interface StatusResponse {
  players: Player[];
  logs: { day: number; events: RawEvent[] }[];
  gameEnd?: { ended: boolean; winner?: 'wolf' | 'villager'; reason?: string };
}
interface Player { id?: number; number?: number; name: string; career: string; } // career is here
interface LogEvent {
  type: 'speak' | 'career' | 'death' | 'info' | 'vote';
  player?: number | null;
  text: string;
}
interface Log { day: number; events: LogEvent[]; }

function App() {
  const [allPlayers, setAllPlayers] = useState<Player[]>([]);
  const [allLogs,    setAllLogs]    = useState<Log[]>([]);
  const [viewDay,    setViewDay]    = useState(1);
  const [gameEndMsg, setGameEndMsg] = useState<string|null>(null);
  const lastDayRef    = useRef(0);
  const pollRef       = useRef<ReturnType<typeof setInterval> | null>(null);

  /* ---------- 編號 → 名 ---------- */
  const numToName = (n?: number|null) =>
    allPlayers.find(p => (p.id ?? p.number) === n)?.name ?? '';

  /* ---------- 替文字加上「n號名字」 ---------- */
  const annotateNames = (txt: string) => {
    let s = txt;
    allPlayers.forEach(p=>{
      const num = p.id ?? p.number!;
      s = s.replace(new RegExp(`\\b${p.name}\\b`, 'g'), `${num}號${p.name}`);
    });
    return s;
  };

  /* ---------- 從死亡描述抓目標 ---------- */
  const extractTarget = (txt: string): number|null => {
    /* 1) 襲擊/殺害/毒死/遇害 直接號碼 */
    const mNum = txt.match(/(?:襲擊了|殺害了|毒死了|毒死|遇害)\s*(\d+)號?/);
    if (mNum) return Number(mNum[1]);

    /* 2) 被投票出局 */
    const mVote = txt.match(/(\d+)\s*號.*被投票出局/);
    if (mVote) return Number(mVote[1]);

    /* 3) 抓名字再對照 */
    const mName = txt.match(/(?:襲擊了|殺害了|毒死了|毒死|遇害|被投票出局)\s*([^\s\(\)]+)/);
    if (mName) {
      const num = allPlayers.find(p=>p.name===mName[1])?.id
              ?? allPlayers.find(p=>p.name===mName[1])?.number;
      if (num) return num;
    }
    return null;
  };

  /* ---------- 首次與輪詢抓取 ---------- */
  useEffect(()=>{
    fetchStatus();
    pollRef.current = setInterval(fetchStatus, 2000);
    return ()=>{ if (pollRef.current) clearInterval(pollRef.current); };
  },[]);

  const fetchStatus = () => {
    axios.get<StatusResponse>('/api/game/status').then(res=>{
      setAllPlayers(res.data.players);

      /* 解析事件陣列 */
      const logs: Log[] = res.data.logs.map(l=>({
        day: l.day,
        events: l.events.map(e=>{
          if(e.type==='vote'||(e.type==='action'&&/^棄票|^投票給/.test(e.content))){
            return {type:'vote',player:e.playerId,text:e.content};
          }
          if(e.type==='action'&&/(殺害|襲擊|毒死|遇害)/.test(e.content)){
            return {type:'death',text:e.content};
          }
          switch(e.type){
            case 'speak':
              return {type:'speak',player:e.playerId,
                      text:annotateNames(e.content.replace(/\s*\n?\}\s*$/,'').trim())};
            case 'action':
              return {type:'career',text:e.content};
            case 'death':
              return {type:'death',player:e.playerId,text:e.content};
            default:
              return {type:'info',text:e.content};
          }
        })
      }));
      setAllLogs(logs);

      const latest = Math.max(...logs.map(l=>l.day));
      if(latest!==lastDayRef.current){ lastDayRef.current=latest; setViewDay(latest); }

      if(res.data.gameEnd?.ended){
        if(pollRef.current){ clearInterval(pollRef.current); pollRef.current=null; }
        setGameEndMsg(`遊戲結束！勝利方：${res.data.gameEnd.winner==='wolf'?'狼人':'好人'}\n原因：${res.data.gameEnd.reason}`);
      }
    });
  };

  /* ---------- 導覽 ---------- */
  const days = allLogs.map(l=>l.day).sort((a,b)=>a-b);
  const idx  = days.indexOf(viewDay);
  const current = allLogs.find(l=>l.day===viewDay) || {day:viewDay,events:[]};

  /* ---------- 死亡集合 ---------- */
  const dead = new Set<number>();
  allLogs.filter(l=>l.day<=viewDay).forEach(l=>{
    l.events.forEach(ev=>{
      /* death 事件 */
      if(ev.type==='death'){
        if(ev.player) dead.add(ev.player);
        else{
          const n = extractTarget(ev.text);
          if(n) dead.add(n);
        }
      }
      /* 女巫解藥救人 */
      if(ev.type==='career' && /救了\s*/.test(ev.text)){
        const tgt = ev.text.replace(/.*救了\s*/, '').replace(/號?$/,'').trim();
        const num = /^\d+$/.test(tgt)
          ? Number(tgt)
          : allPlayers.find(p=>p.name===tgt)?.id ?? allPlayers.find(p=>p.name===tgt)?.number;
        if(num) dead.delete(num);
      }
    });
  });

  /* ---------- 顯示玩家 ---------- */
  const showPlayers = allPlayers.map(p=>({
    ...p, alive: !dead.has(p.id ?? p.number!)
  }));

  /* ---------- 分流 ---------- */
  const voteEvents   = current.events.filter(e=>e.type==='vote');
  const normalEvents = current.events.filter(e=>e.type!=='vote');

  /* ---------- 新局 ---------- */
  const startGame = ()=>axios.post('/api/game/start').then(()=>{setGameEndMsg(null); fetchStatus(); if(!pollRef.current) pollRef.current=setInterval(fetchStatus,2000);});

  /* ---------- Render ---------- */
  return (
    <div className="main-container">
      <div className="player-list">
        <h2>玩家們</h2>
        <ul>
          {showPlayers.map(p=>{
            const num = p.id ?? p.number!;
            return(
              <li key={num} className={p.alive?'alive':'dead'}>
                <span className="player-number">{num}號</span>
                <span className="player-mbti">{p.mbti}</span>
                <span className="player-career">{p.career}</span> 
                <span className="player-name">{p.name}</span>
                <span className="player-status">{p.alive?'存活':'出局'}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="game-progress">
        <div className="nav-buttons">
          <button disabled={idx<=0} onClick={()=>setViewDay(days[idx-1])}>上一&nbsp;天</button>
          <span>第 {viewDay} 天</span>
          <button disabled={idx>=days.length-1} onClick={()=>setViewDay(days[idx+1])}>下一&nbsp;天</button>
        </div>

        <div className="log-box scrollable">
          {normalEvents.map((e,i)=>(
            <div key={i} className={`log-event log-${e.type}`}>
              {e.type==='info'   && <span>🌞 {e.text}</span>}
              {e.type==='speak'  && <span>🗣️ {e.player}號 {numToName(e.player)}：{e.text.split('\n').map((l,j)=><span key={j}>{j>0&&<br/>}{l}</span>)}</span>}
              {e.type==='career' && <span>🎲 {e.text}</span>}
              {e.type==='death'  && <span>💀 {e.text}</span>}
            </div>
          ))}

          {voteEvents.length>0 && (
            <div className="vote-table-wrapper">
              <table className="vote-table">
                <thead><tr><th>投票者</th><th>投給</th></tr></thead>
                <tbody>
                  {voteEvents.map((v,i)=>{
                    const tgt = v.text==='棄票'
                      ? '棄票'
                      : v.text.replace(/投票給\s*/, '').replace(/\s*號?$/,'') + '號';
                    return(
                      <tr key={i}>
                        <td>{v.player}號 {numToName(v.player)}</td>
                        <td>{tgt}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <button className="start-btn bottom" onClick={startGame}>開始遊戲</button>

        {gameEndMsg && (
          <div className="game-end-popup">
            <div className="popup-content">
              <h3>{gameEndMsg.split('\n')[0]}</h3>
              <p>{gameEndMsg.split('\n')[1]}</p>
              <button onClick={()=>setGameEndMsg(null)}>關閉</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
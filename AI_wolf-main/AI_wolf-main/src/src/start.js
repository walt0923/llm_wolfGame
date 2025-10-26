import express from 'express';
import fs from 'fs';
import path from 'path';
import cors from 'cors';
import { Game } from './game.js'; // 假設 Game 和 Role 類別在此或其相依檔案中

const app = express();
app.use(cors());
app.use(express.json());

/* 準備 log 目錄 */
const logDir = path.join(process.cwd(), 'consoleLog');
if (!fs.existsSync(logDir)) fs.mkdirSync(logDir);

let game   = new Game();
let gameId = game.round;

/* === 把「所有完成回合」一次回傳 === */
app.get('/api/game/status', (req, res) => {
  /* 找出所有天數 */
  const files = fs.readdirSync(logDir).filter(f => f.endsWith('.json'));
  const days  = [...new Set(
    files.map(f => Number(f.match(/_(\d+)\.json$/)?.[1] ?? NaN)).filter(n => !isNaN(n))
  )].sort((a, b) => a - b);

  /* 只保留 career+speak+vote 都齊全的天 */
  const complete = days.filter(d =>
    ['career', 'speak', 'vote'].every(t => fs.existsSync(path.join(logDir, `${t}_${d}.json`)))
  );

  /* 組成 logs 陣列 */
  const logs = complete.map(day => {
    const events = []; // 最終要回傳給前端的當天事件列表

    // 讀取當天的所有原始行動記錄
    // 加上檔案存在性檢查以增加穩健性
    const rawCareerEventsPath = path.join(logDir, `career_${day}.json`);
    const rawCareerEvents = fs.existsSync(rawCareerEventsPath) ? JSON.parse(fs.readFileSync(rawCareerEventsPath, 'utf8')) : [];

    // --- 解析夜晚行動 (Career Events) ---
    let werewolfAttack = null;
    let witchAntidote = null;
    let witchPoison = null;
    const otherCareerEvents = [];

    rawCareerEvents.forEach(item => {
      const names = Array.isArray(item.name) ? item.name.join('、') : item.name;

      if (item.type === '狼人行動') {
        werewolfAttack = { names: names, target: item.target };
      } else if (item.type === '女巫行動_解藥') {
        witchAntidote = {
          name: names,
          target: item.target,
          used: (item.target !== '沒有使用解藥' && !item.target.includes('使用過解藥')),
          message: `女巫 ${names} ${item.target}`
        };
        if (witchAntidote.used) {
            otherCareerEvents.push({ type: 'career', content: `女巫 ${names} 救了 ${item.target}` });
        } else {
            otherCareerEvents.push({ type: 'career', content: witchAntidote.message });
        }
      } else if (item.type === '女巫行動_毒藥') {
        const isUsed = (item.target !== '不使用毒藥' && !item.target.includes('使用過毒藥'));
        witchPoison = {
          name: names,
          target: item.target,
          used: isUsed
        };
        if (isUsed) {
          otherCareerEvents.push({ type: 'death', content: `女巫 ${names} 毒死了 ${item.target}` });
        } else {
          otherCareerEvents.push({ type: 'career', content: `女巫 ${names} ${item.target}` });
        }
      } else if (item.type === '預言家死亡') {
        otherCareerEvents.push({ type: 'death', content: `預言家 ${names} 已死` });
      } else if (item.type === '預言家行動') {
        // 修正：使用 targetRole 變數
        const targetRole = item["目標職業"] || '未知';
        otherCareerEvents.push({
          type: 'career',
          content: `預言家 ${names} 查驗了 ${item.target}，身份是 ${item.targetCareer}`
        });
      } else if (item.type === '女巫死亡') { // 由使用者先前程式碼加入
        otherCareerEvents.push({ type: 'death', content: `女巫 ${names} 已死` });
      } else {
        otherCareerEvents.push({ type: 'career', content: `未知夜晚行動: ${item.type || '類型未定義'} (原始資料: ${JSON.stringify(item)})`});
      }
    });

    if (werewolfAttack) {
      let targetSurvivedAntidote = false;
      if (witchAntidote && witchAntidote.used && witchAntidote.target === werewolfAttack.target) {
        targetSurvivedAntidote = true;
      }

      if (targetSurvivedAntidote) {
        events.push({
          type: 'action_info',
          content: `狼人(${werewolfAttack.names}) 襲擊了 ${werewolfAttack.target}。`
        });
      } else {
        let alreadyDeadByPoison = false;
        if (witchPoison && witchPoison.used && witchPoison.target === werewolfAttack.target) {
            alreadyDeadByPoison = true;
        }
        if (!alreadyDeadByPoison) {
            events.push({
              type: 'death',
              content: `${werewolfAttack.target} 在夜晚被狼人(${werewolfAttack.names})殺害了。`
            });
        } else {
            events.push({
              type: 'action_info',
              content: `狼人(${werewolfAttack.names}) 襲擊了 ${werewolfAttack.target}。` // 如果已被毒死，狼人襲擊仍記錄為一個動作
            });
        }
      }
    }
    events.push(...otherCareerEvents);

    // --- 處理發言 (Speak Events) ---
    const rawSpeakEventsPath = path.join(logDir, `speak_${day}.json`);
    const rawSpeakEvents = fs.existsSync(rawSpeakEventsPath) ? JSON.parse(fs.readFileSync(rawSpeakEventsPath, 'utf8')) : [];
    rawSpeakEvents.forEach(item => {
      // 假設發言的 item 結構為 { type: '發言', number: '1', message: '...' }
      // 或 { type: '發言', playerId: 1, content: '...' }
      // 這裡根據您原先的寫法調整
      if (item.type === '發言' && item.message !== undefined && item.number !== undefined) {
        events.push({ type: 'speak', playerId: Number(item.number), content: item.message.trim() });
      } else if (item.type === '發言' && item.content !== undefined && item.playerId !== undefined) { // 備用結構
        events.push({ type: 'speak', playerId: Number(item.playerId), content: item.content.trim() });
      }
    });

    // --- 處理投票與遺言 (Vote Events) ---
    const rawVoteEventsPath = path.join(logDir, `vote_${day}.json`);
    const rawVoteEvents = fs.existsSync(rawVoteEventsPath) ? JSON.parse(fs.readFileSync(rawVoteEventsPath, 'utf8')) : [];
    rawVoteEvents.forEach(item => {
      // 假設 item.type 對應 JSON 中的 "類型"
      if (item.type === '投票') {
        // 假設投票 item 結構為 { type: '投票', number: '1' (或 playerId), voteFor: '投票給 2 號' (或 targetId) }
        // 或使用您JSON範例中的 "號碼" 和 "投給誰"
        const playerId = item.number || item.號碼; // 適應可能的鍵名
        const voteForContent = item.voteFor || item.投給誰; // 適應可能的鍵名
        if (playerId !== undefined && voteForContent !== undefined) {
            events.push({ type: 'vote', playerId: Number(playerId), content: voteForContent });
        }
      } else if (item.type === '投票結果') {
         // 假設 item.eliminated 或 item.message 或 item.結果 包含結果訊息
        const eliminationMessage = item.eliminated || item.message || item.結果;
        if (eliminationMessage) {
            events.push({ type: 'death', content: eliminationMessage });
        }
      } else if (item.type === '遺言') { // <<< 新增處理遺言事件
        // 假設 item['名字'] 和 item['說的話'] 對應 JSON 中的鍵
        const playerName = item.name || item.名字;;
        const lastWordsContent = item.content || item.message || item.說的話;
        if (playerName && lastWordsContent) {
            events.push({
              type: 'death',
              content: playerName + "：" + lastWordsContent
            });
        }
      }
    });
    return { day, events };
  });

  const gameEnd = game.checkGameEnd();

  /* 回傳 */
  res.json({
    gameId,
    players: game.roles.map(r => ({
      id: Number(r.number),
      name: r.name,
      career: r.career,
      mbti: r.personality2 // MBTI 性格
    })),
    logs,
    gameEnd
  });
});

/* 重新開局 */
app.post('/api/game/start', async (_, res) => {
  fs.readdirSync(logDir).forEach(f => f.endsWith('.json') && fs.unlinkSync(path.join(logDir, f)));
  game   = new Game(); // 重新實例化 Game
  gameId = game.round;
  res.json({ success:true });
  game.start().catch(console.error); // 確保 Game 類有 start 方法
});

/* 監聽 */
const PORT = 3001; // 確保此端口未被占用
app.listen(PORT, () => console.log(`Server on ${PORT}`));
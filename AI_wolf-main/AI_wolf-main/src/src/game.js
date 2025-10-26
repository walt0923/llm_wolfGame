import { wolf_action, seer_action, witch_action_antidote, witch_action_poison } from "./career.js";
import { model } from "./llm/llm.js";
import { Role } from "./Role.js";
import { Name } from "./constant/role_constant.js";
import { personality } from "./Personality.js";
import fs from 'fs';

export class Game{
    constructor(){
        this.roles=[]
        this.personality=[]
        this.alives=[]
        this.alives_other=[]
        this.vote_list=[0,0,0,0,0,0,0,0,0,0]
        this.round=1
        this.candidates=[]
        this.init()
        this.assign()
        this.assign2()
        this.witchantidote=true
        this.witchpoison=true
    }

    //發言環節2
    async discuss_session2(){
        const output = []; 
        const output2 = [];
        let action1=''
        let action2=''
        let action3=''

        //每個人開始發言
        for(let i=0;i<10;i++){
            this.alives_other= this.alives.filter(p => p.alive && p.name != this.roles[i].name).map(p => ({
                number: p.number,
                name: p.name,
            }));
            if(!this.roles[i].alive){
                continue
            }
            if(this.roles[i].career == "wolf"){
                action1= await this.roles[i].observe_wolf(output, this.alives_other)
                this.delay2()
                action2= await this.roles[i].decision_wolf(action1, this.alives_other)
            }else{
                action1= await this.roles[i].observe(output, this.alives_other)
                this.delay2()
                action2= await this.roles[i].decision(action1, this.alives_other)
            }
            this.delay2()
            action3= await this.roles[i].speak(action2, this.alives_other)
            this.delay2()

            // 找出 key（如 INTJ）對應到 value（如 INTJ_illustrate）
            const personalityKey = Object.keys(personality).find(key => personality[key] === this.roles[i].personality);

            output.push({
                名字:`${this.roles[i].name}`,
                號碼: this.roles[i].number,
                性格: personalityKey,
                類型: '發言',
                回合: this.round,
                說的話: `${action3}`
            });
            output2.push({
                name:`${this.roles[i].name}`,
                number: this.roles[i].number,
                personality: personalityKey,
                type: '發言',
                round: this.round,
                message: `${action3}}`
            });
        }

        //每個人對這回合的發言進行總結
        for(const player of this.roles){
            if(player.alive == false){
                continue
            }
            player.add_memory4(output,this.round, player.name)
            const text= await player.think()
            this.delay2()
            player.add_memory5(text,this.round)
            player.clear_memory4()
        }

        fs.writeFileSync(`./consoleLog/speak_${this.round}.json`, JSON.stringify(output2, null, 2), 'utf-8');
        fs.writeFileSync(`./consoleLog/speak2_${this.round}.json`, JSON.stringify(output, null, 2), 'utf-8');
    }

    //投票環節
    async vote_session(){
        const output = []; 
        const output2 = [];
        let number="0"
        let people=0

        for(let i=0;i<10;i++){
            if(!this.roles[i].alive){
                continue
            }
            this.alives_other= this.alives.filter(p => p.alive && p.name != this.roles[i].name).map(p => ({
                number: p.number,
                name: p.name,
            }));

            people++
            while (true) {
                number= await this.roles[i].vote(this.alives_other)
                this.delay2()
                const matchedNumbers = number.match(/\d+/g);
                if (
                    matchedNumbers &&
                    matchedNumbers.length === 1 &&
                    /^[0-9]$|^1[0-2]$/.test(matchedNumbers[0]) 
                ) {
                    number = matchedNumbers[0];
                    break;
                }
                console.log(`vote_action 輸出不合法，`+number+`重新請求...` + "\n");
            }
            this.vote_list[(+number) ] += 1;

            if(number == "0"){
                output.push({
                    名字: this.roles[i].name,
                    號碼: this.roles[i].number,
                    類型: '投票',
                    投給誰: "棄票"
                });
                output2.push({
                    name: this.roles[i].name,
                    number: this.roles[i].number,
                    type: '投票',
                    voteFor: "棄票"
                });
            }else{
                output.push({
                    名字: this.roles[i].name,
                    號碼: this.roles[i].number,
                    類型: '投票',
                    投給誰: "投票給 "+number+" 號"
                });
                output2.push({
                    name: this.roles[i].name,
                    number: this.roles[i].number,
                    type: '投票',
                    voteFor: "投票給 "+number+" 號"
                });
            }
        }
        const voteCount= this.maxVote()

        if(voteCount>=people/3){
            const eliminatedPlayers = this.alives.filter(alive => this.candidates.includes(+alive.number));

            for (const alive of eliminatedPlayers) {
                alive.alive = false;
                this.roles[+alive.number - 1].alive = false;
                output.push({
                    類型: '投票結果',
                    結果: alive.name + " " + alive.number + " 號玩家被投票出局",
                });
                output2.push({
                    type: '投票結果',
                    eliminated: alive.name+" "+alive.number+" 號玩家被投票出局",
                });
                const lastWords = await this.roles[+alive.number - 1].lastWords();
                output.push({
                    名字: alive.name,
                    號碼: alive.number,
                    類型: '遺言',
                    說的話: lastWords
                });
                output2.push({
                    name: alive.name,
                    number: alive.number,
                    type: '遺言',
                    content: lastWords
                });
                this.alives = this.alives.filter(p => p.number !== alive.number);
            }
        }
        else{
            output.push({
                類型: '投票結果',
                結果: '投票無效，沒有玩家被投票出局'
            });
            output2.push({
                type: '投票結果',
                message: '投票無效，沒有玩家被投票出局',
            });
        }
        for(const player of this.roles){
            if(player.alive == true){
                player.add_memory3(output,this.round, player.name)
            }
        }
        console.log("第 "+this.round+" 天結束")
        fs.writeFileSync(`./consoleLog/vote_${this.round}.json`, JSON.stringify(output2, null, 2), 'utf-8');
        fs.writeFileSync(`./consoleLog/vote2_${this.round}.json`, JSON.stringify(output, null, 2), 'utf-8');

        this.restate()
    }

    //晚上職業環節
    async career_session(){
        console.log("第 "+this.round+" 天開始")
        const output = []; 
        const output2 = []; 
        const output3 = [];
        const wolves= this.roles.filter(p => p.career == "wolf");
        const seer= this.roles.filter(p => p.career == "seer");
        const witch= this.roles.filter(p => p.career == "witch");
        let wolfTargetNumber="0"
        let seerTargetNumber="0"
        let witchTargetNumber1="0"
        let witchTargetNumber2="0"
        let witchTarget= null

        this.alives_other= this.alives.filter(p => p.alive).map(p => ({
            number: p.number,
            name: p.name,
        }));

        //狼人
        while (true) {
            wolfTargetNumber = await wolf_action(wolves, this.alives_other);
            this.delay2()
            const matchedNumbers = wolfTargetNumber.match(/\d+/g);
            if (
                matchedNumbers &&
                matchedNumbers.length === 1 &&
                /^[0-9]$|^1[0]$/.test(matchedNumbers[0]) &&
                this.alives_other.some(player => player.number == Number(matchedNumbers[0])) 
            ) {
                wolfTargetNumber = matchedNumbers[0]; 
                break;
            }
            console.log(`wolf_action 輸出不合法，`+wolfTargetNumber+`重新請求...` + "\n");
        }
        const wolfTarget= this.alives_other.filter(p => +p.number == +wolfTargetNumber);

        output.push({
            名字: wolves.map(w => w.name),
            類型: '狼人行動',
            目標: wolfTarget[0] ? wolfTarget[0].name : null
        });
        output3.push({
            name: wolves.map(w => w.name),
            type: '狼人行動',
            target: wolfTarget[0] ? wolfTarget[0].name : null
        });
        for (const wolf of wolves) {
            wolf.add_memory2("殺死了 "+wolfTarget[0].name, this.round, wolf.name)
        }

        //預言家
        if(seer[0].alive == true){
            while (true) {
                seerTargetNumber = await seer_action(seer, this.alives_other);
                this.delay2()
                const matchedNumbers = seerTargetNumber.match(/\d+/g);
                if (
                    matchedNumbers &&
                    matchedNumbers.length === 1 &&
                    /^[1-9]$|^1[0]$/.test(matchedNumbers[0]) &&
                    this.alives_other.some(player => player.number == Number(matchedNumbers[0]))
                ) {
                    seerTargetNumber = matchedNumbers[0];;
                    break;
                }
                console.log(`seer_action 輸出不合法，`+seerTargetNumber+`重新請求...` + "\n");
            }
            const seerTarget= this.alives.filter(p => +p.number == +seerTargetNumber);
            seer[0].add_memory2("查驗了 "+seerTarget[0].name+"，他的身分是 "+seerTarget[0].career, this.round, seer.name)
            
            output.push({
                名字: seer[0].name,
                類型: '預言家行動',
                目標: seerTarget[0] ? seerTarget[0].name : null,
                目標職業: seerTarget[0] ? seerTarget[0].career : null
            });
            output3.push({
                name: seer[0].name,
                type: '預言家行動',
                target: seerTarget[0] ? seerTarget[0].name : null,
                targetCareer: seerTarget[0] ? seerTarget[0].career : null
            });
        }else{
            output.push({
                名字: seer[0].name,
                類型: '預言家死亡',
            });
            output3.push({
                name: seer[0].name,
                type: '預言家死亡',
            });
        }
        //女巫
        //使用解藥
        if(witch[0].alive == true){
            if(this.witchantidote == true){
                while (true) {
                    witchTargetNumber1 = await witch_action_antidote(witch, wolfTarget, this.alives_other);
                    this.delay2()
                    const matchedNumbers = witchTargetNumber1.match(/\d+/g);
                    if (
                        matchedNumbers &&
                        matchedNumbers.length === 1 &&
                        /^[01]$/.test(matchedNumbers[0]) 
                    ) {
                        witchTargetNumber1 = matchedNumbers[0];
                        break;
                    }
                    console.log(`witch_action_antidote 輸出不合法，`+witchTargetNumber1+`，重新請求...` + "\n");
                }
                if(witchTargetNumber1 == "0")witch[0].add_memory2("沒有對 "+wolfTarget[0].name+" 使用解藥", this.round, witch[0].name)
                if(witchTargetNumber1 == "1"){
                    witch[0].add_memory2("對 "+wolfTarget[0].name+" 使用解藥", this.round, witch[0].name)
                    this.witchantidote=false
                }
                output.push({
                    名字: witch[0].name,
                    類型: '女巫行動_解藥',
                    目標: witchTargetNumber1 == "0" ? "沒有使用解藥" : wolfTarget[0].name
                });
                output3.push({
                    name: witch[0].name,
                    type: '女巫行動_解藥',
                    target: witchTargetNumber1 == "0" ? "沒有使用解藥" : wolfTarget[0].name
                });
            }else{
                witch[0].add_memory2("已經使用過解藥", this.round, witch[0].name)
                output.push({
                    名字: witch[0].name,
                    類型: '女巫行動_解藥',
                    目標: "已經使用過解藥"
                });
                output3.push({
                    name: witch[0].name,
                    type: '女巫行動_解藥',
                    target: "已經使用過解藥"
                });
            }
            //使用毒藥
            if(this.witchpoison == true){
                while (true) {
                    witchTargetNumber2 = await witch_action_poison(witch, this.alives_other);
        
                    this.delay2()
                    const matchedNumbers = witchTargetNumber2.match(/\d+/g);
                    if (
                        matchedNumbers &&
                        matchedNumbers.length === 1 &&
                        /^[0-9]$|^1[0]$/.test(matchedNumbers[0])&&
                        (this.alives_other.some(player => player.number == Number(matchedNumbers[0])) || matchedNumbers[0] == "0")
                    ) {
                        witchTargetNumber2 = matchedNumbers[0];
                        break;
                    }
                    console.log(`witch_action_poison 輸出不合法，`+witchTargetNumber2+`重新請求...` + "\n");
                }
                if(witchTargetNumber2 != "0"){
                    witchTarget= this.alives_other.filter(p => +p.number == +witchTargetNumber2);
                    witch[0].add_memory2("對 "+witchTarget[0].name+" 使用毒藥", this.round, witch[0].name)
                    this.witchpoison=false
                    output.push({
                        名字: witch[0].name,
                        類型: '女巫行動_毒藥',
                        目標: witchTarget[0].name
                    });
                    output3.push({
                        name: witch[0].name,
                        type: '女巫行動_毒藥',
                        target: witchTarget[0].name
                    });
                }else{
                    witch[0].add_memory2("不使用毒藥", this.round, witch[0].name)
                    output.push({
                        名字: witch[0].name,
                        類型: '女巫行動_毒藥',
                        目標: "不使用毒藥"
                    });
                    output3.push({
                        name: witch[0].name,
                        type: '女巫行動_毒藥',
                        target: "不使用毒藥"
                    });
                }
            }else{
                witch[0].add_memory2("已經使用過毒藥")
                output.push({
                    名字: witch[0].name,
                    類型: '女巫行動_毒藥',
                    目標: "已經使用過毒藥"
                });
                output3.push({
                    name: witch[0].name,
                    type: '女巫行動_毒藥',
                    target: "已經使用過毒藥"
                });
            }
        }else{
            output.push({
                名字: witch[0].name,
                類型: '女巫死亡',
            });
            output3.push({
                name: witch[0].name,
                type: '女巫死亡',
            });
        }


        //總結晚上
        for(const player of this.roles) {
            if(player.name == wolfTarget[0].name && witchTargetNumber1 == "0"){
                player.alive = false;
                output2.push({
                    類型: '晚上死掉的人_被狼人殺',
                    回合: this.round,
                    名字: player.name
                });
            }
            if(witchTargetNumber2 != "0"){
                if(player.name == witchTarget[0].name){
                    player.alive = false;
                    output2.push({
                        類型: '晚上死掉的人_被女巫毒死',
                        回合: this.round,
                        名字: player.name
                    });
                }
            }
        }
        for(const player of this.roles){
            if(player.alive == true){
                player.add_memory3(output2,this.round, player.name)
            }
        }
        this.alives = this.roles.filter(p => p.alive);
        this.updateAlives();

        fs.writeFileSync(
            `./consoleLog/career_${this.round}.json`,
            JSON.stringify(output3, null, 2),
            'utf-8'
        );
        fs.writeFileSync(
            `./consoleLog/caree2r_${this.round}.json`,
            JSON.stringify(output, null, 2),
            'utf-8'
        );
    }

    //初始化
    init(){
        for(let i=1;i<=10;i++){
            const player= new Role(Name[i],model)
            player.number=i.toString()
            this.roles.push(player)
            this.alives.push({
                number: i.toString(),
                name: Name[i],
                alive: true,
                career: null,
            })
        }
        this.updateAlives()

    }   

    //分配角色職業
    assign(){
        const roleCounts= {
            seer: 1,
            villager: 6,
            wolf: 2,
            witch: 1,
        };
        let rolePool= [];
        let wolves = [];

        for (const [role, count] of Object.entries(roleCounts)) {
            for (let i= 0; i < count; i++) {
                rolePool.push(role)
            }
        }
        this.shuffle(rolePool)
        this.roles.forEach((player, index) => {
            player.career= rolePool[index]
            if (player.career === "wolf") {
            wolves.push(player);
        }
        });
        for (const player of this.roles) {
            if(player.career === "wolf") {
                player.wolf=wolves.map(w => ({ 名字: w.name, 號碼: w.number }));
            }
        }
        this.roles.forEach((player) => {
            const aliveEntry = this.alives.find(p => p.number === player.number);
            if (aliveEntry) {
                aliveEntry.career = player.career;
            }
        });
    }

    //分配角色性格
    assign2(){
        const personalityCounts= {
            INTJ: 1,
            INTP: 1,
            ENTJ: 1,
            ENTP: 1,
            INFJ: 1,
            INFP: 1,
            ENFJ: 1,
            ENFP: 1,
            ISTJ: 1,
            ISFJ: 1,
            ESTJ: 1,
            ESFJ: 1,
            ISTP: 1,
            ISFP: 1,
            ESTP: 1,
            ESFP: 1,
        };
        let personalityPool= [];

        for (const [personalities, count] of Object.entries(personalityCounts)) {
            for (let i= 0; i < count; i++) {
                personalityPool.push(personalities)
            }
        }

        this.shuffle(personalityPool)
        this.roles.forEach((player, index) => {
            player.personality= personality[personalityPool[index]]
            player.personality2= personalityPool[index]
        });
    }


    //對職業與性格隨機分配
    shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
            let j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    }

    //重製每回合狀態
    restate(){
        this.updateAlives() 
        this.vote_list=[0,0,0,0,0,0,0,0,0,0,0,0]
        this.candidates=[]
        this.round++
    }

    //計算投票結果
    maxVote(){
        let maxVotes= -1;
        for (let i= 0; i< 11; i++) {
            if (this.vote_list[i]> maxVotes){
                maxVotes= this.vote_list[i];
                this.candidates= [i]
            }
            else if (this.vote_list[i]== maxVotes){
                this.candidates.push(i)
            }
        }
        if(maxVotes==0){
            this.candidates= []
        }
        return maxVotes
    }

    //更新每回合還活著的玩家
    updateAlives(){
        const simplifiedAlives = this.roles.filter(p => p.alive).map(p => ({
            number: p.number,
            name: p.name,
            alive: p.alive,
        }));
        for (let i = 0; i < 10; i++) {
            if (!this.roles[i].alive) continue;
            this.roles[i].alives = simplifiedAlives;
        }
    }

    //檢查遊戲結束條件
    checkGameEnd() {
        const wolvesAlive = this.roles.filter(p => p.alive && p.career === "wolf").length;
        const villagersAlive = this.roles.filter(p => p.alive && p.career !== "wolf").length;
        
        if (wolvesAlive === 0) {
            return { ended: true, winner: "villager", reason: "所有狼人已被處決" };
        }

        if (wolvesAlive >= villagersAlive) {
            return { ended: true, winner: "wolf", reason: "狼人數量等於或超過村民" };
        }
        return { ended: false };
    }

    //開始遊戲
    async start(){
        let result=''
        while(true){
            await this.career_session()
            result= this.checkGameEnd()
            if (result.ended) {
                console.log("遊戲結束，勝利者：" + result.winner);
                break
            } 
            await this.discuss_session2()
            await this.vote_session()
            result= this.checkGameEnd()
            /*
            for(let i=0;i<10;i++){
                if(this.roles[i].career == "witch"){
                    console.log({
                        name: this.roles[i].name,
                        history1: this.roles[i].history1,
                        history2: this.roles[i].history2,
                        history31: this.roles[i].history3[0],
                        history32: this.roles[i].history3[1],
                        history4: this.roles[i].history4,
                        history5: this.roles[i].history5,
                        wolf: this.roles[i].wolf,
                    })
                    
                }
            }
            */
            if (result.ended) {
                console.log("遊戲結束，勝利者：" + result.winner);
                break
            } 
        }
    }
    
    //延遲函數
    delay() {
        return new Promise(resolve => setTimeout(resolve, 3000));
    }
    delay2() {
        return new Promise(resolve => setTimeout(resolve, 500));
    }

}



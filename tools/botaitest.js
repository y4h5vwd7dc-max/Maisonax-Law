// Тесты ИИ в боте: node tools/botaitest.js
const assert=require('assert');const core=require('../src/core.js'),createBot=require('../bot.js');
const db=core.initDb({}); const sent=[]; let asked=null;
const tg=async(m,b)=>{sent.push([m,b]);return {ok:true,result:{message_id:sent.length,file_path:'v.ogg'}}};
const bot=createBot({db:()=>db,core,tg,save:()=>{},WEBAPP_URL:'https://x.app',ADMIN_IDS:[],SUPPORT_IDS:[],onAsk:async(u,body,chat)=>{asked={body,chat};return u.id==='7'?{s:429,j:{}}:{s:200,j:{quota:{left:2,unlimited:false}}}},transcribe:async()=> 'Как вернуть страховку?'});
const from={id:5,first_name:'A',language_code:'ru'}; const msg=(o)=>({update_id:Math.random()*1e9|0,message:Object.assign({message_id:1,from,chat:{id:5,type:'private'},date:1},o)});
(async()=>{
 await bot.onUpdate(msg({text:'Банк навязал страховку'}));
 let last=sent.filter(x=>/send/.test(x[0])).pop(); const kbs=JSON.stringify(last[1]); assert.ok([kbs.includes('ai:ask')].every(Boolean), 'ask button');
 await bot.onUpdate({update_id:2,callback_query:{id:'c1',from,data:'ai:ask',message:{chat:{id:5},message_id:9}}});
 assert.ok([asked && asked.body.messages[0].content, asked && asked.chat, asked&&asked.body.mode].every(Boolean), 'onAsk');
 last=sent.filter(x=>/send/.test(x[0])).pop(); assert.ok([JSON.stringify(last[1]).includes('готовит ответ'), JSON.stringify(last[1]).includes('Осталось вопросов сегодня: 2')].every(Boolean), 'wait msg');
 sent.length=0; await bot.onUpdate(msg({text:'/ask'})); assert.ok([JSON.stringify(sent).includes('/ask Банк')].every(Boolean), 'usage');
 asked=null; await bot.onUpdate(msg({text:'/ask Как расторгнуть договор?'})); assert.ok([asked&&asked.body.messages[0].content].every(Boolean), 'ask cmd');
 sent.length=0; await bot.onUpdate(msg({voice:{file_id:'F1',duration:3}})); assert.ok([JSON.stringify(sent).includes('ai:voice')].every(Boolean), 'voice btn');
 asked=null; await bot.onUpdate({update_id:3,callback_query:{id:'c2',from,data:'ai:voice',message:{chat:{id:5},message_id:9}}}); assert.ok([asked&&asked.body.messages[0].content, JSON.stringify(sent).includes('🎤')].every(Boolean), 'voice ask');
 const f2={id:7,first_name:'B'}; sent.length=0; await bot.onUpdate({update_id:4,message:{message_id:1,from:f2,chat:{id:7,type:'private'},date:1,text:'/ask вопрос'}}); assert.ok([JSON.stringify(sent).includes('Лимит вопросов')].every(Boolean), 'limit');
 sent.length=0; await bot.onUpdate(msg({text:'/start'})); assert.ok([JSON.stringify(sent).includes('#ai')].every(Boolean), 'start ai btn');
 console.log('Всё в порядке: ИИ в боте');
})().catch(e=>{console.error('✗',e.message);process.exit(1)});


import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto'
import {promisify} from 'node:util'
import {readFileSync} from 'node:fs'
import {check,eligible,profile,suggest,phase} from './domain.mjs'
const random=()=>randomBytes(32).toString('hex')
const digest=x=>createHash('sha256').update(x).digest('hex')
const derive=(pw,salt)=>promisify(scrypt)(pw,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024})
const day=86400000
const read=f=>readFileSync(new URL(f,import.meta.url))
export function create(path='sona.sqlite',clock=Date.now){
 const db=new DatabaseSync(path)
 db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS auth(name TEXT PRIMARY KEY,salt TEXT,hash BLOB);
 CREATE TABLE IF NOT EXISTS session(id TEXT PRIMARY KEY,name TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS data(id TEXT PRIMARY KEY,json TEXT);`)
 const get=(q,...args)=>db.prepare(q).get(...args)
 const run=(q,...args)=>db.prepare(q).run(...args)
 const load=key=>JSON.parse(get('SELECT json FROM data WHERE id=?',key)?.json||'null')
 const save=(key,value)=>run('INSERT OR REPLACE INTO data VALUES(?,?)',key,JSON.stringify(value))
 const attempts=new Map()
 async function login(x,res,now){
  const name=x.name
  check(typeof name==='string'&&/^[a-z0-9_]{3,24}$/.test(name)&&typeof x.password==='string'&&x.password.length>=12&&x.password.length<=128,'Tên 3–24 ký tự a-z, số hoặc _. Mật khẩu 12–128 ký tự.',400)
  const key=attempts.get(name)||{until:0}
  if(now>=key.until){key.count=0;key.until=now+60000}
  attempts.set(name,key)
  check(++key.count<=8,'Hãy thử lại sau một phút.',429)
  const record=get('SELECT * FROM auth WHERE name=?',name)
  const salt=record?.salt||random(),hash=await derive(x.password,salt)
  if(x.op==='register'){
   check(run('INSERT OR IGNORE INTO auth VALUES(?,?,?)',name,salt,hash).changes,'Tên đã được dùng.',409)
  }else check(record&&timingSafeEqual(record.hash,hash),'Sai tài khoản hoặc mật khẩu.',401)
  const token=random()
  run('DELETE FROM session WHERE expires<=?',now)
  run('INSERT INTO session VALUES(?,?,?)',digest(token),name,now+30*day)
  res.setHeader('Set-Cookie','sona='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000')
  return {name}
 }
 // All domain writes and authorization checks execute synchronously in one SQLite transaction.
 function action(x,sid,now){
  const me=get('SELECT name FROM session WHERE id=? AND expires>?',sid,now)?.name
  check(me,'Đăng nhập để tiếp tục.',401)
  const user=name=>load('u:'+name)||{}
  const u=user(me),rooms=load('rooms')||[]
  const r=rooms.find(v=>v.id===x.room),member=r?.people.includes(me),owner=r?.owner===me
  const a=u.alarm,p=u.profile
  const status=phase(a,now)
  if(['missed','unanswered'].includes(status)&&!a.result)a.result=status
  const active=['armed','due','ringing'].includes(status)
  const target=x.target
  function invalidate(room){
   room.rev++
   if(room.trial)room.trial=null
  }
  function roomView(v){
   const others=v.people.filter(n=>n!==me)
   const peers=others.map(n=>user(n).profile).filter(pr=>pr?.share&&pr.protocol===1)
   const t=v.trial?.expires>now?v.trial:null
   return {id:v.id,title:v.title,owner:v.owner,people:v.people,rev:v.rev,
    pending:v.owner===me?v.invites.filter(i=>i.until>now):[],
    coverage:peers.length,
    recommendation:peers.length===others.length&&p?suggest(p.scores,peers.map(pr=>pr.scores),p.tone):null,
    trial:t&&{id:t.id,by:t.by,hz:t.hz,expires:t.expires,replied:Object.hasOwn(t.answers,me),
     ...t.by===me?{count:Object.keys(t.answers).length,heard:Object.values(t.answers).some(Boolean)}:{}}}
  }
  switch(x.op){
   case 'state':break
   case 'logout':
    check(!active||a.sid!==sid,'Hủy báo thức ở phiên này trước khi đăng xuất.',409)
    run('DELETE FROM session WHERE id=?',sid);return {}
   case 'measure':{
    const scores=profile(x.events),tone=eligible(scores).sort((a,b)=>scores[[800,1200,1800,2400].indexOf(b)]-scores[[800,1200,1800,2400].indexOf(a)])[0]
    check(tone,'Không âm nào đạt 4/5. Giữ hồ sơ cũ nếu có. Dùng báo thức hệ thống hoặc thử lại.',422)
    u.profile={scores,tone,share:false,protocol:1,at:now,device:sid,gain:0.025}
    rooms.filter(v=>v.people.includes(me)).forEach(invalidate);break
   }
   case 'preference':
    check(p&&eligible(p.scores).includes(x.hz),'Âm chưa đạt 4/5.',400)
    p.tone=x.hz;break
   case 'share':case 'erase':
    check(p)
    if(x.op==='erase'){check(!active,'Hủy báo thức trước khi xóa hồ sơ.',409);delete u.profile;delete u.alarm}
    else p.share=x.enabled===true
    rooms.filter(v=>v.people.includes(me)).forEach(invalidate);break
   case 'create':
    check(typeof x.title==='string'&&x.title.trim()&&x.title.length<=48,'Tên phòng cần 1–48 ký tự.',400)
    rooms.push({id:random(),title:x.title.trim(),owner:me,people:[me],invites:[],rev:1});break
   case 'invite':
    check(owner);check(typeof target==='string'&&get('SELECT name FROM auth WHERE name=?',target)&&!r.people.includes(target),'Tài khoản không tồn tại hoặc đã tham gia.',400)
    r.invites=r.invites.filter(i=>i.name!==target&&i.until>now)
    r.invites.push({name:target,token:random(),until:now+day});break
   case 'revoke':case 'accept':case 'decline':{
    const inv=r?.invites.find(i=>i.token===x.token&&i.until>now)
    check(inv&&(x.op==='revoke'?owner:inv.name===me),'Lời mời không hợp lệ hoặc đã hết hạn.')
    r.invites=r.invites.filter(i=>i!==inv)
    if(x.op==='accept'){r.people.push(me);invalidate(r)}break
   }
   case 'transfer':check(owner&&r.people.includes(target)&&target!==me);r.owner=target;r.invites=[];invalidate(r);break
   case 'remove':
    check(member&&(owner||target===me)&&target!==r.owner&&r.people.includes(target),'Chủ phòng phải chuyển quyền trước khi rời.')
    r.people=r.people.filter(n=>n!==target);invalidate(r);break
   case 'close':check(owner);rooms.splice(rooms.indexOf(r),1);break
   case 'trial':
    check(member&&p&&r.people.length>1)
    check(!r.trial||r.trial.expires<=now,'Đang có lượt thử khác.',409)
    r.trial={id:random(),by:me,hz:p.tone,expires:now+120000,answers:{}};break
   case 'reply':case 'end':{
    const t=r?.trial
    check(member&&t&&t.id===x.trial&&t.expires>now,'Lượt thử đã kết thúc hoặc thành viên đã đổi.',409)
    if(x.op==='end'){check(me===t.by);r.trial=null}
    else{check(me!==t.by&&!Object.hasOwn(t.answers,me)&&typeof x.heard==='boolean');t.answers[me]=x.heard}
    break
   }
   case 'arm':{
    check(!active&&p,'Cần hồ sơ và không có báo thức đang chạy.',409)
    check(Number.isSafeInteger(x.due)&&x.due>now&&x.due<=now+26*3600000,'Giờ hẹn không hợp lệ.',400)
    check(x.hz===p.tone||(member&&x.rev===r.rev&&x.hz===roomView(r).recommendation),'Gợi ý đã thay đổi, hãy kiểm tra lại.',409)
    u.alarm={id:random(),due:x.due,hz:x.hz,sid,created:now};break
   }
   case 'start':case 'ack':case 'cancel':case 'blocked':
    check(a&&a.id===x.alarm&&active,'Báo thức đã thay đổi.',409)
    if(x.op==='cancel'){a.result='cancelled';break}
    check(a.sid===sid)
    if(x.op==='start'){check(status==='due','Không thể bắt đầu.',409);a.started=now}
    else if(x.op==='blocked'){check(status==='due'||status==='ringing');a.result='blocked'}
    else{check(status==='ringing','Chưa reo.',409);a.result='ack'}
    break
   default:check(false,'Thao tác không hợp lệ.',400)
  }
  if(x.op!=='state'||status==='missed'||status==='unanswered')save('u:'+me,u)
  if(!['state','start','ack','arm','cancel','blocked'].includes(x.op))save('rooms',rooms)
  const alarm=u.alarm,pr=u.profile
  return {me,now,profile:pr&&{...pr,device:undefined,same:pr.device===sid},
   alarm:alarm&&{...alarm,sid:undefined,local:alarm.sid===sid,phase:phase(alarm,now)},
   rooms:rooms.filter(v=>v.people.includes(me)).map(roomView),
   invites:rooms.flatMap(v=>v.invites.filter(i=>i.name===me&&i.until>now).map(i=>({...i,room:v.id,title:v.title,owner:v.owner})))}
 }
 const files={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css']}
 const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
  res.setHeader('X-Content-Type-Options','nosniff')
  try{
   const host='127.0.0.1:'+server.address().port
   check(req.headers.host===host)
   if(req.method==='GET'&&Object.hasOwn(files,req.url)){
    const [file,type]=files[req.url];res.setHeader('Content-Type',type+'; charset=utf-8');return res.end(read(file))
   }
   check(req.method==='POST'&&req.url==='/api'&&req.headers.origin==='http://'+host&&req.headers['content-type']==='application/json')
   let raw='';req.setEncoding('utf8')
   for await(const part of req){raw+=part;check(raw.length<16384,'Quá lớn.',413)}
   const x=JSON.parse(raw),sid=digest(req.headers.cookie?.match(/(?:^|; )sona=([a-f0-9]{64})/)?.[1]||'')
   let result
   if(['register','login'].includes(x.op))result=await login(x,res,clock())
   else{
    db.exec('BEGIN IMMEDIATE')
    try{result=action(x,sid,clock());db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
   }
   res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result))
  }catch(e){res.statusCode=e.status||500;res.end(JSON.stringify({error:e.status?e.message:'Không xử lý được yêu cầu.'}))}
 })
 server.on('close',()=>db.close())
 return server
}
if(import.meta.main)create().listen(4317,'127.0.0.1',()=>console.log('Sona http://127.0.0.1:4317'))

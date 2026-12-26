const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../sona-profile.html')).href
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 try{
 const p=await b.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(3000)
 const click=t=>p.getByText(t,{exact:true}).first().click()
 const select=index=>p.selectOption('#page',{index})
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('sona.profiles.v3')))
 await p.goto(url)
 await select(1)
 await click('Đo lại');await click('Phát lượt này');await click('Dừng ngay')
 assert.equal((await state()).users[0].tone,800)
 await click('Đo lại')
 // White-box answers exercise the UI and Web Audio scheduling, not hearing.
 for(let i=0;i<22;i++){
  const yes=await p.evaluate(()=>test.order[test.n]===1200)
  await click('Phát lượt này');await click(yes?'Có nghe':'Không nghe')
 }
 await click('1200 Hz · 5/5')
 await p.reload()
 assert.deepEqual((await state()).users[0].scores,[0,5,0,0])
 await select(2)
 assert.match(await p.innerText('section'),/đồng ý chia sẻ/)
 for(let i=1;i<=3;i++){
  await select(0);await p.locator('nav button').nth(i).click()
  await p.locator('section input[type=checkbox]').check()
 }
 await p.reload()
 assert.ok((await state()).users.slice(1).every(u=>u.share))
 await p.locator('nav button').first().click();await select(2)
 assert.match(await p.innerText('section'),/So với 3/)
 await select(1);await click('Đo lại')
 // Inject two false positives. Old profile must survive failed calibration.
 await p.evaluate(()=>{for(let i=0;i<22;i++){test.ready=true;recordTest(true)}})
 assert.match(await p.innerText('section'),/im lặng/)
 assert.equal((await state()).users[0].tone,1200)
 await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem(key));d.users[0].tone=800;localStorage.setItem(key,JSON.stringify(d))})
 await p.reload();await select(2);assert.match(await p.innerText('section'),/Chọn lại âm/)
 await p.evaluate(()=>localStorage.setItem('sona.profiles.v3','{}'))
 await select(0)
 assert.match(await p.innerText('footer'),/tab khác/)
 await p.reload()
 assert.match(await p.innerText('footer'),/Không đọc được/)
 assert.deepEqual(await state(),{})
 assert.deepEqual(errors,[])
 console.log('PASS profile, cancel, 22 trials, persistence, consent, false positives, conflict and invalid storage')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

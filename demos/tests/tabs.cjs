const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../sona-profile.html')).href
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 try{
 const context=await b.newContext()
 const a=await context.newPage(),other=await context.newPage()
 context.setDefaultTimeout(3000)
 await a.goto(url);await a.selectOption('#page',{index:2})
 await a.click('#content button:has-text("Thử loa")')
 await a.check('#alarmSound')
 await a.getByText('Thử sau 5 giây').click()
 await other.goto(url);await other.selectOption('#page',{index:2})
 await other.getByText('Hủy hẹn giờ').click()
 await a.locator('dialog').waitFor()
 await a.waitForTimeout(5200)
 assert.equal(await a.evaluate(()=>audioSession===null&&!user().ringing),true)
 await a.getByText('Tải lại dữ liệu').click()
 await a.waitForSelector('nav button')
 assert.equal(await a.evaluate(()=>user().at),0)
 console.log('PASS cancel across tabs, release audio and restore')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

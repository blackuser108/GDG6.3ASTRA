export const tones=[800,1200,1800,2400]
export function check(ok,message='Không được phép.',status=403){
 if(!ok)throw Object.assign(new Error(message),{status})
}
export function profile(events){
 check(Array.isArray(events)&&events.length===22,'Cần đủ 22 lượt.',400)
 const scores=tones.map(()=>0),counts=[0,0,0,0,0]
 let guesses=0
 for(const event of events){
  const k=tones.indexOf(event?.hz)
  check((k>=0||event?.hz===0)&&typeof event.heard==='boolean','Lượt không hợp lệ.',400)
  counts[k+1]++
  if(event.heard){if(k<0)guesses++;else scores[k]++}
 }
 check(counts.every((n,i)=>n===(i?5:2)),'Sai số lượt.',400)
 check(guesses<2,'Bạn đánh dấu cả hai lượt im lặng. Hãy thử lại.',400)
 return scores
}
export function eligible(scores){return tones.filter((_,i)=>scores?.[i]>=4)}
export function suggest(scores,peers,preferred){
 const options=eligible(scores)
 // Never expose the scores or a sum that identifies a single peer.
 if(!options.length||peers.length<2||peers.some(x=>!x))return null
 const cost=hz=>peers.reduce((n,p)=>n+p[tones.indexOf(hz)],0)
 options.sort((a,b)=>cost(a)-cost(b)||scores[tones.indexOf(b)]-scores[tones.indexOf(a)]||a-b)
 return cost(options[0])<cost(preferred)?options[0]:null
}
export function phase(a,now){
 if(!a||a.result)return a?.result||'idle'
 if(now<a.due)return 'armed'
 if(now>=a.due+60000)return a.started?'unanswered':'missed'
 if(!a.started&&now>=a.due+15000)return 'missed'
 return a.started?'ringing':'due'
}

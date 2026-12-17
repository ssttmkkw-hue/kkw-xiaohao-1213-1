const R = '/home/user/vickscarlet/liferestart/packages'
const core = await import(R + '/core/src/index.ts')
const data = await import(R + '/data/src/index.ts')
const { talents, events } = data
const cfg = { count: 10, rate: { base: new Map([[0,889],[1,100],[2,10],[3,1]]), additions: {} } }
const N = Number(process.argv[2] ?? 10000)
const strategy = process.argv[3] ?? 'random'
const profile = { times: 0, talents: new Set(), events: new Set(), achievements: new Set() }
const ages:number[] = [], lens:number[] = [], sums:number[] = []
let anyOrangePulled = 0, xiuxian = 0, over100 = 0, errors = 0
const seen = new Set<number>()
const kw = (id:number)=> String(events.get(id)?.event ?? '')
for (let i = 0; i < N; i++) {
  const pulled = core.pull(cfg, profile)
  if (pulled.some((t:number)=>talents.get(t)!.grade===3)) anyOrangePulled++
  let cand = [...pulled]
  if (strategy === 'greedy') cand.sort((a,b)=>talents.get(b)!.grade - talents.get(a)!.grade)
  else cand.sort(()=>Math.random()-0.5)
  const chosen:number[] = []
  for (const t of cand) { if (chosen.length>=3) break; if (core.exclude(t, chosen)==null) chosen.push(t) }
  const pk = core.pick(chosen)
  let pts = 20 + pk.additionalPoints.points
  const a:any = { charm:0, intelligence:0, strength:0, money:0 }
  const keys = Object.keys(a)
  while (pts > 0 && keys.some(k=>a[k]<10)) { const k = keys[Math.floor(Math.random()*4)]; if (a[k]<10){a[k]++;pts--} }
  let { state } = core.start(profile, { ...a, spirit: 5 }, pk.talents.talents)
  let n = 0, xx = false, age = 0
  try {
    while (true) {
      const r = core.next(state, profile); state = r.state; n += r.events.length; age = r.age
      for (const e of r.events) { seen.add(e); if (/筑基|金丹|元婴|渡劫|修仙|飞升/.test(kw(e))) xx = true }
      if (r.end) break
    }
  } catch { errors++ }
  ages.push(age); lens.push(n); if (xx) xiuxian++; if (age>=100) over100++
  sums.push(core.summary(state, profile).summary)
}
const q=(arr:number[],p:number)=>{const s=[...arr].sort((x,y)=>x-y);return s[Math.floor(p*(s.length-1))]}
const avg=(a:number[])=>a.reduce((x,y)=>x+y,0)/a.length
console.log(JSON.stringify({strategy,N,
 death_age:{p10:q(ages,.1),median:q(ages,.5),p90:q(ages,.9),max:Math.max(...ages),avg:+avg(ages).toFixed(1)},
 events_per_life:{median:q(lens,.5),avg:+avg(lens).toFixed(1)},
 summary_score:{median:q(sums,.5),p90:q(sums,.9)},
 pct_orange_in_10_pull:+(100*anyOrangePulled/N).toFixed(2),
 pct_cultivation_path:+(100*xiuxian/N).toFixed(2),
 pct_reach_100:+(100*over100/N).toFixed(2),
 distinct_events_seen:seen.size, total_events:events.size, errors}))

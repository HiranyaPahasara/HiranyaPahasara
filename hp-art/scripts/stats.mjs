import {writeFile} from 'node:fs/promises';
const file = new URL('../hp-art/analytics.svg',import.meta.url);
const user=process.env.GITHUB_REPOSITORY_OWNER || 'HiranyaPahasara';
async function getStats(){
  const headers={Authorization:'Bearer '+process.env.GITHUB_TOKEN,'Content-Type':'application/json'};
  const query=`query($login:String!, $after:String){
   user(login:$login){
    followers{totalCount}
    repositories(first:100,after:$after,ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false){
      totalCount pageInfo{endCursor hasNextPage} nodes{stargazerCount languages(first:100,orderBy:{field:SIZE,direction:DESC}){totalSize edges{size node{name}}}}
    }
    contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}
   }
  }`;
  const sizes=new Map(); let bytes=0;
  let after=null, profile,stars=0;
  do{
    const res=await fetch('https://api.github.com/graphql',{method:'POST',headers,body:JSON.stringify({query,variables:{login:user,after}})});
    if(!res.ok)throw Error('GitHub API returned '+res.status);
    const {data,errors}=await res.json();
    if(errors || !data?.user)throw Error(errors?.[0]?.message || 'Profile unavailable');
    profile=data.user;
    for(const repo of profile.repositories.nodes){
      stars+=repo.stargazerCount;
      bytes+=repo.languages.totalSize;
      for(const {node,size} of repo.languages.edges)
        sizes.set(node.name,(sizes.get(node.name)||0)+size);
    }
    const p=profile.repositories.pageInfo;
    after=p.hasNextPage?p.endCursor:null;
  }while(after);
  const calendar=profile.contributionsCollection.contributionCalendar;
  const days=calendar.weeks.flatMap(w=>w.contributionDays).slice(-28);
  return {bytes,sizes,values:[calendar.totalContributions,profile.repositories.totalCount,stars,profile.followers.totalCount],days}
}
const demo=process.argv.includes('--demo')
const counts=[2,5,4,0,0,8,12,3,4,1,5,3,2,6,7,12,8,2,4,0,3,6,4,12,16,8,5,10]
const data=demo?{days:counts.map((n,i)=>({contributionCount:n,date:'2026-11-'+String(i+1).padStart(2,'0')}))}:await getStats()
const {days}=data
if(days.length!==28)throw Error('Incomplete GitHub calendar')
const ink='#131421',gold='#ffd12a',cream='#fff9ec',blue='#76e6ef',red='#f43830'
const total=days.reduce((sum,d)=>sum+d.contributionCount,0)
const max=Math.max(2,Math.ceil(Math.max(...days.map(d=>d.contributionCount))/2)*2)
const points=days.map((d,i)=>[70+i*36.5,364-153*d.contributionCount/max])
const line='M'+points.map(pt=>pt.join(' ')).join(' L')
function text(x,y,str,sz=22,c=cream,anchor='start'){return `<text x="${x}" y="${y}" fill="${c}" font-size="${sz}" text-anchor="${anchor}">${str}</text>`}
let svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 430" width="1100" height="430" font-family="Arial,sans-serif" font-weight="bold"><title>${demo?'Sample graph · ':''}Daily GitHub contributions over 28 days</title>
<defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#ffcf24" stop-opacity=".48"/><stop offset="1" stop-color="#ffcf24" stop-opacity=".04"/></linearGradient></defs>
<style>@keyframes trace{0%{stroke-dashoffset:100}80%,100%{stroke-dashoffset:0}}@keyframes run{0%{stroke-dashoffset:0}80%,100%{stroke-dashoffset:-100}}
.line{stroke-dasharray:100 100;animation:trace 5s linear infinite}.dot{stroke-dasharray:0 200;animation:run 5s linear infinite}
@media(prefers-reduced-motion:reduce){.line,.dot{animation:none}.dot{display:none}}</style>
<rect width="1100" height="430" rx="26" fill="${ink}"/>`
const values=demo?['7','7','9']:data.values
const labels=demo?['PUBLIC REPOS','FOLLOWERS','FOLLOWING']:['CONTRIBUTIONS / YEAR','ORIGINAL REPOS','STARS EARNED','FOLLOWERS']
const span=1068/values.length
values.forEach((v,i)=>{
 const x=16+i*span
 svg+=`<rect x="${x+5}" y="16" width="${span-10}" height="105" rx="17" fill="${[gold,blue,cream,'#ff8879'][i]}"/>`+text(x+span/2,73,v.toLocaleString('en-US'),48,ink,'middle')+text(x+span/2,104,labels[i],19,ink,'middle')
})
svg+=text(29,171,demo?'28 DAYS   /   SAMPLE GRAPH':'DAILY CONTRIBUTIONS',28,gold)+text(1060,171,demo?'PROFILE SNAPSHOT · 27 DEC 2026':total+' IN 28 DAYS',23,cream,'end')
for(let i=0;i<=2;i++){let y=364-i*76.5;svg+=text(51,y+7,i*max/2,20,cream,'end')+`<path d="M70 ${y}H1056" stroke="#565662" stroke-width="2" stroke-dasharray="6 7"/>`}
svg+=`<path d="${line}V364H70Z" fill="url(#fill)"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${line}" stroke="#94762f" stroke-width="5"/><path d="${line}" stroke="${gold}" stroke-width="7" class="line" pathLength="100"/>`
points.forEach(([x,y],i)=>{
 svg+=`<circle cx="${x}" cy="${y}" r="5" fill="${cream}" stroke="${ink}" stroke-width="2"><title>${days[i].contributionCount} contributions</title></circle>`
 if([0,7,14,21,27].includes(i))svg+=text(x,403,demo?'Day '+(i+1):new Date(days[i].date+'T00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}),22,cream,i===27?'end':i?'middle':'start')
})
svg+=`<path class="dot" d="${line}" pathLength="100" stroke="${blue}" stroke-width="18"/></g></svg>`
await writeFile(file,svg)

// Use the full language total as denominator, including omitted languages.
const dist=demo ? new Map([['JavaScript',315],['Python',243],['Dart',189],['Java',116],['HTML',92],['CSS',45]]) : data.sizes
const bytes=demo?1000:data.bytes
const rows=[...dist].filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]).slice(0,5)
const rest=bytes-rows.reduce((sum,[,v])=>sum+v,0)
if(rest>0)rows.push(['Other',rest])
const colors=[gold,blue,'#ff837a','#94eab9','#c3abff',cream]
let usage=`<svg xmlns="http://www.w3.org/2000/svg" width="540" height="509" viewBox="0 0 540 509" font-family="Arial,sans-serif" font-weight="bold"><title>Language share by code size</title>
<style>@keyframes grow{0%{transform:scaleX(.03)}34%,100%{transform:scaleX(1)}}.bar{transform-box:fill-box;transform-origin:left;animation:grow 6s cubic-bezier(.22,.8,.3,1) infinite}@media(prefers-reduced-motion:reduce){.bar{animation:none}}</style>
<rect width="540" height="509" fill="${ink}" rx="22"/>`
usage+=text(24,42,demo?'SAMPLE USAGE':'PUBLIC CODE',22,gold)+text(514,42,'BY SIZE',19,blue,'end')
if(!bytes)usage+=text(270,258,'No public language data yet',24,cream,'middle')
const xml=str=>str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
rows.forEach(([lang,size],i)=>{
 const pct=size/bytes*100
 const y=88+i*(398/Math.max(5,rows.length))
 const label=lang.length>24?lang.slice(0,23)+'…':lang
 usage+=text(24,y,xml(label),27,cream)+text(513,y,pct<0.05?'&lt;0.1%':pct.toFixed(1)+'%',26,colors[i],'end')
 usage+=`<rect x="24" y="${y+12}" width="490" height="15" rx="7" fill="#393948"/><rect class="bar" style="animation-delay:-${i*.09}s" x="24" y="${y+12}" width="${Math.max(1,pct*4.9)}" height="15" rx="7" fill="${colors[i]}"/>`
})
usage+=text(24,488,demo?'Preview only · updates via GitHub Actions':'Owned public repositories · forks excluded',20,blue)
await writeFile(new URL('../hp-art/languages.svg',import.meta.url),usage+'</svg>')

import {writeFile} from 'node:fs/promises';
const file = new URL('../hp-art/analytics.svg',import.meta.url);
const user=process.env.GITHUB_REPOSITORY_OWNER || 'HiranyaPahasara';
async function getStats(){
  const headers={Authorization:'Bearer '+process.env.GITHUB_TOKEN,'Content-Type':'application/json'};
  const query=`query($login:String!, $after:String){
   user(login:$login){
    followers{totalCount}
    repositories(first:100,after:$after,ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false){
      totalCount pageInfo{endCursor hasNextPage} nodes{stargazerCount primaryLanguage{name}}
    }
    contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}
   }
  }`;
  let after=null, profile,stars=0, languages={};
  do{
    const res=await fetch('https://api.github.com/graphql',{method:'POST',headers,body:JSON.stringify({query,variables:{login:user,after}})});
    if(!res.ok)throw Error('GitHub API returned '+res.status);
    const {data,errors}=await res.json();
    if(errors || !data?.user)throw Error(errors?.[0]?.message || 'Profile unavailable');
    profile=data.user;
    for(const repo of profile.repositories.nodes){
      stars+=repo.stargazerCount;
      if(repo.primaryLanguage){let k=repo.primaryLanguage.name;languages[k]=(languages[k]||0)+1}
    }
    const p=profile.repositories.pageInfo;
    after=p.hasNextPage?p.endCursor:null;
  }while(after);
  const calendar=profile.contributionsCollection.contributionCalendar;
  const days=calendar.weeks.flatMap(w=>w.contributionDays).slice(-28);
  return {values:[calendar.totalContributions,profile.repositories.totalCount,stars,profile.followers.totalCount],days,languages:Object.entries(languages).sort((a,b)=>b[1]-a[1]).slice(0,4)}
}
const data=process.argv.includes('--initial')?null:await getStats();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const ink='#161419',yellow='#ffcf24',red='#ef3d31',blue='#73deeb',paper='#fffaeb';
function label(x,y,t,size,color=ink,align='start'){return `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" text-anchor="${align}">${esc(t)}</text>`}
let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 464" width="620" height="464" font-family="Arial,sans-serif" font-weight="bold"><title>GitHub activity for ${esc(user)}</title>
<style>@keyframes pop{from{opacity:.86;transform:translateY(8px)}}@keyframes rise{0%{transform:scaleX(.12)}65%,100%{transform:scaleX(1)}}.value{animation:pop .7s ease-out}.bar{transform-box:fill-box;transform-origin:left center;animation:rise 4.4s ease-in-out infinite}@media(prefers-reduced-motion:reduce){.value,.bar{animation:none}}</style><rect width="620" height="464" rx="24" fill="${ink}"/>`;
const box=(x,y,w,h,c,r=14)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
// Initial snapshot of github.com/HiranyaPahasara, 27 December 2026.
// Public profile counts include forks. Replace with API metrics on the first run.
const values=data?data.values:[7,7,9], names=data?['CONTRIBS / 1Y','ORIGINAL REPOS','STARS','FOLLOWERS']:['PUBLIC REPOS','FOLLOWERS','FOLLOWING'];
const span=596/values.length;
for(const [i,v] of values.entries()){
 const x=12+i*span;
 s+=box(x+4,16,span-8,105,[yellow,blue,paper,'#ff8974'][i])+'<g class="value" style="animation-delay:'+i*.12+'s">'+label(x+span/2,76,v.toLocaleString('en-US'),46,ink,'middle')+'</g>'+label(x+span/2,104,names[i],16,ink,'middle')
}
if(data){
 const days=data.days;
 if(days.length!==28) throw Error('Incomplete GitHub contribution calendar');
 const counts=days.map(day=>day.contributionCount);
 const total=counts.reduce((a,b)=>a+b,0);
 const ceiling=Math.max(2,Math.ceil(Math.max(...counts)/2)*2);
 const date=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
 const pts=counts.map((n,i)=>[54+20*i,328-Math.round(n*128/ceiling)]);
 const line='M'+pts.map(p=>p.join(' ')).join(' L');
 s+=`<defs><linearGradient id="gold" x2="0" y2="1">
 <stop stop-color="#ffcf24" stop-opacity=".4"/><stop offset="1" stop-color="#ffcf24" stop-opacity=".03"/></linearGradient></defs>
 <style>
 @keyframes trace{0%{stroke-dashoffset:100}78%,100%{stroke-dashoffset:0}}
 .trace{stroke-dasharray:100 100;animation:trace 4.4s linear infinite}
 @keyframes scan{0%{stroke-dashoffset:0}78%,100%{stroke-dashoffset:-100}}
 .runner{stroke-dasharray:0 200;animation:scan 4.4s linear infinite}
 @media(prefers-reduced-motion:reduce){.trace{animation:none}.runner{display:none}}
 </style>`;
 s+=label(21,165,'DAILY CONTRIBUTIONS',23,paper)+label(596,165,total.toLocaleString('en-US')+' IN 28 DAYS',21,yellow,'end');
 for(const i of [0,1,2]){
  const y=328-i*64;
  s+='<path d="M54 '+y+'H594" stroke="#55525c" stroke-dasharray="5 5"/>'+label(42,y+6,i*ceiling/2,16,paper,'end');
 }
 s+='<path d="'+line+' V328 H54Z" fill="url(#gold)"/>';
 s+='<g stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="'+line+'" stroke="#80623a" stroke-width="4"/><path class="trace" pathLength="100" d="'+line+'" stroke="'+yellow+'" stroke-width="5"/></g>';
 for(const [i,[x,y]] of pts.entries()){
  const last=i===27;
  if(last)s+='<path transform="translate('+x+' '+y+')" d="M0 -11L11 0L0 11L-11 0Z" fill="'+ink+'" stroke="'+blue+'" stroke-width="2"/>';
  s+='<circle cx="'+x+'" cy="'+y+'" r="'+(last?6:3.5)+'" fill="'+(last?blue:paper)+'" stroke="'+ink+'" stroke-width="1.4"><title>'+days[i].date+' · '+counts[i]+'</title></circle>';
  if([0,7,14,21,27].includes(i))s+=label(x,357,date(days[i].date),16,paper,last?'end':i?'middle':'start');
 }
 s+='<path d="'+line+'" pathLength="100" class="runner" stroke-linecap="round" stroke="#73deeb" stroke-width="13" fill="none"/>';
 s+=label(21,399,'TOP LANGUAGES BY ORIGINAL REPOSITORY',17,blue);
 for(const [i,[name,num]] of data.languages.entries())s+=label(21+i*146,435,name.slice(0,11)+' × '+num,17,paper);
}else{
 s+=label(22,168,'POPULAR REPOS',25,yellow)+label(598,167,'27 DEC 2026',18,paper,'end');
 for(const [i,[lang,count]] of [['JavaScript',2],['Python',2],['HTML',1],['Java',1]].entries()){
 const y=203+i*54;
 s+=label(24,y+20,lang,23,paper)+box(180,y,350,23,'#37353e',10)+'<g class="bar" style="animation-delay:'+i*.14+'s">'+box(180,y,count*175,23,[yellow,blue,'#ff8974',paper][i],10)+'</g>'+label(590,y+20,count,23,paper,'end')
 }
 s+=label(22,438,'Primary languages across six featured repositories',19,blue);
}
await writeFile(file,s+'</svg>');

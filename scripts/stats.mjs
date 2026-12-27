import {writeFile} from 'node:fs/promises';
const file = new URL('../assets/analytics.svg',import.meta.url);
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
let s=`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="420" viewBox="0 0 1000 420" font-family="Arial, sans-serif" font-weight="bold"><title>GitHub activity for ${esc(user)}</title>
<style>@keyframes pop{0%{opacity:.2;transform:translateY(12px)}100%{opacity:1;transform:none}}@keyframes rise{0%{transform:scaleY(.01)}100%{transform:scaleY(1)}}.value{animation:pop .65s ease-out backwards}.bar{transform-box:fill-box;transform-origin:center bottom;animation:rise .85s ease-out backwards}@media(prefers-reduced-motion:reduce){.bar,.value{animation:none}}</style>
<rect width="1000" height="420" fill="${ink}"/>`;
const colors=[yellow,blue,paper,red];
for(let i=0;i<4;i++){
  const x=10+247*i;
  s+='<g transform="translate('+x+' 10)"><rect width="239" height="115" fill="'+colors[i]+'"/><g class="value" style="animation-delay:'+i*.12+'s">'+label(119,64,data?data.values[i].toLocaleString('en-US'):'—',55,ink,'middle')+'</g>'+label(119,95,['CONTRIBUTIONS · 1Y','PUBLIC REPOS','STARS EARNED','FOLLOWERS'][i],18,ink,'middle')+'</g>';
}
s+=label(25,163,'LAST 28 DAYS',24,yellow)+label(974,162,data?data.days[0].date+'   /   '+data.days.at(-1).date:'GITHUB ACTIONS',18,paper,'end');
if(data){
 const max=Math.max(1,...data.days.map(d=>d.contributionCount));
 for(let i=0;i<28;i++){
  let d=data.days[i],n=d.contributionCount,h=Math.max(3,Math.round(n*117/max)),x=26+i*34;
  s+='<g><title>'+d.date+' • '+n+'</title><rect class="bar" style="animation-delay:'+i*.035+'s" x="'+x+'" y="'+(328-h)+'" width="24" height="'+h+'" fill="'+(n===0?'#726e75':n===max?red:yellow)+'"/>'+(n?label(x+12,319-h,n,n>99?11:15,paper,'middle'):'')+'</g>'
 }
}else{
 s+=label(500,258,'First report pending',32,paper,'middle')+label(500,292,'The chart fills in after the first workflow run.',21,blue,'middle')
}
s+='<path fill="'+paper+'" d="M10 347H990V410H10Z"/>'+label(24,387,'TOP LANGUAGES',19);
for(const [i,[name,num]] of (data?.languages||[]).entries()){
 s+='<text x="'+(225+191*i)+'" y="387" font-size="19" fill="'+ink+'">'+esc(name.slice(0,12))+' × '+num+'</text>'
}
s+='</svg>';
await writeFile(file,s);

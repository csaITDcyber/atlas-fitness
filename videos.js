// Atlas V3: video demonstrations, streamed on demand from a public exercise library.
const videoBase='https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.0.0/';
let videoCatalog=null;
const videoNames={'Bench press':['barbell bench press','flat barbell bench press','barbell flat bench press'], 'Chest press':['machine chest press','seated machine chest press','seated chest press'], 'Incline dumbbell press':['incline dumbbell bench press','dumbbell incline bench press'], 'Dumbbell fly':['dumbbell chest fly','dumbbell fly'], 'Cable fly':['standing cable fly','cable chest fly'], 'Biceps curl':['dumbbell biceps curl','dumbbell curl','standing dumbbell curl'], 'Triceps pushdown':['cable triceps pushdown','triceps rope pushdown'], 'Triceps extension':['dumbbell triceps extension','overhead dumbbell triceps extension'], 'Dumbbell row':['one arm dumbbell row','single arm dumbbell row'], 'Reverse fly':['dumbbell reverse fly','bent over dumbbell reverse fly'], 'Leg curl':['lying leg curl','seated leg curl'], 'Calf raise':['standing calf raise machine','machine calf raise'], 'Abdominal machine':['machine abdominal crunch','machine crunch'], 'Chest-supported row':['chest supported dumbbell row'], 'Dumbbell split squat':['dumbbell split squat'], 'Romanian deadlift':['dumbbell romanian deadlift'], 'Hip thrust':['barbell hip thrust']};
function normVideo(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
async function getVideo(name){
 if(!videoCatalog){let r=await fetch(videoBase+'data/exercises.json');if(!r.ok)throw Error('Library unavailable');let d=await r.json();videoCatalog=Array.isArray(d)?d:(d.exercises||d.data);if(!Array.isArray(videoCatalog))throw Error('Invalid library')}
 let names=[name,'Dumbbell '+name,'Barbell '+name,...(videoNames[name]||[])].map(normVideo);
 let match=videoCatalog.find(x=>names.includes(normVideo(x.name))||Object.values(x.translations||{}).some(t=>t&&names.includes(normVideo(t.name))));
 if(!match)return null;
 let p=match.video?.path||match.video?.url||match.videoPath||match.video; if(typeof p!=='string')return null;
 return {url:p.startsWith('https://')?p:videoBase+p.replace(/^\.\//,'').replace(/^\//,''),name:match.name};
}
function videoButton(name){return `<button class="secondary" type="button" data-video="${esc(name)}">▶ Watch demonstration</button><div class="video-slot"></div>`}
const guideCardV2=guideCard;
guideCard=function(g){return guideCardV2(g).replace('</div>', '</div>').replace(/<\/div>$/,videoButton(g.name)+'</div>')};
const renderV2=render;
render=function(){renderV2();if(page==='Workout'&&db.active){document.querySelectorAll('#main .card h3').forEach(h=>{if(guide.some(g=>g.name===h.textContent))h.insertAdjacentHTML('afterend',videoButton(h.textContent))})}};
document.addEventListener('click',async e=>{let b=e.target.closest('button[data-video]');if(!b)return;let slot=b.nextElementSibling;if(!slot||!slot.classList.contains('video-slot'))return;if(slot.childElementCount){slot.replaceChildren();b.textContent='▶ Watch demonstration';return}b.disabled=true;b.textContent='Loading video…';try{let v=await getVideo(b.dataset.video);if(!v)throw Error('No exact match');let player=document.createElement('video');player.controls=true;player.playsInline=true;player.preload='metadata';player.style.cssText='width:100%;max-height:340px;margin-top:12px;border-radius:10px;background:#111';player.src=v.url;player.addEventListener('error',()=>{slot.textContent='Video unavailable. Try the search link below.';fallback(slot,b.dataset.video)});slot.append(player);b.textContent='Hide demonstration';}catch(err){slot.textContent='No matching clip available or connection failed. ';fallback(slot,b.dataset.video);b.textContent='Hide video options'}finally{b.disabled=false}});
function fallback(slot,name){let a=document.createElement('a');a.href='https://www.youtube.com/results?search_query='+encodeURIComponent(name+' exercise proper form');a.target='_blank';a.rel='noopener noreferrer';a.textContent='Search YouTube for a demonstration';slot.append(a)}
render();

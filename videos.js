// Atlas V4: explicit exercise-to-catalog mapping. Never substitute equipment.
const clipBase='https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/';
const clipNames={
'Bench press':'Barbell Bench Press',
'Chest press':'Machine Chest Press',
'Incline dumbbell press':'Incline Dumbbell Bench Press',
'Dumbbell fly':'Dumbbell Fly', 'Cable fly':'Cable Crossover', 'Push-up':'Push-Up',
'Biceps curl':'Dumbbell Biceps Curl','Hammer curl':'Standing Hammer Curl',
'Triceps pushdown':'V-Bar Tricep Pushdown','Triceps extension':'Dumbbell Triceps Extension',
'Lat pulldown':'Lat Pulldown','Dumbbell row':'One Arm Dumbbell Row',
'Chest-supported row':'Chest Supported Dumbbell Row','Assisted pull-up':'Assisted Pull-Up',
'Lateral raise':'Dumbbell Lateral Raise','Reverse fly':'Bent-Over Dumbbell Reverse Fly',
'Reverse pec deck':'Machine Reverse Fly','Face pull':'Cable Face Pull',
'Leg press':'Leg Press','Leg curl':'Seated Leg Curl','Leg extension':'Leg Extension',
'Calf raise':'Seated Calf Raise','Goblet squat':'Dumbbell Goblet Squat',
'Romanian deadlift':'Dumbbell Romanian Deadlift','Dumbbell split squat':'Dumbbell Split Squat',
'Hip thrust':'Barbell Hip Thrust','Glute bridge':'Glute Bridge','Plank':'Plank',
'Abdominal machine':'Machine Abdominal Crunch','Dead bug':'Dead Bug','Cable crunch':'Cable Crunch'
};
let catalogPromise;
function catalog(){if(!catalogPromise)catalogPromise=fetch(clipBase+'data/exercises.json').then(r=>{if(!r.ok)throw Error('Catalog unavailable');return r.json()}).then(d=>{if(!Array.isArray(d))throw Error('Invalid catalog');return d}).catch(e=>{catalogPromise=null;throw e});return catalogPromise}
function clipNorm(s){return String(s).toLowerCase().replace(/[^a-z0-9]/g,'')}
async function findClip(name){let target=clipNames[name];if(!target)return null;let list=await catalog();let item=list.find(x=>clipNorm(x.name)===clipNorm(target));if(!item||!item.video?.path)return null;let path=item.video.path;if(!/^media\/video\/[a-z0-9-]+\.mp4$/.test(path))return null;return {name:item.name,url:clipBase+path};}
function clipButton(name){return `<button class="secondary" type="button" data-clip="${esc(name)}">▶ Play exercise video</button><div class="clip-slot"></div>`}
const oldGuideCard4=guideCard;
guideCard=function(g){let html=oldGuideCard4(g);return html.slice(0,-6)+clipButton(g.name)+'</div>'};
const oldRender4=render;
render=function(){oldRender4();if(page==='Workout'&&db.active){document.querySelectorAll('#main .card h3').forEach(h=>{if(guide.some(g=>g.name===h.textContent))h.insertAdjacentHTML('afterend',clipButton(h.textContent))})}};
document.addEventListener('click',async e=>{let b=e.target.closest('button[data-clip]');if(!b)return;let slot=b.nextElementSibling;if(!slot?.classList.contains('clip-slot'))return;if(slot.childElementCount||slot.textContent){slot.replaceChildren();b.textContent='▶ Play exercise video';return}b.disabled=true;b.textContent='Loading video…';try{let v=await findClip(b.dataset.clip);if(!v){slot.textContent='No matching video for this exact exercise is available in the current library.';b.textContent='Hide message';return}let p=document.createElement('video');p.controls=true;p.playsInline=true;p.preload='metadata';p.style.cssText='width:100%;max-height:360px;margin-top:10px;background:#111;border-radius:10px';p.src=v.url;let label=document.createElement('p');label.className='notice';label.textContent=v.name;slot.append(label,p);p.addEventListener('error',()=>{slot.textContent='Video could not load. Check your internet connection and try again.';b.textContent='Hide message'});b.textContent='Hide video';}catch{slot.textContent='Video library could not load. Check your internet connection and try again.';b.textContent='Hide message'}finally{b.disabled=false}});
render();

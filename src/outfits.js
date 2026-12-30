'use strict';
// Cosmetics are separate from upgrade strength, tower seeds and the coin ledger.
const TAILOR_PRICES = {
  sprout:50, bow:100, cherry:140,
  glasses:220, shades:360, mustache:600,
  beanie:900, pretzel:1350, teacup:1900,
  cowboy:2600, pilot:3600, dragon:4800,
};
const SLOTS=['head','eyes','mouth','trail','landing'];
const AWARDS=[
  {id:'landFlour',slot:'landing',goal:1,key:'first'},
  {id:'trailFrost',slot:'trail',goal:2,key:'cold'},
  {id:'trailHoney',slot:'trail',goal:3,key:'upgrades'},
  {id:'starSpecs',slot:'eyes',goal:3,key:'grades'},
  {id:'landLeaf',slot:'landing',goal:5,key:'exam'},
  {id:'royalWhiskers',slot:'mouth',goal:3,key:'collect'},
  {id:'landSugar',slot:'landing',goal:60,key:'food'},
  {id:'trailStars',slot:'trail',goal:1,key:'ace'},
  {id:'berryCrown',slot:'head',goal:3,key:'master'},
  {id:'trailHearts',slot:'trail',goal:1,key:'daily1'},
  {id:'landCitrus',slot:'landing',goal:3,key:'daily3'},
  {id:'pancakeHat',slot:'head',goal:7,key:'daily7'},
];
const AWARD_BY_ID=new Map(AWARDS.map(a=>[a.id,a]));
function emptyOutfit() { return {head:'none',eyes:'none',mouth:'none',trail:'none',landing:'none'}; }
function lookSlot(id) {
  if(!id || id==='none') return null;
  if(AWARD_BY_ID.has(id))return AWARD_BY_ID.get(id).slot;
  if(id==='glasses' || id==='shades')return 'eyes';
  if(id==='mustache')return 'mouth';
  return examNumber(id) || SKIN_ORDER.includes(id) ? 'head' : null;
}
// Derive permanent unlocks from monotonic records. An improved rank on the
// same exam never counts twice. Nothing is paid out or credited on page open.
function awardProgress(profile) {
  const cleared=Math.max(0,profile.tower-1);
  let grades=0, exams=0;
  for(const [n,e] of Object.entries(profile.log)) {
    if(e.r==='S'||e.r==='A')grades++;
    if(e.r==='S' && Number(n)%5===0)exams++;
  }
  const collected=new Set([...profile.skins,profile.skin].filter(id=>Object.hasOwn(TAILOR_PRICES,id)));
  const days=Object.keys(profile.daily||{}).length;
  return {first:cleared,cold:cleared,exam:cleared,grades,ace:exams,master:exams,
    daily1:days,daily3:days,daily7:days,
    upgrades:Object.values(profile.up).reduce((a,b)=>a+b,0),collect:collected.size,food:profile.bestFood||0};
}
function awardItems(profile,stats=awardProgress(profile)) {
  return AWARDS.filter(a=>stats[a.key]>=a.goal).map(a=>a.id);
}
function wornLook(slot){return save.outfit[slot] || 'none';}
function isWorn(id){return !!lookSlot(id) && wornLook(lookSlot(id))===id;}
function hasLook(id) {
  return AWARD_BY_ID.has(id) ? awardItems(save).includes(id) : save.skins.includes(id) || save.skin===id;
}
function previewOutfit(id) {
  const slot=lookSlot(id);
  return slot ? {...save.outfit,[slot]:id} : save.outfit;
}
// Cache the list of unlocks for the UI, not for validation of an equip request.
let earnedAwards=[], unseenAwards=[], awardStats;
function refreshAwards() {
  awardStats=awardProgress(save);
  earnedAwards=awardItems(save,awardStats);
  unseenAwards=earnedAwards.filter(id=>!save.seenAwards.includes(id));
}
function changeOutfit(slot,id) {
  if(slot!==null && (!SLOTS.includes(slot) || (id!=='none' && (lookSlot(id)!==slot || !hasLook(id)))))return false;
  if(slot===null && id!=='none')return false;
  const changed=(slot ? [slot] : SLOTS).filter(s=>wornLook(s)!==id);
  if(!changed.length)return false;
  save.equipRev=(save.equipRev||0)+1;
  for(const s of changed){save.outfit[s]=id;save.slotRev[s]=save.equipRev;}
  save.skin=latestWorn(save,save.skin);
  if(AWARD_BY_ID.has(id) && !save.seenAwards.includes(id))save.seenAwards.push(id);
  refreshAwards();persist();
  return true;
}
function equipSkin(id) {
  return id==='none' ? changeOutfit(null,'none') : !!lookSlot(id) && changeOutfit(lookSlot(id),id);
}
function removeLook(id){return isWorn(id) && changeOutfit(lookSlot(id),'none');}
expose({SLOTS,AWARDS,lookSlot,awardProgress,awardItems,wornLook,previewOutfit,equipSkin,removeLook,isWorn,refreshAwards});

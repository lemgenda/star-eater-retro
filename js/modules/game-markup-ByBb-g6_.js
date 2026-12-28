import{u as e}from"./simulation-BJzdiFB-.js";import{an as t,cn as n,in as r,on as i}from"./math-D-XKdHmf.js";import{i as a,n as o,r as s,t as c}from"./star_blaster-C3Zh1TmV.js";var l={campaign:[`....###..`,`....####.`,`....##...`,`....#....`,`..##.##..`,`...###...`,`....#....`,`..#####..`,`...###...`],endless:[`#########`,`#.......#`,`#.#####.#`,`#.#.#.#.#`,`#.##.##.#`,`#..###..#`,`.#.#.#.#.`,`..#...#..`,`...###...`],level:[`......###`,`......###`,`......###`,`...######`,`...######`,`...######`,`#########`,`#########`,`#########`],life:[`....#....`,`....#....`,`...###...`,`...#.#...`,`..##.##..`,`.#######.`,`#########`,`##.###.##`,`...#.#...`],star:[`....#....`,`....#....`,`...###...`,`#########`,`.#######.`,`..#####..`,`.#######.`,`.##...##.`,`#.......#`],shield:[`####.####`,`#########`,`##.....##`,`##.....##`,`##.....##`,`.##...##.`,`.###.###.`,`..#####..`,`....#....`],hull:[`....#....`,`...###...`,`...###...`,`..#####..`,`..##.##..`,`.###.###.`,`#########`,`#..###..#`,`...#.#...`],energy:[`.....##..`,`....##...`,`...##....`,`..######.`,`..######.`,`....##...`,`...##....`,`..##.....`,`..#......`],ammo:[`..#...#..`,`.###.###.`,`.###.###.`,`.###.###.`,`.........`,`.###.###.`,`.###.###.`,`.###.###.`,`.........`],radar:[`..#####..`,`.#...#.#.`,`#....#..#`,`#...#...#`,`#...#...#`,`#.......#`,`#.##....#`,`.###...#.`,`..#####..`],ion:[`....#....`,`....#....`,`...##....`,`...#.#...`,`####.####`,`...#.#...`,`.....#...`,`....##...`,`....#....`],beam:[`#...#...#`,`.#..#..#.`,`..#.#.#..`,`...###...`,`#########`,`...###...`,`..#.#.#..`,`.#..#..#.`,`#...#...#`],killAll:[`#.......#`,`##.....##`,`.##...##.`,`..##.##..`,`...###...`,`..##.##..`,`###...###`,`.##...##.`,`#..#.#..#`],hunt:[`....#....`,`..#####..`,`.#..#..#.`,`.#.....#.`,`###.#.###`,`.#.....#.`,`.#..#..#.`,`..#####..`,`....#....`],survive:[`.##...##.`,`####.####`,`#########`,`#########`,`#########`,`.#######.`,`..#####..`,`...###...`,`....#....`],waves:[`#...#...#`,`##..##..#`,`.##..##..`,`..##..##.`,`...##..##`,`..##..##.`,`.##..##..`,`##..##..#`,`#...#...#`],bosses:[`#..#.#..#`,`#########`,`.........`,`.#######.`,`#..###..#`,`#..###..#`,`####.####`,`.#######.`,`..#.#.#..`]},u=`#05060f`,d=`#26314d`;function f(e,t,n){let{x:r,y:i,w:a,h:o}=t;e.fillStyle=u,e.fillRect(r+2,i+2,a-4,o-4),e.fillStyle=n,e.fillRect(r+2,i,a-4,2),e.fillRect(r+2,i+o-2,a-4,2),e.fillRect(r,i+2,2,o-4),e.fillRect(r+a-2,i+2,2,o-4)}var p=new Map;function ee(e){let t=p.get(e);if(t!==void 0)return t;let n=[];for(let[t,r]of l[e].entries())for(let e of r.matchAll(/#+/g)){let r=e.index,i=e[0].length,a=n.findIndex(e=>e.x===r&&e.w===i&&e.y+e.h===t),o=n[a];o===void 0?n.push({x:r,y:t,w:i,h:1}):n[a]={...o,h:o.h+1}}return p.set(e,n),n}function m(e,t,n,r,i,a){let o=Math.round(n-9*i/2),s=Math.round(r-9*i/2);e.fillStyle=a;for(let n of ee(t))e.fillRect(o+n.x*i,s+n.y*i,n.w*i,n.h*i)}function h(e,t,n,r,i,a){let o=t.w/r,s=Math.max(1,Math.floor((o-1)/9));for(let c=0;c<r;c+=1)m(e,n,t.x+(c+.5)*o,t.y+t.h/2,s,c<i?a:d)}function g(e,t,n,r){let i=Math.max(1,Math.floor(t.w/6)),a=n>0?Math.max(1,Math.round(n*i)):0;e.fillStyle=r;for(let n=0;n<i;n+=1)n===a&&(e.fillStyle=d),e.fillRect(t.x+n*6,t.y,4,t.h)}function te(e){let t=getComputedStyle(e);return{count:Number(t.getPropertyValue(`--stripes`))||1,tone:t.getPropertyValue(`--tone`).trim()||`#9aa6c8`}}function ne(e,t,n,r,i){e.fillStyle=i;let a=Math.round(n-(r*2*2+3)/2);for(let n=0;n<r;n+=1)for(let r=-3;r<=3;r+=1)e.fillRect(Math.round(t)+r*2,a+n*2*2+Math.abs(r),2,2)}function re(e,t,n,r,i,a){let o=Math.hypot(e,t);return o>n?null:o>n-1?a?i:d:o>n-2||o<=n-5?u:(Math.atan2(e,-t)/(2*Math.PI)+1)%1<r?i:d}function ie(e,t,n,r,i){let a=Math.floor(Math.min(t.w,t.h)/2),o=(a-1)/2;for(let s=0;s<a;s+=1){let c=0,l=null;for(let u=0;u<=a;u+=1){let d=u===a?null:re(u-o,s-o,a/2,n,r,i);d!==l&&(l!==null&&(e.fillStyle=l,e.fillRect(t.x+c*2,t.y+s*2,(u-c)*2,2)),c=u,l=d)}}}var _=e=>`${String(e)}px "Press Start 2P", monospace`;function v(e,t,n,r,i,a=!1){e.font=_(r),e.textAlign=`center`,e.textBaseline=`middle`;let o=e.measureText(t).width>n.w?t.replace(` / `,`/`):t,s=Math.round(n.x+n.w/2),c=Math.round(n.y+n.h/2)+1;if(a){e.fillStyle=u;for(let[t,n]of[[-1,-1],[1,-1],[-1,1],[1,1],[0,2],[0,-2],[2,0],[-2,0]])e.fillText(o,s+t,c+n)}e.fillStyle=i,e.fillText(o,s,c)}var ae=`.hud-item, .power, .boss-bar`,y=`#f5f5f5`,b=`#35d6ff`,x=`#ffd700`,S=`#ff5b6e`,C=`#3dff8f`,w=`#ff4fd8`,oe=9,se=10,ce={score:{icon:`star`,tone:b},level:{icon:`level`,tone:b},ammo:{icon:`ammo`,tone:x}},le={shield:{icon:`shield`,tone:b,bar:`#1a66ab`},hull:{icon:`hull`,tone:C,bar:`#18763f`},energy:{icon:`energy`,tone:w,bar:`#a02585`}},ue={ion:{icon:`ion`,tone:`#b98aff`},beam:{icon:`beam`,tone:w},green:{icon:`star`,tone:C},blue:{icon:`star`,tone:`#5c9dff`}},de={icon:`shield`,tone:b},fe={killAll:`killAll`,hunt:`hunt`,survive:`survive`,waves:`waves`,bosses:`bosses`};function T(e,t){let n=e.querySelector(t);return n===null||n.getBoundingClientRect().width===1?null:n.textContent.trim()}var E=(e,t)=>Number(e.style.getPropertyValue(t))||0,D=(e,t,n,r=0)=>({x:e.x+t,y:e.y+r,w:e.w-t-n,h:e.h-2*r}),pe=class{#e;#t;#n;#r=!1;constructor(e){this.#e=e,this.#t=e.ownerDocument.createElement(`canvas`),this.#t.className=`retro-hud-layer`,this.#t.setAttribute(`aria-hidden`,`true`),this.#t.setAttribute(`focusable`,`false`);let t=this.#t.getContext(`2d`);if(t===null)throw Error(`Canvas 2D is not available for Retro HUD`);this.#n=t,this.#t.hidden=!0,e.append(this.#t)}dispose(){this.#r||(this.#r=!0,this.#t.remove())}render(e){if(this.#r||(this.#t.hidden=e===null,e===null))return;let t=this.#e.getBoundingClientRect(),n=globalThis.devicePixelRatio||1,r=Math.max(1,Math.round(t.width*n)),i=Math.max(1,Math.round(t.height*n));this.#t.width!==r&&(this.#t.width=r),this.#t.height!==i&&(this.#t.height=i),this.#t.style.width=`${t.width}px`,this.#t.style.height=`${t.height}px`,this.#n.setTransform(n,0,0,n,0,0),this.#n.clearRect(0,0,t.width,t.height),this.#n.imageSmoothingEnabled=!1;let a=e.reducedMotion||e.time%1<.5;for(let e of this.#e.querySelectorAll(ae)){if(e.hidden||e.closest(`[hidden]`)!==null)continue;let n=e.getBoundingClientRect();if(n.width<=0||n.height<=0)continue;let r={x:Math.round(n.left-t.left),y:Math.round(n.top-t.top),w:Math.round(n.width),h:Math.round(n.height)};this.#i(e,r,Number.parseFloat(getComputedStyle(e).fontSize)||10,a)}}#i(e,t,n,r){let i=this.#n,a=e.dataset.hud??``,o=t.y+t.h/2,s=Math.max(1,Math.round(t.h/18)),c=ce[a];if(c!==void 0)f(i,t,c.tone),m(i,c.icon,t.x+t.h*.5,o,s,c.tone),v(i,T(e,`.hud-value`)??``,D(t,t.h*.95,4),n,y);else switch(a){case`mode`:{let n=e.closest(`.hud`)?.dataset.mode===`endless`;f(i,t,b),m(i,n?`endless`:`campaign`,t.x+t.w/2,o,s,b);break}case`pilot`:{let{count:r,tone:a}=te(e);f(i,t,a),ne(i,t.x+t.h*.5,o,r,a),v(i,T(e,`.hud-value`)??``,D(t,t.h*.9,4),n,y);break}case`lives`:{let n=e.dataset.warn===`true`?S:b;f(i,t,n),h(i,D(t,6,6),`life`,oe,E(e,`--pips`),n);break}case`stars`:f(i,t,x),h(i,D(t,6,6),`star`,se,E(e,`--pips`),x);break;case`pool`:this.#a(e,t,n,s);break;case`dial`:this.#o(e,t,n,r);break;case`radar`:{let n=e.dataset.status!==`locked`,r=n?C:`#5a678f`;f(i,t,r),m(i,`radar`,t.x+t.h*.6,o,s,r),i.fillStyle=n?C:d,i.fillRect(t.x+t.w-14,Math.round(o-t.h*.22),6,Math.round(t.h*.44));break}case`mission`:{let n=fe[e.closest(`.mission`)?.dataset.mission??``];f(i,t,x),n!==void 0&&m(i,n,t.x+t.w/2,o,s,x);break}case`target`:{let n=e.dataset.empty===`true`;f(i,t,n?d:S);let r=e.querySelector(`canvas`),a=Math.round(t.w*.12);!n&&r!==null&&i.drawImage(r,t.x+a,t.y+a,t.w-2*a,t.h-2*a);break}case`goal`:{let r=e.closest(`.mission`)?.dataset.recharge===`true`?C:b;f(i,t,r),v(i,T(e,`.hud-value`)??``,t,n,r===C?C:y);break}default:e.classList.contains(`boss-bar`)?this.#s(e,t,n):this.#c(e,t,n)}}#a(e,t,n,r){let i=e.querySelector(`meter`),a=le[i?.dataset.pool??``];if(i===null||a===void 0)return;f(this.#n,t,a.tone),m(this.#n,a.icon,t.x+t.h*.5,t.y+t.h/2,r,a.tone);let o=D(t,Math.round(t.h*.95),6,6);g(this.#n,o,i.max>0?Math.min(1,i.value/i.max):0,a.bar),v(this.#n,T(e,`.hud-value`)??``,o,n,y,!0)}#o(e,t,n,r){let i=e.dataset.status,a=ue[e.dataset.dial??``]??de,o=i===`overheated`?S:a.tone;ie(this.#n,t,E(e,`--charge`),o,i===`active`||i===`ready`&&r);let s=T(e,`.power-seconds`)??``;s===``?m(this.#n,a.icon,t.x+t.w/2,t.y+t.h/2,t.w>=48?3:2,i===`locked`?`#5a678f`:o):v(this.#n,s,t,Math.round(n*1.6),y)}#s(e,t,n){let r=e.querySelector(`progress`),i=e.querySelector(`label`);if(r===null||i===null)return;f(this.#n,t,e.dataset.vulnerable===`true`?x:S);let a=Math.round(i.getBoundingClientRect().width)+12;v(this.#n,i.textContent.trim(),{...t,w:a},n,y),g(this.#n,D(t,a,8,6),r.max>0?r.value/r.max:0,S)}#c(e,t,n){f(this.#n,t,`#6e7895`);let r=[T(e,`.hud-label`),T(e,`.hud-value`),e.querySelector(`.hud-goal:not([hidden])`)?.textContent];this.#n.font=_(n);let i=[];for(let e of r.filter(e=>e!=null).join(` `).split(` `)){let n=i.at(-1);n!==void 0&&this.#n.measureText(`${n} ${e}`).width<=t.w-6?i[i.length-1]=`${n} ${e}`:i.push(e)}let a=Math.round(n*1.5),o=t.y+(t.h-i.length*a)/2;for(let[e,r]of i.entries())v(this.#n,r,{x:t.x,y:o+e*a,w:t.w,h:a},n,y)}},O={"app.title":`Star Eater Retro`,"nav.skip":`Skip to the game`,"app.tagline":`Collect the stars. Dodge everything else.`,"hud.status":`Status`,"hud.powers":`Power-ups`,"hud.pilot":`Pilot`,"hud.score":`Score`,"hud.level":`Level`,"hud.lives":`Lives`,"hud.stars":`Stars`,"hud.combo":`Combo`,"page.title":`Star Eater Retro: retro arcade space survival game`,"hud.best":`Best`,"hud.bestBy":`{score} by {name}`,"hud.bestNone":`No scores yet`,"hud.pause":`Pause`,"hud.mute":`Mute`,"hud.unmute":`Unmute`,"hud.shield":`Shield`,"hud.ionPulse":`Ion Pulse`,"hud.starPower":`Star Power`,"hud.freeze":`Freeze`,"hud.radar":`Radar`,"hud.endless":`Survival`,"hud.boss":`Boss health`,"hud.ammo":`Ammo`,"hud.shieldPool":`Shield`,"hud.hull":`Hull`,"hud.energy":`Energy`,"hud.noseBeam":`Nose Beam`,"power.firing":`firing {seconds} s`,"power.overheated":`overheated {seconds} s`,"power.locked":`locked`,"power.ready":`ready`,"power.active":`active`,"power.cooldown":`cooldown {seconds} s`,"power.passive":`on`,"intro.heading":`Ready, pilot?`,"intro.headingNamed":`Ready, {rank} {name}?`,"intro.body":`Collect 10 Gold Stars to clear each level. Every 15th level is a boss. Beat a boss to unlock a power-up.`,"intro.name":`Pilot name`,"intro.nameHint":`1 to 12 letters, digits, spaces, - or _`,"intro.nameAccount":`Your nickname. Change it in your profile.`,"intro.assist":`Assist mode (slower game, 2 extra lives, separate boards)`,"intro.public":`Names and scores on the shared leaderboard are public.`,"optOut.heading":`Skip the campaign?`,"optOut.body":`You can play Survival now, but without the bonus perk at the start. You get that only after finishing the campaign.`,"optOut.kept":`The campaign stays open: start it whenever you like.`,"optOut.cancel":`Back`,"optOut.confirm":`Start Survival`,"survivalAccount.heading":`Survival needs an account`,"survivalAccount.body":`Sign up to play Survival, or sign in if you have an account. You can bring the progress of this device with you.`,"intro.rules":`How to play`,"intro.scores":`High scores`,"intro.settings":`Settings`,"perk.heading":`Choose a perk`,"perk.note":`The mini-boss is down. Pick one perk for the rest of this run.`,"perk.noteStart":`You finished the campaign, so you get a bonus perk. Pick one for the rest of this run.`,"perk.salvager":`Salvager`,"perk.salvager.effect":`Scrap drop chance +{value}%`,"perk.capacitor":`Reactor Booster`,"perk.capacitor.effect":`Reactor regeneration +{value}%`,"perk.plating":`Shield Booster`,"perk.plating.effect":`Shield regeneration +{value}%`,"perk.magnet":`Magnet`,"perk.magnet.effect":`Pickup radius +{value}%`,"perk.quartermaster":`Quartermaster`,"perk.quartermaster.effect":`Consumables {steps} rarity step commoner`,"announce.perk":`Perk: {perk}`,"hangar.heading":`Hangar`,"hangar.summary":`Badges earned: {badges}. Magazine in your Survival run: {magazine} bullets. Energy cell in your Survival run: {energy}.`,"hangar.note":`Weapons grow with use during your Survival run; a new run starts them over, and badges stay. The campaign always uses the starting values.`,"hangar.owner.starBlaster":`StarBlaster`,"hangar.owner.noseBeam":`Nose Beam (Survival only)`,"hangar.uses.starBlaster":`{uses} shots fired`,"hangar.uses.noseBeam":`{uses} energy used`,"hangar.owner.ionPulse":`Ion Pulse (grows in Survival)`,"hangar.owner.starPower":`Star Power (grows in Survival)`,"hangar.uses.ionPulse":`{uses} pulses fired`,"hangar.uses.starPower":`{uses} s active`,"hangar.rank":`Rank`,"hangar.owner.shieldCapacitor":`Shield Integrity Capacitor (Survival only)`,"hangar.owner.shieldRegulator":`Shield Regulator (Survival only)`,"hangar.owner.rearJets":`Rear Jets (Survival only)`,"hangar.uses.shieldCapacitor":`{uses} s of active shield`,"hangar.uses.shieldRegulator":`{uses} shield HP regenerated`,"hangar.uses.rearJets":`{uses} s of thrust`,"hangar.stat.reachSpeed":`Beam reach speed`,"hangar.stat.expandTime":`Ring expansion time`,"hangar.stat.push":`Enemy push`,"hangar.stat.capacity":`Shield HP`,"hangar.stat.regen":`Shield regeneration`,"hangar.stat.speed":`Speed`,"hangar.milestone.innerWingBlasters":`Inner-wing blasters`,"hangar.milestone.thirdNoseBlaster":`Third nose blaster`,"hangar.milestone.dualLaser":`Dual Laser wing beams`,"hangar.milestone.rearSweep":`Rearward power-down sweep`,"hangar.milestone.pulseReach":`Wider pulse reach`,"hangar.milestone.secondaryPulse":`Secondary pulse`,"hangar.milestone.at":`at {track} rank {rank}`,"summary.shieldSeconds":`Shield: {count} s active`,"summary.shieldRegenerated":`Shield: {count} HP regenerated`,"summary.thrustSeconds":`Rear Jets: {count} s of thrust`,"reward.noseBeam":`Nose Beam`,"notice.noseBeam":`Hold {key} to fire. The beam draws energy from the cell and grows with use.`,"hangar.campaign":`Campaign`,"hangar.endless":`Survival now`,"hangar.progress":`Progress`,"hangar.badge":`Badge`,"hangar.earned":`earned`,"hangar.locked":`locked`,"hangar.stat.range":`Range`,"hangar.stat.fireInterval":`Time between shots`,"hangar.stat.bulletSpeed":`Bullet speed`,"hangar.stat.damage":`Damage`,"hangar.stat.width":`Beam width`,"hangar.stat.energyUse":`Energy use`,"hangar.stat.overheatChance":`Overheat chance`,"hangar.stat.duration":`Sweep duration`,"hangar.stat.cooldown":`Cooldown`,"hangar.stat.damagePerSecond":`Damage per second`,"hangar.stat.radius":`Pulse radius`,"hangar.stat.auraRadius":`Aura radius`,"intro.hangar":`Hangar`,"announce.badge":`Badge earned: {badge}`,"rules.blaster":`From level 61 you may find the StarBlaster. Hold Space to fire; bullets are limited.`,"rules.beam":`In Survival Mode hold F to fire the Nose Beam. It uses energy, cools down after each sweep and may overheat.`,"intro.manual":`Full manual`,"holo.back":`Back`,"holo.previous":`Previous page`,"holo.next":`Next page`,"holo.page":`{page} / {count}`,"holo.entries":`{from} to {to} of {count}`,"santa.tab.today":`Today`,"pause.thisRun":`This run`,"pause.time":`Time`,"pause.practice":`Practice run: it cannot be saved and sets no high score.`,"slots.tokensLeft":`Save Tokens left: {count}`,"over.back":`Back to the cockpit`,"over.enemies":`Enemies`,"over.bosses":`Bosses`,"over.place":`Place on the board`,"perk.picked":`Picked {count} of {max}`,"profile.tab.badges":`Badges`,"locker.tab":`Footlocker`,"locker.count":`{count} of {max}`,"locker.use":`Use`,"staff.tab.scores":`Scores`,"staff.tab.invite":`Invite`,"staff.tab.tools":`Test tools`,"staff.tab.security":`Security`,"staff.pickFirst":`Open a player first. Their latest scores appear here.`,"rules.tab.basics":`Basics`,"rules.tab.tokens":`Tokens`,"rules.tab.powers":`Powers`,"rules.tab.credits":`Credits`,"settings.tab.game":`Game`,"item.goldStar":`Gold Star`,"item.goldStar.text":`Collect 10 to clear a level`,"item.greenStar":`Green Star`,"item.greenStar.text":`Freezes all enemies`,"item.blueStar":`Blue Star`,"item.blueStar.text":`Destroy enemies by touch`,"item.purpleStar":`Purple Star`,"item.purpleStar.text":`Sends out a shock wave`,"item.redRocket":`Red Rocket`,"item.redRocket.text":`One more life`,"item.azureBomb":`Azure Bomb`,"item.azureBomb.text":`Damages the boss`,"item.saveToken":`Save Token`,"item.saveToken.text":`Saves your Survival run. Found in Survival.`,"item.loadToken":`Load Token`,"item.loadToken.text":`Loads a saved run. Found in Survival.`,"item.nickToken":`Nickname Token`,"item.nickToken.text":`Changes your nickname. A new one every 30 days.`,"item.pilotToken":`Pilot Change Token`,"item.pilotToken.text":`Draws a new pilot. Very rare, found in every mode.`,"pause.heading":`Paused`,"pause.resume":`Resume`,"pause.quit":`Quit to title`,"over.heading":`Game over`,"over.continue":`Continue from level {level}`,"over.finish":`Finish run`,"over.again":`Play again`,"over.localRank":`Device rank: {rank}`,"over.pending":`Saved, will upload when online.`,"over.offline":`Offline run: saved on this device only.`,"over.rejected":`The leaderboard did not accept this run.`,"over.practice":`Test run (invincible): score not recorded.`,"over.submitting":`Submitting score...`,"end.heading":`The End`,"end.body":`The Cosmic Horror is defeated. Every new Survival run now starts with a bonus perk.`,"end.restart":`Restart campaign`,"end.endless":`Continue into Survival`,"end.omen":`Far past the last star, something opens its eye.`,"over.epitaph":`The StarEaters fell. Their light still drifts among the stars.`,"scene.warning":`Warning`,"scene.approach":`Approaching`,"scene.destroyed":`Destroyed`,"scene.lastStand":`Last stand`,"opening.label":`Opening film`,"opening.sound":`Sound on`,"scene.skip":`Skip`,"scores.heading":`High scores`,"scores.campaign":`Campaign`,"scores.endless":`Survival`,"scores.weekly":`Weekly`,"scores.assist":`Assist`,"scores.device":`This device`,"scores.rank":`Rank`,"scores.name":`Name`,"scores.score":`Score`,"scores.level":`Level`,"scores.loading":`Loading scores...`,"scores.offline":`The shared leaderboard is offline.`,"scores.empty":`No scores yet.`,"scores.assistMark":`assist`,"scores.continues":`continues: {count}`,"rules.heading":`How to play`,"rules.move":`Move with W A S D or the arrow keys.`,"rules.touch":`On a touch screen the left thumb steers with the joystick, and the round buttons on the right fire and use your powers.`,"rules.goal":`Collect 10 Gold Stars to clear a level. Avoid enemies, shots, beams and hazards.`,"rules.bosses":`On boss levels collect Azure Bombs to damage the boss. A glowing core doubles the damage.`,"rules.powers":`Shield (Q) and Ion Pulse (E) unlock by defeating bosses.`,"rules.credits":`Icons: Font Awesome Free (CC BY 4.0), Material Design Icons (Apache 2.0), Ant Design Icons, Phosphor, Fluent UI System Icons (MIT), Game Icons by Lorc, Delapouite and Sbed (CC BY 3.0), Emoji One (CC BY 4.0). Fonts: Press Start 2P and Exo 2 (SIL OFL 1.1).`,"settings.heading":`Settings`,"settings.language":`Language`,"settings.music":`Music`,"settings.sfx":`Effects`,"settings.muted":`Mute all sound`,"settings.musicMuted":`Mute music`,"settings.holdToggle":`Press once to fire, press again to stop`,"settings.landscapeLock":`Keep the game sideways`,"settings.landscapeHint":`Upright, the game is not pleasant to play. We advise you to leave this on.`,"turn.title":`Turn your device sideways`,"turn.text":`Star Eater Retro is made for a wide screen.`,"turn.play":`Play sideways`,"turn.stay":`Stay upright`,"turn.warning":`Upright, the game is not pleasant to play. We advise against it.`,"turn.muted":`Keep the game muted`,"device.title":`Not tested on your device`,"device.text":`Star Eater Retro has not been tested on iPhone, iPad or in Safari. Pictures, sound or controls may not work as they should.`,"device.ask":`Do you still want to continue?`,"device.go":`Continue`,"device.manual":`Not now, open the manual`,"settings.touch":`Touch`,"settings.touchSize":`Size of the controls`,"settings.touchOpacity":`Visibility of the controls`,"settings.leftHanded":`Left-handed (buttons on the left)`,"settings.vibration":`Vibration`,"settings.reducedMotion":`Reduce motion`,"settings.cutScenes":`Cut scenes`,"settings.disableInversion":`Disable control inversion`,"settings.readableFont":`Readable font for long texts`,"settings.singleKey":`Single-key shortcuts`,"settings.style":`Style`,"settings.style.retro":`Retro 8-bit`,"settings.style.modern":`Modern 2D`,"settings.style.futuristic":`Futuristic 3D`,"settings.style.lockedFuturistic":`Unlocks as an Ace: clear the campaign while signed in`,"settings.keys":`Keys`,"settings.rebindSlot":`{key}: change the set {set} key for {action}`,"settings.unbound":`None`,"settings.keysAction":`Action`,"settings.keysSet1":`Set 1`,"settings.keysSet2":`Set 2`,"settings.pressKey":`Press a key`,"settings.reset":`Reset keys`,"settings.close":`Close`,"action.up":`Main thruster`,"action.down":`Brake thrusters`,"action.left":`Steer left`,"action.right":`Steer right`,"action.shield":`Shield`,"action.ion":`Ion Pulse`,"action.pause":`Pause`,"action.mute":`Mute`,"action.warp":`Warp (admin)`,"action.fire":`Fire StarBlaster`,"action.beam":`Fire Nose Beam`,"touch.shield":`Activate shield`,"touch.ion":`Fire Ion Pulse`,"touch.stick":`Movement stick`,"touch.fire":`Fire StarBlaster`,"touch.beam":`Fire Nose Beam`,"arena.label":`Game arena`,"announce.level":`Level {level}`,"announce.boss":`Boss: {boss}`,"announce.phase":`Boss phase {phase}`,"announce.lifeLost":`Life lost, {lives} left`,"announce.lifeGained":`Extra life, {lives} lives`,"announce.shieldDown":`Shield down, hull {hull}`,"announce.hullDestroyed":`Hull destroyed`,"announce.overheated":`Nose Beam overheated`,"announce.unlocked":`{power} unlocked`,"announce.cleared":`Level cleared`,"announce.gameOver":`Game over`,"announce.victory":`Victory`,"announce.warp":`Controls invert in {seconds} seconds`,"announce.checkpoint":`Checkpoint: level {level}`,"boss.meteorCommander":`Meteor Commander`,"boss.skullReaper":`Skull Reaper`,"boss.theMachine":`The Machine`,"boss.biohazardTitan":`Biohazard Titan`,"boss.cosmicHorror":`Cosmic Horror`,"reward.radar":`Radar`,"reward.shield":`Shield`,"reward.ionPulse":`Ion Pulse`,"reward.extendedPower":`Extended Power`,"reward.endless":`Survival Mode`,"reward.ammoStorage":`Ammo Storage`,"reward.energyStorage":`Energy Storage`,"reward.starBlaster":`StarBlaster`,"error.config":`The game data failed to load. Please reload the page.`,"error.crash":`The game stopped after an internal error. Please reload the page.`,"link.manual":`manual.html`,"link.legal":`legal.html`,"saves.resumeFailed":`That save could not be loaded. Try again, or start a new run.`,"slots.saveButton":`Save game`,"slots.saveHeading":`Save game`,"slots.noToken":`You have no token of that kind left. Tokens drop in Survival Mode.`,"slots.conflict":`That slot changed on another device. Look at it again before you choose.`,"slots.failed":`Saving did not work. Your token was not spent; try again.`,"slots.saved":`Saved to slot {slot}.`,"slots.overwriteHeading":`All 5 places are taken`,"slots.overwriteBody":`Choose the saved game to overwrite. This uses 1 of {count} Save Tokens (at most {max}).`,"slots.overwriteYes":`Overwrite`,"santa.heading":`Santa Adventure`,"santa.body":`Santa needs a pilot. Fly his ship through Survival, never run out of shots, and collect every Present you find. You have three lives a day, and a lost life takes you back to the start of the level.`,"santa.loading":`Asking the North Pole...`,"santa.offline":`The server could not be reached. Try again later.`,"santa.ready":`Your sleigh is ready.`,"santa.goOn":`Your run waits where you left it.`,"santa.noLives":`No lives are left today. New ones come at {time}.`,"santa.notStarted":`The run could not be started.`,"santa.elsewhere":`The run was opened somewhere else, so it stopped here.`,"santa.stopped":`The server no longer takes this run.`,"santa.lives":`Lives today`,"santa.skill":`Ship skills today`,"santa.skillValue":`level {level} of 10`,"santa.presents":`Presents`,"santa.newLives":`Lives back to three`,"santa.ends":`Last day`,"santa.board":`Most Presents`,"santa.later":`Not now`,"santa.playModern":`Play in Modern`,"santa.playFuturistic":`Play in Futuristic`,"santa.lifeLost":`The level starts again with a whole ship.`,"santa.presentFound":`Present collected, {count} in total`,"santa.nickToken":`Nickname Token collected.`,"santa.nickTokenText":`Your Footlocker keeps it: it pays for one change of your nickname.`,"santa.overNote":`No lives are left today. After midnight, Croatian time, you go on from level {level} with three new ones.`,"santa.overKept":`Your Presents and your place are stored.`,"santa.overWaiting":`The server could not be reached. What was collected since the last contact may be missing.`,"announce.saveToken":`Save Token collected.`,"announce.loadToken":`Load Token collected.`,"announce.pilotToken":`Pilot Change Token collected.`,"notice.pilotToken":`Your Footlocker keeps it: it pays for one new pilot.`,"stats.earned":`Achievement earned: {name}.`,"stats.heading":`Statistics`,"stats.loading":`Loading statistics...`,"stats.failed":`Statistics could not be loaded.`,"stats.streak":`Daily streak: {current} days (best {best})`,"stats.kills":`Enemies destroyed`,"stats.time":`Time played`,"stats.longest":`Longest session`,"stats.accuracy":`StarBlaster accuracy`,"stats.accuracyValue":`{percent}% of {shots} shots`,"stats.bosses":`Bosses defeated`,"stats.deaths":`Lives lost`,"stats.sectors":`Survival sectors cleared`,"stats.duration":`{hours} h {minutes} min`,"stats.minutes":`{minutes} min`,"stats.none":`none yet`,"stats.badgesNote":`Earned {earned} of {total}. Press an earned badge to show it on your profile, up to 3.`,"stats.hiddenBadge":`Hidden achievement`,"stats.showcaseSaved":`Profile badges saved.`,"stats.showcaseFailed":`Profile badges could not be saved.`,"stats.showcaseTooMany":`You can show at most 3 badges.`,"achievement.firstBlood":`First Blood`,"achievement.firstBlood.desc":`Destroy your first enemy.`,"achievement.bossMeteorCommander":`Boss Breaker: Meteor Commander`,"achievement.bossMeteorCommander.desc":`Defeat the Meteor Commander.`,"achievement.bossSkullReaper":`Boss Breaker: Skull Reaper`,"achievement.bossSkullReaper.desc":`Defeat the Skull Reaper.`,"achievement.bossTheMachine":`Boss Breaker: The Machine`,"achievement.bossTheMachine.desc":`Defeat The Machine.`,"achievement.bossBiohazardTitan":`Boss Breaker: Biohazard Titan`,"achievement.bossBiohazardTitan.desc":`Defeat the Biohazard Titan.`,"achievement.bossCosmicHorror":`Boss Breaker: Cosmic Horror`,"achievement.bossCosmicHorror.desc":`Defeat the Cosmic Horror.`,"achievement.starHero":`StarHero`,"achievement.starHero.desc":`Win the campaign.`,"achievement.sharpshooter":`Sharpshooter`,"achievement.sharpshooter.desc":`Hit with 90% of StarBlaster shots over at least 500 shots.`,"achievement.beamMaster":`Beam Master`,"achievement.beamMaster.desc":`Draw 75000 energy through the Nose Beam.`,"achievement.marathon":`Marathon`,"achievement.marathon.desc":`Play for 2 hours in one session.`,"achievement.regular":`Regular`,"achievement.regular.desc":`Play on 7 days in a row.`,"achievement.veteran":`Veteran`,"achievement.veteran.desc":`Play on 30 days in a row.`,"achievement.untouchable":`Untouchable`,"achievement.untouchable.desc":`Clear a Survival sector without taking damage.`,"achievement.hoarder":`Hoarder`,"achievement.hoarder.desc":`Hold 5 Save Tokens and 5 Load Tokens at once.`,"ship.design":`Ship design`,"ship.design.starfighter":`Starfighter`,"ship.design.battlestar":`Battle Star`,"ship.design.scout":`Scout`,"ship.design.interceptor":`Interceptor`,"ship.design.comet":`Comet`,"ship.design.hunter":`Hunter`,"ship.design.shadow":`Shadow`,"ship.design.striker":`Striker`,"ship.design.thunder":`Thunder`,"ship.base":`Hull colour`,"ship.noDecal":`No decal`,"ship.signIn":`Sign in to choose the look of your ship and its weapons.`,"ship.save":`Save ship`,"ship.saved":`Ship saved.`,"ship.weapon.blaster":`StarBlaster`,"ship.weapon.beam":`Nose Beam and wing beams`,"ship.weapon.ion":`Ion Pulse`,"ship.effect.bullet":`Bullet`,"ship.effect.flaming":`Flame`,"ship.effect.alien":`Alien`,"ship.effect.plasma":`Plasma`,"ship.effect.void":`Void`,"ship.effect.ion":`Ion`,"ship.effect.electric":`Lightning`,"ship.effect.fire":`Fire`,"ship.effect.ice":`Ice`,"ship.nearEnemy":`Close to the colour of enemy fire: {weapons}. Your own shots may be hard to tell apart.`,"ship.santaNote":`The Santa ship has its own weapons. They cannot be changed.`,"hangar.progress.heading":`Weapon mastery`,"ship.outline":`A dark hull gets a light outline so the ship stays visible.`,"import.heading":`Progress on this device`,"import.body":`This device has hangar progress. Add it to your account? If not, this device keeps its own progress and does not sync with your account.`,"import.yes":`Add to my account`,"import.no":`Keep it on this device`,"staff.open":`Staff tools`,"staff.heading":`Staff tools`,"mfa.heading":`Second factor`,"mfa.enrolBody":`Staff tools need an authenticator app. Confirm your password to get a setup key.`,"mfa.start":`Get setup key`,"mfa.keyBody":`Add this key to your authenticator app, then type the 6-digit code it shows.`,"mfa.openApp":`Open in an authenticator app`,"mfa.code":`6-digit code`,"mfa.confirm":`Confirm`,"mfa.recoveryBody":`Save these recovery codes somewhere safe. Each one works once if you lose your authenticator. They are shown only now.`,"mfa.codeOrRecovery":`6-digit code or a recovery code`,"mfa.unlock":`Unlock staff tools`,"mfa.wrong":`That code is wrong or was already used.`,"staff.sandbox":`Sandbox`,"staff.player":`Player`,"staff.users":`Players`,"staff.query":`Nickname starts with (admins: or an exact email)`,"staff.search":`Search`,"staff.noResults":`No players found.`,"staff.noNickname":`No nickname yet`,"staff.status.pending":`pending`,"staff.status.active":`active`,"staff.status.banned":`banned`,"staff.status.deleted":`deleted`,"staff.joined":`Joined {date}.`,"staff.bannedForever":`Banned permanently: {reason}`,"staff.bannedUntil":`Banned until {date}: {reason}`,"staff.banReason":`Ban reason (shown to the player)`,"staff.banDays":`Days (empty for a permanent ban)`,"staff.ban":`Ban`,"staff.unban":`Lift ban`,"staff.rank":`Rank`,"staff.rankAutomatic":`Automatic (as earned)`,"staff.rankHint":`A rank set here unlocks what the player would earn with it. Their progress stays.`,"staff.setRank":`Set rank`,"staff.rankSet":`The rank is set. The player sees it when they next open the game.`,"staff.gift":`Gift a token`,"staff.giftOne":`Gift`,"staff.giftHint":`One at a time, up to the most a player can hold. Save and Load Tokens work from the rank of Ace.`,"staff.gifted":`Given: {token}.`,"staff.giftFull":`Nothing was given. The player already holds the most of this token.`,"rank.pilot":`Pilot`,"rank.ace":`Ace`,"rank.elite":`Elite Ace`,"rank.veteran":`Veteran`,"rank.rookie":`Rookie`,"staff.role":`Role`,"staff.rolePlayer":`Player`,"staff.setRole":`Change role`,"staff.sendReset":`Email a password reset link`,"staff.resetSent":`A reset link is on its way to the player.`,"staff.resetMfa":`Reset second factor`,"staff.mfaReset":`Second factor removed; they set it up again on their next visit.`,"staff.deleteConfirm":`Delete this account; this cannot be undone.`,"staff.delete":`Delete account`,"staff.deleted":`The account is deleted.`,"staff.hide":`Hide`,"staff.show":`Show`,"staff.hidden":`hidden`,"staff.hiddenByBan":`hidden by the ban`,"staff.level":`level {level}`,"staff.mode.campaign":`campaign`,"staff.mode.endless":`Survival`,"staff.invite":`Invite a player`,"staff.sendInvite":`Send invitation`,"staff.invited":`The invitation is on its way.`,"staff.audit":`Audit log`,"staff.auditLoad":`Show latest actions`,"staff.auditOn":`on {target}`,"staff.system":`system`,"staff.conflict":`This action does not fit the account as it is now.`,"auth.error.banned":`This account is banned until {date}. Reason: {reason}`,"auth.error.bannedForever":`This account is banned. Reason: {reason}`,"auth.error.mfaRequired":`Confirm your second factor first.`,"setup.consent":`I accept the Terms and the Privacy Notice.`,"admin.legend":`Admin test run (never ranked or saved)`,"admin.indestructible":`Indestructible: a permanent shield`,"admin.warp":`Warp: press the warp key in a run and type a level to jump there`,"admin.killerRam":`Killer Ram: ramming an enemy or a boss destroys it`,"admin.nextRun":`Changes apply from the next run.`,"warp.heading":`Warp`,"warp.level":`Level to jump to`,"warp.go":`Warp`,"warp.refused":`No warp to level {level}`,"admin.jumped":`Jumped to level {level}`,"auth.profile":`Profile`,"profile.reroll":`New avatar`,"pilot.new":`New pilot (uses your token)`,"pilot.enlarge":`Enlarge the picture`,"pilot.shrink":`Make the picture small again`,"pilot.picture":`Portrait of your pilot`,"pilot.painting":`Painting your pilot. This takes a few seconds.`,"pilot.noneLeft":`You had your new pilot for today. The next one can come tomorrow.`,"pilot.noToken":`You have no Pilot Change Token. Very rare, found in every mode.`,"pilot.closed":`No new portraits right now. Try again tomorrow.`,"pilot.busy":`A portrait is already being painted. Try again in a minute.`,"pilot.failed":`The portrait did not work out. Your token was not used up.`,"profile.avatar":`Avatar`,"profile.country":`Country`,"profile.noCountry":`Not shown`,"profile.save":`Save profile`,"profile.saved":`Profile saved.`,"profile.meta":`{tier}, playing since {date}`,"profile.nicknameRule":`3 to 12 characters. A change uses your Nickname Token.`,"profile.nicknameWait":`No Nickname Token left. The next one comes {date}.`,"profile.passwordHeading":`Change password`,"profile.currentPassword":`Current password`,"profile.newPassword":`New password`,"profile.passwordChanged":`Password changed. Your other devices are signed out.`,"profile.emailHeading":`Change email`,"profile.newEmail":`New email`,"profile.emailLinkSent":`If the address can be used, a confirmation link is on its way to it.`,"profile.emailChanged":`Your email address is changed. Sign in with the new address from now on.`,"profile.devices":`Signed-in devices`,"profile.thisDevice":`This device`,"profile.unknownDevice":`Unknown browser`,"profile.deviceOn":`{browser} on {system}`,"profile.lastSeen":`Last used {date}`,"profile.signOutAll":`Sign out everywhere`,"profile.export":`Download my data`,"profile.delete":`Delete account`,"profile.wrongPassword":`The password is wrong, or your sign-in has expired.`,"delete.heading":`Delete your account?`,"delete.body":`Your profile, saves, statistics and sign-ins are removed at once and cannot be restored. Leaderboard scores stay, shown as a deleted pilot.`,"delete.confirm":`I understand this cannot be undone.`,"delete.submit":`Delete my account`,"delete.cancel":`Keep my account`,"delete.done":`Your account is deleted. Thank you for flying with us.`,"auth.signin":`Sign in`,"auth.signout":`Sign out`,"auth.signedInAs":`Signed in as {name} ({tier})`,"auth.tier.tourist":`Tourist`,"auth.tier.pilot":`Enlisted Pilot`,"auth.tier.ace":`Enlisted Ace`,"auth.tier.admin":`Admin`,"auth.tier.moderator":`Moderator`,"auth.email":`Email`,"auth.password":`Password`,"auth.ok":`OK`,"auth.messageHeading":`Account`,"auth.checkEmail":`Check your inbox. If the address can be used, a link is on its way. It works once, for 15 minutes.`,"auth.setupDone":`Your account is ready. Sign in with your email and new password.`,"auth.resetDone":`Your password is changed and every other device is signed out. Sign in with the new password.`,"auth.error.unauthorized":`Wrong email or password.`,"auth.error.conflict":`That nickname is taken. Choose another.`,"auth.error.weakPassword":`This password appears in known data breaches. Choose another.`,"auth.error.passwordLength":`Use a password of 12 to 128 characters.`,"auth.error.nicknameRejected":`That nickname is not allowed. Choose another.`,"auth.error.linkInvalid":`This link has expired or was already used. Ask for a new one.`,"auth.error.noToken":`You have no Nickname Token.`,"auth.error.rateLimited":`Too many attempts. Try again in {seconds} seconds.`,"auth.error.unavailable":`Accounts are not available yet.`,"auth.error.offline":`The server could not be reached. Check your connection.`,"auth.error.other":`Something went wrong. Try again.`,"signup.heading":`Create an account`,"signup.consent":`Send me a one-time sign-in link to finish creating my account.`,"signup.age":`I am 16 or older.`,"signup.legal":`Terms and Privacy Notice`,"signup.submit":`Send link`,"login.heading":`Sign in`,"login.submit":`Sign in`,"login.forgot":`Forgot password?`,"login.link":`Email me a sign-in link`,"login.signup":`Sign up`,"forgot.heading":`Reset your password`,"forgot.body":`Enter your email and we will send a link to set a new password.`,"setup.heading":`Finish your account`,"setup.nickname":`Nickname`,"setup.nicknameHint":`3 to 12 letters, digits, spaces, - or _`,"setup.passwordHint":`At least 12 characters. A phrase of several words is easy to remember.`,"setup.public":`Show my profile to other players`,"setup.submit":`Save and continue`,"reset.heading":`Set a new password`,"reset.submit":`Save password`,"link.spec":`src/docs/game-spec.html`,"hud.comboGoal":`Purple {count} / {goal}`,"mission.heading":`Mission`,"mission.killAll":`Kill 'em all`,"mission.hunt":`Hunt 'em down`,"mission.survive":`Stayin' alive`,"mission.waves":`Keep 'em coming`,"mission.bosses":`Who's the boss`,"mission.killAll.goal":`Destroy {goal} enemies of any kind.`,"mission.hunt.goal":`Target: {target}. Destroy {goal}.`,"mission.survive.goal":`Survive for {goal} seconds.`,"mission.waves.goal":`Beat {goal} waves of {size} enemies.`,"mission.progress":`Progress`,"mission.nextWave":`Next wave`,"mission.waveCleared":`Wave {wave} of {goal} beaten`,"mission.recharge":`Next wave in {seconds} seconds. Collect the supplies.`,"mission.wave":`Wave {wave}`,"enemy.name":`{colour} {family}`,"enemy.colour.teal":`Teal`,"enemy.colour.silver":`Silver`,"enemy.colour.blue":`Blue`,"enemy.colour.pink":`Pink`,"enemy.family.rammer":`Rammer`,"enemy.family.shooter":`Shooter`,"enemy.family.beamShooter":`Beam Shooter`,"enemy.family.destroyer":`Destroyer`,"hud.miniBoss":`Mini-boss`,"hud.miniBossValue":`level {level} ({count} to go)`,"hud.miniBossNow":`this level`,"over.continueNote":`Continue from level {level} with {score} points. Perks and upgrades are kept.`,"over.assistHint":`Tip: Assist mode on the start screen slows the game and gives extra lives (+{lives}).`,"notice.reward.radar":`Passive: warns you before stars and bombs appear.`,"notice.reward.shield":`Press {shield} or the Shield button: absorbs every hit for a while.`,"notice.reward.ionPulse":`Press {ion} or the Ion button: a ring that damages enemies and clears their shots.`,"notice.reward.extendedPower":`Radar, Shield and Ion Pulse are stronger from now on.`,"notice.reward.endless":`Go on into Survival Mode now, or later from the start screen.`,"notice.reward.ammoStorage":`An empty magazine of {bullets} bullets: collect Bullets to fill it.`,"notice.reward.energyStorage":`An energy cell of {energy} for the Nose Beam in Survival Mode.`,"notice.starBlaster":`{bullets} shots. Fire with {key} or the Fire button. Bosses are immune in the campaign; in Survival Mode the gun grows.`,"notice.upgrade.hullPlate":`Hull Plate: hull {value}`,"notice.upgrade.shieldUpgrade":`Shield Upgrade: shield {value}`,"notice.upgrade.ammoStorage":`Ammo Storage: magazine {value}`,"notice.upgrade.batteryBank":`BatteryBank: energy cell {value}`,"notice.component":`{component} {level}/{steps}`,"notice.component.structuralIntegrity":`Hull {value}.`,"notice.component.armourPlating":`Armour {value}.`,"notice.component.shieldGenerators":`Shield generators {value}.`,"notice.component.maneuveringThrusters":`Drift cut by {value} %.`,"notice.component.ammoMagazine":`Magazine {value}.`,"notice.component.energyCell":`Energy cell {value}.`,"notice.refused":`{component} is at its maximum.`,"component.structuralIntegrity":`Structural Integrity`,"component.armourPlating":`Armour Plating`,"component.shieldGenerators":`Shield Generators`,"component.maneuveringThrusters":`Maneuvering Thrusters`,"component.ammoMagazine":`Ammo Magazine`,"component.energyCell":`Energy Cell`,"notice.kept":`Kept for the rest of this Survival run.`,"notice.notKept":`Test run: not kept.`,"hangar.best":`Best`,"hangar.toGo":`{uses} to go`,"bay.heading":`Pimp your Ride`,"bay.previousShip":`Previous ship`,"bay.nextShip":`Next ship`,"bay.previousCard":`Previous card`,"bay.nextCard":`Next card`,"bay.pause":`Pause the ship`,"bay.move":`Move the ship`,"bay.select":`Select this configuration`,"bay.selected":`Selected`,"bay.inUse":`In use`,"bay.parts":`Ship parts`,"bay.colours":`Colours`,"bay.decal":`Decal`,"bay.noDecal":`No decal`,"bay.effects":`Weapon effects`,"bay.part.hull":`Hull`,"bay.part.shield":`Shield`,"bay.part.engines":`Engines`,"bay.part.blasters":`Blasters`,"bay.part.lasers":`Lasers`,"bay.part.ion":`Ion Core`,"bay.part.ionShort":`Ion Core`,"bay.level":`Level`,"bay.now":`Now`,"bay.unlocksAt":`Unlocks at`,"bay.status":`Status`,"bay.santa.name":`Santa’s Sled`,"bay.santa.blaster":`Presents`,"bay.santa.beam":`Red and green`,"bay.santa.ion":`Wreath`,"map.heading":`Campaign map`,"map.levels":`Levels {from}-{to}`,"map.endless":`Levels {from}+`,"map.beaten":`beaten`,"map.reached":`reached`,"map.ahead":`ahead`,"map.best":`Best level reached on this device: {level}`,"console.modes":`Game modes`,"console.player":`Player`,"console.account":`Account`,"console.help":`Help`,"console.tools":`Settings and tools`,"console.sound":`Sound`,"console.guest":`Not signed in`,"console.pilotName":`{rank} {name}`,"console.bestLevel":`Best level: {level}`,"console.muteAll":`Mute all`,"console.best":`Best score: {score}`,"console.offline":`No connection to the server`,"console.offlineNote":`No connection to the server. Signing in, shared scores and saved games do not work now. You can still play the campaign.`,"console.specs":`Game specifications`,"mode.campaign":`Campaign`,"mode.survival":`Survival`,"mode.survivalGuest":`Survival, needs an account`,"mode.survivalOffline":`Survival, no connection to the server`,"mode.homeTeam":`Home Team, coming later`,"mode.team":`Team, coming later`,"mode.lemnet":`LemNet, coming later`,"mode.lemnetHomeTeam":`LemNet Home Team, coming later`,"mode.lemnetTeam":`LemNet Team, coming later`,"choice.confirm":`Continue`,"choice.assist":`Assist mode (slower, 2 extra lives, own boards)`,"choice.cancel":`Cancel`,"choice.understood":`OK`,"start.goOnCampaign":`Continue the campaign from level {level}`,"start.goOnSurvival":`Continue the Survival run from level {level}`,"start.fromAccount":`from your account`,"start.newCampaign":`New campaign`,"start.newSurvival":`New Survival run`,"start.restartCampaign":`Restart the campaign`,"start.restartSurvival":`Restart Survival`,"start.losesCampaign":`Your current campaign ends for good. Saved games, badges, achievements, statistics and scores stay.`,"start.losesSurvival":`Your current run ends for good: ship upgrades, capacities, weapon unlocks, perks and weapon mastery. Saved games, badges, achievements, statistics and scores stay.`,"start.load":`Load a saved game`,"start.loadCost":`uses 1 of {count} Load Tokens`,"start.noLoadToken":`You have no Load Token. They drop in Survival.`,"start.savedGames":`Saved games`,"start.saveOf":`{mode}, level {level}`,"summary.levels":`Levels cleared`,"summary.upgrades":`Upgrades collected`,"summary.mastery":`Mastery gained`,"summary.badges":`Badges earned`,"summary.continues":`Continues used`,"summary.blasterShots":`StarBlaster: {count} shots`,"summary.beamEnergy":`Nose Beam: {count} energy`,"summary.ionPulses":`Ion Pulse: {count} pulses`,"summary.starPowerSeconds":`Star Power: {count} s`},me={en:O,hr:{"app.title":`Star Eater Retro`,"nav.skip":`Preskoči na igru`,"app.tagline":`Skupljaj zvijezde. Izbjegavaj sve ostalo.`,"hud.status":`Stanje`,"hud.powers":`Moći`,"hud.pilot":`Pilot`,"hud.score":`Bodovi`,"hud.level":`Razina`,"hud.lives":`Životi`,"hud.stars":`Zvijezde`,"hud.combo":`Niz`,"page.title":`Star Eater Retro: retro arkadna svemirska igra preživljavanja`,"hud.best":`Najbolji`,"hud.bestBy":`{score}, {name}`,"hud.bestNone":`Još nema rezultata`,"hud.pause":`Pauza`,"hud.mute":`Utišaj`,"hud.unmute":`Uključi zvuk`,"hud.shield":`Štit`,"hud.ionPulse":`Ionski puls`,"hud.starPower":`Zvjezdana moć`,"hud.freeze":`Zamrzavanje`,"hud.radar":`Radar`,"hud.endless":`Preživljavanje`,"hud.boss":`Zdravlje bossa`,"hud.ammo":`Municija`,"hud.shieldPool":`Štit`,"hud.hull":`Trup`,"hud.energy":`Energija`,"hud.noseBeam":`Nosna zraka`,"power.firing":`puca {seconds} s`,"power.overheated":`pregrijano {seconds} s`,"power.locked":`zaključano`,"power.ready":`spremno`,"power.active":`aktivno`,"power.cooldown":`punjenje {seconds} s`,"power.passive":`uključeno`,"intro.heading":`Spreman, pilote?`,"intro.headingNamed":`Spreman, {rank} {name}?`,"intro.body":`Skupi 10 zlatnih zvijezda za prelazak razine. Svaka 15. razina je boss. Pobijedi bossa i otključaj novu moć.`,"intro.name":`Ime pilota`,"intro.nameHint":`1 do 12 slova, brojki, razmaka, - ili _`,"intro.nameAccount":`Tvoj nadimak. Mijenja se u profilu.`,"intro.assist":`Način pomoći (sporija igra, 2 dodatna života, zasebne ljestvice)`,"intro.public":`Imena i rezultati na zajedničkoj ljestvici su javni.`,"optOut.heading":`Preskočiti kampanju?`,"optOut.body":`Preživljavanje možeš igrati odmah, ali bez bonus pogodnosti na početku. Nju dobivaš tek kad završiš kampanju.`,"optOut.kept":`Kampanja ostaje otvorena: možeš je započeti kad god želiš.`,"optOut.cancel":`Natrag`,"optOut.confirm":`Pokreni preživljavanje`,"survivalAccount.heading":`Preživljavanje traži račun`,"survivalAccount.body":`Registriraj se da igraš Preživljavanje, ili se prijavi ako već imaš račun. Napredak s ovog uređaja možeš ponijeti sa sobom.`,"intro.rules":`Kako igrati`,"intro.scores":`Najbolji rezultati`,"intro.settings":`Postavke`,"perk.heading":`Odaberi pogodnost`,"perk.note":`Mini-boss je pao. Odaberi jednu pogodnost za ostatak ove igre.`,"perk.noteStart":`Završena kampanja donosi ti bonus pogodnost. Odaberi jednu za ostatak ove igre.`,"perk.salvager":`Skupljač olupina`,"perk.salvager.effect":`Šansa za olupine +{value}%`,"perk.capacitor":`Pojačivač reaktora`,"perk.capacitor.effect":`Punjenje reaktora +{value}%`,"perk.plating":`Pojačivač štita`,"perk.plating.effect":`Punjenje štita +{value}%`,"perk.magnet":`Magnet`,"perk.magnet.effect":`Polumjer skupljanja +{value}%`,"perk.quartermaster":`Intendant`,"perk.quartermaster.effect":`Potrošni predmeti {steps} stupanj rjeđosti češći`,"announce.perk":`Pogodnost: {perk}`,"hangar.heading":`Hangar`,"hangar.summary":`Osvojeni badgevi: {badges}. Spremnik u igri preživljavanja: {magazine} metaka. Ćelija energije u igri preživljavanja: {energy}.`,"hangar.note":`Oružja rastu s uporabom tijekom igre preživljavanja; nova igra kreće ispočetka, a badgevi ostaju. Kampanja uvijek koristi početne vrijednosti.`,"hangar.owner.starBlaster":`StarBlaster`,"hangar.owner.noseBeam":`Nosna zraka (samo način preživljavanja)`,"hangar.uses.starBlaster":`ispaljeno hitaca: {uses}`,"hangar.uses.noseBeam":`potrošeno energije: {uses}`,"hangar.owner.ionPulse":`Ionski puls (raste u načinu preživljavanja)`,"hangar.owner.starPower":`Zvjezdana moć (raste u načinu preživljavanja)`,"hangar.uses.ionPulse":`ispaljeno pulseva: {uses}`,"hangar.uses.starPower":`aktivno: {uses} s`,"hangar.rank":`Rang`,"hangar.owner.shieldCapacitor":`Kondenzator integriteta štita (samo način preživljavanja)`,"hangar.owner.shieldRegulator":`Regulator štita (samo način preživljavanja)`,"hangar.owner.rearJets":`Stražnji mlaznici (samo način preživljavanja)`,"hangar.uses.shieldCapacitor":`aktivan štit: {uses} s`,"hangar.uses.shieldRegulator":`obnovljeno HP štita: {uses}`,"hangar.uses.rearJets":`potisak: {uses} s`,"hangar.stat.reachSpeed":`Brzina dosega zrake`,"hangar.stat.expandTime":`Vrijeme širenja prstena`,"hangar.stat.push":`Odguravanje neprijatelja`,"hangar.stat.capacity":`HP štita`,"hangar.stat.regen":`Obnova štita`,"hangar.stat.speed":`Brzina`,"hangar.milestone.innerWingBlasters":`Unutarnji krilni blasteri`,"hangar.milestone.thirdNoseBlaster":`Treći nosni blaster`,"hangar.milestone.dualLaser":`Dvostruki laser s krilnim zrakama`,"hangar.milestone.rearSweep":`Zamah unatrag pri gašenju`,"hangar.milestone.pulseReach":`Širi doseg pulsa`,"hangar.milestone.secondaryPulse":`Sekundarni puls`,"hangar.milestone.at":`{track}, rang {rank}`,"summary.shieldSeconds":`Štit: aktivan {count} s`,"summary.shieldRegenerated":`Štit: obnovljeno HP {count}`,"summary.thrustSeconds":`Stražnji mlaznici: potisak {count} s`,"reward.noseBeam":`Nosna zraka`,"notice.noseBeam":`Drži {key} za paljbu. Zraka troši energiju iz ćelije i raste s uporabom.`,"hangar.campaign":`Kampanja`,"hangar.endless":`Preživljavanje sada`,"hangar.progress":`Napredak`,"hangar.badge":`Badge`,"hangar.earned":`osvojen`,"hangar.locked":`zaključan`,"hangar.stat.range":`Domet`,"hangar.stat.fireInterval":`Vrijeme između hitaca`,"hangar.stat.bulletSpeed":`Brzina metka`,"hangar.stat.damage":`Šteta`,"hangar.stat.width":`Širina zrake`,"hangar.stat.energyUse":`Potrošnja energije`,"hangar.stat.overheatChance":`Šansa pregrijavanja`,"hangar.stat.duration":`Trajanje zamaha`,"hangar.stat.cooldown":`Hlađenje`,"hangar.stat.damagePerSecond":`Šteta u sekundi`,"hangar.stat.radius":`Polumjer pulsa`,"hangar.stat.auraRadius":`Polumjer aure`,"intro.hangar":`Hangar`,"announce.badge":`Osvojen badge: {badge}`,"rules.blaster":`Od razine 61 možeš pronaći StarBlaster. Drži razmaknicu za pucanje; metaka je ograničeno.`,"rules.beam":`U načinu preživljavanja drži F za pucanje nosnom zrakom. Troši energiju, hladi se nakon svakog zamaha i može se pregrijati.`,"intro.manual":`Cijeli priručnik`,"holo.back":`Natrag`,"holo.previous":`Prethodna stranica`,"holo.next":`Sljedeća stranica`,"holo.page":`{page} / {count}`,"holo.entries":`{from} do {to} od {count}`,"santa.tab.today":`Danas`,"pause.thisRun":`Ova igra`,"pause.time":`Vrijeme`,"pause.practice":`Igra za vježbu: ne može se spremiti i ne ulazi u najbolje rezultate.`,"slots.tokensLeft":`Preostalo žetona za spremanje: {count}`,"over.back":`Natrag u kokpit`,"over.enemies":`Neprijatelji`,"over.bosses":`Bossovi`,"over.place":`Mjesto na ljestvici`,"perk.picked":`Odabrano {count} od {max}`,"profile.tab.badges":`Značke`,"locker.tab":`Pilotski sanduk`,"locker.count":`{count} od {max}`,"locker.use":`Iskoristi`,"staff.tab.scores":`Bodovi`,"staff.tab.invite":`Pozivnica`,"staff.tab.tools":`Alati za test`,"staff.tab.security":`Sigurnost`,"staff.pickFirst":`Prvo otvori igrača. Ovdje se pojavljuju njegovi zadnji rezultati.`,"rules.tab.basics":`Osnove`,"rules.tab.tokens":`Žetoni`,"rules.tab.powers":`Moći`,"rules.tab.credits":`Autori`,"settings.tab.game":`Igra`,"item.goldStar":`Zlatna zvijezda`,"item.goldStar.text":`Skupi ih 10 za prelazak razine`,"item.greenStar":`Zelena zvijezda`,"item.greenStar.text":`Zamrzava sve neprijatelje`,"item.blueStar":`Plava zvijezda`,"item.blueStar.text":`Uništavaj neprijatelje dodirom`,"item.purpleStar":`Ljubičasta zvijezda`,"item.purpleStar.text":`Šalje udarni val`,"item.redRocket":`Crvena raketa`,"item.redRocket.text":`Jedan život više`,"item.azureBomb":`Azurna bomba`,"item.azureBomb.text":`Oštećuje bossa`,"item.saveToken":`Žeton za spremanje`,"item.saveToken.text":`Sprema tvoju partiju preživljavanja. Nalaziš ga u preživljavanju.`,"item.loadToken":`Žeton za učitavanje`,"item.loadToken.text":`Učitava spremljenu partiju. Nalaziš ga u preživljavanju.`,"item.nickToken":`Žeton za nadimak`,"item.nickToken.text":`Mijenja tvoj nadimak. Novi stiže svakih 30 dana.`,"item.pilotToken":`Žeton za pilota`,"item.pilotToken.text":`Izvlači novog pilota. Vrlo rijedak, u svim načinima.`,"pause.heading":`Pauza`,"pause.resume":`Nastavi`,"pause.quit":`Izlaz na naslovnu`,"over.heading":`Kraj igre`,"over.continue":`Nastavi od razine {level}`,"over.finish":`Završi igru`,"over.again":`Igraj ponovno`,"over.localRank":`Poredak na uređaju: {rank}`,"over.pending":`Spremljeno, poslat će se kad budeš na mreži.`,"over.offline":`Igra bez mreže: spremljeno samo na ovom uređaju.`,"over.rejected":`Ljestvica nije prihvatila ovu igru.`,"over.practice":`Probna igra (neuništiv): rezultat se ne bilježi.`,"over.submitting":`Slanje rezultata...`,"end.heading":`Kraj`,"end.body":`Kozmički užas je poražen. Svaka nova igra preživljavanja od sada počinje s bonus pogodnošću.`,"end.restart":`Ponovno pokreni kampanju`,"end.omen":`Daleko iza posljednje zvijezde nešto otvara oko.`,"over.epitaph":`StarEateri su pali. Njihova svjetlost još luta među zvijezdama.`,"scene.warning":`Upozorenje`,"scene.approach":`Približava se`,"scene.destroyed":`Uništen`,"scene.lastStand":`Posljednji otpor`,"opening.label":`Uvodni film`,"opening.sound":`Uključi zvuk`,"scene.skip":`Preskoči`,"end.endless":`Nastavi u način preživ­ljavanja`,"scores.heading":`Najbolji rezultati`,"scores.campaign":`Kampanja`,"scores.endless":`Preživljavanje`,"scores.weekly":`Tjedno`,"scores.assist":`Pomoć`,"scores.device":`Ovaj uređaj`,"scores.rank":`Mjesto`,"scores.name":`Ime`,"scores.score":`Bodovi`,"scores.level":`Razina`,"scores.loading":`Učitavanje rezultata...`,"scores.offline":`Zajednička ljestvica nije dostupna.`,"scores.empty":`Još nema rezultata.`,"scores.assistMark":`pomoć`,"scores.continues":`nastavci: {count}`,"rules.heading":`Kako igrati`,"rules.move":`Kreći se tipkama W A S D ili strelicama.`,"rules.touch":`Na dodirnom zaslonu lijevim palcem upravljaš palicom, a okruglim gumbima desno pucaš i koristiš moći.`,"rules.goal":`Skupi 10 zlatnih zvijezda za prelazak razine. Izbjegavaj neprijatelje, hice, zrake i opasnosti.`,"rules.bosses":`Na razinama s bossom skupljaj azurne bombe. Užarena jezgra udvostručuje štetu.`,"rules.powers":`Štit (Q) i ionski puls (E) otključavaju se pobjedom nad bossovima.`,"rules.credits":`Ikone: Font Awesome Free (CC BY 4.0), Material Design Icons (Apache 2.0), Ant Design Icons, Phosphor, Fluent UI System Icons (MIT), Game Icons, autori Lorc, Delapouite i Sbed (CC BY 3.0), Emoji One (CC BY 4.0). Fontovi: Press Start 2P i Exo 2 (SIL OFL 1.1).`,"settings.heading":`Postavke`,"settings.language":`Jezik`,"settings.music":`Glazba`,"settings.sfx":`Efekti`,"settings.muted":`Utišaj sav zvuk`,"settings.musicMuted":`Utišaj glazbu`,"settings.holdToggle":`Pritisni za pucanje, pritisni ponovno za kraj`,"settings.landscapeLock":`Drži igru u vodoravnom položaju`,"settings.landscapeHint":`U uspravnom položaju igra nije ugodna. Savjetujemo da ovo ostane uključeno.`,"turn.title":`Okreni uređaj vodoravno`,"turn.text":`Star Eater Retro je napravljen za širok zaslon.`,"turn.play":`Igraj vodoravno`,"turn.stay":`Ostani uspravno`,"turn.warning":`U uspravnom položaju igra nije ugodna. Ne savjetujemo to.`,"turn.muted":`Neka igra ostane bez zvuka`,"device.title":`Nije isprobano na tvom uređaju`,"device.text":`Star Eater Retro nije isprobana na iPhoneu, iPadu ni u Safariju. Slike, zvuk ili kontrole možda neće raditi kako treba.`,"device.ask":`Želiš li ipak nastaviti?`,"device.go":`Nastavi`,"device.manual":`Ne sada, otvori priručnik`,"settings.touch":`Dodir`,"settings.touchSize":`Veličina kontrola`,"settings.touchOpacity":`Vidljivost kontrola`,"settings.leftHanded":`Za ljevake (gumbi lijevo)`,"settings.vibration":`Vibracija`,"settings.reducedMotion":`Smanji kretanje`,"settings.cutScenes":`Filmske scene`,"settings.disableInversion":`Isključi obrtanje kontrola`,"settings.readableFont":`Čitljiviji font za duge tekstove`,"settings.singleKey":`Prečaci jednom tipkom`,"settings.style":`Stil`,"settings.style.retro":`Retro 8-bit`,"settings.style.modern":`Moderni 2D`,"settings.style.futuristic":`Futuristički 3D`,"settings.style.lockedFuturistic":`Otključava se kao as: završi kampanju dok si prijavljen`,"settings.keys":`Tipke`,"settings.rebindSlot":`{key}: promijeni tipku kompleta {set} za radnju {action}`,"settings.unbound":`Nema`,"settings.keysAction":`Radnja`,"settings.keysSet1":`Komplet 1`,"settings.keysSet2":`Komplet 2`,"settings.pressKey":`Pritisni tipku`,"settings.reset":`Vrati tipke`,"settings.close":`Zatvori`,"action.up":`Glavni potisnik`,"action.down":`Kočni potisnici`,"action.left":`Skreni lijevo`,"action.right":`Skreni desno`,"action.shield":`Štit`,"action.ion":`Ionski puls`,"action.pause":`Pauza`,"action.mute":`Utišaj`,"action.warp":`Warp (admin)`,"action.fire":`Pucaj StarBlasterom`,"action.beam":`Pucaj nosnom zrakom`,"touch.shield":`Uključi štit`,"touch.ion":`Ispali ionski puls`,"touch.stick":`Palica za kretanje`,"touch.fire":`Pucaj StarBlasterom`,"touch.beam":`Pucaj nosnom zrakom`,"arena.label":`Arena igre`,"announce.level":`Razina {level}`,"announce.boss":`Boss: {boss}`,"announce.phase":`Faza bossa {phase}`,"announce.lifeLost":`Izgubljen život, preostalo {lives}`,"announce.lifeGained":`Dodatni život, ukupno {lives}`,"announce.shieldDown":`Štit je pao, trup {hull}`,"announce.hullDestroyed":`Trup uništen`,"announce.overheated":`Nosna zraka pregrijana`,"announce.unlocked":`Otključano: {power}`,"announce.cleared":`Razina prijeđena`,"announce.gameOver":`Kraj igre`,"announce.victory":`Pobjeda`,"announce.warp":`Kontrole se obrću za {seconds} s`,"announce.checkpoint":`Kontrolna točka: razina {level}`,"boss.meteorCommander":`Zapovjednik meteora`,"boss.skullReaper":`Kosac lubanja`,"boss.theMachine":`Stroj`,"boss.biohazardTitan":`Biohazard titan`,"boss.cosmicHorror":`Kozmički užas`,"reward.radar":`Radar`,"reward.shield":`Štit`,"reward.ionPulse":`Ionski puls`,"reward.extendedPower":`Pojačana moć`,"reward.endless":`Način preživljavanja`,"reward.ammoStorage":`Spremnik municije`,"reward.energyStorage":`Spremnik energije`,"reward.starBlaster":`StarBlaster`,"error.config":`Podaci igre se nisu učitali. Osvježi stranicu.`,"error.crash":`Igra je stala zbog interne pogreške. Osvježi stranicu.`,"link.manual":`manual-hr.html`,"link.legal":`legal-hr.html`,"saves.resumeFailed":`To spremanje nije moguće učitati. Pokušaj ponovno ili započni novu igru.`,"slots.saveButton":`Spremi igru`,"slots.saveHeading":`Spremi igru`,"slots.noToken":`Nemaš više žetona te vrste. Žetoni padaju u načinu preživljavanja.`,"slots.conflict":`To se mjesto promijenilo na drugom uređaju. Pogledaj ga ponovno prije odabira.`,"slots.failed":`Spremanje nije uspjelo. Žeton nije potrošen; pokušaj ponovno.`,"slots.saved":`Spremljeno na mjesto {slot}.`,"slots.overwriteHeading":`Svih 5 mjesta je zauzeto`,"slots.overwriteBody":`Odaberi spremljenu igru koju ćeš prepisati. Troši se 1 od {count} žetona za spremanje (najviše {max}).`,"slots.overwriteYes":`Prepiši`,"santa.heading":`Santa Adventure`,"santa.body":`Djed Božićnjak treba pilota. Vozi njegov brod kroz preživljavanje, municije nikad ne ponestaje, i skupi svaki poklon koji nađeš. Imaš tri života na dan, a izgubljeni život vraća te na početak razine.`,"santa.loading":`Pitamo Sjeverni pol...`,"santa.offline":`Poslužitelj nije dostupan. Pokušaj ponovno kasnije.`,"santa.ready":`Tvoje saonice su spremne.`,"santa.goOn":`Tvoja igra čeka tamo gdje si stao.`,"santa.noLives":`Danas više nemaš života. Novi stižu u {time}.`,"santa.notStarted":`Igra se nije mogla pokrenuti.`,"santa.elsewhere":`Igra je otvorena na drugom mjestu, pa je ovdje zaustavljena.`,"santa.stopped":`Poslužitelj više ne prima ovu igru.`,"santa.lives":`Životi danas`,"santa.skill":`Vještine broda danas`,"santa.skillValue":`razina {level} od 10`,"santa.presents":`Pokloni`,"santa.newLives":`Životi se vraćaju na tri`,"santa.ends":`Zadnji dan`,"santa.board":`Najviše poklona`,"santa.later":`Ne sada`,"santa.playModern":`Igraj u stilu Modern`,"santa.playFuturistic":`Igraj u stilu Futuristic`,"santa.lifeLost":`Razina počinje ispočetka s cijelim brodom.`,"santa.presentFound":`Poklon skupljen, ukupno {count}`,"santa.nickToken":`Skupljen žeton za nadimak.`,"santa.nickTokenText":`Tvoj pilotski sanduk ga čuva: plaća jednu promjenu nadimka.`,"santa.overNote":`Danas više nemaš života. Nakon ponoći po hrvatskom vremenu nastavljaš od razine {level} s tri nova.`,"santa.overKept":`Tvoji pokloni i mjesto su spremljeni.`,"santa.overWaiting":`Poslužitelj nije dostupan. Ono što je skupljeno od zadnje veze možda nedostaje.`,"announce.saveToken":`Skupljen žeton za spremanje.`,"announce.loadToken":`Skupljen žeton za učitavanje.`,"announce.pilotToken":`Skupljen žeton za pilota.`,"notice.pilotToken":`Tvoj pilotski sanduk ga čuva: plaća jednog novog pilota.`,"stats.earned":`Postignuće osvojeno: {name}.`,"stats.heading":`Statistike`,"stats.loading":`Učitavanje statistika...`,"stats.failed":`Statistike nije moguće učitati.`,"stats.streak":`Dnevni niz: {current} dana (najbolji {best})`,"stats.kills":`Uništeni neprijatelji`,"stats.time":`Vrijeme igre`,"stats.longest":`Najduži posjet`,"stats.accuracy":`Preciznost StarBlastera`,"stats.accuracyValue":`{percent}% od {shots} hitaca`,"stats.bosses":`Pobijeđeni bossovi`,"stats.deaths":`Izgubljeni životi`,"stats.sectors":`Očišćeni sektori u Preživljavanju`,"stats.duration":`{hours} h {minutes} min`,"stats.minutes":`{minutes} min`,"stats.none":`još nema`,"stats.badgesNote":`Osvojeno {earned} od {total}. Pritisni osvojenu značku za prikaz na profilu, najviše 3.`,"stats.hiddenBadge":`Skriveno postignuće`,"stats.showcaseSaved":`Značke na profilu spremljene.`,"stats.showcaseFailed":`Značke na profilu nije moguće spremiti.`,"stats.showcaseTooMany":`Možeš prikazati najviše 3 značke.`,"achievement.firstBlood":`Prva krv`,"achievement.firstBlood.desc":`Uništi prvog neprijatelja.`,"achievement.bossMeteorCommander":`Rušitelj bossova: Meteor Commander`,"achievement.bossMeteorCommander.desc":`Pobijedi Meteor Commandera.`,"achievement.bossSkullReaper":`Rušitelj bossova: Skull Reaper`,"achievement.bossSkullReaper.desc":`Pobijedi Skull Reapera.`,"achievement.bossTheMachine":`Rušitelj bossova: The Machine`,"achievement.bossTheMachine.desc":`Pobijedi The Machine.`,"achievement.bossBiohazardTitan":`Rušitelj bossova: Biohazard Titan`,"achievement.bossBiohazardTitan.desc":`Pobijedi Biohazard Titana.`,"achievement.bossCosmicHorror":`Rušitelj bossova: Cosmic Horror`,"achievement.bossCosmicHorror.desc":`Pobijedi Cosmic Horror.`,"achievement.starHero":`StarHero`,"achievement.starHero.desc":`Pobijedi u kampanji.`,"achievement.sharpshooter":`Snajperist`,"achievement.sharpshooter.desc":`Pogodi s 90% hitaca StarBlastera u najmanje 500 hitaca.`,"achievement.beamMaster":`Majstor zrake`,"achievement.beamMaster.desc":`Potroši 75000 energije kroz Nose Beam.`,"achievement.marathon":`Maraton`,"achievement.marathon.desc":`Igraj 2 sata u jednom posjetu.`,"achievement.regular":`Stalni gost`,"achievement.regular.desc":`Igraj 7 dana zaredom.`,"achievement.veteran":`Veteran`,"achievement.veteran.desc":`Igraj 30 dana zaredom.`,"achievement.untouchable":`Nedodirljivi`,"achievement.untouchable.desc":`Očisti sektor u Preživljavanju bez primljene štete.`,"achievement.hoarder":`Skupljač`,"achievement.hoarder.desc":`Imaj 5 žetona za spremanje i 5 žetona za učitavanje odjednom.`,"ship.design":`Dizajn broda`,"ship.design.starfighter":`Zvjezdani lovac`,"ship.design.battlestar":`Borbena zvijezda`,"ship.design.scout":`Izviđač`,"ship.design.interceptor":`Presretač`,"ship.design.comet":`Comet`,"ship.design.hunter":`Hunter`,"ship.design.shadow":`Shadow`,"ship.design.striker":`Striker`,"ship.design.thunder":`Thunder`,"ship.base":`Boja trupa`,"ship.noDecal":`Bez dekala`,"ship.signIn":`Prijavi se za odabir izgleda broda i njegovih oružja.`,"ship.save":`Spremi brod`,"ship.saved":`Brod je spremljen.`,"ship.weapon.blaster":`StarBlaster`,"ship.weapon.beam":`Nosna zraka i krilne zrake`,"ship.weapon.ion":`Ionski puls`,"ship.effect.bullet":`Metak`,"ship.effect.flaming":`Plamen`,"ship.effect.alien":`Izvanzemaljski`,"ship.effect.plasma":`Plazma`,"ship.effect.void":`Praznina`,"ship.effect.ion":`Ionski`,"ship.effect.electric":`Munja`,"ship.effect.fire":`Vatra`,"ship.effect.ice":`Led`,"ship.nearEnemy":`Blizu boje neprijateljske paljbe: {weapons}. Tvoje hice moglo bi biti teško razlikovati.`,"ship.santaNote":`Brod Djeda Božićnjaka ima vlastita oružja. Ne mogu se mijenjati.`,"hangar.progress.heading":`Usavršavanje oružja`,"ship.outline":`Tamni trup dobiva svijetli obrub kako bi brod ostao vidljiv.`,"import.heading":`Napredak na ovom uređaju`,"import.body":`Ovaj uređaj ima napredak u hangaru. Dodati ga tvom računu? Ako ne, ovaj uređaj zadržava vlastiti napredak i ne sinkronizira se s tvojim računom.`,"import.yes":`Dodaj mom računu`,"import.no":`Zadrži na ovom uređaju`,"staff.open":`Alati osoblja`,"staff.heading":`Alati osoblja`,"mfa.heading":`Drugi faktor`,"mfa.enrolBody":`Alati osoblja traže aplikaciju za autentifikaciju. Potvrdi lozinku i dobit ćeš ključ za postavljanje.`,"mfa.start":`Dohvati ključ`,"mfa.keyBody":`Dodaj ovaj ključ u aplikaciju za autentifikaciju, a zatim upiši 6-znamenkasti kod koji prikazuje.`,"mfa.openApp":`Otvori u aplikaciji za autentifikaciju`,"mfa.code":`6-znamenkasti kod`,"mfa.confirm":`Potvrdi`,"mfa.recoveryBody":`Spremi ove kodove za oporavak na sigurno mjesto. Svaki radi jednom ako izgubiš aplikaciju. Prikazuju se samo sada.`,"mfa.codeOrRecovery":`6-znamenkasti kod ili kod za oporavak`,"mfa.unlock":`Otključaj alate osoblja`,"mfa.wrong":`Kod nije točan ili je već iskorišten.`,"staff.sandbox":`Radionica`,"staff.player":`Igrač`,"staff.users":`Igrači`,"staff.query":`Nadimak počinje s (administratori: ili točan email)`,"staff.search":`Traži`,"staff.noResults":`Nema pronađenih igrača.`,"staff.noNickname":`Još bez nadimka`,"staff.status.pending":`na čekanju`,"staff.status.active":`aktivan`,"staff.status.banned":`zabranjen`,"staff.status.deleted":`obrisan`,"staff.joined":`Član od {date}`,"staff.bannedForever":`Trajna zabrana: {reason}`,"staff.bannedUntil":`Zabrana do {date}: {reason}`,"staff.banReason":`Razlog zabrane (vidi ga igrač)`,"staff.banDays":`Dana (prazno za trajnu zabranu)`,"staff.ban":`Zabrani`,"staff.unban":`Ukini zabranu`,"staff.rank":`Čin`,"staff.rankAutomatic":`Automatski (zaslužen)`,"staff.rankHint":`Čin postavljen ovdje otključava ono što bi igrač s njim zaslužio. Napredak mu ostaje.`,"staff.setRank":`Postavi čin`,"staff.rankSet":`Čin je postavljen. Igrač ga vidi kad sljedeći put otvori igru.`,"staff.gift":`Daruj žeton`,"staff.giftOne":`Daruj`,"staff.giftHint":`Jedan po jedan, najviše koliko igrač može imati. Žetoni za spremanje i učitavanje vrijede od čina As.`,"staff.gifted":`Darovano: {token}.`,"staff.giftFull":`Ništa nije darovano. Igrač već ima najviše takvih žetona.`,"rank.pilot":`Pilot`,"rank.ace":`As`,"rank.elite":`Elitni as`,"rank.veteran":`Veteran`,"rank.rookie":`Novak`,"staff.role":`Uloga`,"staff.rolePlayer":`Igrač`,"staff.setRole":`Promijeni ulogu`,"staff.sendReset":`Link za novu lozinku`,"staff.resetSent":`Poveznica za novu lozinku poslana je igraču.`,"staff.resetMfa":`Poništi drugi faktor`,"staff.mfaReset":`Drugi faktor je uklonjen; postavlja se ponovno pri sljedećem posjetu.`,"staff.deleteConfirm":`Obriši ovaj račun; ne može se poništiti.`,"staff.delete":`Obriši račun`,"staff.deleted":`Račun je obrisan.`,"staff.hide":`Sakrij`,"staff.show":`Prikaži`,"staff.hidden":`skriven`,"staff.hiddenByBan":`skriven zbog zabrane`,"staff.level":`razina {level}`,"staff.mode.campaign":`kampanja`,"staff.mode.endless":`Preživljavanje`,"staff.invite":`Pozovi igrača`,"staff.sendInvite":`Pošalji pozivnicu`,"staff.invited":`Pozivnica je poslana.`,"staff.audit":`Zapis radnji`,"staff.auditLoad":`Prikaži zadnje radnje`,"staff.auditOn":`nad {target}`,"staff.system":`sustav`,"staff.conflict":`Ova radnja ne odgovara trenutnom stanju računa.`,"auth.error.banned":`Ovaj račun je zabranjen do {date}. Razlog: {reason}`,"auth.error.bannedForever":`Ovaj račun je zabranjen. Razlog: {reason}`,"auth.error.mfaRequired":`Najprije potvrdi drugi faktor.`,"setup.consent":`Prihvaćam Uvjete i Obavijest o privatnosti.`,"admin.legend":`Administratorska probna igra (nikad se ne rangira ni sprema)`,"admin.indestructible":`Neuništiv: trajni štit`,"admin.warp":`Warp: u igri pritisni tipku za warp i upiši razinu za skok`,"admin.killerRam":`Ubojiti ovan: zabijanje u neprijatelja ili bossa uništava ga`,"admin.nextRun":`Promjene vrijede od sljedeće igre.`,"warp.heading":`Warp`,"warp.level":`Razina na koju skačeš`,"warp.go":`Warp`,"warp.refused":`Nema warpa na razinu {level}`,"admin.jumped":`Skok na razinu {level}`,"auth.profile":`Profil`,"profile.reroll":`Novi avatar`,"pilot.new":`Novi pilot (troši tvoj žeton)`,"pilot.enlarge":`Povećaj sliku`,"pilot.shrink":`Vrati sliku na malu`,"pilot.picture":`Portret tvojeg pilota`,"pilot.painting":`Slikamo tvojeg pilota. To traje nekoliko sekundi.`,"pilot.noneLeft":`Današnji novi pilot već je izvučen. Sljedeći može doći sutra.`,"pilot.noToken":`Nemaš žeton za pilota. Vrlo je rijedak, a nalaziš ga u svim načinima.`,"pilot.closed":`Trenutačno nema novih portreta. Pokušaj ponovno sutra.`,"pilot.busy":`Portret se već slika. Pokušaj ponovno za minutu.`,"pilot.failed":`Portret nije uspio. Žeton ti nije potrošen.`,"profile.avatar":`Avatar`,"profile.country":`Država`,"profile.noCountry":`Ne prikazuj`,"profile.save":`Spremi profil`,"profile.saved":`Profil je spremljen.`,"profile.meta":`{tier}, igra od {date}`,"profile.nicknameRule":`3 do 12 znakova. Promjena troši tvoj žeton za nadimak.`,"profile.nicknameWait":`Nemaš žeton za nadimak. Sljedeći dolazi {date}`,"profile.passwordHeading":`Promjena lozinke`,"profile.currentPassword":`Trenutna lozinka`,"profile.newPassword":`Nova lozinka`,"profile.passwordChanged":`Lozinka je promijenjena. Ostali uređaji su odjavljeni.`,"profile.emailHeading":`Promjena emaila`,"profile.newEmail":`Novi email`,"profile.emailLinkSent":`Ako se adresa može koristiti, na nju je poslana poveznica za potvrdu.`,"profile.emailChanged":`Email adresa je promijenjena. Od sada se prijavljuj novom adresom.`,"profile.devices":`Prijavljeni uređaji`,"profile.thisDevice":`Ovaj uređaj`,"profile.unknownDevice":`Nepoznat preglednik`,"profile.deviceOn":`{browser}, {system}`,"profile.lastSeen":`Zadnje korištenje {date}`,"profile.signOutAll":`Odjavi sve uređaje`,"profile.export":`Preuzmi moje podatke`,"profile.delete":`Obriši račun`,"profile.wrongPassword":`Lozinka nije točna ili je prijava istekla.`,"delete.heading":`Obrisati račun?`,"delete.body":`Profil, spremanja, statistika i prijave odmah se uklanjaju i ne mogu se vratiti. Rezultati na ljestvici ostaju, prikazani kao obrisani pilot.`,"delete.confirm":`Razumijem da se ovo ne može poništiti.`,"delete.submit":`Obriši moj račun`,"delete.cancel":`Zadrži račun`,"delete.done":`Račun je obrisan. Hvala što si letio ili letjela s nama.`,"auth.signin":`Prijava`,"auth.signout":`Odjava`,"auth.signedInAs":`Prijavljeni račun: {name} ({tier})`,"auth.tier.tourist":`Turist`,"auth.tier.pilot":`Unovačeni pilot`,"auth.tier.ace":`Unovačeni as`,"auth.tier.admin":`Administrator`,"auth.tier.moderator":`Moderator`,"auth.email":`Email`,"auth.password":`Lozinka`,"auth.ok":`U redu`,"auth.messageHeading":`Račun`,"auth.checkEmail":`Provjeri pretinac. Ako se adresa može koristiti, poveznica je na putu. Radi jednom, 15 minuta.`,"auth.setupDone":`Račun je spreman. Prijavi se svojim emailom i novom lozinkom.`,"auth.resetDone":`Lozinka je promijenjena i svi drugi uređaji su odjavljeni. Prijavi se novom lozinkom.`,"auth.error.unauthorized":`Pogrešan email ili lozinka.`,"auth.error.conflict":`Taj nadimak je zauzet. Odaberi drugi.`,"auth.error.weakPassword":`Ova lozinka se pojavljuje u poznatim curenjima podataka. Odaberi drugu.`,"auth.error.passwordLength":`Lozinka mora imati od 12 do 128 znakova.`,"auth.error.nicknameRejected":`Taj nadimak nije dopušten. Odaberi drugi.`,"auth.error.linkInvalid":`Ova poveznica je istekla ili je već iskorištena. Zatraži novu.`,"auth.error.noToken":`Nemaš žeton za nadimak.`,"auth.error.rateLimited":`Previše pokušaja. Pokušaj ponovno za {seconds} sekundi.`,"auth.error.unavailable":`Računi još nisu dostupni.`,"auth.error.offline":`Poslužitelj nije dostupan. Provjeri vezu.`,"auth.error.other":`Nešto nije u redu. Pokušaj ponovno.`,"signup.heading":`Izradi račun`,"signup.consent":`Pošalji mi jednokratnu poveznicu za dovršetak izrade računa.`,"signup.age":`Imam 16 ili više godina.`,"signup.legal":`Uvjeti i obavijest o privatnosti`,"signup.submit":`Pošalji poveznicu`,"login.heading":`Prijava`,"login.submit":`Prijavi se`,"login.forgot":`Zaboravljena lozinka?`,"login.link":`Pošalji mi poveznicu za prijavu`,"login.signup":`Registracija`,"forgot.heading":`Nova lozinka`,"forgot.body":`Upiši email i poslat ćemo poveznicu za postavljanje nove lozinke.`,"setup.heading":`Dovrši račun`,"setup.nickname":`Nadimak`,"setup.nicknameHint":`3 do 12 slova, znamenki, razmaka, - ili _`,"setup.passwordHint":`Najmanje 12 znakova. Rečenicu od nekoliko riječi lako je zapamtiti.`,"setup.public":`Prikaži moj profil drugim igračima`,"setup.submit":`Spremi i nastavi`,"reset.heading":`Postavi novu lozinku`,"reset.submit":`Spremi lozinku`,"link.spec":`src/docs/game-spec-hr.html`,"hud.comboGoal":`Ljubičasta {count} / {goal}`,"mission.heading":`Misija`,"mission.killAll":`Pobij ih sve`,"mission.hunt":`Ulovi ih`,"mission.survive":`Ostani živ`,"mission.waves":`Samo neka dolaze`,"mission.bosses":`Tko je ovdje boss`,"mission.killAll.goal":`Uništi neprijatelje bilo koje vrste: {goal}.`,"mission.hunt.goal":`Meta: {target}. Uništi ih {goal}.`,"mission.survive.goal":`Preživi {goal} sekundi.`,"mission.waves.goal":`Pobijedi valove: {goal}. Neprijatelja u valu: {size}.`,"mission.progress":`Napredak`,"mission.nextWave":`Sljedeći val`,"mission.waveCleared":`Val {wave} od {goal} pobijeđen`,"mission.recharge":`Sljedeći val za {seconds} s. Pokupi zalihe.`,"mission.wave":`Val {wave}`,"enemy.name":`{colour} {family}`,"enemy.colour.teal":`Tirkizni`,"enemy.colour.silver":`Srebrni`,"enemy.colour.blue":`Plavi`,"enemy.colour.pink":`Ružičasti`,"enemy.family.rammer":`nabijač`,"enemy.family.shooter":`strijelac`,"enemy.family.beamShooter":`laserski strijelac`,"enemy.family.destroyer":`razarač`,"hud.miniBoss":`Mini-boss`,"hud.miniBossValue":`razina {level} (još {count})`,"hud.miniBossNow":`ova razina`,"over.continueNote":`Nastavi od razine {level} s {score} bodova. Pogodnosti i nadogradnje ostaju.`,"over.assistHint":`Savjet: način pomoći na početnom zaslonu usporava igru i daje dodatne živote (+{lives}).`,"notice.reward.radar":`Pasivno: upozorava prije nego što se pojave zvijezde i bombe.`,"notice.reward.shield":`Pritisni {shield} ili gumb štita: neko vrijeme upija svaki udarac.`,"notice.reward.ionPulse":`Pritisni {ion} ili gumb ionskog pulsa: prsten koji oštećuje neprijatelje i briše njihove hice.`,"notice.reward.extendedPower":`Radar, štit i ionski puls od sada su jači.`,"notice.reward.endless":`Nastavi u način preživljavanja sada ili kasnije s početnog zaslona.`,"notice.reward.ammoStorage":`Prazan spremnik za {bullets} metaka: skupljaj metke da ga napuniš.`,"notice.reward.energyStorage":`Ćelija od {energy} energije za nosnu zraku u načinu preživljavanja.`,"notice.starBlaster":`Hitaca: {bullets}. Pucaj tipkom {key} ili gumbom za pucanje. Bossovi su u kampanji otporni; u načinu preživljavanja puška raste.`,"notice.upgrade.hullPlate":`Oplata trupa: trup {value}`,"notice.upgrade.shieldUpgrade":`Nadogradnja štita: štit {value}`,"notice.upgrade.ammoStorage":`Spremnik municije: spremnik {value}`,"notice.upgrade.batteryBank":`Banka baterija: ćelija {value}`,"notice.component":`{component} {level}/{steps}`,"notice.component.structuralIntegrity":`Trup {value}.`,"notice.component.armourPlating":`Oklop {value}.`,"notice.component.shieldGenerators":`Generatori štita {value}.`,"notice.component.maneuveringThrusters":`Zanošenje manje za {value} %.`,"notice.component.ammoMagazine":`Spremnik {value}.`,"notice.component.energyCell":`Energetska ćelija {value}.`,"notice.refused":`{component} je na najvećoj razini.`,"component.structuralIntegrity":`Strukturni integritet`,"component.armourPlating":`Oklopne ploče`,"component.shieldGenerators":`Generatori štita`,"component.maneuveringThrusters":`Manevarski potisnici`,"component.ammoMagazine":`Spremnik municije`,"component.energyCell":`Energetska ćelija`,"notice.kept":`Ostaje do kraja ove igre preživljavanja.`,"notice.notKept":`Probna igra: ne ostaje.`,"hangar.best":`Najbolje`,"hangar.toGo":`još {uses}`,"bay.heading":`Sredi svoj brod`,"bay.previousShip":`Prethodni brod`,"bay.nextShip":`Sljedeći brod`,"bay.previousCard":`Prethodna kartica`,"bay.nextCard":`Sljedeća kartica`,"bay.pause":`Zaustavi brod`,"bay.move":`Pokreni brod`,"bay.select":`Odaberi ovu konfiguraciju`,"bay.selected":`Odabrano`,"bay.inUse":`U uporabi`,"bay.parts":`Dijelovi broda`,"bay.colours":`Boje`,"bay.decal":`Dekal`,"bay.noDecal":`Bez`,"bay.effects":`Efekti oružja`,"bay.part.hull":`Trup`,"bay.part.shield":`Štit`,"bay.part.engines":`Motori`,"bay.part.blasters":`Blasteri`,"bay.part.lasers":`Laseri`,"bay.part.ion":`Ionska jezgra`,"bay.part.ionShort":`Jezgra`,"bay.level":`Razina`,"bay.now":`Sada`,"bay.unlocksAt":`Otključava se`,"bay.status":`Stanje`,"bay.santa.name":`Djedove saonice`,"bay.santa.blaster":`Darovi`,"bay.santa.beam":`Crveno i zeleno`,"bay.santa.ion":`Vijenac`,"map.heading":`Karta kampanje`,"map.levels":`Razine {from}-{to}`,"map.endless":`Razine {from}+`,"map.beaten":`pobijeđen`,"map.reached":`dosegnuto`,"map.ahead":`pred tobom`,"map.best":`Najbolja razina na ovom uređaju: {level}`,"console.modes":`Načini igre`,"console.player":`Igrač`,"console.account":`Račun`,"console.help":`Pomoć`,"console.tools":`Postavke i alati`,"console.sound":`Zvuk`,"console.guest":`Bez prijave`,"console.pilotName":`{rank} {name}`,"console.bestLevel":`Najbolja razina: {level}`,"console.muteAll":`Utišaj sve`,"console.best":`Najbolji rezultat: {score}`,"console.offline":`Nema veze s poslužiteljem`,"console.offlineNote":`Nema veze s poslužiteljem. Prijava, zajednički rezultati i spremljene igre sada ne rade. Kampanju i dalje možeš igrati.`,"console.specs":`Specifikacija igre`,"mode.campaign":`Kampanja`,"mode.survival":`Preživljavanje`,"mode.survivalGuest":`Preživljavanje, treba račun`,"mode.survivalOffline":`Preživljavanje, nema veze s poslužiteljem`,"mode.homeTeam":`Kućni tim, dolazi kasnije`,"mode.team":`Tim, dolazi kasnije`,"mode.lemnet":`LemNet, dolazi kasnije`,"mode.lemnetHomeTeam":`LemNet kućni tim, dolazi kasnije`,"mode.lemnetTeam":`LemNet tim, dolazi kasnije`,"choice.confirm":`Nastavi`,"choice.assist":`Način pomoći (sporije, 2 života više, svoje ljestvice)`,"choice.cancel":`Odustani`,"choice.understood":`U redu`,"start.goOnCampaign":`Nastavi kampanju od razine {level}`,"start.goOnSurvival":`Nastavi igru preživljavanja od razine {level}`,"start.fromAccount":`iz tvog računa`,"start.newCampaign":`Nova kampanja`,"start.newSurvival":`Nova igra preživljavanja`,"start.restartCampaign":`Ponovno pokreni kampanju`,"start.restartSurvival":`Ponovno pokreni preživljavanje`,"start.losesCampaign":`Tvoja trenutačna kampanja trajno završava. Spremljene igre, badgevi, postignuća, statistike i rezultati ostaju.`,"start.losesSurvival":`Tvoja trenutačna igra trajno završava: nadogradnje broda, kapaciteti, oružja, pogodnosti i majstorstvo. Spremljene igre, badgevi, postignuća, statistike i rezultati ostaju.`,"start.load":`Učitaj spremljenu igru`,"start.loadCost":`troši 1 od {count} žetona za učitavanje`,"start.noLoadToken":`Nemaš žeton za učitavanje. Nalaze se u Preživljavanju.`,"start.savedGames":`Spremljene igre`,"start.saveOf":`{mode}, razina {level}`,"summary.levels":`Prijeđene razine`,"summary.upgrades":`Skupljene nadogradnje`,"summary.mastery":`Stečeno majstorstvo`,"summary.badges":`Osvojeni badgevi`,"summary.continues":`Iskorišteni nastavci`,"summary.blasterShots":`StarBlaster: ispaljeno hitaca {count}`,"summary.beamEnergy":`Nosna zraka: potrošeno energije {count}`,"summary.ionPulses":`Ionski puls: ispaljeno pulseva {count}`,"summary.starPowerSeconds":`Zvjezdana moć: aktivno {count} s`}},he=`en`;function k(e,t={}){return me[he][e].replace(/\{(\w+)\}/g,(e,n)=>{let r=t[n];return r===void 0?e:String(r)})}var A=e=>e in O,ge=class extends Error{constructor(e){super(`Missing element #${e}`),this.name=`MissingElementError`}};function j(e,t,n=document){let r=n.getElementById(e);if(!(r instanceof t))throw new ge(e);return r}function _e(e=document){for(let t of e.querySelectorAll(`[data-i18n]`)){let e=t.dataset.i18n??``;A(e)&&(t.textContent=k(e))}for(let t of e.querySelectorAll(`[data-i18n-label]`)){let e=t.dataset.i18nLabel??``;A(e)&&t.setAttribute(`aria-label`,k(e))}for(let t of e.querySelectorAll(`a[data-i18n-href]`)){let e=t.dataset.i18nHref??``;A(e)&&t.setAttribute(`href`,k(e))}}function ve(e,t){e.textContent!==t&&(e.textContent=t)}function ye(e){let[t,n]=e.split(`.`);return k(`enemy.name`,{colour:k(`enemy.colour.${n}`),family:k(`enemy.family.${t}`)})}var be=new URL(`../../assets/images/branding/hud-controls-pause-D662u-DA.svg`,import.meta.url).href,xe=new URL(`../../assets/images/branding/hud-controls-sound-off-C5BlZ4Wx.svg`,import.meta.url).href,Se=new URL(`../../assets/images/branding/hud-controls-sound-on-CA68SY9n.svg`,import.meta.url).href,Ce=new URL(`../../assets/images/branding/hud-player-ammo-BQH4brFf.svg`,import.meta.url).href,we=new URL(`../../assets/images/branding/hud-player-endless-mode-D-lKffRK.svg`,import.meta.url).href,Te=new URL(`../../assets/images/branding/hud-player-ion-pulse-BMfLEWaE.svg`,import.meta.url).href,Ee=new URL(`../../assets/images/branding/hud-player-level-DJGBVltD.svg`,import.meta.url).href,De=new URL(`../../assets/images/branding/hud-player-life-DYtYGW8d.svg`,import.meta.url).href,Oe=new URL(`../../assets/images/branding/hud-player-nose-beam-HISz4wmI.svg`,import.meta.url).href,ke=new URL(`../../assets/images/branding/hud-player-radar-DWD1y9XO.svg`,import.meta.url).href,Ae=new URL(`../../assets/images/branding/hud-player-score-CIJzBxsU.svg`,import.meta.url).href,je=new URL(`../../assets/images/branding/hud-player-shield-Cq-NcKWs.svg`,import.meta.url).href,Me=new URL(`../../assets/images/branding/hud-player-star-blaster-D84nJIGe.svg`,import.meta.url).href,Ne=new URL(`../../assets/images/branding/hud-player-star-power-B-a595Oj.svg`,import.meta.url).href,Pe=new URL(`../../assets/images/branding/hud-top-highscore-DK-b7LxF.svg`,import.meta.url).href,Fe=new URL(`../../assets/images/branding/hud-top-star-BRngGWlA.svg`,import.meta.url).href,Ie=new URL(`../../assets/images/branding/hud-controls-pause-D662u-DA.svg`,import.meta.url).href,Le=new URL(`../../assets/images/branding/hud-controls-sound-off-C5BlZ4Wx.svg`,import.meta.url).href,Re=new URL(`../../assets/images/branding/hud-controls-sound-on-CA68SY9n.svg`,import.meta.url).href,ze=new URL(`../../assets/images/branding/hud-player-ammo-BQH4brFf.svg`,import.meta.url).href,Be=new URL(`../../assets/images/branding/hud-player-endless-mode-D-lKffRK.svg`,import.meta.url).href,Ve=new URL(`../../assets/images/branding/hud-player-ion-pulse-BMfLEWaE.svg`,import.meta.url).href,He=new URL(`../../assets/images/branding/hud-player-level-DJGBVltD.svg`,import.meta.url).href,Ue=new URL(`../../assets/images/branding/hud-player-life-DYtYGW8d.svg`,import.meta.url).href,We=new URL(`../../assets/images/branding/hud-player-nose-beam-HISz4wmI.svg`,import.meta.url).href,Ge=new URL(`../../assets/images/branding/hud-player-radar-DWD1y9XO.svg`,import.meta.url).href,Ke=new URL(`../../assets/images/branding/hud-player-score-CIJzBxsU.svg`,import.meta.url).href,qe=new URL(`../../assets/images/branding/hud-player-shield-Cq-NcKWs.svg`,import.meta.url).href,Je=new URL(`../../assets/images/branding/hud-player-star-blaster-D84nJIGe.svg`,import.meta.url).href,Ye=new URL(`../../assets/images/branding/hud-player-star-power-B-a595Oj.svg`,import.meta.url).href,Xe=new URL(`../../assets/images/branding/hud-top-highscore-DK-b7LxF.svg`,import.meta.url).href,Ze=new URL(`../../assets/images/branding/hud-top-star-BRngGWlA.svg`,import.meta.url).href,Qe=new URL(`../../assets/images/design/ion-pulse-cooldown-CbaAyuuJ.webp`,import.meta.url).href,$e=new URL(`../../assets/images/design/laser-cooldown-PQZPGYQ-.webp`,import.meta.url).href,et=new URL(`../../assets/images/design/pause-CXroZRxg.webp`,import.meta.url).href,tt=new URL(`../../assets/images/design/shield-cooldown-CrJCMCif.webp`,import.meta.url).href,nt=new URL(`../../assets/images/design/sound-off-DGeKNtVI.webp`,import.meta.url).href,rt=new URL(`../../assets/images/design/sound-on-Bk80-wqo.webp`,import.meta.url).href,it=new URL(`../../assets/images/design/survival-hud-C3N7GcGs.webp`,import.meta.url).href,at=Object.assign({"../../../assets/images/branding/hud-controls-pause.svg":be,"../../../assets/images/branding/hud-controls-sound-off.svg":xe,"../../../assets/images/branding/hud-controls-sound-on.svg":Se,"../../../assets/images/branding/hud-player-ammo.svg":Ce,"../../../assets/images/branding/hud-player-endless-mode.svg":we,"../../../assets/images/branding/hud-player-ion-pulse.svg":Te,"../../../assets/images/branding/hud-player-level.svg":Ee,"../../../assets/images/branding/hud-player-life.svg":De,"../../../assets/images/branding/hud-player-nose-beam.svg":Oe,"../../../assets/images/branding/hud-player-radar.svg":ke,"../../../assets/images/branding/hud-player-score.svg":Ae,"../../../assets/images/branding/hud-player-shield.svg":je,"../../../assets/images/branding/hud-player-star-blaster.svg":Me,"../../../assets/images/branding/hud-player-star-power.svg":Ne,"../../../assets/images/branding/hud-top-highscore.svg":Pe,"../../../assets/images/branding/hud-top-star.svg":Fe}),ot=Object.assign({"../../../assets/images/styles/modern/hud/hud-controls-pause.svg":Ie,"../../../assets/images/styles/modern/hud/hud-controls-sound-off.svg":Le,"../../../assets/images/styles/modern/hud/hud-controls-sound-on.svg":Re,"../../../assets/images/styles/modern/hud/hud-player-ammo.svg":ze,"../../../assets/images/styles/modern/hud/hud-player-endless-mode.svg":Be,"../../../assets/images/styles/modern/hud/hud-player-ion-pulse.svg":Ve,"../../../assets/images/styles/modern/hud/hud-player-level.svg":He,"../../../assets/images/styles/modern/hud/hud-player-life.svg":Ue,"../../../assets/images/styles/modern/hud/hud-player-nose-beam.svg":We,"../../../assets/images/styles/modern/hud/hud-player-radar.svg":Ge,"../../../assets/images/styles/modern/hud/hud-player-score.svg":Ke,"../../../assets/images/styles/modern/hud/hud-player-shield.svg":qe,"../../../assets/images/styles/modern/hud/hud-player-star-blaster.svg":Je,"../../../assets/images/styles/modern/hud/hud-player-star-power.svg":Ye,"../../../assets/images/styles/modern/hud/hud-top-highscore.svg":Xe,"../../../assets/images/styles/modern/hud/hud-top-star.svg":Ze}),st=Object.assign({"../../../assets/images/styles/futuristic/collectables/blue_star.webp":a,"../../../assets/images/styles/futuristic/collectables/gold_star.webp":s,"../../../assets/images/styles/futuristic/collectables/green_star.webp":o,"../../../assets/images/styles/futuristic/collectables/star_blaster.webp":c,"../../../assets/images/styles/futuristic/hud/hud-elements/ion-pulse-cooldown.webp":Qe,"../../../assets/images/styles/futuristic/hud/hud-elements/laser-cooldown.webp":$e,"../../../assets/images/styles/futuristic/hud/hud-elements/pause.webp":et,"../../../assets/images/styles/futuristic/hud/hud-elements/shield-cooldown.webp":tt,"../../../assets/images/styles/futuristic/hud/hud-elements/sound-off.webp":nt,"../../../assets/images/styles/futuristic/hud/hud-elements/sound-on.webp":rt,"../../../assets/images/styles/futuristic/hud/hud-icons/survival-hud.webp":it}),ct={"hud-controls-pause.svg":`pause.webp`,"hud-controls-sound-on.svg":`sound-on.webp`,"hud-controls-sound-off.svg":`sound-off.webp`,"hud-top-highscore.svg":`gold_star.webp`,"hud-player-shield.svg":`shield-cooldown.webp`,"hud-player-ion-pulse.svg":`ion-pulse-cooldown.webp`,"hud-player-nose-beam.svg":`laser-cooldown.webp`,"hud-player-star-power.svg":`blue_star.webp`,"hud-player-freeze.svg":`green_star.webp`,"hud-player-star-blaster.svg":`star_blaster.webp`,"hud-player-endless-mode.svg":`survival-hud.webp`};function M(e,t){return Object.entries(e).find(([e])=>e.endsWith(`/${t}`))?.[1]}function lt(e,t,n){e.dataset.hudIcon=t;let r=n===`futuristic`?ct[t]:void 0,i=r===void 0?M(n===`modern`?ot:at,t):M(st,r);i!==void 0&&(e.src=i)}function N(e,t){for(let n of e.querySelectorAll(`img[data-hud-icon]`)){let e=n.dataset.hudIcon;e!==void 0&&lt(n,e,t)}}var ut=new URL(`../../assets/images/design/alien-ocean-planet-CXCvNJrx.webp`,import.meta.url).href,dt=new URL(`../../assets/images/design/arid-mountain-planet-BLLy60uX.webp`,import.meta.url).href,ft=new URL(`../../assets/images/design/asteroid-cluster-DhsdyUvj.webp`,import.meta.url).href,pt=new URL(`../../assets/images/design/black-hole-CH77vJMW.webp`,import.meta.url).href,mt=new URL(`../../assets/images/design/continents-planet-bjBLUYnj.webp`,import.meta.url).href,ht=new URL(`../../assets/images/design/cracked-ice-planet-DjhfqyQx.webp`,import.meta.url).href,gt=new URL(`../../assets/images/design/cratered-moon-Wov9_CqL.webp`,import.meta.url).href,_t=new URL(`../../assets/images/design/cyber-tech-planet-Beqpr_EP.webp`,import.meta.url).href,vt=new URL(`../../assets/images/design/desert-canyon-planet-BTCh3cyS.webp`,import.meta.url).href,yt=new URL(`../../assets/images/design/earth-like-planet-Bgdn5o0n.webp`,import.meta.url).href,bt=new URL(`../../assets/images/design/pulsar-star-D2cw2Nyx.webp`,import.meta.url).href,xt=new URL(`../../assets/images/design/purple-gas-giant-BA6fxLpU.webp`,import.meta.url).href,St=new URL(`../../assets/images/design/ringed-gas-giant-BMH1MQ9g.webp`,import.meta.url).href,Ct=new URL(`../../assets/images/design/shattered-molten-planet-Cu0uSzuM.webp`,import.meta.url).href,wt=new URL(`../../assets/images/design/spiral-galaxy-A1Ndsb70.webp`,import.meta.url).href,Tt=new URL(`../../assets/images/design/toxic-swirl-planet-DsvrwG2y.webp`,import.meta.url).href,Et=new URL(`../../assets/images/design/volcanic-lava-planet-ArUIFLJu.webp`,import.meta.url).href,Dt=new URL(`../../assets/images/design/yellow-gas-giant-DegLt15U.webp`,import.meta.url).href,Ot=new URL(`../../assets/images/design/background-layer-extension-tile-01-Dwnro_DJ.webp`,import.meta.url).href,kt=new URL(`../../assets/images/design/background-layer-extension-tile-02-tnXq6zEQ.webp`,import.meta.url).href,At=new URL(`../../assets/images/design/background-layer-extension-tile-03-exi6V2oF.webp`,import.meta.url).href,jt=new URL(`../../assets/images/design/background-layer-extension-tile-04-DEWElKFD.webp`,import.meta.url).href,Mt=new URL(`../../assets/images/design/background-layer-extension-tile-05-IKWJFYhO.webp`,import.meta.url).href,Nt=new URL(`../../assets/images/design/background-layer-extension-tile-06-CQY_M5A1.webp`,import.meta.url).href,Pt=new URL(`../../assets/images/design/background-layer-extension-tile-07-DoRTZ6kv.webp`,import.meta.url).href,Ft=new URL(`../../assets/images/design/background-layer-extension-tile-08-UTRmBY02.webp`,import.meta.url).href,It=new URL(`../../assets/images/design/background-layer-extension-tile-09-aOV-RB4c.webp`,import.meta.url).href,Lt=new URL(`../../assets/images/design/background-layer-extension-tile-10-D1a7FnDw.webp`,import.meta.url).href,Rt=new URL(`../../assets/images/design/background-layer-extension-tile-11-BYEHs1nR.webp`,import.meta.url).href,zt=new URL(`../../assets/images/design/background-layer-extension-tile-12-lUSDqfeP.webp`,import.meta.url).href,Bt=new URL(`../../assets/images/design/parallax_galaxy_objects_01-DEiweoh4.webp`,import.meta.url).href,Vt=new URL(`../../assets/images/design/parallax_galaxy_objects_02-DDQyTVP1.webp`,import.meta.url).href,Ht=new URL(`../../assets/images/design/parallax_galaxy_objects_03-CHXzj0Vb.webp`,import.meta.url).href,Ut=new URL(`../../assets/images/design/parallax_galaxy_objects_04-CXFbO0SN.webp`,import.meta.url).href,Wt=new URL(`../../assets/images/design/parallax_gas_01-DWu9on9Y.webp`,import.meta.url).href,Gt=new URL(`../../assets/images/design/parallax_gas_02-tllysNB-.webp`,import.meta.url).href,Kt=new URL(`../../assets/images/design/parallax_gas_03-Oy6tdcnw.webp`,import.meta.url).href,qt=new URL(`../../assets/images/design/parallax_gas_04-0ou03WPm.webp`,import.meta.url).href,Jt=new URL(`../../assets/images/design/parallax_stars_01-BvUvNJWX.webp`,import.meta.url).href,Yt=new URL(`../../assets/images/design/parallax_stars_02-Go0lxy7S.webp`,import.meta.url).href,Xt=new URL(`../../assets/images/design/parallax_stars_03-CBRUcGwF.webp`,import.meta.url).href,Zt=new URL(`../../assets/images/design/parallax_stars_04-BIJUpOH9.webp`,import.meta.url).href,Qt=new URL(`../../assets/images/design/alien-ocean-planet-B2baMIF3.webp`,import.meta.url).href,$t=new URL(`../../assets/images/design/asteroid-cluster-C3G5yvqn.webp`,import.meta.url).href,en=new URL(`../../assets/images/design/black-hole-7cGzU3jK.webp`,import.meta.url).href,tn=new URL(`../../assets/images/design/city-lights-planet-CxW5_hgb.webp`,import.meta.url).href,nn=new URL(`../../assets/images/design/cracked-ice-planet-Ds9Yudud.webp`,import.meta.url).href,rn=new URL(`../../assets/images/design/cratered-moon-B4MFBRRH.webp`,import.meta.url).href,an=new URL(`../../assets/images/design/cyber-tech-planet-DIfgBkz8.webp`,import.meta.url).href,on=new URL(`../../assets/images/design/dark-spiral-vortex-CXJLy2et.webp`,import.meta.url).href,sn=new URL(`../../assets/images/design/desert-planet-CdtACT1R.webp`,import.meta.url).href,cn=new URL(`../../assets/images/design/earth-like-planet-Dkm4easI.webp`,import.meta.url).href,ln=new URL(`../../assets/images/design/oceanic-continents-planet-C3ED9Shw.webp`,import.meta.url).href,un=new URL(`../../assets/images/design/pulsar-star-C6DFBoq3.webp`,import.meta.url).href,dn=new URL(`../../assets/images/design/purple-gas-giant-LpmFIQjj.webp`,import.meta.url).href,fn=new URL(`../../assets/images/design/ringed-gas-giant-D9WibCb6.webp`,import.meta.url).href,pn=new URL(`../../assets/images/design/ringworld-megastructure-CJKbe3_R.webp`,import.meta.url).href,mn=new URL(`../../assets/images/design/shattered-molten-planet-cVIZ4PgD.webp`,import.meta.url).href,hn=new URL(`../../assets/images/design/toxic-gas-planet-BrlW7zW-.webp`,import.meta.url).href,gn=new URL(`../../assets/images/design/volcanic-lava-planet-CSz6Amz1.webp`,import.meta.url).href,_n=new URL(`../../assets/images/design/background-layer-extension-tile-01-p4z8jn4d.webp`,import.meta.url).href,vn=new URL(`../../assets/images/design/background-layer-extension-tile-02-Dq6JygfT.webp`,import.meta.url).href,yn=new URL(`../../assets/images/design/background-layer-extension-tile-03-7E-1LCdE.webp`,import.meta.url).href,bn=new URL(`../../assets/images/design/background-layer-extension-tile-04-Doc_pRsp.webp`,import.meta.url).href,xn=new URL(`../../assets/images/design/background-layer-extension-tile-05-CSnohciY.webp`,import.meta.url).href,Sn=new URL(`../../assets/images/design/background-layer-extension-tile-06-jKMgN8Mn.webp`,import.meta.url).href,Cn=new URL(`../../assets/images/design/background-layer-extension-tile-07-4tQbcWQs.webp`,import.meta.url).href,wn=new URL(`../../assets/images/design/background-layer-extension-tile-08-C6zr-l9W.webp`,import.meta.url).href,Tn=new URL(`../../assets/images/design/background-layer-extension-tile-09-BfJdxBpx.webp`,import.meta.url).href,En=new URL(`../../assets/images/design/background-layer-extension-tile-10-Chu00bNh.webp`,import.meta.url).href,Dn=new URL(`../../assets/images/design/background-layer-extension-tile-11-aa7wszFz.webp`,import.meta.url).href,On=new URL(`../../assets/images/design/background-layer-extension-tile-12-Bp9FENNu.webp`,import.meta.url).href,kn=new URL(`../../assets/images/design/background-layer-extension-tile-13-kfstcyZb.webp`,import.meta.url).href,An=new URL(`../../assets/images/design/paralax-layer-gas-tile01-CnZ-Gx8e.webp`,import.meta.url).href,jn=new URL(`../../assets/images/design/paralax-layer-gas-tile02-uN0A5MFr.webp`,import.meta.url).href,Mn=new URL(`../../assets/images/design/paralax-layer-gas-tile03-DRQrFVUo.webp`,import.meta.url).href,Nn=new URL(`../../assets/images/design/paralax-layer-gas-tile04-vxpTb6o6.webp`,import.meta.url).href,Pn=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-01-K1uTBrkH.webp`,import.meta.url).href,Fn=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-02-CvbCvla4.webp`,import.meta.url).href,In=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-03-BSK2Pd8_.webp`,import.meta.url).href,Ln=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-04-eKu8vJit.webp`,import.meta.url).href,Rn=new URL(`../../assets/images/design/paralax-layer-stars-tile01-S6RN12V6.webp`,import.meta.url).href,zn=new URL(`../../assets/images/design/paralax-layer-stars-tile02-B3uMWA7f.webp`,import.meta.url).href,Bn=new URL(`../../assets/images/design/paralax-layer-stars-tile03-CxccAF-W.webp`,import.meta.url).href,Vn=new URL(`../../assets/images/design/paralax-layer-stars-tile04-uPgOtP50.webp`,import.meta.url).href,P=[`base`,`stars`,`gas`,`galaxy`,`object`],F=(e,t,n)=>e===`base`?0:-n*t[e];function Hn({fit:e,at:t},n,r){let i=e===`cover`?Math.max(n.width/r.width,n.height/r.height):n.height*e/r.height,a=r.width*i,o=r.height*i;return{x:n.x+(n.width-a)*t[0],y:n.y+(n.height-o)*t[1],width:a,height:o}}function I(e,{x:t,y:n,width:r,height:i},a){e.globalCompositeOperation=`saturation`,e.globalAlpha=1-a,e.fillStyle=`#000`,e.fillRect(t,n,r,i)}function Un(e,{x:t,y:n,width:r,height:i},[a,o]){e.globalCompositeOperation=`destination-in`,e.globalAlpha=1;for(let[s,c]of[[e.createLinearGradient(t,0,t+r,0),a],[e.createLinearGradient(0,n,0,n+i),o]])s.addColorStop(0,`transparent`),s.addColorStop(c,`#000`),s.addColorStop(1-c,`#000`),s.addColorStop(1,`transparent`),e.fillStyle=s,e.fillRect(t,n,r,i)}function Wn(e,t,n,r,i){let a=t.box(r),o=t.window?.(r)??a,s=Hn(t,a,{width:n.naturalWidth,height:n.naturalHeight});e.imageSmoothingQuality=s.width*i<n.naturalWidth/2?`high`:`low`,e.beginPath(),e.rect(o.x,o.y,o.width,o.height),e.clip();let c=t.repeat===!0?s.x-Math.ceil((s.x-a.x)/s.width)*s.width:s.x,l=t.repeat===!0?a.x+a.width:c+1;for(let t=c;t<l;t+=s.width)e.drawImage(n,t,s.y,s.width,s.height)}function Gn(e,t,n,r,i,a,o){for(let n of[e,t])n.setTransform(r,0,0,r,0,0);e.globalCompositeOperation=`source-over`,e.globalAlpha=1,e.clearRect(0,0,n.width,n.height),a.ground!==void 0&&(e.fillStyle=a.ground,e.fillRect(0,0,n.width,n.height));for(let s of i){let i=o.get(s.url);if(i===void 0)continue;let c=s.fade!==void 0,l=c?t:e;if(l.save(),c?l.clearRect(0,0,n.width,n.height):l.globalCompositeOperation=a.join,Wn(l,s,i,n,r),s.fade!==void 0){let e=s.box(n);a.saturation!==void 0&&I(l,e,a.saturation),Un(l,e,s.fade)}l.restore(),c&&(e.globalCompositeOperation=a.join,e.drawImage(t.canvas,0,0,t.canvas.width/r,t.canvas.height/r))}let s={x:0,y:0,...n};a.saturation!==void 0&&!i.some(({fade:e})=>e!==void 0)&&I(e,s,a.saturation),e.globalCompositeOperation=`source-atop`,e.globalAlpha=1-a.brightness,e.fillStyle=`#000`,e.fillRect(0,0,n.width,n.height)}var Kn=.12,qn=1920,Jn=3;async function Yn(e){let n=new Image;n.src=e;try{return await n.decode(),n}catch(n){if(!(n instanceof DOMException))throw n;return t.warning(`background.loadFailed`,{url:e,...r(n)}),null}}var Xn=class{#e;#t;#n;#r;#i;#a;#o={width:0,height:0};#s=1;#c=null;#l=0;#u=0;#d=0;constructor(e,{load:t=Yn,nextFrame:n=e=>{requestAnimationFrame(e)}}={}){this.#i=t,this.#a=n;let r=()=>e.ownerDocument.createElement(`canvas`).getContext(`2d`);this.#e=e.ownerDocument.createElement(`canvas`),this.#e.className=`starfield-canvas`,this.#t=this.#e.getContext(`2d`),this.#n=r(),this.#r=new Map(P.flatMap(e=>{let t=r();return t===null?[]:[[e,t]]})),e.append(this.#e),new ResizeObserver(e=>{let t=e.at(-1)?.contentRect;t!==void 0&&this.#_(t)}).observe(e)}show(t,n){e(this.#f(t,n),`background.prepareRejected`)}move(e,t){this.#u=e,this.#d=t,this.#v()}async#f(e,t){let n=++this.#l,r=[...new Set(P.flatMap(t=>e.pictures[t].map(({url:e})=>e)))],i=await Promise.all(r.map(async e=>[e,await this.#i(e)]));if(n!==this.#l)return;let a=new Map(i.flatMap(([e,t])=>t===null?[]:[[e,t]])),o=this.#c===null;this.#c={composition:e,images:a},this.#e.dataset.pictures=P.map(t=>e.pictures[t].filter(({url:e})=>a.has(e)).length).join(` `),o||t?this.#m():this.#p(n,[...P],0)}#p(e,t,n){if(e!==this.#l)return;let[r]=t;if(r===void 0)return;let i=n%Jn===0;i&&(this.#h(r),this.#v()),this.#a(()=>{this.#p(e,i?t.slice(1):t,n+1)})}#m(){for(let e of P)this.#h(e);this.#v()}#h(e){let t=this.#r.get(e);if(t===void 0||this.#n===null||this.#c===null||this.#o.width===0)return;let{composition:n,images:r}=this.#c;Gn(t,this.#n,this.#g(),this.#s,n.pictures[e],n.looks[e],r)}#g(){return{width:this.#o.width*1.24,height:this.#o.height*1.24}}#_({width:e,height:t}){if(e===0||t===0||e===this.#o.width&&t===this.#o.height)return;this.#o={width:e,height:t},this.#s=Math.min(devicePixelRatio,qn/e);let n=this.#g(),r=(e,t)=>{e.width=Math.round(t.width*this.#s),e.height=Math.round(t.height*this.#s)};r(this.#e,this.#o),this.#e.style.width=`${String(this.#e.width/this.#s)}px`,this.#e.style.height=`${String(this.#e.height/this.#s)}px`;for(let e of[this.#n,...this.#r.values()])e!==null&&r(e.canvas,n);this.#m()}#v(){let e=this.#t;if(e===null||this.#c===null||this.#o.width===0)return;let{looks:t,speeds:n}=this.#c.composition,r=(e,t)=>Math.round((t-Kn*e)*this.#s);e.globalCompositeOperation=`source-over`,e.globalAlpha=1,e.clearRect(0,0,this.#e.width,this.#e.height);for(let[i,{canvas:a}]of this.#r)e.globalCompositeOperation=t[i].blend,e.globalAlpha=t[i].opacity,e.drawImage(a,r(this.#o.width,F(i,n,this.#u)),r(this.#o.height,F(i,n,this.#d)))}},Zn=new URL(`../../assets/images/design/alien-ocean-planet-HLci53K_.webp`,import.meta.url).href,Qn=new URL(`../../assets/images/design/asteroid-cluster-CkMYtK4_.webp`,import.meta.url).href,$n=new URL(`../../assets/images/design/black-hole-qNspVi-j.webp`,import.meta.url).href,er=new URL(`../../assets/images/design/continents-planet-db8D9u0w.webp`,import.meta.url).href,tr=new URL(`../../assets/images/design/cracked-ice-planet-CMX9OVGF.webp`,import.meta.url).href,nr=new URL(`../../assets/images/design/cratered-moon-C4COfqOL.webp`,import.meta.url).href,rr=new URL(`../../assets/images/design/cyber-tech-planet-BueiGSdu.webp`,import.meta.url).href,ir=new URL(`../../assets/images/design/desert-planet-awrJpkmE.webp`,import.meta.url).href,ar=new URL(`../../assets/images/design/earth-like-planet-CPoynsPT.webp`,import.meta.url).href,or=new URL(`../../assets/images/design/oceanic-world-1b_rTRQP.webp`,import.meta.url).href,sr=new URL(`../../assets/images/design/pulsar-star-xS-BWerl.webp`,import.meta.url).href,cr=new URL(`../../assets/images/design/purple-gas-giant-2aRPsTUr.webp`,import.meta.url).href,lr=new URL(`../../assets/images/design/ringed-gas-giant-BvTgHtWp.webp`,import.meta.url).href,ur=new URL(`../../assets/images/design/ringworld-megastructure-B__9d-yA.webp`,import.meta.url).href,dr=new URL(`../../assets/images/design/shattered-molten-planet-DHFYSodN.webp`,import.meta.url).href,fr=new URL(`../../assets/images/design/spiral-galaxy-DWp6N2cH.webp`,import.meta.url).href,pr=new URL(`../../assets/images/design/toxic-gas-planet-Y6A72JbJ.webp`,import.meta.url).href,mr=new URL(`../../assets/images/design/volcanic-lava-planet-CjDTi0Wi.webp`,import.meta.url).href,hr=new URL(`../../assets/images/design/background-layer-extension-tile-01-DmRGezZ6.webp`,import.meta.url).href,gr=new URL(`../../assets/images/design/background-layer-extension-tile-02-8hnepnUA.webp`,import.meta.url).href,_r=new URL(`../../assets/images/design/background-layer-extension-tile-03-Xh4O-9G2.webp`,import.meta.url).href,vr=new URL(`../../assets/images/design/background-layer-extension-tile-04-5S6hM-64.webp`,import.meta.url).href,yr=new URL(`../../assets/images/design/background-layer-extension-tile-05-DZzpox4o.webp`,import.meta.url).href,br=new URL(`../../assets/images/design/background-layer-extension-tile-06-C0i_-u9l.webp`,import.meta.url).href,xr=new URL(`../../assets/images/design/background-layer-extension-tile-07-CJwm1n_p.webp`,import.meta.url).href,Sr=new URL(`../../assets/images/design/background-layer-extension-tile-08-BqcPANi0.webp`,import.meta.url).href,Cr=new URL(`../../assets/images/design/background-layer-extension-tile-09-AXI1xif0.webp`,import.meta.url).href,wr=new URL(`../../assets/images/design/background-layer-extension-tile-10-DmsQ5KKT.webp`,import.meta.url).href,Tr=new URL(`../../assets/images/design/background-layer-extension-tile-11-BAVPZTym.webp`,import.meta.url).href,Er=new URL(`../../assets/images/design/background-layer-extension-tile-12-Bl-2qr3U.webp`,import.meta.url).href,Dr=new URL(`../../assets/images/design/paralax-layer-gas-tile01-DT-4xhDT.webp`,import.meta.url).href,Or=new URL(`../../assets/images/design/paralax-layer-gas-tile02-HaZtNVMH.webp`,import.meta.url).href,kr=new URL(`../../assets/images/design/paralax-layer-gas-tile03-BTAQQgsa.webp`,import.meta.url).href,Ar=new URL(`../../assets/images/design/paralax-layer-gas-tile04-qV1G616o.webp`,import.meta.url).href,jr=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-01-9rcwnst2.webp`,import.meta.url).href,Mr=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-02-Dtmsn0ld.webp`,import.meta.url).href,Nr=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-03-BnLut2wB.webp`,import.meta.url).href,Pr=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-04-B_84kCZI.webp`,import.meta.url).href,Fr=new URL(`../../assets/images/design/paralax-layer-stars-tile01-DT77ydUG.webp`,import.meta.url).href,Ir=new URL(`../../assets/images/design/paralax-layer-stars-tile02-DtYDVUC3.webp`,import.meta.url).href,Lr=new URL(`../../assets/images/design/paralax-layer-stars-tile03-DWKh7eHI.webp`,import.meta.url).href,Rr=new URL(`../../assets/images/design/paralax-layer-stars-tile04-Ct4fKLuh.webp`,import.meta.url).href;function L(e,t){return Math.min(e-1,Math.max(0,Math.floor(t()*e)))}function R(e,t){let n=e[L(e.length,t)];if(n===void 0)throw Error(`Cannot choose from an empty background layer`);return n}function z(e,t){let n=[...e];for(let e=n.length-1;e>0;e--){let r=L(e+1,t);[n[e],n[r]]=[n[r],n[e]]}return n}function B(e,t,n){let r=new Set;for(let i=0;i<e;i++)n()<t&&r.add(i);return r.size===0&&r.add(L(e,n)),r}var zr=Object.entries(Object.assign({"../../../assets/images/styles/modern/background/spawnable-objects/alien-ocean-planet.webp":Zn,"../../../assets/images/styles/modern/background/spawnable-objects/asteroid-cluster.webp":Qn,"../../../assets/images/styles/modern/background/spawnable-objects/black-hole.webp":$n,"../../../assets/images/styles/modern/background/spawnable-objects/continents-planet.webp":er,"../../../assets/images/styles/modern/background/spawnable-objects/cracked-ice-planet.webp":tr,"../../../assets/images/styles/modern/background/spawnable-objects/cratered-moon.webp":nr,"../../../assets/images/styles/modern/background/spawnable-objects/cyber-tech-planet.webp":rr,"../../../assets/images/styles/modern/background/spawnable-objects/desert-planet.webp":ir,"../../../assets/images/styles/modern/background/spawnable-objects/earth-like-planet.webp":ar,"../../../assets/images/styles/modern/background/spawnable-objects/oceanic-world.webp":or,"../../../assets/images/styles/modern/background/spawnable-objects/pulsar-star.webp":sr,"../../../assets/images/styles/modern/background/spawnable-objects/purple-gas-giant.webp":cr,"../../../assets/images/styles/modern/background/spawnable-objects/ringed-gas-giant.webp":lr,"../../../assets/images/styles/modern/background/spawnable-objects/ringworld-megastructure.webp":ur,"../../../assets/images/styles/modern/background/spawnable-objects/shattered-molten-planet.webp":dr,"../../../assets/images/styles/modern/background/spawnable-objects/spiral-galaxy.webp":fr,"../../../assets/images/styles/modern/background/spawnable-objects/toxic-gas-planet.webp":pr,"../../../assets/images/styles/modern/background/spawnable-objects/volcanic-lava-planet.webp":mr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-01.webp":hr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-02.webp":gr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-03.webp":_r,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-04.webp":vr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-05.webp":yr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-06.webp":br,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-07.webp":xr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-08.webp":Sr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-09.webp":Cr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-10.webp":wr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-11.webp":Tr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-12.webp":Er,"../../../assets/images/styles/modern/background/tiled/paralax-layer-gas-tile01.webp":Dr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-gas-tile02.webp":Or,"../../../assets/images/styles/modern/background/tiled/paralax-layer-gas-tile03.webp":kr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-gas-tile04.webp":Ar,"../../../assets/images/styles/modern/background/tiled/paralax-layer-glaxy-object-tile-01.webp":jr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-glaxy-object-tile-02.webp":Mr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-glaxy-object-tile-03.webp":Nr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-glaxy-object-tile-04.webp":Pr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-stars-tile01.webp":Fr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-stars-tile02.webp":Ir,"../../../assets/images/styles/modern/background/tiled/paralax-layer-stars-tile03.webp":Lr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-stars-tile04.webp":Rr})).sort(([e],[t])=>e.localeCompare(t)),V=e=>zr.filter(([t])=>t.includes(e)).map(([,e])=>e),H={base:V(`/background-layer-`),stars:V(`-stars-`),gas:V(`-gas-tile`),galaxy:V(`-glaxy-object-`),object:V(`/spawnable-objects/`)},Br={stars:5,gas:15,galaxy:25,object:25},U=3,W=2,G=6,Vr={base:{opacity:1,brightness:.28,saturation:.65,join:`lighten`,blend:`source-over`,ground:`#080d14`},stars:{opacity:.24,brightness:.42,join:`lighten`,blend:`screen`},gas:{opacity:.22,brightness:.36,join:`lighten`,blend:`screen`},galaxy:{opacity:.26,brightness:.4,join:`lighten`,blend:`screen`},object:{opacity:.22,brightness:.4,join:`source-over`,blend:`source-over`}},Hr=.62,Ur=.26,Wr=({width:e,height:t})=>({x:0,y:0,width:e,height:t}),K=e=>[(8+e%U*42)/100,Math.floor(e/U)];function Gr(e,t){let n=(e,n)=>(e+.15+t()*.7)/n;return[n(e%U,U),n(Math.floor(e/U),W)]}function Kr(e=Math.random){let t=Array.from({length:G},(e,t)=>t),n=B(G,.65,e),r=B(G,.5,e),i=(e,t,n=Hr)=>({url:e,box:Wr,fit:n,at:t}),a=(n,r)=>t.filter(e=>r.has(e)).map(t=>i(R(H[n],e),K(t))),o=z(H.base,e);return{pictures:{base:t.flatMap(e=>o.slice(e,e+1).map(t=>i(t,K(e)))),stars:z(H.stars,e).slice(0,W).map((e,t)=>({...i(e,[.5,t]),repeat:!0})),gas:a(`gas`,n),galaxy:a(`galaxy`,r),object:t.filter(e=>r.has(e)).map(t=>i(R(H.object,e),Gr(t,e),Ur))},looks:Vr,speeds:Br}}var q=3,qr=2,Jr={retro:{stars:5,gas:15,galaxy:25,object:25},futuristic:{stars:5,gas:13,galaxy:25,object:25}},Yr={retro:{base:{opacity:1,brightness:.62,saturation:.82,join:`source-over`,blend:`source-over`},stars:{opacity:.72,brightness:1,join:`source-over`,blend:`screen`},gas:{opacity:.38,brightness:1,join:`source-over`,blend:`screen`},galaxy:{opacity:.48,brightness:1,join:`source-over`,blend:`screen`},object:{opacity:.58,brightness:.78,join:`source-over`,blend:`source-over`}},futuristic:{base:{opacity:1,brightness:.44,saturation:.7,join:`source-over`,blend:`source-over`},stars:{opacity:.24,brightness:1,join:`screen`,blend:`screen`},gas:{opacity:.189,brightness:1,join:`screen`,blend:`screen`},galaxy:{opacity:.231,brightness:1,join:`screen`,blend:`screen`},object:{opacity:.34,brightness:.68,join:`source-over`,blend:`source-over`}}},J=(e,t=0,n=0)=>({width:r,height:i})=>{let a=r/q,o=i/qr;return{x:e%q*a-t*a,y:Math.floor(e/q)*o-n*a,width:a*(1+2*t),height:o+2*n*a}},Xr=e=>t=>{let{x:n,y:r,width:i,height:a}=J(e)(t);return{x:n-i*.02,y:r-a*.02,width:i*1.04,height:a*1.04}},Zr=()=>[.15+Math.random()*.7,.15+Math.random()*.7];function Qr(e,t,n,r){let i=t===`object`?{url:r,fit:.5,at:Zr()}:{url:r,fit:`cover`,at:[.5,.5]};return e===`retro`?{...i,box:Xr(n),window:J(n)}:t===`base`?{...i,box:J(n,.08,.08),fade:[.14,.16]}:{...i,box:J(n,.103,.1)}}function Y(e,t){let n=n=>t.flatMap((t,r)=>{let i=t[n];return i===null?[]:[Qr(e,n,r,i)]});return{pictures:{base:n(`base`),stars:n(`stars`),gas:n(`gas`),galaxy:n(`galaxy`),object:n(`object`)},looks:Yr[e],speeds:Jr[e]}}var X=e=>e.slice(e.lastIndexOf(`/`)+1);function Z(e){return Object.keys(e).filter(e=>e.includes(`/spawnable-objects/`)).map(X).sort()}var Q=Object.assign({"../../../assets/images/styles/retro/background/spawnable-objects/alien-ocean-planet.webp":ut,"../../../assets/images/styles/retro/background/spawnable-objects/arid-mountain-planet.webp":dt,"../../../assets/images/styles/retro/background/spawnable-objects/asteroid-cluster.webp":ft,"../../../assets/images/styles/retro/background/spawnable-objects/black-hole.webp":pt,"../../../assets/images/styles/retro/background/spawnable-objects/continents-planet.webp":mt,"../../../assets/images/styles/retro/background/spawnable-objects/cracked-ice-planet.webp":ht,"../../../assets/images/styles/retro/background/spawnable-objects/cratered-moon.webp":gt,"../../../assets/images/styles/retro/background/spawnable-objects/cyber-tech-planet.webp":_t,"../../../assets/images/styles/retro/background/spawnable-objects/desert-canyon-planet.webp":vt,"../../../assets/images/styles/retro/background/spawnable-objects/earth-like-planet.webp":yt,"../../../assets/images/styles/retro/background/spawnable-objects/pulsar-star.webp":bt,"../../../assets/images/styles/retro/background/spawnable-objects/purple-gas-giant.webp":xt,"../../../assets/images/styles/retro/background/spawnable-objects/ringed-gas-giant.webp":St,"../../../assets/images/styles/retro/background/spawnable-objects/shattered-molten-planet.webp":Ct,"../../../assets/images/styles/retro/background/spawnable-objects/spiral-galaxy.webp":wt,"../../../assets/images/styles/retro/background/spawnable-objects/toxic-swirl-planet.webp":Tt,"../../../assets/images/styles/retro/background/spawnable-objects/volcanic-lava-planet.webp":Et,"../../../assets/images/styles/retro/background/spawnable-objects/yellow-gas-giant.webp":Dt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-01.webp":Ot,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-02.webp":kt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-03.webp":At,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-04.webp":jt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-05.webp":Mt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-06.webp":Nt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-07.webp":Pt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-08.webp":Ft,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-09.webp":It,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-10.webp":Lt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-11.webp":Rt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-12.webp":zt,"../../../assets/images/styles/retro/background/tiled/parallax_galaxy_objects_01.webp":Bt,"../../../assets/images/styles/retro/background/tiled/parallax_galaxy_objects_02.webp":Vt,"../../../assets/images/styles/retro/background/tiled/parallax_galaxy_objects_03.webp":Ht,"../../../assets/images/styles/retro/background/tiled/parallax_galaxy_objects_04.webp":Ut,"../../../assets/images/styles/retro/background/tiled/parallax_gas_01.webp":Wt,"../../../assets/images/styles/retro/background/tiled/parallax_gas_02.webp":Gt,"../../../assets/images/styles/retro/background/tiled/parallax_gas_03.webp":Kt,"../../../assets/images/styles/retro/background/tiled/parallax_gas_04.webp":qt,"../../../assets/images/styles/retro/background/tiled/parallax_stars_01.webp":Jt,"../../../assets/images/styles/retro/background/tiled/parallax_stars_02.webp":Yt,"../../../assets/images/styles/retro/background/tiled/parallax_stars_03.webp":Xt,"../../../assets/images/styles/retro/background/tiled/parallax_stars_04.webp":Zt}),$r=new Map(Object.entries(Q).map(([e,t])=>[X(e),t])),ei=Array.from({length:12},(e,t)=>`background-layer-extension-tile-${String(t+1).padStart(2,`0`)}.webp`),ti=Array.from({length:4},(e,t)=>`parallax_stars_0${t+1}.webp`),ni=Array.from({length:4},(e,t)=>`parallax_gas_0${t+1}.webp`),ri=Array.from({length:4},(e,t)=>`parallax_galaxy_objects_0${t+1}.webp`),ii=Z(Q),ai=Object.assign({"../../../assets/images/styles/futuristic/background/spawnable-objects/alien-ocean-planet.webp":Qt,"../../../assets/images/styles/futuristic/background/spawnable-objects/asteroid-cluster.webp":$t,"../../../assets/images/styles/futuristic/background/spawnable-objects/black-hole.webp":en,"../../../assets/images/styles/futuristic/background/spawnable-objects/city-lights-planet.webp":tn,"../../../assets/images/styles/futuristic/background/spawnable-objects/cracked-ice-planet.webp":nn,"../../../assets/images/styles/futuristic/background/spawnable-objects/cratered-moon.webp":rn,"../../../assets/images/styles/futuristic/background/spawnable-objects/cyber-tech-planet.webp":an,"../../../assets/images/styles/futuristic/background/spawnable-objects/dark-spiral-vortex.webp":on,"../../../assets/images/styles/futuristic/background/spawnable-objects/desert-planet.webp":sn,"../../../assets/images/styles/futuristic/background/spawnable-objects/earth-like-planet.webp":cn,"../../../assets/images/styles/futuristic/background/spawnable-objects/oceanic-continents-planet.webp":ln,"../../../assets/images/styles/futuristic/background/spawnable-objects/pulsar-star.webp":un,"../../../assets/images/styles/futuristic/background/spawnable-objects/purple-gas-giant.webp":dn,"../../../assets/images/styles/futuristic/background/spawnable-objects/ringed-gas-giant.webp":fn,"../../../assets/images/styles/futuristic/background/spawnable-objects/ringworld-megastructure.webp":pn,"../../../assets/images/styles/futuristic/background/spawnable-objects/shattered-molten-planet.webp":mn,"../../../assets/images/styles/futuristic/background/spawnable-objects/toxic-gas-planet.webp":hn,"../../../assets/images/styles/futuristic/background/spawnable-objects/volcanic-lava-planet.webp":gn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-01.webp":_n,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-02.webp":vn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-03.webp":yn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-04.webp":bn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-05.webp":xn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-06.webp":Sn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-07.webp":Cn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-08.webp":wn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-09.webp":Tn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-10.webp":En,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-11.webp":Dn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-12.webp":On,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-13.webp":kn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-gas-tile01.webp":An,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-gas-tile02.webp":jn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-gas-tile03.webp":Mn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-gas-tile04.webp":Nn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-glaxy-object-tile-01.webp":Pn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-glaxy-object-tile-02.webp":Fn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-glaxy-object-tile-03.webp":In,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-glaxy-object-tile-04.webp":Ln,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-stars-tile01.webp":Rn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-stars-tile02.webp":zn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-stars-tile03.webp":Bn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-stars-tile04.webp":Vn}),oi=new Map(Object.entries(ai).map(([e,t])=>[X(e),t])),si=Z(ai),ci=Array.from({length:13},(e,t)=>`background-layer-extension-tile-${String(t+1).padStart(2,`0`)}.webp`),li=Array.from({length:4},(e,t)=>`paralax-layer-stars-tile0${t+1}.webp`),ui=Array.from({length:4},(e,t)=>`paralax-layer-gas-tile0${t+1}.webp`),di=[`paralax-layer-glaxy-object-tile-01.webp`,`paralax-layer-glaxy-object-tile-02.webp`,`paralax-layer-glaxy-object-tile-03.webp`,`paralax-layer-glaxy-object-tile-04.webp`];function $(e,t){let n=1+L(e,t);return new Set(z(Array.from({length:e},(e,t)=>t),t).slice(0,n))}function fi(e=Math.random){let t=z(ci,e).slice(0,6),n=$(t.length,e),r=$(t.length,e);return t.map((t,i)=>({base:t,stars:R(li,e),gas:n.has(i)?R(ui,e):null,galaxy:r.has(i)?R(di,e):null,object:r.has(i)?R(si,e):null}))}function pi(e){let t=oi.get(e);if(t===void 0)throw Error(`Missing Futuristic background asset: ${e}`);return t}function mi(){let e=e=>e===null?null:pi(e);return Y(`futuristic`,fi().map(t=>({base:e(t.base),stars:e(t.stars),gas:e(t.gas),galaxy:e(t.galaxy),object:e(t.object)})))}function hi(){let e=e=>{let t=R(e,Math.random),n=$r.get(t);if(n===void 0)throw Error(`Missing Retro background asset: ${t}`);return n},t=z(ei,Math.random).slice(0,6),n=B(t.length,.65,Math.random),r=B(t.length,.5,Math.random);return Y(`retro`,t.map((t,i)=>({base:e([t]),stars:e(ti),gas:n.has(i)?e(ni):null,galaxy:r.has(i)?e(ri):null,object:r.has(i)?e(ii):null})))}var gi={retro:hi,modern:()=>Kr(),futuristic:mi},_i=class{#e;#t;#n=0;#r=0;#i=0;#a;#o=new Map;constructor(e,t){this.#e=e,this.#t=new Xn(e,t),this.#a=this.#s(),this.#c(!0)}update(e){let t=this.#s(),n=e?.run.level??this.#i,r=t!==this.#a;if(n!==this.#i&&this.#o.clear(),(r||n!==this.#i)&&(this.#a=t,this.#i=n,this.#c(r)),e===null)return;let{width:i,height:a}=e.config.rules.arena,o=this.#e.ownerDocument.body.classList.contains(`reduced-motion`),s=o?0:e.player.pos.x/i*2-1,c=o?0:e.player.pos.y/a*2-1;Math.abs(s-this.#n)<.004&&Math.abs(c-this.#r)<.004||(this.#n=s,this.#r=c,this.#t.move(s,c))}#s(){let e=this.#e.ownerDocument.body.dataset.style;return n.find(t=>t===e)??i}#c(e){this.#e.dataset.backgroundLevel=String(this.#i);let t=this.#o.get(this.#a)??gi[this.#a]();this.#o.set(this.#a,t),this.#t.show(t,e)}},vi=`<!DOCTYPE html>
<html lang="en" itemscope itemtype="https://schema.org/VideoGame">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://api.pwnedpasswords.com __CONNECT_SRC__; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'">
    <title data-i18n="page.title">Star Eater Retro: retro arcade space survival game</title>
    <meta name="description" content="Star Eater Retro is a free browser arcade game: collect gold stars, dodge enemy fire, defeat five bosses and climb the shared leaderboard.">
    <meta name="theme-color" content="#05060f">
    <meta property="og:type" content="website">
    <meta property="og:title" content="Star Eater Retro">
    <meta property="og:description" content="Collect the stars. Dodge everything else. A retro arcade game with five bosses and a survival mode.">
    <meta property="og:image" content="assets/images/branding/icon-512.webp">
    <link rel="canonical" href="./">
    <link itemprop="url" href="./">
    <link itemprop="image" href="assets/images/branding/icon-512.webp">
    <link itemprop="playMode" href="https://schema.org/SinglePlayer">
    <meta itemprop="genre" content="Arcade">
    <meta itemprop="gamePlatform" content="Web browser">
    <meta itemprop="applicationCategory" content="Game">
    <meta itemprop="operatingSystem" content="Any">
    <meta itemprop="isAccessibleForFree" content="true">
    <meta itemprop="inLanguage" content="en">
    <meta itemprop="inLanguage" content="hr">
    <link rel="icon" href="assets/images/branding/favicon-48.webp" type="image/webp" sizes="48x48">
    <link rel="icon" href="assets/images/branding/favicon-192.webp" type="image/webp" sizes="192x192">
    <link rel="apple-touch-icon" href="assets/images/branding/apple-touch-icon.webp">
    <link rel="preload" href="assets/fonts/press-start-2p-400-latin.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="css/above-the-fold.css">
    <script type="module" src="js/above-the-fold.ts"><\/script>
  </head>
  <body>
    <a class="skip-link" href="#game" data-i18n="nav.skip">Skip to the game</a>
    <header class="topbar">
      <h1 class="brand">
        <img src="assets/images/branding/logo.svg" alt="" width="32" height="32">
        <span itemprop="name" data-i18n="app.title">Star Eater Retro</span>
      </h1>
      <div class="topbar-record">
        <p class="rank-tag" id="best-holder" data-rank="rookie" hidden>
          <canvas class="rank-sign" id="best-holder-sign" aria-hidden="true"></canvas>
          <span id="best-holder-name" aria-hidden="true"></span>
        </p>
        <p class="topbar-best">
          <img src="assets/images/branding/hud-top-highscore.svg" data-hud-icon="hud-top-highscore.svg" alt="" width="20" height="20">
          <span class="best-label"><span data-i18n="hud.best">Best</span>:</span>
          <span id="global-best" class="best-label" data-i18n="hud.bestNone">No scores yet</span>
          <span id="global-best-number" class="best-number" aria-hidden="true">0</span>
        </p>
      </div>
      <nav class="topbar-actions" aria-label="Game controls">
        <button type="button" id="btn-pause" class="icon-button" aria-label="Pause" data-i18n-label="hud.pause">
          <img src="assets/images/branding/hud-controls-pause.svg" data-hud-icon="hud-controls-pause.svg" alt="" width="24" height="24">
        </button>
        <button type="button" id="btn-mute" class="icon-button" aria-label="Mute" aria-pressed="false" data-i18n-label="hud.mute">
          <img id="mute-icon" src="assets/images/branding/hud-controls-sound-on.svg" data-hud-icon="hud-controls-sound-on.svg" alt="" width="24" height="24">
        </button>
      </nav>
    </header>

    <main id="game" class="game" tabindex="-1">
      <h2 class="visually-hidden" data-i18n="arena.label">Game arena</h2>
      <h3 class="visually-hidden" data-i18n="hud.status">Status</h3>
      <ul class="hud" id="hud-row" data-mode="campaign">
        <li class="hud-item" data-hud="mode" aria-hidden="true"></li>
        <li class="hud-item" id="hud-pilot-item" data-hud="pilot" data-rank="rookie">
          <span class="hud-label" data-i18n="hud.pilot">Pilot</span>
          <span id="hud-pilot" class="hud-value"></span>
        </li>
        <li class="hud-item" data-hud="score">
          <img src="assets/images/branding/hud-player-score.svg" data-hud-icon="hud-player-score.svg" alt="" width="20" height="20">
          <span class="hud-label" data-i18n="hud.score">Score</span>
          <output id="hud-score" class="hud-value" aria-live="off">0</output>
        </li>
        <li class="hud-item" data-hud="level">
          <img src="assets/images/branding/hud-player-level.svg" data-hud-icon="hud-player-level.svg" alt="" width="20" height="20">
          <span class="hud-label" data-i18n="hud.level">Level</span>
          <output id="hud-level" class="hud-value" aria-live="off">1</output>
        </li>
        <li class="hud-item" id="hud-lives-item" data-hud="lives">
          <img src="assets/images/branding/hud-player-life.svg" data-hud-icon="hud-player-life.svg" alt="" width="20" height="20">
          <span class="hud-label" data-i18n="hud.lives">Lives</span>
          <output id="hud-lives" class="hud-value" aria-live="off">3</output>
        </li>
        <li class="hud-item" id="hud-shield-item" data-hud="pool" hidden>
          <img src="assets/images/branding/hud-player-shield.svg" data-hud-icon="hud-player-shield.svg" alt="" width="20" height="20">
          <label class="hud-label" for="hud-shield-meter" data-i18n="hud.shieldPool">Shield</label>
          <meter id="hud-shield-meter" class="hud-meter" data-pool="shield" min="0" max="100" value="100"></meter>
          <output id="hud-shield" class="hud-value" aria-live="off" for="hud-shield-meter">100 / 100</output>
        </li>
        <li class="hud-item" id="hud-hull-item" data-hud="pool" hidden>
          <img src="assets/images/branding/hud-player-life.svg" data-hud-icon="hud-player-life.svg" alt="" width="20" height="20">
          <label class="hud-label" for="hud-hull-meter" data-i18n="hud.hull">Hull</label>
          <meter id="hud-hull-meter" class="hud-meter" data-pool="hull" min="0" max="100" value="100"></meter>
          <output id="hud-hull" class="hud-value" aria-live="off" for="hud-hull-meter">100 / 100</output>
        </li>
        <li class="hud-item" id="hud-stars-item" data-hud="stars">
          <img src="assets/images/branding/hud-top-star.svg" data-hud-icon="hud-top-star.svg" alt="" width="20" height="20">
          <span class="hud-label" id="hud-stars-label" data-i18n="hud.stars">Stars</span>
          <output id="hud-stars" class="hud-value" aria-live="off">0 / 10</output>
        </li>
        <li class="hud-item" id="hud-energy-item" data-hud="pool" hidden>
          <img src="assets/images/branding/hud-player-nose-beam.svg" data-hud-icon="hud-player-nose-beam.svg" alt="" width="20" height="20">
          <label class="hud-label" for="hud-energy-meter" data-i18n="hud.energy">Energy</label>
          <meter id="hud-energy-meter" class="hud-meter" data-pool="energy" min="0" max="50" value="50"></meter>
          <output id="hud-energy" class="hud-value" aria-live="off" for="hud-energy-meter">50 / 50</output>
        </li>
        <li class="hud-item" id="hud-ammo-item" data-hud="ammo" hidden>
          <img src="assets/images/branding/hud-player-ammo.svg" data-hud-icon="hud-player-ammo.svg" alt="" width="20" height="20">
          <span class="hud-label" data-i18n="hud.ammo">Ammo</span>
          <output id="hud-ammo" class="hud-value" aria-live="off">0 / 0</output>
        </li>
        <li class="hud-item" id="hud-combo-item" hidden>
          <span class="hud-label" data-i18n="hud.combo">Combo</span>
          <output id="hud-combo" class="hud-value" aria-live="off">0</output>
          <span id="hud-combo-goal" class="hud-goal" hidden></span>
        </li>
      </ul>
      <h3 class="visually-hidden" data-i18n="hud.powers">Power-ups</h3>
      <ul class="powers">
        <li class="power" id="power-freeze" data-hud="dial" data-dial="green" data-status="active" hidden>
          <img src="assets/images/design/collectable-green-star.svg" data-hud-icon="hud-player-freeze.svg" alt="" width="24" height="24">
          <span data-i18n="hud.freeze">Freeze</span>
          <span class="power-status"></span>
          <span class="power-seconds" aria-hidden="true"></span>
        </li>
        <li class="power" id="power-starPower" data-hud="dial" data-dial="blue" data-status="ready" hidden>
          <img src="assets/images/branding/hud-player-star-power.svg" data-hud-icon="hud-player-star-power.svg" alt="" width="24" height="24">
          <span data-i18n="hud.starPower">Star Power</span>
          <span class="power-status"></span>
          <span class="power-seconds" aria-hidden="true"></span>
        </li>
        <li class="power" id="power-radar" data-hud="radar" data-status="locked">
          <img src="assets/images/branding/hud-player-radar.svg" data-hud-icon="hud-player-radar.svg" alt="" width="24" height="24">
          <span data-i18n="hud.radar">Radar</span>
          <span class="power-status"></span>
        </li>
        <li class="power" id="power-shield" data-hud="dial" data-status="locked">
          <img src="assets/images/branding/hud-player-shield.svg" data-hud-icon="hud-player-shield.svg" alt="" width="24" height="24">
          <span data-i18n="hud.shield">Shield</span>
          <span class="power-status"></span>
        </li>
        <li class="power" id="power-ionPulse" data-hud="dial" data-dial="ion" data-status="locked">
          <img src="assets/images/branding/hud-player-ion-pulse.svg" data-hud-icon="hud-player-ion-pulse.svg" alt="" width="24" height="24">
          <span data-i18n="hud.ionPulse">Ion Pulse</span>
          <span class="power-status"></span>
        </li>
        <li class="power" id="power-noseBeam" data-hud="dial" data-dial="beam" data-status="ready" hidden>
          <img src="assets/images/branding/hud-player-nose-beam.svg" data-hud-icon="hud-player-nose-beam.svg" alt="" width="24" height="24">
          <label for="hud-heat" data-i18n="hud.noseBeam">Nose Beam</label>
          <meter id="hud-heat" class="hud-meter" data-pool="energy" min="0" max="1" value="0"></meter>
          <span class="power-status"></span>
        </li>
        <li class="power" id="power-endless" data-status="locked" hidden>
          <img src="assets/images/branding/hud-player-endless-mode.svg" data-hud-icon="hud-player-endless-mode.svg" alt="" width="24" height="24">
          <span data-i18n="hud.endless">Survival</span>
        </li>
      </ul>
      <h3 class="visually-hidden" id="mission-heading" data-i18n="mission.heading" hidden>Mission</h3>
      <ul class="hud mission" id="mission" hidden>
        <li class="hud-item" data-hud="mission">
          <span class="hud-label" id="mission-name"></span>
        </li>
        <li class="hud-item" id="mission-target-item" data-hud="target" data-empty="true">
          <canvas class="mission-target" id="mission-target" aria-hidden="true"></canvas>
          <span class="hud-label" id="mission-target-name"></span>
        </li>
        <li class="hud-item" data-hud="goal">
          <span class="hud-label" id="mission-progress-label"></span>
          <output id="mission-progress" class="hud-value" aria-live="off"></output>
        </li>
        <li class="hud-item" id="hud-miniboss-item" hidden>
          <span class="hud-label" data-i18n="hud.miniBoss">Mini-boss</span>
          <output id="hud-miniboss" class="hud-value" aria-live="off"></output>
        </li>
      </ul>
      <div class="boss-bar" id="boss-bar-wrap" hidden>
        <label for="boss-bar" id="boss-name" class="boss-name">Boss</label>
        <progress id="boss-bar" class="boss-progress" max="100" value="100" aria-describedby="boss-hp-text"></progress>
        <span id="boss-hp-text" class="visually-hidden"></span>
      </div>
      <div class="arena">
        <div class="starfield" id="starfield" aria-hidden="true"></div>
        <canvas id="arena" class="arena-canvas" width="1280" height="720" role="img" aria-label="Game arena" data-i18n-label="arena.label"></canvas>
        <div class="cutscene" id="cutscene" data-scene="none" aria-hidden="true">
          <div class="cutscene-bar cutscene-bar-top"></div>
          <div class="cutscene-bar cutscene-bar-bottom"></div>
          <div class="cutscene-stripes"></div>
          <p class="cutscene-kicker" id="cutscene-kicker"></p>
          <p class="cutscene-title" id="cutscene-title"></p>
          <p class="cutscene-sub" id="cutscene-sub"></p>
        </div>
        <div class="notice" id="notice" aria-hidden="true">
          <p class="notice-title" id="notice-title"></p>
          <p class="notice-text" id="notice-text"></p>
        </div>
        <div class="touch-controls" id="touch-controls">
          <div class="touch-zone" id="touch-zone" role="presentation">
            <div class="touch-stick" id="touch-stick">
              <div class="touch-knob" id="touch-knob"></div>
            </div>
          </div>
          <div class="touch-buttons">
            <button type="button" class="touch-button" id="touch-shield" aria-label="Activate shield" data-i18n-label="touch.shield">
              <img src="assets/images/branding/hud-player-shield.svg" data-hud-icon="hud-player-shield.svg" alt="" width="28" height="28">
            </button>
            <button type="button" class="touch-button" id="touch-ion" aria-label="Fire Ion Pulse" data-i18n-label="touch.ion">
              <img src="assets/images/branding/hud-player-ion-pulse.svg" data-hud-icon="hud-player-ion-pulse.svg" alt="" width="28" height="28">
            </button>
            <button type="button" class="touch-button" id="touch-fire" aria-label="Fire StarBlaster" data-i18n-label="touch.fire" hidden>
              <img src="assets/images/branding/hud-player-star-blaster.svg" data-hud-icon="hud-player-star-blaster.svg" alt="" width="28" height="28">
            </button>
            <button type="button" class="touch-button" id="touch-beam" aria-label="Fire Nose Beam" data-i18n-label="touch.beam" hidden>
              <img src="assets/images/branding/hud-player-nose-beam.svg" data-hud-icon="hud-player-nose-beam.svg" alt="" width="28" height="28">
            </button>
          </div>
        </div>
      </div>
      <div id="announcer" class="visually-hidden" aria-live="polite" aria-atomic="true"></div>
    </main>

    <section class="scene" id="scene" aria-label="Cut scenes" data-i18n-label="settings.cutScenes" hidden>
      <div class="scene-screen" id="scene-screen" aria-hidden="true"></div>
      <div class="scene-caption" aria-hidden="true">
        <p class="scene-kicker" id="scene-kicker"></p>
        <p class="scene-title" id="scene-title"></p>
        <p class="scene-sub" id="scene-sub"></p>
      </div>
      <button class="scene-skip" id="scene-skip" type="button" data-i18n="scene.skip">Skip</button>
    </section>
    <dialog id="dlg-intro" class="cockpit" data-view="list" aria-labelledby="intro-title">
      <div class="cockpit-picture" aria-hidden="true"></div>
      <button type="button" class="cockpit-side" id="cockpit-map" data-side="map" aria-expanded="false" aria-controls="start-window"><b data-i18n="map.heading">Campaign map</b> <span id="cockpit-map-best"></span></button>
      <button type="button" class="cockpit-side" id="cockpit-pilot" data-side="pilot" aria-expanded="false" aria-controls="start-window"><b data-i18n="hud.pilot">Pilot</b> <span id="cockpit-pilot-name"></span> <span id="cockpit-best"></span> <span id="cockpit-holder"></span> <span class="cockpit-warning" id="cockpit-offline" hidden data-i18n="console.offline">No connection to the server</span></button>
      <div class="cockpit-plate" aria-hidden="true"></div>
      <div class="cockpit-logo" aria-hidden="true"></div>
      <section class="start-window" id="start-window" aria-labelledby="intro-title" tabindex="-1" autofocus>
        <div class="holo-head">
          <h2 id="intro-title" data-i18n="intro.heading">Ready, pilot?</h2>
          <button type="button" class="holo-close" id="start-close" aria-label="Close" data-i18n-label="settings.close"></button>
        </div>
        <div class="start-tabs" id="start-tabs" role="tablist" aria-labelledby="intro-title">
          <button type="button" role="tab" id="start-tab-pilot" aria-controls="start-pilot" aria-selected="true" data-i18n="hud.pilot">Pilot</button>
          <button type="button" role="tab" id="start-tab-map" aria-controls="start-map" aria-selected="false" data-i18n="map.heading">Campaign map</button>
        </div>
        <div class="start-page" id="start-pilot" role="tabpanel" aria-labelledby="start-tab-pilot" tabindex="0">
          <p itemprop="description" data-i18n="intro.body">Collect 10 Gold Stars to clear each level. Every 15th level is a boss. Beat a boss to unlock a power-up.</p>
          <p class="start-name">
            <label for="intro-name" data-i18n="intro.name">Pilot name</label>
            <input id="intro-name" name="name" type="text" maxlength="12" autocomplete="off" aria-describedby="intro-name-hint" spellcheck="false">
          </p>
          <p class="start-check">
            <input id="intro-assist" name="assist" type="checkbox">
            <label for="intro-assist" data-i18n="intro.assist">Assist mode (slower game, 2 extra lives, separate boards)</label>
          </p>
          <p class="form-error" id="intro-saves-error" role="alert"></p>
          <p class="cockpit-warning" id="start-offline" hidden data-i18n="console.offlineNote">No connection to the server. Signing in, shared scores and saved games do not work now. You can still play the campaign.</p>
          <button type="button" class="start-santa" id="intro-santa" hidden data-i18n="santa.heading">Santa Adventure</button>
          <p class="start-note"><span id="intro-account" hidden></span> <span id="intro-name-hint" data-i18n="intro.nameHint">1 to 12 letters, digits, spaces, - or _</span></p>
          <p class="start-note" data-i18n="intro.public">Names and scores on the shared leaderboard are public.</p>
        </div>
        <div class="start-page" id="start-map" role="tabpanel" aria-labelledby="start-tab-map" tabindex="0" hidden>
          <ol class="level-map" id="level-map"></ol>
          <p class="start-note" id="level-map-best" hidden></p>
        </div>
      </section>
      <div class="console-group" role="group" data-console="modes" aria-label="Game modes" data-i18n-label="console.modes">
        <button type="button" class="console-button" id="intro-start" data-icon="campaign" data-tone="gold"><span class="button-label" data-i18n="mode.campaign">Campaign</span></button>
        <button type="button" class="console-button" id="intro-endless" data-icon="survival" data-tone="gold"><span class="button-label" data-i18n="mode.survival">Survival</span><span class="button-lamp" aria-hidden="true"></span></button>
        <button type="button" class="console-button" id="console-home-team" aria-disabled="true" data-icon="hotseat-coop" data-tone="gold"><span class="button-label" data-i18n="mode.homeTeam">Home Team, coming later</span></button>
        <button type="button" class="console-button" id="console-team" aria-disabled="true" data-icon="network-coop" data-tone="gold"><span class="button-label" data-i18n="mode.team">Team, coming later</span></button>
        <button type="button" class="console-button" id="console-lemnet" aria-disabled="true" data-icon="lemnet" data-tone="gold"><span class="button-label" data-i18n="mode.lemnet">LemNet, coming later</span></button>
        <button type="button" class="console-button" id="console-lemnet-home-team" aria-disabled="true" data-icon="lemnet-home-team" data-tone="gold"><span class="button-label" data-i18n="mode.lemnetHomeTeam">LemNet Home Team, coming later</span></button>
        <button type="button" class="console-button" id="console-lemnet-team" aria-disabled="true" data-icon="lemnet-team" data-tone="gold"><span class="button-label" data-i18n="mode.lemnetTeam">LemNet Team, coming later</span></button>
      </div>
      <div class="console-group" role="group" data-console="player" aria-label="Player" data-i18n-label="console.player">
        <button type="button" class="console-button" id="intro-profile" hidden data-icon="profile"><span class="button-label" data-i18n="auth.profile">Profile</span></button>
        <button type="button" class="console-button" id="intro-hangar" data-icon="hangar"><span class="button-label" data-i18n="intro.hangar">Hangar</span></button>
        <button type="button" class="console-button" id="intro-scores" data-icon="high-scores"><span class="button-label" data-i18n="intro.scores">High scores</span></button>
      </div>
      <div class="console-group" role="group" data-console="account" aria-label="Account" data-i18n-label="console.account">
        <button type="button" class="console-button" id="intro-register" hidden data-icon="register"><span class="button-label" data-i18n="login.signup">Sign up</span></button>
        <button type="button" class="console-button" id="intro-signin" hidden data-icon="log-in"><span class="button-label" data-i18n="auth.signin">Sign in</span></button>
        <button type="button" class="console-button" id="intro-signout" hidden data-icon="log-out" data-tone="gold"><span class="button-label" data-i18n="auth.signout">Sign out</span></button>
      </div>
      <div class="console-group" role="group" data-console="help" aria-label="Help" data-i18n-label="console.help">
        <button type="button" class="console-button" id="intro-rules" data-icon="game-tips"><span class="button-label" data-i18n="intro.rules">How to play</span></button>
        <a class="console-button" id="intro-manual" href="manual.html" target="_blank" rel="noopener" data-i18n-href="link.manual" data-icon="game-manual"><span class="button-label" data-i18n="intro.manual">Full manual</span></a>
        <a class="console-button" id="intro-specs" href="src/docs/game-spec.html" target="_blank" rel="noopener" data-i18n-href="link.spec" data-icon="game-specs"><span class="button-label" data-i18n="console.specs">Game specifications</span></a>
      </div>
      <div class="console-group" role="group" data-console="tools" aria-label="Settings and tools" data-i18n-label="console.tools">
        <button type="button" class="console-button" id="intro-settings" data-icon="game-settings"><span class="button-label" data-i18n="intro.settings">Settings</span></button>
        <button type="button" class="console-button" id="intro-staff" hidden data-icon="admin-settings" data-tone="gold"><span class="button-label" data-i18n="staff.open">Staff tools</span></button>
      </div>
      <div class="console-group" role="group" data-console="sound" aria-label="Sound" data-i18n-label="console.sound">
        <button type="button" class="console-button" id="console-mute-music" aria-pressed="false" data-icon="mute-music"><span class="button-label" data-i18n="settings.musicMuted">Mute music</span></button>
        <button type="button" class="console-button" id="console-mute-all" aria-pressed="false" data-icon="mute-all"><span class="button-label" data-i18n="console.muteAll">Mute all</span></button>
      </div>
    </dialog>

    <dialog id="dlg-choice" class="choice-popup" aria-labelledby="choice-title">
      <form method="dialog" class="choice-form">
        <h2 id="choice-title" data-i18n="start.savedGames">Saved games</h2>
        <div class="choice-body">
          <p id="choice-text" hidden></p>
          <div id="choice-list" role="radiogroup" aria-labelledby="choice-title"></div>
          <p class="choice-warning" id="choice-warning" role="status"></p>
          <p class="choice" id="choice-assist" hidden>
            <input id="choice-assist-on" name="assist" type="checkbox">
            <label for="choice-assist-on" data-i18n="choice.assist">Assist mode (slower, 2 extra lives, own boards)</label>
          </p>
        </div>
        <div class="choice-actions">
          <button type="submit" value="ok" id="choice-confirm" data-i18n="choice.confirm">Continue</button>
          <button type="submit" value="" id="choice-cancel" data-i18n="choice.cancel">Cancel</button>
        </div>
      </form>
    </dialog>

    <dialog id="dlg-santa" class="holo" aria-labelledby="santa-title" aria-describedby="santa-body">
      <div class="holo-head">
        <h2 id="santa-title" data-i18n="santa.heading">Santa Adventure</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <form method="dialog" class="holo-form">
      <div class="holo-main">
        <div class="holo-tabs" role="tablist" aria-orientation="vertical" aria-labelledby="santa-title">
          <button type="button" role="tab" id="santa-tab-today" aria-controls="santa-today" aria-selected="true" autofocus data-i18n="santa.tab.today">Today</button>
          <button type="button" role="tab" id="santa-tab-board" aria-controls="santa-board-page" aria-selected="false" tabindex="-1" data-i18n="santa.board">Most Presents</button>
        </div>
        <div class="holo-page" id="santa-today" role="tabpanel" aria-labelledby="santa-tab-today">
          <div class="holo-body" role="group" aria-labelledby="santa-tab-today" tabindex="0">
            <p id="santa-body" class="holo-note" data-i18n="santa.body">Santa needs a pilot. Fly his ship through Survival, never run out of shots, and collect every Present you find. You have three lives a day, and a lost life takes you back to the start of the level.</p>
            <p id="santa-message" role="status"></p>
            <dl class="holo-facts" id="santa-facts"></dl>
          </div>
        </div>
        <div class="holo-page" id="santa-board-page" role="tabpanel" aria-labelledby="santa-tab-board" hidden>
          <div class="holo-body" role="group" aria-labelledby="santa-tab-board" tabindex="0">
            <div id="santa-board"></div>
          </div>
          <div class="holo-foot">
            <div class="holo-pager" data-list="santa-board" data-entries="tbody > tr">
              <button type="button" class="holo-button holo-turn" data-turn="previous" aria-label="Previous page" data-i18n-label="holo.previous"></button>
              <span class="holo-count" role="status"></span>
              <button type="button" class="holo-button holo-turn" data-turn="next" aria-label="Next page" data-i18n-label="holo.next"></button>
            </div>
          </div>
        </div>
      </div>
      <div class="holo-foot">
        <button type="submit" class="holo-button" value="cancel" id="santa-later" data-i18n="santa.later">Not now</button>
        <button type="submit" class="holo-button is-main" value="santa-modern" id="santa-modern" data-santa-play disabled data-i18n="santa.playModern">Play in Modern</button>
        <button type="submit" class="holo-button is-main" value="santa-futuristic" id="santa-futuristic" data-santa-play disabled data-i18n="santa.playFuturistic">Play in Futuristic</button>
      </div>
      </form>
    </dialog>

    <dialog id="dlg-opt-out" class="holo" aria-labelledby="opt-out-title" aria-describedby="opt-out-body" data-small>
      <div class="holo-head">
        <h2 id="opt-out-title" data-i18n="optOut.heading">Skip the campaign?</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <form method="dialog" class="holo-main is-solo">
        <div class="holo-page">
          <div class="holo-body">
            <p id="opt-out-body" data-i18n="optOut.body">You can play Survival now, but without the bonus perk at the start. You get that only after finishing the campaign.</p>
            <p data-i18n="optOut.kept">The campaign stays open: start it whenever you like.</p>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button" value="cancel" id="opt-out-cancel" data-i18n="optOut.cancel">Back</button>
            <button type="submit" class="holo-button is-main" value="confirm" id="opt-out-confirm" autofocus data-i18n="optOut.confirm">Start Survival</button>
          </div>
        </div>
      </form>
    </dialog>

    <dialog id="dlg-survival-account" class="holo" aria-labelledby="survival-account-title" aria-describedby="survival-account-body" data-small>
      <div class="holo-head">
        <h2 id="survival-account-title" data-i18n="survivalAccount.heading">Survival needs an account</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <form method="dialog" class="holo-main is-solo">
        <div class="holo-page">
          <div class="holo-body">
            <p id="survival-account-body" data-i18n="survivalAccount.body">Sign up to play Survival, or sign in if you have an account. You can bring the progress of this device with you.</p>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button" value="cancel" id="survival-account-cancel" data-i18n="optOut.cancel">Back</button>
            <button type="submit" class="holo-button" value="signin" id="survival-account-signin" data-i18n="auth.signin">Sign in</button>
            <button type="submit" class="holo-button is-main" value="register" id="survival-account-register" autofocus data-i18n="login.signup">Sign up</button>
          </div>
        </div>
      </form>
    </dialog>

    <dialog id="dlg-pause" class="holo" aria-labelledby="pause-title">
      <div class="holo-head">
        <h2 id="pause-title" data-i18n="pause.heading">Paused</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <form method="dialog" class="holo-main is-solo">
        <div class="holo-page">
          <div class="holo-body holo-halves">
            <div class="holo-big">
              <button type="submit" class="holo-button is-main" value="resume" autofocus data-i18n="pause.resume">Resume</button>
              <button type="button" class="holo-button" id="pause-save" hidden><span data-i18n="slots.saveButton">Save game</span> <small id="pause-tokens"></small></button>
              <button type="button" class="holo-button" id="pause-settings" data-i18n="intro.settings">Settings</button>
              <button type="submit" class="holo-button" value="quit" data-i18n="pause.quit">Quit to title</button>
            </div>
            <div class="holo-side">
              <h3 data-i18n="pause.thisRun">This run</h3>
              <dl class="holo-facts" id="pause-facts"></dl>
              <p class="holo-row touch-mute">
                <label for="pause-muted" data-i18n="settings.muted">Mute all sound</label>
                <input id="pause-muted" name="muted" type="checkbox">
              </p>
              <p id="pause-saved" role="status"></p>
            </div>
          </div>
        </div>
      </form>
    </dialog>

    <dialog id="dlg-warp" class="holo" aria-labelledby="warp-title" data-small>
      <div class="holo-head">
        <h2 id="warp-title" data-i18n="warp.heading">Warp</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <form method="dialog" class="holo-main is-solo" id="warp-form">
        <div class="holo-page">
          <div class="holo-body">
            <p class="holo-row">
              <label for="warp-level" data-i18n="warp.level">Level to jump to</label>
              <input id="warp-level" name="level" type="number" min="1" step="1" inputmode="numeric" autocomplete="off" required autofocus>
            </p>
            <p class="form-error" id="warp-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button is-main" value="warp" data-i18n="warp.go">Warp</button>
          </div>
        </div>
      </form>
    </dialog>

    <dialog id="dlg-over" class="holo" aria-labelledby="over-title">
      <div class="holo-head">
        <h2 id="over-title" data-i18n="over.heading">Game over</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <form method="dialog" class="holo-main is-solo">
        <div class="holo-page">
          <div class="holo-body">
            <div class="ending ending-fallen">
              <span class="ending-stars"></span>
              <span class="fallen-ship"></span>
              <span class="ember ember-1"></span>
              <span class="ember ember-2"></span>
              <span class="ember ember-3"></span>
              <span class="ember ember-4"></span>
              <span class="ember ember-5"></span>
              <span class="ember ember-6"></span>
              <span class="ember ember-7"></span>
              <span class="ember ember-8"></span>
              <p class="ending-line" data-i18n="over.epitaph">The StarEaters fell. Their light still drifts among the stars.</p>
            </div>
            <dl class="holo-tiles is-three" id="over-tiles"></dl>
            <p id="over-status" role="status"></p>
            <p id="over-note" hidden></p>
            <dl class="holo-line" id="over-summary" hidden></dl>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button" value="finish" id="over-finish" data-i18n="over.back">Back to the cockpit</button>
            <button type="submit" class="holo-button is-main" value="again" id="over-again" data-i18n="over.again">Play again</button>
            <button type="submit" value="continue" class="holo-button is-main" id="over-continue" hidden>Continue</button>
          </div>
        </div>
      </form>
    </dialog>

    <dialog id="dlg-end" class="holo" aria-labelledby="end-title">
      <div class="holo-head">
        <h2 id="end-title" data-i18n="end.heading">The End</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <form method="dialog" class="holo-main is-solo">
        <div class="holo-page">
          <div class="holo-body">
            <div class="ending ending-victory">
              <span class="ending-stars"></span>
              <span class="victory-ship"></span>
              <span class="firework firework-1"></span>
              <span class="firework firework-2"></span>
              <span class="firework firework-3"></span>
              <span class="firework firework-4"></span>
              <span class="firework firework-5"></span>
              <span class="firework firework-6"></span>
              <span class="threat-eye"></span>
              <p class="ending-line ending-omen" data-i18n="end.omen">Far past the last star, something opens its eye.</p>
            </div>
            <p data-i18n="end.body">The Cosmic Horror is defeated. Every new Survival run now starts with a bonus perk.</p>
            <dl class="holo-tiles is-three" id="end-tiles"></dl>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button" value="restart" data-i18n="end.restart">Restart campaign</button>
            <button type="submit" class="holo-button is-main" value="endless" autofocus data-i18n="end.endless">Continue into Survival</button>
          </div>
        </div>
      </form>
    </dialog>

    <dialog id="dlg-scores" class="holo" aria-labelledby="scores-title">
      <div class="holo-head">
        <h2 id="scores-title" data-i18n="scores.heading">High scores</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <div class="holo-main">
        <div class="holo-tabs" role="tablist" aria-orientation="vertical" aria-labelledby="scores-title">
          <button type="button" role="tab" id="tab-campaign" aria-controls="scores-panel" aria-selected="true" data-board="campaign" autofocus data-i18n="scores.campaign">Campaign</button>
          <button type="button" role="tab" id="tab-endless" aria-controls="scores-panel" aria-selected="false" tabindex="-1" data-board="endless" data-i18n="scores.endless">Survival</button>
          <button type="button" role="tab" id="tab-weekly" aria-controls="scores-panel" aria-selected="false" tabindex="-1" data-board="weekly" data-i18n="scores.weekly">Weekly</button>
          <button type="button" role="tab" id="tab-assist" aria-controls="scores-panel" aria-selected="false" tabindex="-1" data-board="assist" data-i18n="scores.assist">Assist</button>
          <button type="button" role="tab" id="tab-device" aria-controls="scores-panel" aria-selected="false" tabindex="-1" data-board="device" data-i18n="scores.device">This device</button>
          <button type="button" role="tab" id="tab-santa" aria-controls="scores-panel" aria-selected="false" tabindex="-1" data-board="santa" hidden data-i18n="santa.heading">Santa Adventure</button>
        </div>
        <div class="holo-page" id="scores-panel" role="tabpanel" aria-labelledby="tab-campaign">
          <div class="holo-body">
            <p id="scores-status" role="status"></p>
            <div id="scores-tables"></div>
          </div>
          <div class="holo-foot">
            <div class="holo-pager" data-list="scores-tables" data-entries="tbody > tr" data-count="entries">
              <button type="button" class="holo-button holo-turn" data-turn="previous" aria-label="Previous page" data-i18n-label="holo.previous"></button>
              <span class="holo-count" role="status"></span>
              <button type="button" class="holo-button holo-turn" data-turn="next" aria-label="Next page" data-i18n-label="holo.next"></button>
            </div>
          </div>
        </div>
      </div>
    </dialog>

    <dialog id="dlg-hangar" class="holo" aria-labelledby="hangar-title">
      <div class="holo-head">
        <h2 id="hangar-title" data-i18n="hangar.heading">Hangar</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <div class="holo-main is-solo">
        <div class="holo-page">
          <div class="holo-body" id="hangar-pages">
            <div class="hangar-intro" data-entry>
              <p id="hangar-signin" data-i18n="ship.signIn">Sign in to choose the look of your ship and its weapons.</p>
              <h3 data-i18n="hangar.progress.heading">Weapon mastery</h3>
              <p data-i18n="hangar.note">Weapons grow with use during your Survival run; a new run starts them over, and badges stay. The campaign always uses the starting values.</p>
              <p id="hangar-summary"></p>
            </div>
            <div id="hangar-tables"></div>
          </div>
          <div class="holo-foot">
            <div class="holo-pager" data-list="hangar-pages" data-entries="[data-entry]">
              <button type="button" class="holo-button holo-turn" data-turn="previous" aria-label="Previous page" data-i18n-label="holo.previous"></button>
              <span class="holo-count" role="status"></span>
              <button type="button" class="holo-button holo-turn" data-turn="next" aria-label="Next page" data-i18n-label="holo.next"></button>
            </div>
          </div>
        </div>
      </div>
    </dialog>

    <dialog id="dlg-bay" class="hangar-bay" aria-labelledby="bay-title">
      <div class="bay-stage">
        <h2 class="bay-title" id="bay-title" data-i18n="bay.heading">Pimp your Ride</h2>
        <div class="bay-window" id="bay-window">
          <div class="bay-film" id="bay-film"></div>
          <button type="button" class="bay-hold" id="bay-hold" aria-label="Pause the ship"></button>
          <button type="button" class="bay-arrow bay-arrow-left" id="bay-previous" aria-label="Previous ship" data-i18n-label="bay.previousShip"></button>
          <button type="button" class="bay-arrow bay-arrow-right" id="bay-next" aria-label="Next ship" data-i18n-label="bay.nextShip"></button>
          <span class="bay-mark" id="bay-mark" hidden></span>
        </div>
        <div class="bay-bubble" id="bay-bubble" hidden>
          <div class="bay-card-head">
            <button type="button" class="bay-card-turn" id="bay-card-previous" aria-label="Previous card" data-i18n-label="bay.previousCard">&lsaquo;</button>
            <p class="bay-card-heading" aria-live="polite"><span class="visually-hidden" id="bay-card-part"></span> <span id="bay-card-count"></span> <strong id="bay-card-title"></strong></p>
            <button type="button" class="bay-card-turn" id="bay-card-next" aria-label="Next card" data-i18n-label="bay.nextCard">&rsaquo;</button>
          </div>
          <dl class="bay-card-rows" id="bay-card-rows"></dl>
          <div class="bay-card-meter" id="bay-card-meter"></div>
        </div>
        <div class="bay-panel">
          <h3 class="bay-name"><span class="bay-emblem" aria-hidden="true"></span><span id="bay-ship-name">Hunter</span> <span class="bay-in-use" id="bay-in-use"></span></h3>
          <div class="bay-parts" role="group" aria-label="Ship parts" data-i18n-label="bay.parts">
            <button type="button" class="bay-part" id="bay-part-hull" aria-pressed="false"><span class="bay-part-picture" aria-hidden="true"></span><span class="bay-part-name" data-i18n="bay.part.hull">Hull</span></button>
            <button type="button" class="bay-part" id="bay-part-shield" aria-pressed="false"><span class="bay-part-picture" aria-hidden="true"></span><span class="bay-part-name" data-i18n="bay.part.shield">Shield</span></button>
            <button type="button" class="bay-part" id="bay-part-engines" aria-pressed="false"><span class="bay-part-picture" aria-hidden="true"></span><span class="bay-part-name" data-i18n="bay.part.engines">Engines</span></button>
            <button type="button" class="bay-part" id="bay-part-blasters" aria-pressed="false"><span class="bay-part-picture" aria-hidden="true"></span><span class="bay-part-name" data-i18n="bay.part.blasters">Blasters</span></button>
            <button type="button" class="bay-part" id="bay-part-lasers" aria-pressed="false"><span class="bay-part-picture" aria-hidden="true"></span><span class="bay-part-name" data-i18n="bay.part.lasers">Lasers</span></button>
            <button type="button" class="bay-part" id="bay-part-ion" aria-pressed="false"><span class="bay-part-picture" aria-hidden="true"></span><span class="bay-part-name bay-name-long" data-i18n="bay.part.ion">Ion Core</span><span class="bay-part-name bay-name-short" data-i18n="bay.part.ionShort">Ion Core</span></button>
          </div>
          <div class="bay-effects" id="bay-effects" role="group" aria-label="Weapon effects" data-i18n-label="bay.effects">
            <p class="bay-effect"><label for="bay-effect-blaster" data-i18n="bay.part.blasters">Blasters</label> <select id="bay-effect-blaster" autocomplete="off"></select> <span class="effect-picture effect-picture-shot" id="bay-picture-blaster" aria-hidden="true"></span></p>
            <p class="bay-effect"><label for="bay-effect-beam" data-i18n="bay.part.lasers">Lasers</label> <select id="bay-effect-beam" autocomplete="off"></select> <span class="effect-picture effect-picture-beam" id="bay-picture-beam" aria-hidden="true"></span></p>
            <p class="bay-effect"><label for="bay-effect-ion" data-i18n="bay.part.ion">Ion Core</label> <select id="bay-effect-ion" autocomplete="off"></select> <span class="effect-picture effect-picture-burst" id="bay-picture-ion" aria-hidden="true"></span></p>
          </div>
          <div class="bay-colours" id="bay-colours" role="group" aria-labelledby="bay-colours-heading" hidden>
            <h4 class="bay-colours-heading" id="bay-colours-heading" data-i18n="bay.colours">Colours</h4>
            <label class="bay-colour"><input id="bay-colour-hull" type="color" value="#dcc300" autocomplete="off"><span class="bay-colour-name" id="bay-colour-hull-name">Hull</span></label>
            <label class="bay-colour bay-colour-more"><input id="bay-colour-decal" type="color" value="#dcc300" autocomplete="off"><span class="bay-colour-name" data-i18n="bay.decal">Decal</span></label>
            <button type="button" class="bay-colour bay-colour-more" id="bay-no-decal" aria-pressed="false" aria-label="No decal" data-i18n-label="ship.noDecal"><span class="bay-no-colour" aria-hidden="true"></span><span class="bay-colour-name" data-i18n="bay.noDecal">No decal</span></button>
            <label class="bay-colour bay-colour-more"><input id="bay-colour-blaster" type="color" value="#dcc300" autocomplete="off"><span class="bay-colour-name" data-i18n="bay.part.blasters">Blasters</span></label>
            <label class="bay-colour bay-colour-more"><input id="bay-colour-beam" type="color" value="#dcc300" autocomplete="off"><span class="bay-colour-name" data-i18n="bay.part.lasers">Lasers</span></label>
            <label class="bay-colour bay-colour-more"><input id="bay-colour-ion" type="color" value="#dcc300" autocomplete="off"><span class="bay-colour-name" data-i18n="bay.part.ionShort">Ion Core</span></label>
          </div>
          <p class="bay-note" id="bay-note" role="status"></p>
          <button type="button" class="bay-select" id="bay-select" data-i18n="bay.select">Select this configuration</button>
          <p class="bay-message" id="bay-message" role="status"></p>
        </div>
        <button type="button" class="bay-close" id="bay-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
    </dialog>

    <dialog id="dlg-account" class="holo" aria-labelledby="account-title">
      <div class="holo-head">
        <h2 id="account-title" data-i18n="login.heading">Sign in</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <div class="holo-main">
        <div class="holo-tabs" role="tablist" aria-orientation="vertical" aria-labelledby="account-title">
          <button type="button" role="tab" id="account-tab-login" aria-controls="login-page" aria-selected="true" data-i18n="login.heading">Sign in</button>
          <button type="button" role="tab" id="account-tab-signup" aria-controls="signup-page" aria-selected="false" tabindex="-1" data-i18n="login.signup">Sign up</button>
        </div>
        <div class="holo-page" id="login-page" role="tabpanel" aria-labelledby="account-tab-login">
          <form class="holo-form" id="login-form">
          <div class="holo-body">
          <p class="holo-row">
            <label for="login-email" data-i18n="auth.email">Email</label>
            <input id="login-email" name="email" type="email" required maxlength="254" autocomplete="username" spellcheck="false" autofocus>
          </p>
          <p class="holo-row">
            <label for="login-password" data-i18n="auth.password">Password</label>
            <input id="login-password" name="password" type="password" required maxlength="128" autocomplete="current-password">
          </p>
          <p class="holo-links">
            <button type="button" id="login-forgot" data-step="forgot-page" data-i18n="login.forgot">Forgot password?</button>
            <button type="button" id="login-link" data-i18n="login.link">Email me a sign-in link</button>
          </p>
          <p class="form-error" id="login-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button is-main" data-i18n="login.submit">Sign in</button>
          </div>
          </form>
        </div>
        <div class="holo-page" id="signup-page" role="tabpanel" aria-labelledby="account-tab-signup" data-title="signup.heading" hidden>
          <form class="holo-form" id="signup-form">
          <div class="holo-body">
          <p class="holo-row">
            <label for="signup-email" data-i18n="auth.email">Email</label>
            <input id="signup-email" name="email" type="email" required maxlength="254" autocomplete="email" spellcheck="false">
          </p>
          <p class="holo-row">
            <label for="signup-consent" data-i18n="signup.consent">Send me a one-time sign-in link to finish creating my account.</label>
            <input id="signup-consent" name="consent" type="checkbox" required>
          </p>
          <p class="holo-row">
            <label for="signup-age" data-i18n="signup.age">I am 16 or older.</label>
            <input id="signup-age" name="age16" type="checkbox" required>
          </p>
          <p><a href="legal.html" target="_blank" rel="noopener" data-i18n="signup.legal" data-i18n-href="link.legal">Terms and Privacy Notice</a></p>
          <p class="form-error" id="signup-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button is-main" data-i18n="signup.submit">Send link</button>
          </div>
          </form>
        </div>
        <div class="holo-page" id="forgot-page" role="group" aria-labelledby="account-title" data-of="account-tab-login" data-title="forgot.heading" hidden>
          <form class="holo-form" id="forgot-form">
          <div class="holo-body">
          <p data-i18n="forgot.body">Enter your email and we will send a link to set a new password.</p>
          <p class="holo-row">
            <label for="forgot-email" data-i18n="auth.email">Email</label>
            <input id="forgot-email" name="email" type="email" required maxlength="254" autocomplete="email" spellcheck="false">
          </p>
          <p class="form-error" id="forgot-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="login-page" data-i18n="holo.back">Back</button>
            <button type="submit" class="holo-button is-main" data-i18n="signup.submit">Send link</button>
          </div>
          </form>
        </div>
        <div class="holo-page" id="setup-page" role="group" aria-labelledby="account-title" data-of="account-tab-signup" data-title="setup.heading" hidden>
          <form class="holo-form" id="setup-form">
          <div class="holo-body">
          <p class="holo-row">
            <label for="setup-nickname" data-i18n="setup.nickname">Nickname</label>
            <input id="setup-nickname" name="nickname" type="text" required minlength="3" maxlength="12" autocomplete="off" spellcheck="false" aria-describedby="setup-nickname-hint">
            <small id="setup-nickname-hint" data-i18n="setup.nicknameHint">3 to 12 letters, digits, spaces, - or _</small>
          </p>
          <p class="holo-row">
            <label for="setup-password" data-i18n="auth.password">Password</label>
            <input id="setup-password" name="password" type="password" required minlength="12" maxlength="128" autocomplete="new-password" aria-describedby="setup-password-hint">
            <small id="setup-password-hint" data-i18n="setup.passwordHint">At least 12 characters. A phrase of several words is easy to remember.</small>
          </p>
          <p class="holo-row">
            <label for="setup-public" data-i18n="setup.public">Show my profile to other players</label>
            <input id="setup-public" name="public" type="checkbox">
          </p>
          <div id="setup-consents" hidden>
          <p class="holo-row">
            <label for="setup-consent" data-i18n="setup.consent">I accept the Terms and the Privacy Notice.</label>
            <input id="setup-consent" name="consent" type="checkbox">
          </p>
          <p class="holo-row">
            <label for="setup-age" data-i18n="signup.age">I am 16 or older.</label>
            <input id="setup-age" name="age16" type="checkbox">
          </p>
            <p><a href="legal.html" target="_blank" rel="noopener" data-i18n="signup.legal" data-i18n-href="link.legal">Terms and Privacy Notice</a></p>
          </div>
          <p class="form-error" id="setup-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button is-main" data-i18n="setup.submit">Save and continue</button>
          </div>
          </form>
        </div>
        <div class="holo-page" id="reset-page" role="group" aria-labelledby="account-title" data-of="account-tab-login" data-title="reset.heading" hidden>
          <form class="holo-form" id="reset-form">
          <div class="holo-body">
          <label class="visually-hidden" for="reset-username">Account email</label>
          <input id="reset-username" class="visually-hidden" type="email" name="username" autocomplete="username" tabindex="-1" aria-hidden="true">
          <p class="holo-row">
            <label for="reset-password" data-i18n="auth.password">Password</label>
            <input id="reset-password" name="password" type="password" required minlength="12" maxlength="128" autocomplete="new-password" aria-describedby="reset-password-hint">
            <small id="reset-password-hint" data-i18n="setup.passwordHint">At least 12 characters. A phrase of several words is easy to remember.</small>
          </p>
          <p class="form-error" id="reset-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button is-main" data-i18n="reset.submit">Save password</button>
          </div>
          </form>
        </div>
      </div>
    </dialog>

    <dialog id="dlg-profile" class="holo" aria-labelledby="profile-title">
      <div class="holo-head">
        <h2 id="profile-title" data-i18n="auth.profile">Profile</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <div class="holo-main">
        <div class="holo-tabs" role="tablist" aria-orientation="vertical" aria-labelledby="profile-title">
          <button type="button" role="tab" id="profile-tab-pilot" aria-controls="profile-page" aria-selected="true" autofocus data-i18n="hud.pilot">Pilot</button>
          <button type="button" role="tab" id="profile-tab-stats" aria-controls="profile-stats" aria-selected="false" tabindex="-1" data-i18n="stats.heading">Statistics</button>
          <button type="button" role="tab" id="profile-tab-badges" aria-controls="profile-badges" aria-selected="false" tabindex="-1" data-i18n="profile.tab.badges">Badges</button>
          <button type="button" role="tab" id="profile-tab-locker" aria-controls="profile-locker" aria-selected="false" tabindex="-1" data-i18n="locker.tab">Footlocker</button>
          <button type="button" role="tab" id="profile-tab-account" aria-controls="profile-account" aria-selected="false" tabindex="-1" data-i18n="auth.messageHeading">Account</button>
        </div>
        <div class="holo-page" id="profile-page" role="tabpanel" aria-labelledby="profile-tab-pilot">
          <form class="holo-form" id="profile-form">
          <div class="holo-body">
          <div class="holo-person">
            <button type="button" class="profile-avatar" id="profile-avatar" data-step="portrait-page" aria-label="Enlarge the picture" data-i18n-label="pilot.enlarge"></button>
            <div>
              <h3><span class="rank-icon" id="profile-rank" data-rank="rookie" aria-hidden="true"><canvas class="rank-sign" id="profile-rank-sign"></canvas></span> <span id="profile-name">Profile</span></h3>
              <p id="profile-meta"></p>
              <button type="button" class="holo-button" id="profile-reroll" data-i18n="profile.reroll">New avatar</button>
              <p class="pilot-status" id="profile-pilot-status" role="status"></p>
            </div>
          </div>
          <p class="holo-row">
            <label for="profile-nickname" data-i18n="setup.nickname">Nickname</label>
            <input id="profile-nickname" name="nickname" type="text" required minlength="3" maxlength="12" autocomplete="off" spellcheck="false" aria-describedby="profile-nickname-hint">
            <small id="profile-nickname-hint"></small>
          </p>
          <p class="holo-row">
            <label for="profile-country" data-i18n="profile.country">Country</label>
            <select id="profile-country" name="country" autocomplete="country-name"></select>
          </p>
          <p class="holo-row">
            <label for="profile-style" data-i18n="settings.style">Style</label>
            <select id="profile-style" name="visualStyle" autocomplete="off" aria-describedby="profile-style-lock">
              <option value="retro" data-i18n="settings.style.retro">Retro 8-bit</option>
              <option value="modern" data-i18n="settings.style.modern">Modern 2D</option>
              <option value="futuristic" data-i18n="settings.style.futuristic">Futuristic 3D</option>
            </select>
            <small id="profile-style-lock" data-i18n="settings.style.lockedFuturistic">Unlocks as an Ace: clear the campaign while signed in</small>
          </p>
          <p class="holo-row">
            <label for="profile-public" data-i18n="setup.public">Show my profile to other players</label>
            <input id="profile-public" name="public" type="checkbox">
          </p>
          </div>
          <div class="holo-foot">
            <p class="form-error" id="profile-error" role="alert"></p>
            <button type="submit" class="holo-button is-main" data-i18n="profile.save">Save profile</button>
          </div>
          </form>
        </div>
        <div class="holo-page" id="profile-stats" role="tabpanel" aria-labelledby="profile-tab-stats" hidden>
          <div class="holo-body">
            <p id="stats-status" role="status"></p>
            <dl class="holo-tiles" id="stats-list"></dl>
            <p class="holo-note" id="stats-streak"></p>
          </div>
        </div>
        <div class="holo-page" id="profile-badges" role="tabpanel" aria-labelledby="profile-tab-badges" hidden>
          <div class="holo-body">
            <p class="holo-note" id="stats-picked"></p>
            <ul class="holo-badges" id="stats-badges"></ul>
          </div>
          <div class="holo-foot">
            <p class="holo-badge-text" id="stats-badge-text"></p>
            <p class="form-error" id="stats-badges-error" role="status"></p>
            <div class="holo-pager" data-list="stats-badges" data-entries="li">
              <button type="button" class="holo-button holo-turn" data-turn="previous" aria-label="Previous page" data-i18n-label="holo.previous"></button>
              <span class="holo-count" role="status"></span>
              <button type="button" class="holo-button holo-turn" data-turn="next" aria-label="Next page" data-i18n-label="holo.next"></button>
            </div>
          </div>
        </div>
        <div class="holo-page" id="portrait-page" role="group" aria-labelledby="profile-title" data-of="profile-tab-pilot" data-title="pilot.picture" hidden>
          <button type="button" class="portrait-full" id="portrait-full" data-back="profile-page" aria-label="Make the picture small again" data-i18n-label="pilot.shrink"></button>
        </div>
        <div class="holo-page" id="profile-locker" role="tabpanel" aria-labelledby="profile-tab-locker" hidden>
          <div class="holo-body" role="group" aria-labelledby="profile-tab-locker" tabindex="0">
            <ul class="locker">
              <li data-token="save">
                <canvas data-item="saveToken" width="48" height="48" aria-hidden="true"></canvas>
                <h3 data-i18n="item.saveToken">Save Token</h3>
                <b class="locker-count"></b>
                <p data-i18n="item.saveToken.text">Saves your Survival run. Found in Survival.</p>
              </li>
              <li data-token="load">
                <canvas data-item="loadToken" width="48" height="48" aria-hidden="true"></canvas>
                <h3 data-i18n="item.loadToken">Load Token</h3>
                <b class="locker-count"></b>
                <p data-i18n="item.loadToken.text">Loads a saved run. Found in Survival.</p>
              </li>
              <li data-token="nickname">
                <canvas data-item="nickToken" width="48" height="48" aria-hidden="true"></canvas>
                <h3 id="locker-nickname" data-i18n="item.nickToken">Nickname Token</h3>
                <b class="locker-count"></b>
                <p data-i18n="item.nickToken.text">Changes your nickname. A new one every 30 days.</p>
                <button type="button" class="holo-button" data-step="profile-page" data-focus="profile-nickname" aria-describedby="locker-nickname"><span data-i18n="locker.use">Use</span></button>
              </li>
              <li data-token="pilot">
                <canvas data-item="pilotToken" width="48" height="48" aria-hidden="true"></canvas>
                <h3 id="locker-pilot" data-i18n="item.pilotToken">Pilot Change Token</h3>
                <b class="locker-count"></b>
                <p data-i18n="item.pilotToken.text">Draws a new pilot. Very rare, found in every mode.</p>
                <button type="button" class="holo-button" data-step="profile-page" data-focus="profile-reroll" aria-describedby="locker-pilot"><span data-i18n="locker.use">Use</span></button>
              </li>
            </ul>
          </div>
        </div>
        <div class="holo-page" id="profile-account" role="tabpanel" aria-labelledby="profile-tab-account" hidden>
          <div class="holo-body">
          <button type="button" class="holo-go" data-step="password-page"><span data-i18n="profile.passwordHeading">Change password</span></button>
          <button type="button" class="holo-go" data-step="email-page"><span data-i18n="profile.emailHeading">Change email</span> <small id="profile-email"></small></button>
          <button type="button" class="holo-go" data-step="profile-devices"><span data-i18n="profile.devices">Signed-in devices</span> <small id="profile-device-count"></small></button>
          <button type="button" class="holo-go" id="profile-export"><span data-i18n="profile.export">Download my data</span></button>
          <button type="button" class="holo-go is-danger" id="profile-delete" data-step="delete-page"><span data-i18n="profile.delete">Delete account</span></button>
          <p class="form-error" id="data-error" role="alert"></p>
          </div>
        </div>
        <div class="holo-page" id="password-page" role="group" aria-labelledby="profile-title" data-of="profile-tab-account" data-title="profile.passwordHeading" hidden>
          <form class="holo-form" id="password-form">
          <div class="holo-body">
          <label class="visually-hidden" for="password-username">Account email</label>
          <input id="password-username" class="visually-hidden" type="email" name="username" autocomplete="username" tabindex="-1" aria-hidden="true">
          <p class="holo-row">
            <label for="password-current" data-i18n="profile.currentPassword">Current password</label>
            <input id="password-current" name="current" type="password" required maxlength="128" autocomplete="current-password">
          </p>
          <p class="holo-row">
            <label for="password-next" data-i18n="profile.newPassword">New password</label>
            <input id="password-next" name="next" type="password" required minlength="12" maxlength="128" autocomplete="new-password" aria-describedby="password-next-hint">
            <small id="password-next-hint" data-i18n="setup.passwordHint">At least 12 characters. A phrase of several words is easy to remember.</small>
          </p>
          <p class="form-error" id="password-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="profile-account" data-i18n="holo.back">Back</button>
            <button type="submit" class="holo-button is-main" data-i18n="reset.submit">Save password</button>
          </div>
          </form>
        </div>
        <div class="holo-page" id="email-page" role="group" aria-labelledby="profile-title" data-of="profile-tab-account" data-title="profile.emailHeading" hidden>
          <form class="holo-form" id="email-form">
          <div class="holo-body">
          <label class="visually-hidden" for="email-username">Account email</label>
          <input id="email-username" class="visually-hidden" type="email" name="username" autocomplete="username" tabindex="-1" aria-hidden="true">
          <p class="holo-row">
            <label for="email-new" data-i18n="profile.newEmail">New email</label>
            <input id="email-new" name="email" type="email" required maxlength="254" autocomplete="email" spellcheck="false">
          </p>
          <p class="holo-row">
            <label for="email-password" data-i18n="profile.currentPassword">Current password</label>
            <input id="email-password" name="password" type="password" required maxlength="128" autocomplete="current-password">
          </p>
          <p class="form-error" id="email-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="profile-account" data-i18n="holo.back">Back</button>
            <button type="submit" class="holo-button is-main" data-i18n="signup.submit">Send link</button>
          </div>
          </form>
        </div>
        <div class="holo-page" id="profile-devices" role="group" aria-labelledby="profile-title" data-of="profile-tab-account" data-title="profile.devices" hidden>
          <div class="holo-body">
          <ul class="holo-list" id="profile-sessions"></ul>
          <p class="form-error" id="devices-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="profile-account" data-i18n="holo.back">Back</button>
            <button type="button" class="holo-button" id="profile-signout-all" data-i18n="profile.signOutAll">Sign out everywhere</button>
            <div class="holo-pager" data-list="profile-sessions" data-entries="li">
              <button type="button" class="holo-button holo-turn" data-turn="previous" aria-label="Previous page" data-i18n-label="holo.previous"></button>
              <span class="holo-count" role="status"></span>
              <button type="button" class="holo-button holo-turn" data-turn="next" aria-label="Next page" data-i18n-label="holo.next"></button>
            </div>
          </div>
        </div>
        <div class="holo-page" id="delete-page" role="group" aria-labelledby="profile-title" data-of="profile-tab-account" data-title="delete.heading" hidden>
          <form class="holo-form" id="delete-form">
          <div class="holo-body">
          <label class="visually-hidden" for="delete-username">Account email</label>
          <input id="delete-username" class="visually-hidden" type="email" name="username" autocomplete="username" tabindex="-1" aria-hidden="true">
          <p data-i18n="delete.body">Your profile, saves, statistics and sign-ins are removed at once and cannot be restored. Leaderboard scores stay, shown as a deleted pilot.</p>
          <p class="holo-row">
            <label for="delete-password" data-i18n="profile.currentPassword">Current password</label>
            <input id="delete-password" name="password" type="password" required maxlength="128" autocomplete="current-password">
          </p>
          <p class="holo-row">
            <label for="delete-confirm" data-i18n="delete.confirm">I understand this cannot be undone.</label>
            <input id="delete-confirm" name="confirm" type="checkbox" required>
          </p>
          <p class="form-error" id="delete-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button is-main" data-back="profile-account" id="delete-cancel" data-i18n="delete.cancel">Keep my account</button>
            <button type="submit" class="holo-button is-danger" data-i18n="delete.submit">Delete my account</button>
          </div>
          </form>
        </div>
      </div>
    </dialog>

    <dialog id="dlg-staff" class="holo" aria-labelledby="staff-title">
      <div class="holo-head">
        <h2 id="staff-title" data-i18n="staff.heading">Staff tools</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <div class="holo-main">
        <div class="holo-side">
          <div class="holo-tabs" role="tablist" aria-orientation="vertical" aria-labelledby="staff-title">
            <button type="button" role="tab" id="staff-tab-players" aria-controls="staff-search-page" aria-selected="true" autofocus data-i18n="staff.users">Players</button>
            <button type="button" role="tab" id="staff-tab-scores" aria-controls="staff-scores-page" aria-selected="false" tabindex="-1" data-i18n="staff.tab.scores">Scores</button>
            <button type="button" role="tab" id="staff-tab-invite" aria-controls="staff-invite-page" aria-selected="false" tabindex="-1" data-i18n="staff.tab.invite">Invite</button>
            <button type="button" role="tab" id="staff-tab-audit" aria-controls="staff-audit-page" aria-selected="false" tabindex="-1" data-i18n="staff.audit">Audit log</button>
            <button type="button" role="tab" id="staff-tab-tools" aria-controls="staff-tools" aria-selected="false" tabindex="-1" data-i18n="staff.tab.tools">Test tools</button>
            <button type="button" role="tab" id="staff-tab-security" aria-controls="staff-security" aria-selected="false" tabindex="-1" data-i18n="staff.tab.security">Security</button>
          </div>
          <a class="holo-link" id="staff-sandbox" href="sandbox/starship-sandbox.html" target="_blank" rel="noopener" data-i18n="staff.sandbox" hidden>Sandbox</a>
        </div>
        <div class="holo-page" id="staff-search-page" role="tabpanel" aria-labelledby="staff-tab-players">
          <form class="holo-form" id="staff-search-form" role="search">
          <div class="holo-body">
          <p class="holo-row is-search">
            <label for="staff-query" data-i18n="staff.query">Nickname starts with (admins: or an exact email)</label>
            <input id="staff-query" name="q" type="search" maxlength="64" autocomplete="off" spellcheck="false">
            <button type="submit" class="holo-button" data-i18n="staff.search">Search</button>
          </p>
          <ul class="holo-list" id="staff-results"></ul>
          <p class="form-error" id="staff-search-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <div class="holo-pager" data-list="staff-results" data-entries="li">
              <button type="button" class="holo-button holo-turn" data-turn="previous" aria-label="Previous page" data-i18n-label="holo.previous"></button>
              <span class="holo-count" role="status"></span>
              <button type="button" class="holo-button holo-turn" data-turn="next" aria-label="Next page" data-i18n-label="holo.next"></button>
            </div>
          </div>
          </form>
        </div>
        <div class="holo-page" id="staff-scores-page" role="tabpanel" aria-labelledby="staff-tab-scores" hidden>
          <div class="holo-body">
            <h3 id="staff-scores-title" hidden>Player</h3>
            <p class="holo-note" id="staff-scores-none" data-i18n="staff.pickFirst">Open a player first. Their latest scores appear here.</p>
            <ul class="holo-list" id="staff-scores"></ul>
          <p class="form-error" id="staff-scores-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <div class="holo-pager" data-list="staff-scores" data-entries="li">
              <button type="button" class="holo-button holo-turn" data-turn="previous" aria-label="Previous page" data-i18n-label="holo.previous"></button>
              <span class="holo-count" role="status"></span>
              <button type="button" class="holo-button holo-turn" data-turn="next" aria-label="Next page" data-i18n-label="holo.next"></button>
            </div>
          </div>
        </div>
        <div class="holo-page" id="staff-invite-page" role="tabpanel" aria-labelledby="staff-tab-invite" data-title="staff.invite" hidden>
          <form class="holo-form" id="staff-invite-form">
          <div class="holo-body">
          <p class="holo-row">
            <label for="staff-invite-email" data-i18n="auth.email">Email</label>
            <input id="staff-invite-email" name="email" type="email" required maxlength="254" autocomplete="email" spellcheck="false">
          </p>
          <p class="form-error" id="staff-invite-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button is-main" data-i18n="staff.sendInvite">Send invitation</button>
          </div>
          </form>
        </div>
        <div class="holo-page" id="staff-audit-page" role="tabpanel" aria-labelledby="staff-tab-audit" hidden>
          <div class="holo-body">
            <ul class="holo-list" id="staff-audit"></ul>
          <p class="form-error" id="staff-audit-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" id="staff-audit-load" data-i18n="staff.auditLoad">Show latest actions</button>
            <div class="holo-pager" data-list="staff-audit" data-entries="li">
              <button type="button" class="holo-button holo-turn" data-turn="previous" aria-label="Previous page" data-i18n-label="holo.previous"></button>
              <span class="holo-count" role="status"></span>
              <button type="button" class="holo-button holo-turn" data-turn="next" aria-label="Next page" data-i18n-label="holo.next"></button>
            </div>
          </div>
        </div>
        <div class="holo-page" id="staff-tools" role="tabpanel" aria-labelledby="staff-tab-tools" hidden>
          <div class="holo-body">
          <fieldset class="holo-group" data-admin id="set-admin">
            <legend data-i18n="admin.legend">Admin test run (never ranked or saved)</legend>
          <p class="holo-row">
            <label for="set-admin-indestructible" data-i18n="admin.indestructible">Indestructible: a permanent shield</label>
            <input id="set-admin-indestructible" name="indestructible" type="checkbox">
          </p>
          <p class="holo-row">
            <label for="set-admin-warp" data-i18n="admin.warp">Warp: press the warp key in a run and type a level to jump there</label>
            <input id="set-admin-warp" name="warp" type="checkbox">
          </p>
          <p class="holo-row">
            <label for="set-admin-ram" data-i18n="admin.killerRam">Killer Ram: ramming an enemy or a boss destroys it</label>
            <input id="set-admin-ram" name="killerRam" type="checkbox">
          </p>
            <p class="holo-note" data-i18n="admin.nextRun">Changes apply from the next run.</p>
          </fieldset>
          </div>
        </div>
        <div class="holo-page" id="staff-security" role="tabpanel" aria-labelledby="staff-tab-security" data-title="mfa.heading" hidden>
          <div class="holo-body">
          <form id="mfa-enrol-form" hidden>
          <label class="visually-hidden" for="mfa-username">Account email</label>
          <input id="mfa-username" class="visually-hidden" type="email" name="username" autocomplete="username" tabindex="-1" aria-hidden="true">
            <p data-i18n="mfa.enrolBody">Staff tools need an authenticator app. Confirm your password to get a setup key.</p>
          <p class="holo-row">
            <label for="mfa-password" data-i18n="profile.currentPassword">Current password</label>
            <input id="mfa-password" name="password" type="password" required maxlength="128" autocomplete="current-password">
          </p>
          </form>
          <form id="mfa-confirm-form" hidden>
            <p data-i18n="mfa.keyBody">Add this key to your authenticator app, then type the 6-digit code it shows.</p>
            <p class="mfa-secret"><code id="mfa-secret"></code></p>
            <p><a id="mfa-uri" href="#staff-title" data-i18n="mfa.openApp">Open in an authenticator app</a></p>
          <p class="holo-row">
            <label for="mfa-confirm-code" data-i18n="mfa.code">6-digit code</label>
            <input id="mfa-confirm-code" name="code" type="text" required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code">
          </p>
          </form>
          <div id="mfa-recovery" hidden>
            <p data-i18n="mfa.recoveryBody">Save these recovery codes somewhere safe. Each one works once if you lose your authenticator. They are shown only now.</p>
            <ul class="recovery-list" id="mfa-recovery-list"></ul>
          </div>
          <form id="mfa-verify-form" hidden>
          <p class="holo-row">
            <label for="mfa-verify-code" data-i18n="mfa.codeOrRecovery">6-digit code or a recovery code</label>
            <input id="mfa-verify-code" name="code" type="text" required minlength="6" maxlength="32" autocomplete="one-time-code" spellcheck="false">
          </p>
          </form>
          <p class="form-error" id="mfa-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button is-main" form="mfa-enrol-form" id="mfa-enrol-submit" hidden data-i18n="mfa.start">Get setup key</button>
            <button type="submit" class="holo-button is-main" form="mfa-confirm-form" id="mfa-confirm-submit" hidden data-i18n="mfa.confirm">Confirm</button>
            <button type="submit" class="holo-button is-main" form="mfa-verify-form" id="mfa-verify-submit" hidden data-i18n="mfa.unlock">Unlock staff tools</button>
          </div>
        </div>
        <div class="holo-page" id="staff-detail" role="group" aria-labelledby="staff-detail-title" data-of="staff-tab-players" data-title="staff.player" hidden>
          <div class="holo-body">
            <h3 id="staff-detail-title">Player</h3>
            <p class="holo-note" id="staff-detail-meta"></p>
            <p id="staff-detail-ban"></p>
            <div class="holo-choices">
              <button type="button" class="holo-button" id="staff-rank-open" data-step="staff-rank-page" data-i18n="staff.rank">Rank</button>
              <button type="button" class="holo-button" id="staff-gift-open" data-step="staff-gift-page" data-admin data-i18n="staff.gift">Gift a token</button>
              <button type="button" class="holo-button" id="staff-role-open" data-step="staff-role-page" data-admin data-i18n="staff.role">Role</button>
              <button type="button" class="holo-button is-danger" id="staff-ban" data-step="staff-ban-page" data-i18n="staff.ban">Ban</button>
              <button type="button" class="holo-button" id="staff-unban" data-i18n="staff.unban">Lift ban</button>
              <button type="button" class="holo-button" id="staff-reset" data-admin data-i18n="staff.sendReset">Email a password reset link</button>
              <button type="button" class="holo-button" id="staff-reset-mfa" data-admin data-i18n="staff.resetMfa">Reset second factor</button>
              <button type="button" class="holo-button is-danger" id="staff-delete" data-step="staff-delete-page" data-admin data-i18n="staff.delete">Delete account</button>
            </div>
          </div>
          <div class="holo-foot">
            <p class="form-error" id="staff-detail-error" role="alert"></p>
            <button type="button" class="holo-button" data-back="staff-search-page" data-i18n="holo.back">Back</button>
          </div>
        </div>
        <div class="holo-page" id="staff-rank-page" role="group" aria-labelledby="staff-title" data-of="staff-tab-players" data-title="staff.rank" hidden>
          <form class="holo-form" id="staff-rank-form">
          <div class="holo-body">
          <p class="holo-row">
              <label for="staff-rank" data-i18n="staff.rank">Rank</label>
              <select id="staff-rank" name="rank" autocomplete="off" aria-describedby="staff-rank-hint">
                <option value="" data-i18n="staff.rankAutomatic">Automatic (as earned)</option>
                <option value="pilot" data-i18n="rank.pilot">Pilot</option>
                <option value="ace" data-i18n="rank.ace">Ace</option>
                <option value="elite" data-i18n="rank.elite">Elite Ace</option>
                <option value="veteran" data-i18n="rank.veteran">Veteran</option>
              </select>
              <small id="staff-rank-hint" data-i18n="staff.rankHint">A rank set here unlocks what the player would earn with it. Their progress stays.</small>
          </p>
          <p class="form-error" id="staff-rank-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="staff-detail" data-i18n="holo.back">Back</button>
            <button type="submit" class="holo-button is-main" data-i18n="staff.setRank">Set rank</button>
          </div>
          </form>
        </div>
        <div class="holo-page" id="staff-gift-page" role="group" aria-labelledby="staff-title" data-of="staff-tab-players" data-title="staff.gift" hidden>
          <div class="holo-body">
            <h3 id="staff-gift-title">Player</h3>
            <p class="holo-note" data-i18n="staff.giftHint">One at a time, up to the most a player can hold. Save and Load Tokens work from the rank of Ace.</p>
            <ul class="locker is-short">
              <li data-token="save">
                <canvas data-item="saveToken" width="48" height="48" aria-hidden="true"></canvas>
                <h4 id="staff-gift-save" data-i18n="item.saveToken">Save Token</h4>
                <b class="locker-count"></b>
                <button type="button" class="holo-button" aria-describedby="staff-gift-save"><span data-i18n="staff.giftOne">Gift</span></button>
              </li>
              <li data-token="load">
                <canvas data-item="loadToken" width="48" height="48" aria-hidden="true"></canvas>
                <h4 id="staff-gift-load" data-i18n="item.loadToken">Load Token</h4>
                <b class="locker-count"></b>
                <button type="button" class="holo-button" aria-describedby="staff-gift-load"><span data-i18n="staff.giftOne">Gift</span></button>
              </li>
              <li data-token="nickname">
                <canvas data-item="nickToken" width="48" height="48" aria-hidden="true"></canvas>
                <h4 id="staff-gift-nickname" data-i18n="item.nickToken">Nickname Token</h4>
                <b class="locker-count"></b>
                <button type="button" class="holo-button" aria-describedby="staff-gift-nickname"><span data-i18n="staff.giftOne">Gift</span></button>
              </li>
              <li data-token="pilot">
                <canvas data-item="pilotToken" width="48" height="48" aria-hidden="true"></canvas>
                <h4 id="staff-gift-pilot" data-i18n="item.pilotToken">Pilot Change Token</h4>
                <b class="locker-count"></b>
                <button type="button" class="holo-button" aria-describedby="staff-gift-pilot"><span data-i18n="staff.giftOne">Gift</span></button>
              </li>
            </ul>
          </div>
          <div class="holo-foot">
            <p class="form-error" id="staff-gift-error" role="alert"></p>
            <button type="button" class="holo-button" data-back="staff-detail" data-i18n="holo.back">Back</button>
          </div>
        </div>
        <div class="holo-page" id="staff-role-page" role="group" aria-labelledby="staff-title" data-of="staff-tab-players" data-title="staff.role" hidden>
          <form class="holo-form" id="staff-role-form">
          <div class="holo-body">
          <p class="holo-row">
              <label for="staff-role" data-i18n="staff.role">Role</label>
              <select id="staff-role" name="role" autocomplete="off">
                <option value="player" data-i18n="staff.rolePlayer">Player</option>
                <option value="moderator" data-i18n="auth.tier.moderator">Moderator</option>
                <option value="admin" data-i18n="auth.tier.admin">Admin</option>
              </select>
          </p>
          <p class="form-error" id="staff-role-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="staff-detail" data-i18n="holo.back">Back</button>
            <button type="submit" class="holo-button is-main" data-i18n="staff.setRole">Change role</button>
          </div>
          </form>
        </div>
        <div class="holo-page" id="staff-ban-page" role="group" aria-labelledby="staff-title" data-of="staff-tab-players" data-title="staff.ban" hidden>
          <form class="holo-form" id="staff-ban-form">
          <div class="holo-body">
          <p class="holo-row">
            <label for="staff-ban-reason" data-i18n="staff.banReason">Ban reason (shown to the player)</label>
            <input id="staff-ban-reason" name="reason" type="text" required minlength="3" maxlength="200" autocomplete="off">
          </p>
          <p class="holo-row">
            <label for="staff-ban-days" data-i18n="staff.banDays">Days (empty for a permanent ban)</label>
            <input id="staff-ban-days" name="days" type="number" min="1" max="365" step="1" autocomplete="off">
          </p>
          <p class="form-error" id="staff-ban-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="staff-detail" data-i18n="holo.back">Back</button>
            <button type="submit" class="holo-button is-danger" data-i18n="staff.ban">Ban</button>
          </div>
          </form>
        </div>
        <div class="holo-page" id="staff-delete-page" role="group" aria-labelledby="staff-title" data-of="staff-tab-players" data-title="staff.delete" hidden>
          <form class="holo-form" id="staff-delete-form">
          <div class="holo-body">
          <p class="holo-row">
            <label for="staff-delete-confirm" data-i18n="staff.deleteConfirm">Delete this account; this cannot be undone.</label>
            <input id="staff-delete-confirm" name="confirm" type="checkbox" required>
          </p>
          <p class="form-error" id="staff-delete-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="staff-detail" data-i18n="holo.back">Back</button>
            <button type="submit" class="holo-button is-danger" data-i18n="staff.delete">Delete account</button>
          </div>
          </form>
        </div>
      </div>
    </dialog>

    <dialog id="dlg-auth-message" class="holo" aria-labelledby="auth-message-title" data-small>
      <div class="holo-head">
        <h2 id="auth-message-title" data-i18n="auth.messageHeading">Account</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <form method="dialog" class="holo-main is-solo">
        <div class="holo-page">
          <div class="holo-body">
            <p id="auth-message"></p>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button is-main" autofocus data-i18n="auth.ok">OK</button>
          </div>
        </div>
      </form>
    </dialog>

    <dialog id="dlg-import" class="holo" aria-labelledby="import-title" data-small>
      <div class="holo-head">
        <h2 id="import-title" data-i18n="import.heading">Progress on this device</h2>
        <button type="button" class="holo-close" value="no" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <form method="dialog" class="holo-main is-solo">
        <div class="holo-page">
          <div class="holo-body">
            <p data-i18n="import.body">This device has hangar progress. Add it to your account? If not, this device keeps its own progress and does not sync with your account.</p>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button" value="no" data-i18n="import.no">Keep it on this device</button>
            <button type="submit" class="holo-button is-main" value="yes" autofocus data-i18n="import.yes">Add to my account</button>
          </div>
        </div>
      </form>
    </dialog>

    <dialog id="dlg-perk" class="holo" aria-labelledby="perk-title">
      <div class="holo-head">
        <h2 id="perk-title" data-i18n="perk.heading">Choose a perk</h2>
      </div>
      <div class="holo-main is-solo">
        <div class="holo-page">
          <div class="holo-body">
            <p class="holo-note" id="perk-note" data-i18n="perk.note">The mini-boss is down. Pick one perk for the rest of this run.</p>
            <div id="perk-choices" class="perk-choices"></div>
          </div>
        </div>
      </div>
    </dialog>

    <dialog id="dlg-rules" class="holo" aria-labelledby="rules-title">
      <div class="holo-head">
        <h2 id="rules-title" data-i18n="rules.heading">How to play</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <div class="holo-main">
        <div class="holo-tabs" role="tablist" aria-orientation="vertical" aria-labelledby="rules-title">
          <button type="button" role="tab" id="rules-tab-basics" aria-controls="rules-basics" aria-selected="true" autofocus data-i18n="rules.tab.basics">Basics</button>
          <button type="button" role="tab" id="rules-tab-stars" aria-controls="rules-stars" aria-selected="false" tabindex="-1" data-i18n="hud.stars">Stars</button>
          <button type="button" role="tab" id="rules-tab-tokens" aria-controls="rules-tokens" aria-selected="false" tabindex="-1" data-i18n="rules.tab.tokens">Tokens</button>
          <button type="button" role="tab" id="rules-tab-powers" aria-controls="rules-powers" aria-selected="false" tabindex="-1" data-i18n="rules.tab.powers">Powers</button>
          <button type="button" role="tab" id="rules-tab-credits" aria-controls="rules-credits" aria-selected="false" tabindex="-1" data-i18n="rules.tab.credits">Credits</button>
        </div>
        <div class="holo-page" id="rules-basics" role="tabpanel" aria-labelledby="rules-tab-basics">
          <div class="holo-body">
            <ul class="rules-list readable">
              <li data-i18n="rules.move">Move with W A S D or the arrow keys.</li>
              <li data-i18n="rules.touch">On a touch screen the left thumb steers with the joystick, and the round buttons on the right fire and use your powers.</li>
              <li data-i18n="rules.goal">Collect 10 Gold Stars to clear a level. Avoid enemies, shots, beams and hazards.</li>
              <li data-i18n="rules.bosses">On boss levels collect Azure Bombs to damage the boss. A glowing core doubles the damage.</li>
            </ul>
          </div>
        </div>
        <div class="holo-page" id="rules-stars" role="tabpanel" aria-labelledby="rules-tab-stars" hidden>
          <div class="holo-body">
            <ul class="holo-items">
              <li><canvas data-item="goldStar" width="48" height="48" aria-hidden="true"></canvas><span><b data-i18n="item.goldStar">Gold Star</b> <span data-i18n="item.goldStar.text">Collect 10 to clear a level</span></span></li>
              <li><canvas data-item="greenStar" width="48" height="48" aria-hidden="true"></canvas><span><b data-i18n="item.greenStar">Green Star</b> <span data-i18n="item.greenStar.text">Freezes all enemies</span></span></li>
              <li><canvas data-item="blueStar" width="48" height="48" aria-hidden="true"></canvas><span><b data-i18n="item.blueStar">Blue Star</b> <span data-i18n="item.blueStar.text">Destroy enemies by touch</span></span></li>
              <li><canvas data-item="purpleStar" width="48" height="48" aria-hidden="true"></canvas><span><b data-i18n="item.purpleStar">Purple Star</b> <span data-i18n="item.purpleStar.text">Sends out a shock wave</span></span></li>
              <li><canvas data-item="redRocket" width="48" height="48" aria-hidden="true"></canvas><span><b data-i18n="item.redRocket">Red Rocket</b> <span data-i18n="item.redRocket.text">One more life</span></span></li>
              <li><canvas data-item="azureBomb" width="48" height="48" aria-hidden="true"></canvas><span><b data-i18n="item.azureBomb">Azure Bomb</b> <span data-i18n="item.azureBomb.text">Damages the boss</span></span></li>
            </ul>
          </div>
        </div>
        <div class="holo-page" id="rules-tokens" role="tabpanel" aria-labelledby="rules-tab-tokens" hidden>
          <div class="holo-body" role="group" aria-labelledby="rules-tab-tokens" tabindex="0">
            <ul class="holo-items is-single">
              <li><canvas data-item="saveToken" width="48" height="48" aria-hidden="true"></canvas><span><b data-i18n="item.saveToken">Save Token</b> <span data-i18n="item.saveToken.text">Saves your Survival run. Found in Survival.</span></span></li>
              <li><canvas data-item="loadToken" width="48" height="48" aria-hidden="true"></canvas><span><b data-i18n="item.loadToken">Load Token</b> <span data-i18n="item.loadToken.text">Loads a saved run. Found in Survival.</span></span></li>
              <li><canvas data-item="nickToken" width="48" height="48" aria-hidden="true"></canvas><span><b data-i18n="item.nickToken">Nickname Token</b> <span data-i18n="item.nickToken.text">Changes your nickname. A new one every 30 days.</span></span></li>
              <li><canvas data-item="pilotToken" width="48" height="48" aria-hidden="true"></canvas><span><b data-i18n="item.pilotToken">Pilot Change Token</b> <span data-i18n="item.pilotToken.text">Draws a new pilot. Very rare, found in every mode.</span></span></li>
            </ul>
          </div>
        </div>
        <div class="holo-page" id="rules-powers" role="tabpanel" aria-labelledby="rules-tab-powers" hidden>
          <div class="holo-body">
            <ul class="rules-list readable">
              <li data-i18n="rules.powers">Shield (Q) and Ion Pulse (E) unlock by defeating bosses.</li>
              <li data-i18n="rules.blaster">From level 61 you may find the StarBlaster. Hold Space to fire; bullets are limited.</li>
              <li data-i18n="rules.beam">In Survival Mode hold F to fire the Nose Beam. It uses energy, cools down after each sweep and may overheat.</li>
            </ul>
          </div>
        </div>
        <div class="holo-page" id="rules-credits" role="tabpanel" aria-labelledby="rules-tab-credits" hidden>
          <div class="holo-body">
            <p class="holo-small" data-i18n="rules.credits">Icons: Font Awesome Free (CC BY 4.0), Material Design Icons (Apache 2.0), Ant Design Icons, Phosphor, Fluent UI System Icons (MIT), Game Icons by Lorc, Delapouite and Sbed (CC BY 3.0), Emoji One (CC BY 4.0). Fonts: Press Start 2P and Exo 2 (SIL OFL 1.1).</p>
            <p><a href="legal.html" target="_blank" rel="noopener" data-i18n="signup.legal" data-i18n-href="link.legal">Terms and Privacy Notice</a></p>
          </div>
        </div>
      </div>
    </dialog>

    <dialog id="dlg-settings" class="holo" aria-labelledby="settings-title">
      <div class="holo-head">
        <h2 id="settings-title" data-i18n="settings.heading">Settings</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <div class="holo-main" id="settings-form">
        <div class="holo-tabs" role="tablist" aria-orientation="vertical" aria-labelledby="settings-title">
          <button type="button" role="tab" id="settings-tab-sound" aria-controls="settings-sound" aria-selected="true" autofocus data-i18n="console.sound">Sound</button>
          <button type="button" role="tab" id="settings-tab-game" aria-controls="settings-game" aria-selected="false" tabindex="-1" data-i18n="settings.tab.game">Game</button>
          <button type="button" role="tab" id="settings-tab-keys" aria-controls="settings-keys" aria-selected="false" tabindex="-1" data-i18n="settings.keys">Keys</button>
          <button type="button" role="tab" id="settings-tab-touch" aria-controls="settings-touch" aria-selected="false" tabindex="-1" data-i18n="settings.touch">Touch</button>
        </div>
        <div class="holo-page" id="settings-sound" role="tabpanel" aria-labelledby="settings-tab-sound">
          <div class="holo-body">
          <p class="holo-row">
            <label for="set-locale" data-i18n="settings.language">Language</label>
            <select id="set-locale" name="locale">
              <option value="en">English</option>
              <option value="hr" lang="hr">Hrvatski</option>
            </select>
          </p>
          <p class="holo-row">
            <label for="set-music" data-i18n="settings.music">Music</label>
            <input id="set-music" name="music" type="range" min="0" max="100" step="5">
          </p>
          <p class="holo-row">
            <label for="set-sfx" data-i18n="settings.sfx">Effects</label>
            <input id="set-sfx" name="sfx" type="range" min="0" max="100" step="5">
          </p>
          <p class="holo-row">
            <label for="set-music-muted" data-i18n="settings.musicMuted">Mute music</label>
            <input id="set-music-muted" name="musicMuted" type="checkbox">
          </p>
          <p class="holo-row">
            <label for="set-muted" data-i18n="settings.muted">Mute all sound</label>
            <input id="set-muted" name="muted" type="checkbox">
          </p>
          </div>
        </div>
        <div class="holo-page" id="settings-game" role="tabpanel" aria-labelledby="settings-tab-game" hidden>
          <div class="holo-body">
          <p class="holo-row">
            <label for="set-motion" data-i18n="settings.reducedMotion">Reduce motion</label>
            <input id="set-motion" name="motion" type="checkbox">
          </p>
          <p class="holo-row">
            <label for="set-cut-scenes" data-i18n="settings.cutScenes">Cut scenes</label>
            <input id="set-cut-scenes" name="cutScenes" type="checkbox">
          </p>
          <p class="holo-row">
            <label for="set-font" data-i18n="settings.readableFont">Readable font for long texts</label>
            <input id="set-font" name="font" type="checkbox">
          </p>
          <p class="holo-row">
            <label for="set-hold-toggle" data-i18n="settings.holdToggle">Press once to fire, press again to stop</label>
            <input id="set-hold-toggle" name="holdToggle" type="checkbox">
          </p>
          <p class="holo-row">
            <label for="set-inversion" data-i18n="settings.disableInversion">Disable control inversion</label>
            <input id="set-inversion" name="inversion" type="checkbox">
          </p>
          <p class="holo-row">
            <label for="set-single" data-i18n="settings.singleKey">Single-key shortcuts</label>
            <input id="set-single" name="single" type="checkbox">
          </p>
          </div>
        </div>
        <div class="holo-page" id="settings-keys" role="tabpanel" aria-labelledby="settings-tab-keys" hidden>
          <div class="holo-body">
            <table class="holo-table keys-table">
              <thead>
                <tr>
                  <th scope="col" data-i18n="settings.keysAction">Action</th>
                  <th scope="col" data-i18n="settings.keysSet1">Set 1</th>
                  <th scope="col" data-i18n="settings.keysSet2">Set 2</th>
                </tr>
              </thead>
              <tbody id="keys-body"></tbody>
            </table>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" id="keys-reset" data-i18n="settings.reset">Reset keys</button>
            <div class="holo-pager" data-list="keys-body" data-entries="tr">
              <button type="button" class="holo-button holo-turn" data-turn="previous" aria-label="Previous page" data-i18n-label="holo.previous"></button>
              <span class="holo-count" role="status"></span>
              <button type="button" class="holo-button holo-turn" data-turn="next" aria-label="Next page" data-i18n-label="holo.next"></button>
            </div>
          </div>
        </div>
        <div class="holo-page" id="settings-touch" role="tabpanel" aria-labelledby="settings-tab-touch" hidden>
          <div class="holo-body">
          <p class="holo-row">
            <label for="set-touch-size" data-i18n="settings.touchSize">Size of the controls</label>
            <input id="set-touch-size" name="touchSize" type="range" min="80" max="120" step="5" value="100">
          </p>
          <p class="holo-row">
            <label for="set-touch-opacity" data-i18n="settings.touchOpacity">Visibility of the controls</label>
            <input id="set-touch-opacity" name="touchOpacity" type="range" min="40" max="100" step="5" value="100">
          </p>
          <p class="holo-row">
            <label for="set-left-handed" data-i18n="settings.leftHanded">Left-handed (buttons on the left)</label>
            <input id="set-left-handed" name="leftHanded" type="checkbox">
          </p>
          <p class="holo-row">
            <label for="set-vibration" data-i18n="settings.vibration">Vibration</label>
            <input id="set-vibration" name="vibration" type="checkbox">
          </p>
          <p class="holo-row">
            <label for="set-landscape" data-i18n="settings.landscapeLock">Keep the game sideways</label>
            <input id="set-landscape" name="landscape" type="checkbox" aria-describedby="set-landscape-hint">
            <small id="set-landscape-hint" data-i18n="settings.landscapeHint">Upright, the game is not pleasant to play. We advise you to leave this on.</small>
          </p>
          </div>
        </div>
      </div>
    </dialog>

    <dialog id="dlg-opening" class="opening" aria-label="Opening film" data-i18n-label="opening.label">
      <button class="opening-skip" type="button" data-i18n="scene.skip">Skip</button>
      <button class="opening-skip opening-sound" id="opening-sound" type="button" hidden data-i18n="opening.sound">Sound on</button>
    </dialog>

    <dialog id="dlg-turn" class="turn-prompt" aria-labelledby="turn-title" aria-describedby="turn-text turn-warning">
      <svg class="turn-picture" viewBox="0 0 100 100" aria-hidden="true"><rect x="12" y="8" width="34" height="60" rx="5" opacity=".45"/><rect x="34" y="58" width="60" height="34" rx="5"/><path d="M58 20q20 2 22 24m-8-8 8 9 8-9"/></svg>
      <h2 id="turn-title" data-i18n="turn.title">Turn your device sideways</h2>
      <p id="turn-text" data-i18n="turn.text">Star Eater Retro is made for a wide screen.</p>
      <button type="button" class="button turn-main" id="turn-play" hidden disabled data-i18n="turn.play">Play sideways</button>
      <button type="button" class="button" id="turn-stay" disabled aria-describedby="turn-warning" data-i18n="turn.stay">Stay upright</button>
      <p class="turn-warning" id="turn-warning" data-i18n="turn.warning">Upright, the game is not pleasant to play. We advise against it.</p>
      <label class="turn-muted"><input type="checkbox" id="turn-muted" name="turn-muted"> <span data-i18n="turn.muted">Keep the game muted</span></label>
    </dialog>

    <dialog id="dlg-device" class="turn-prompt" aria-labelledby="device-title" aria-describedby="device-text device-ask">
      <svg class="turn-picture" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 14L92 86H8z" stroke-linejoin="round"/><path d="M50 40v22m0 9v3" stroke-linecap="round"/></svg>
      <h2 id="device-title" data-i18n="device.title">Not tested on your device</h2>
      <p id="device-text" data-i18n="device.text">Star Eater Retro has not been tested on iPhone, iPad or in Safari. Pictures, sound or controls may not work as they should.</p>
      <p id="device-ask" data-i18n="device.ask">Do you still want to continue?</p>
      <div class="device-answers">
        <button type="button" class="button turn-main" id="device-go" data-i18n="device.go">Continue</button>
        <a class="button" id="device-manual" href="manual.html" target="_blank" rel="noopener" data-i18n="device.manual" data-i18n-href="link.manual">Not now, open the manual</a>
      </div>
      <label class="turn-muted"><input type="checkbox" id="device-muted" name="device-muted"> <span data-i18n="turn.muted">Keep the game muted</span></label>
    </dialog>

    <dialog id="dlg-error" class="holo" aria-labelledby="error-title" data-small>
      <div class="holo-head">
        <h2 id="error-title">Error</h2>
      </div>
      <div class="holo-main is-solo">
        <div class="holo-page">
          <div class="holo-body" role="group" aria-labelledby="error-title" tabindex="0">
            <p id="error-text" data-i18n="error.config">The game data failed to load. Please reload the page.</p>
          </div>
        </div>
      </div>
    </dialog>
  </body>
</html>
`;function yi(){let e=new DOMParser().parseFromString(vi,`text/html`),t=j(`game`,HTMLElement,e);N(t,`retro`);for(let e of t.querySelectorAll(`img[src^="assets/"]`))e.removeAttribute(`src`);return document.adoptNode(t)}export{_e as a,k as c,ye as i,pe as l,_i as n,j as o,N as r,ve as s,yi as t};
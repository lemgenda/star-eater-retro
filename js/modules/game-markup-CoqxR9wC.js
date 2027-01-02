import{n as e,r as t,s as n}from"./dom-DgK95-c2.js";import{_ as r,v as i}from"./game-config-B6QL8Vfc.js";import{ct as a}from"./math-CBKbYA0j.js";import{r as o,t as s}from"./visual-styles-ZVl5M8fZ.js";import{i as c,n as l,r as u,t as d}from"./star_blaster-C3Zh1TmV.js";var ee={campaign:[`....###..`,`....####.`,`....##...`,`....#....`,`..##.##..`,`...###...`,`....#....`,`..#####..`,`...###...`],endless:[`#########`,`#.......#`,`#.#####.#`,`#.#.#.#.#`,`#.##.##.#`,`#..###..#`,`.#.#.#.#.`,`..#...#..`,`...###...`],lemnet:[`....#....`,`#..###..#`,`#.##.##.#`,`#.#####.#`,`#.#.#.#.#`,`#.#####.#`,`.#.#.#.#.`,`.##.#.##.`,`...###...`],level:[`......###`,`......###`,`......###`,`...######`,`...######`,`...######`,`#########`,`#########`,`#########`],life:[`....#....`,`....#....`,`...###...`,`...#.#...`,`..##.##..`,`.#######.`,`#########`,`##.###.##`,`...#.#...`],star:[`....#....`,`....#....`,`...###...`,`#########`,`.#######.`,`..#####..`,`.#######.`,`.##...##.`,`#.......#`],shield:[`####.####`,`#########`,`##.....##`,`##.....##`,`##.....##`,`.##...##.`,`.###.###.`,`..#####..`,`....#....`],hull:[`....#....`,`...###...`,`...###...`,`..#####..`,`..##.##..`,`.###.###.`,`#########`,`#..###..#`,`...#.#...`],energy:[`.....##..`,`....##...`,`...##....`,`..######.`,`..######.`,`....##...`,`...##....`,`..##.....`,`..#......`],ammo:[`..#...#..`,`.###.###.`,`.###.###.`,`.###.###.`,`.........`,`.###.###.`,`.###.###.`,`.###.###.`,`.........`],radar:[`..#####..`,`.#...#.#.`,`#....#..#`,`#...#...#`,`#...#...#`,`#.......#`,`#.##....#`,`.###...#.`,`..#####..`],ion:[`....#....`,`....#....`,`...##....`,`...#.#...`,`####.####`,`...#.#...`,`.....#...`,`....##...`,`....#....`],beam:[`#...#...#`,`.#..#..#.`,`..#.#.#..`,`...###...`,`#########`,`...###...`,`..#.#.#..`,`.#..#..#.`,`#...#...#`],killAll:[`#.......#`,`##.....##`,`.##...##.`,`..##.##..`,`...###...`,`..##.##..`,`###...###`,`.##...##.`,`#..#.#..#`],hunt:[`....#....`,`..#####..`,`.#..#..#.`,`.#.....#.`,`###.#.###`,`.#.....#.`,`.#..#..#.`,`..#####..`,`....#....`],survive:[`.##...##.`,`####.####`,`#########`,`#########`,`#########`,`.#######.`,`..#####..`,`...###...`,`....#....`],waves:[`#...#...#`,`##..##..#`,`.##..##..`,`..##..##.`,`...##..##`,`..##..##.`,`.##..##..`,`##..##..#`,`#...#...#`],bosses:[`#..#.#..#`,`#########`,`.........`,`.#######.`,`#..###..#`,`#..###..#`,`####.####`,`.#######.`,`..#.#.#..`]},f=`#05060f`,p=`#26314d`;function m(e,t,n){let{x:r,y:i,w:a,h:o}=t;e.fillStyle=f,e.fillRect(r+2,i+2,a-4,o-4),e.fillStyle=n,e.fillRect(r+2,i,a-4,2),e.fillRect(r+2,i+o-2,a-4,2),e.fillRect(r,i+2,2,o-4),e.fillRect(r+a-2,i+2,2,o-4)}var h=new Map;function te(e){let t=h.get(e);if(t!==void 0)return t;let n=[];for(let[t,r]of ee[e].entries())for(let e of r.matchAll(/#+/g)){let r=e.index,i=e[0].length,a=n.findIndex(e=>e.x===r&&e.w===i&&e.y+e.h===t),o=n[a];o===void 0?n.push({x:r,y:t,w:i,h:1}):n[a]={...o,h:o.h+1}}return h.set(e,n),n}function g(e,t,n,r,i,a){let o=Math.round(n-9*i/2),s=Math.round(r-9*i/2);e.fillStyle=a;for(let n of te(t))e.fillRect(o+n.x*i,s+n.y*i,n.w*i,n.h*i)}function _(e,t,n,r,i,a){let o=t.w/r,s=Math.max(1,Math.floor((o-1)/9));for(let c=0;c<r;c+=1)g(e,n,t.x+(c+.5)*o,t.y+t.h/2,s,c<i?a:p)}function v(e,t,n,r){let i=Math.max(1,Math.floor(t.w/6)),a=n>0?Math.max(1,Math.round(n*i)):0;e.fillStyle=r;for(let n=0;n<i;n+=1)n===a&&(e.fillStyle=p),e.fillRect(t.x+n*6,t.y,4,t.h)}function ne(e){let t=getComputedStyle(e);return{count:Number(t.getPropertyValue(`--stripes`))||1,tone:t.getPropertyValue(`--tone`).trim()||`#9aa6c8`}}function re(e,t,n,r,i){e.fillStyle=i;let a=Math.round(n-(r*2*2+3)/2);for(let n=0;n<r;n+=1)for(let r=-3;r<=3;r+=1)e.fillRect(Math.round(t)+r*2,a+n*2*2+Math.abs(r),2,2)}function ie(e,t,n,r,i,a){let o=Math.hypot(e,t);return o>n?null:o>n-1?a?i:p:o>n-2||o<=n-5?f:(Math.atan2(e,-t)/(2*Math.PI)+1)%1<r?i:p}function ae(e,t,n,r,i){let a=Math.floor(Math.min(t.w,t.h)/2),o=(a-1)/2;for(let s=0;s<a;s+=1){let c=0,l=null;for(let u=0;u<=a;u+=1){let d=u===a?null:ie(u-o,s-o,a/2,n,r,i);d!==l&&(l!==null&&(e.fillStyle=l,e.fillRect(t.x+c*2,t.y+s*2,(u-c)*2,2)),c=u,l=d)}}}var y=e=>`${String(e)}px "Press Start 2P", monospace`;function b(e,t,n,r,i,a=!1){e.font=y(r),e.textAlign=`center`,e.textBaseline=`middle`;let o=e.measureText(t).width>n.w?t.replace(` / `,`/`):t,s=Math.round(n.x+n.w/2),c=Math.round(n.y+n.h/2)+1;if(a){e.fillStyle=f;for(let[t,n]of[[-1,-1],[1,-1],[-1,1],[1,1],[0,2],[0,-2],[2,0],[-2,0]])e.fillText(o,s+t,c+n)}e.fillStyle=i,e.fillText(o,s,c)}var oe={player:[`....##....`,`....##....`,`...####...`,`...####...`,`..######..`,`..######..`,`.########.`,`.###..###.`,`###....###`,`##......##`],tester:[`..######..`,`...#..#...`,`...#..#...`,`...#..#...`,`..#....#..`,`..#....#..`,`.########.`,`.##.#####.`,`######.###`,`.########.`],moderator:[`....##....`,`.########.`,`########.#`,`#######.##`,`#.####.###`,`##.##.####`,`.##..####.`,`.########.`,`..######..`,`....##....`],admin:[`....##....`,`#..####..#`,`##.####.##`,`##########`,`##########`,`.########.`,`.########.`,`..........`,`.########.`,`.########.`]},se={player:`#9aa6c8`,tester:`#5df2a0`,moderator:`#35d6ff`,admin:`#ffd700`};function x(e,t,n,r,i){let a=oe[t],o=Math.round(n-10*i/2),s=Math.round(r-10*i/2);e.fillStyle=se[t];for(let[t,n]of a.entries())for(let r=0;r<n.length;r+=1)n[r]===`#`&&e.fillRect(o+r*i,s+t*i,i,i)}var ce=`.hud-item, .power, .boss-bar`,S=`#f5f5f5`,C=`#35d6ff`,w=`#ffd700`,T=`#ff5b6e`,E=`#3dff8f`,D=`#ff4fd8`,le=9,ue=10,de={score:{icon:`star`,tone:C},level:{icon:`level`,tone:C},ammo:{icon:`ammo`,tone:w}},fe={shield:{icon:`shield`,tone:C,bar:`#1a66ab`},hull:{icon:`hull`,tone:E,bar:`#18763f`},energy:{icon:`energy`,tone:D,bar:`#a02585`}},pe={ion:{icon:`ion`,tone:`#b98aff`},beam:{icon:`beam`,tone:D},green:{icon:`star`,tone:E},blue:{icon:`star`,tone:`#5c9dff`}},me={icon:`shield`,tone:C},he={killAll:`killAll`,hunt:`hunt`,survive:`survive`,waves:`waves`,bosses:`bosses`};function O(e,t){let n=e.querySelector(t);return n===null||n.getBoundingClientRect().width===1?null:n.textContent.trim()}var k=(e,t)=>Number(e.style.getPropertyValue(t))||0,A=(e,t,n,r=0)=>({x:e.x+t,y:e.y+r,w:e.w-t-n,h:e.h-2*r}),ge=class{#e;#t;#n;#r=!1;constructor(e){this.#e=e,this.#t=e.ownerDocument.createElement(`canvas`),this.#t.className=`retro-hud-layer`,this.#t.setAttribute(`aria-hidden`,`true`),this.#t.setAttribute(`focusable`,`false`);let t=this.#t.getContext(`2d`);if(t===null)throw Error(`Canvas 2D is not available for Retro HUD`);this.#n=t,this.#t.hidden=!0,e.append(this.#t)}dispose(){this.#r||(this.#r=!0,this.#t.remove())}render(e){if(this.#r||(this.#t.hidden=e===null,e===null))return;let t=this.#e.getBoundingClientRect(),n=globalThis.devicePixelRatio||1,r=Math.max(1,Math.round(t.width*n)),i=Math.max(1,Math.round(t.height*n));this.#t.width!==r&&(this.#t.width=r),this.#t.height!==i&&(this.#t.height=i),this.#t.style.width=`${t.width}px`,this.#t.style.height=`${t.height}px`,this.#n.setTransform(n,0,0,n,0,0),this.#n.clearRect(0,0,t.width,t.height),this.#n.imageSmoothingEnabled=!1;let a=e.reducedMotion||e.time%1<.5;for(let e of this.#e.querySelectorAll(ce)){if(e.hidden||e.closest(`[hidden]`)!==null)continue;let n=e.getBoundingClientRect();if(n.width<=0||n.height<=0)continue;let r={x:Math.round(n.left-t.left),y:Math.round(n.top-t.top),w:Math.round(n.width),h:Math.round(n.height)};this.#i(e,r,Number.parseFloat(getComputedStyle(e).fontSize)||10,a)}}#i(e,t,n,r){let i=this.#n,o=e.dataset.hud??``,s=t.y+t.h/2,c=Math.max(1,Math.round(t.h/18));if(o===`level`&&e.closest(`.hud`)?.dataset.lemnet===`true`){m(i,t,T),b(i,`${O(e,`.hud-label`)??``} ${O(e,`.hud-value`)??``}`.trim(),A(t,4,4),n,T);return}let l=de[o];if(l!==void 0)m(i,t,l.tone),g(i,l.icon,t.x+t.h*.5,s,c,l.tone),b(i,O(e,`.hud-value`)??``,A(t,t.h*.95,4),n,S);else switch(o){case`mode`:{let n=e.closest(`.hud`)?.dataset,r=n?.lemnet===`true`,a=r?w:C;m(i,t,a),g(i,r?`lemnet`:n?.mode===`endless`?`endless`:`campaign`,t.x+t.w/2,s,c,a);break}case`pilot`:{let{count:r,tone:o}=ne(e);m(i,t,o),re(i,t.x+t.h*.5,s,r,o);let l=a.find(t=>t===e.querySelector(`.role-icon`)?.dataset.role);l!==void 0&&x(i,l,t.x+t.h*1.25,s,c),b(i,O(e,`.hud-value`)??``,A(t,t.h*(l===void 0?.9:1.7),4),n,S);break}case`lives`:{let n=e.dataset.warn===`true`?T:C;m(i,t,n),_(i,A(t,6,6),`life`,le,k(e,`--pips`),n);break}case`stars`:m(i,t,w),_(i,A(t,6,6),`star`,ue,k(e,`--pips`),w);break;case`pool`:this.#a(e,t,n,c);break;case`dial`:this.#o(e,t,n,r);break;case`radar`:{let n=e.dataset.status!==`locked`,r=n?E:`#5a678f`;m(i,t,r),g(i,`radar`,t.x+t.h*.6,s,c,r),i.fillStyle=n?E:p,i.fillRect(t.x+t.w-14,Math.round(s-t.h*.22),6,Math.round(t.h*.44));break}case`mission`:{let n=he[e.closest(`.mission`)?.dataset.mission??``];m(i,t,w),n!==void 0&&g(i,n,t.x+t.w/2,s,c,w);break}case`target`:{let n=e.dataset.empty===`true`;m(i,t,n?p:T);let r=e.querySelector(`canvas`),a=Math.round(t.w*.12);!n&&r!==null&&i.drawImage(r,t.x+a,t.y+a,t.w-2*a,t.h-2*a);break}case`goal`:{let r=e.closest(`.mission`)?.dataset.recharge===`true`?E:C;m(i,t,r),b(i,O(e,`.hud-value`)??``,t,n,r===E?E:S);break}default:e.classList.contains(`boss-bar`)?this.#s(e,t,n):this.#c(e,t,n)}}#a(e,t,n,r){let i=e.querySelector(`meter`),a=fe[i?.dataset.pool??``];if(i===null||a===void 0)return;m(this.#n,t,a.tone),g(this.#n,a.icon,t.x+t.h*.5,t.y+t.h/2,r,a.tone);let o=A(t,Math.round(t.h*.95),6,6);v(this.#n,o,i.max>0?Math.min(1,i.value/i.max):0,a.bar),b(this.#n,O(e,`.hud-value`)??``,o,n,S,!0)}#o(e,t,n,r){let i=e.dataset.status,a=pe[e.dataset.dial??``]??me,o=i===`overheated`?T:a.tone;ae(this.#n,t,k(e,`--charge`),o,i===`active`||i===`ready`&&r);let s=O(e,`.power-seconds`)??``;s===``?g(this.#n,a.icon,t.x+t.w/2,t.y+t.h/2,t.w>=48?3:2,i===`locked`?`#5a678f`:o):b(this.#n,s,t,Math.round(n*1.6),S)}#s(e,t,n){let r=e.querySelector(`progress`),i=e.querySelector(`label`);if(r===null||i===null)return;m(this.#n,t,e.dataset.vulnerable===`true`?w:T);let a=Math.round(i.getBoundingClientRect().width)+12;b(this.#n,i.textContent.trim(),{...t,w:a},n,S),v(this.#n,A(t,a,8,6),r.max>0?r.value/r.max:0,T)}#c(e,t,n){m(this.#n,t,`#6e7895`);let r=[O(e,`.hud-label`),O(e,`.hud-value`),e.querySelector(`.hud-goal:not([hidden])`)?.textContent];this.#n.font=y(n);let i=[];for(let e of r.filter(e=>e!=null).join(` `).split(` `)){let n=i.at(-1);n!==void 0&&this.#n.measureText(`${n} ${e}`).width<=t.w-6?i[i.length-1]=`${n} ${e}`:i.push(e)}let a=Math.round(n*1.5),o=t.y+(t.h-i.length*a)/2;for(let[e,r]of i.entries())b(this.#n,r,{x:t.x,y:o+e*a,w:t.w,h:a},n,S)}},_e=new URL(`../../assets/images/branding/hud-controls-pause-D662u-DA.svg`,import.meta.url).href,ve=new URL(`../../assets/images/branding/hud-controls-sound-off-C5BlZ4Wx.svg`,import.meta.url).href,ye=new URL(`../../assets/images/branding/hud-controls-sound-on-CA68SY9n.svg`,import.meta.url).href,be=new URL(`../../assets/images/branding/hud-player-ammo-BQH4brFf.svg`,import.meta.url).href,xe=new URL(`../../assets/images/branding/hud-player-endless-mode-D-lKffRK.svg`,import.meta.url).href,Se=new URL(`../../assets/images/branding/hud-player-freeze-B7rq9tuo.svg`,import.meta.url).href,Ce=new URL(`../../assets/images/branding/hud-player-ion-pulse-BMfLEWaE.svg`,import.meta.url).href,we=new URL(`../../assets/images/branding/hud-player-level-DJGBVltD.svg`,import.meta.url).href,Te=new URL(`../../assets/images/branding/hud-player-life-DYtYGW8d.svg`,import.meta.url).href,Ee=new URL(`../../assets/images/branding/hud-player-nose-beam-HISz4wmI.svg`,import.meta.url).href,De=new URL(`../../assets/images/branding/hud-player-radar-DWD1y9XO.svg`,import.meta.url).href,Oe=new URL(`../../assets/images/branding/hud-player-score-CIJzBxsU.svg`,import.meta.url).href,ke=new URL(`../../assets/images/branding/hud-player-shield-Cq-NcKWs.svg`,import.meta.url).href,Ae=new URL(`../../assets/images/branding/hud-player-star-blaster-D84nJIGe.svg`,import.meta.url).href,je=new URL(`../../assets/images/branding/hud-player-star-power-B-a595Oj.svg`,import.meta.url).href,Me=new URL(`../../assets/images/branding/hud-top-highscore-DK-b7LxF.svg`,import.meta.url).href,Ne=new URL(`../../assets/images/branding/hud-top-star-BRngGWlA.svg`,import.meta.url).href,Pe=new URL(`../../assets/images/branding/hud-controls-pause-D662u-DA.svg`,import.meta.url).href,Fe=new URL(`../../assets/images/branding/hud-controls-sound-off-C5BlZ4Wx.svg`,import.meta.url).href,Ie=new URL(`../../assets/images/branding/hud-controls-sound-on-CA68SY9n.svg`,import.meta.url).href,Le=new URL(`../../assets/images/branding/hud-player-ammo-BQH4brFf.svg`,import.meta.url).href,Re=new URL(`../../assets/images/branding/hud-player-endless-mode-D-lKffRK.svg`,import.meta.url).href,ze=new URL(`../../assets/images/branding/hud-player-ion-pulse-BMfLEWaE.svg`,import.meta.url).href,Be=new URL(`../../assets/images/branding/hud-player-level-DJGBVltD.svg`,import.meta.url).href,Ve=new URL(`../../assets/images/branding/hud-player-life-DYtYGW8d.svg`,import.meta.url).href,He=new URL(`../../assets/images/branding/hud-player-nose-beam-HISz4wmI.svg`,import.meta.url).href,Ue=new URL(`../../assets/images/branding/hud-player-radar-DWD1y9XO.svg`,import.meta.url).href,We=new URL(`../../assets/images/branding/hud-player-score-CIJzBxsU.svg`,import.meta.url).href,Ge=new URL(`../../assets/images/branding/hud-player-shield-Cq-NcKWs.svg`,import.meta.url).href,Ke=new URL(`../../assets/images/branding/hud-player-star-blaster-D84nJIGe.svg`,import.meta.url).href,qe=new URL(`../../assets/images/branding/hud-player-star-power-B-a595Oj.svg`,import.meta.url).href,Je=new URL(`../../assets/images/branding/hud-top-highscore-DK-b7LxF.svg`,import.meta.url).href,Ye=new URL(`../../assets/images/branding/hud-top-star-BRngGWlA.svg`,import.meta.url).href,Xe=new URL(`../../assets/images/design/ion-pulse-cooldown-CbaAyuuJ.webp`,import.meta.url).href,Ze=new URL(`../../assets/images/design/laser-cooldown-PQZPGYQ-.webp`,import.meta.url).href,Qe=new URL(`../../assets/images/design/pause-CXroZRxg.webp`,import.meta.url).href,$e=new URL(`../../assets/images/design/shield-cooldown-CrJCMCif.webp`,import.meta.url).href,et=new URL(`../../assets/images/design/sound-off-DGeKNtVI.webp`,import.meta.url).href,tt=new URL(`../../assets/images/design/sound-on-Bk80-wqo.webp`,import.meta.url).href,nt=new URL(`../../assets/images/design/survival-hud-C3N7GcGs.webp`,import.meta.url).href,rt=Object.assign({"../../../assets/images/branding/hud-controls-pause.svg":_e,"../../../assets/images/branding/hud-controls-sound-off.svg":ve,"../../../assets/images/branding/hud-controls-sound-on.svg":ye,"../../../assets/images/branding/hud-player-ammo.svg":be,"../../../assets/images/branding/hud-player-endless-mode.svg":xe,"../../../assets/images/branding/hud-player-freeze.svg":Se,"../../../assets/images/branding/hud-player-ion-pulse.svg":Ce,"../../../assets/images/branding/hud-player-level.svg":we,"../../../assets/images/branding/hud-player-life.svg":Te,"../../../assets/images/branding/hud-player-nose-beam.svg":Ee,"../../../assets/images/branding/hud-player-radar.svg":De,"../../../assets/images/branding/hud-player-score.svg":Oe,"../../../assets/images/branding/hud-player-shield.svg":ke,"../../../assets/images/branding/hud-player-star-blaster.svg":Ae,"../../../assets/images/branding/hud-player-star-power.svg":je,"../../../assets/images/branding/hud-top-highscore.svg":Me,"../../../assets/images/branding/hud-top-star.svg":Ne}),it=Object.assign({"../../../assets/images/styles/modern/hud/hud-controls-pause.svg":Pe,"../../../assets/images/styles/modern/hud/hud-controls-sound-off.svg":Fe,"../../../assets/images/styles/modern/hud/hud-controls-sound-on.svg":Ie,"../../../assets/images/styles/modern/hud/hud-player-ammo.svg":Le,"../../../assets/images/styles/modern/hud/hud-player-endless-mode.svg":Re,"../../../assets/images/styles/modern/hud/hud-player-ion-pulse.svg":ze,"../../../assets/images/styles/modern/hud/hud-player-level.svg":Be,"../../../assets/images/styles/modern/hud/hud-player-life.svg":Ve,"../../../assets/images/styles/modern/hud/hud-player-nose-beam.svg":He,"../../../assets/images/styles/modern/hud/hud-player-radar.svg":Ue,"../../../assets/images/styles/modern/hud/hud-player-score.svg":We,"../../../assets/images/styles/modern/hud/hud-player-shield.svg":Ge,"../../../assets/images/styles/modern/hud/hud-player-star-blaster.svg":Ke,"../../../assets/images/styles/modern/hud/hud-player-star-power.svg":qe,"../../../assets/images/styles/modern/hud/hud-top-highscore.svg":Je,"../../../assets/images/styles/modern/hud/hud-top-star.svg":Ye}),at=Object.assign({"../../../assets/images/styles/futuristic/collectables/blue_star.webp":c,"../../../assets/images/styles/futuristic/collectables/gold_star.webp":u,"../../../assets/images/styles/futuristic/collectables/green_star.webp":l,"../../../assets/images/styles/futuristic/collectables/star_blaster.webp":d,"../../../assets/images/styles/futuristic/hud/hud-elements/ion-pulse-cooldown.webp":Xe,"../../../assets/images/styles/futuristic/hud/hud-elements/laser-cooldown.webp":Ze,"../../../assets/images/styles/futuristic/hud/hud-elements/pause.webp":Qe,"../../../assets/images/styles/futuristic/hud/hud-elements/shield-cooldown.webp":$e,"../../../assets/images/styles/futuristic/hud/hud-elements/sound-off.webp":et,"../../../assets/images/styles/futuristic/hud/hud-elements/sound-on.webp":tt,"../../../assets/images/styles/futuristic/hud/hud-icons/survival-hud.webp":nt}),ot={"hud-controls-pause.svg":`pause.webp`,"hud-controls-sound-on.svg":`sound-on.webp`,"hud-controls-sound-off.svg":`sound-off.webp`,"hud-top-highscore.svg":`gold_star.webp`,"hud-player-shield.svg":`shield-cooldown.webp`,"hud-player-ion-pulse.svg":`ion-pulse-cooldown.webp`,"hud-player-nose-beam.svg":`laser-cooldown.webp`,"hud-player-star-power.svg":`blue_star.webp`,"hud-player-freeze.svg":`green_star.webp`,"hud-player-star-blaster.svg":`star_blaster.webp`,"hud-player-endless-mode.svg":`survival-hud.webp`};function j(e,t){return Object.entries(e).find(([e])=>e.endsWith(`/${t}`))?.[1]}function st(e,t,n){e.dataset.hudIcon=t;let r=n===`futuristic`?ot[t]:void 0,i=n===`modern`?j(it,t):void 0,a=r===void 0?i??j(rt,t):j(at,r);a!==void 0&&(e.src=a)}function M(e,t){for(let n of e.querySelectorAll(`img[data-hud-icon]`)){let e=n.dataset.hudIcon;e!==void 0&&st(n,e,t)}}var ct=new URL(`../../assets/images/design/alien-ocean-planet-CXCvNJrx.webp`,import.meta.url).href,lt=new URL(`../../assets/images/design/arid-mountain-planet-BLLy60uX.webp`,import.meta.url).href,ut=new URL(`../../assets/images/design/asteroid-cluster-DhsdyUvj.webp`,import.meta.url).href,dt=new URL(`../../assets/images/design/black-hole-CH77vJMW.webp`,import.meta.url).href,ft=new URL(`../../assets/images/design/continents-planet-bjBLUYnj.webp`,import.meta.url).href,pt=new URL(`../../assets/images/design/cracked-ice-planet-DjhfqyQx.webp`,import.meta.url).href,mt=new URL(`../../assets/images/design/cratered-moon-Wov9_CqL.webp`,import.meta.url).href,ht=new URL(`../../assets/images/design/cyber-tech-planet-Beqpr_EP.webp`,import.meta.url).href,gt=new URL(`../../assets/images/design/desert-canyon-planet-BTCh3cyS.webp`,import.meta.url).href,_t=new URL(`../../assets/images/design/earth-like-planet-Bgdn5o0n.webp`,import.meta.url).href,vt=new URL(`../../assets/images/design/pulsar-star-D2cw2Nyx.webp`,import.meta.url).href,yt=new URL(`../../assets/images/design/purple-gas-giant-BA6fxLpU.webp`,import.meta.url).href,bt=new URL(`../../assets/images/design/ringed-gas-giant-BMH1MQ9g.webp`,import.meta.url).href,xt=new URL(`../../assets/images/design/shattered-molten-planet-Cu0uSzuM.webp`,import.meta.url).href,St=new URL(`../../assets/images/design/spiral-galaxy-A1Ndsb70.webp`,import.meta.url).href,Ct=new URL(`../../assets/images/design/toxic-swirl-planet-DsvrwG2y.webp`,import.meta.url).href,wt=new URL(`../../assets/images/design/volcanic-lava-planet-ArUIFLJu.webp`,import.meta.url).href,Tt=new URL(`../../assets/images/design/yellow-gas-giant-DegLt15U.webp`,import.meta.url).href,Et=new URL(`../../assets/images/design/background-layer-extension-tile-01-Dwnro_DJ.webp`,import.meta.url).href,Dt=new URL(`../../assets/images/design/background-layer-extension-tile-02-tnXq6zEQ.webp`,import.meta.url).href,Ot=new URL(`../../assets/images/design/background-layer-extension-tile-03-exi6V2oF.webp`,import.meta.url).href,kt=new URL(`../../assets/images/design/background-layer-extension-tile-04-DEWElKFD.webp`,import.meta.url).href,At=new URL(`../../assets/images/design/background-layer-extension-tile-05-IKWJFYhO.webp`,import.meta.url).href,jt=new URL(`../../assets/images/design/background-layer-extension-tile-06-CQY_M5A1.webp`,import.meta.url).href,Mt=new URL(`../../assets/images/design/background-layer-extension-tile-07-DoRTZ6kv.webp`,import.meta.url).href,Nt=new URL(`../../assets/images/design/background-layer-extension-tile-08-UTRmBY02.webp`,import.meta.url).href,Pt=new URL(`../../assets/images/design/background-layer-extension-tile-09-aOV-RB4c.webp`,import.meta.url).href,Ft=new URL(`../../assets/images/design/background-layer-extension-tile-10-D1a7FnDw.webp`,import.meta.url).href,It=new URL(`../../assets/images/design/background-layer-extension-tile-11-BYEHs1nR.webp`,import.meta.url).href,Lt=new URL(`../../assets/images/design/background-layer-extension-tile-12-lUSDqfeP.webp`,import.meta.url).href,Rt=new URL(`../../assets/images/design/parallax_galaxy_objects_01-DEiweoh4.webp`,import.meta.url).href,zt=new URL(`../../assets/images/design/parallax_galaxy_objects_02-DDQyTVP1.webp`,import.meta.url).href,Bt=new URL(`../../assets/images/design/parallax_galaxy_objects_03-CHXzj0Vb.webp`,import.meta.url).href,Vt=new URL(`../../assets/images/design/parallax_galaxy_objects_04-CXFbO0SN.webp`,import.meta.url).href,Ht=new URL(`../../assets/images/design/parallax_gas_01-DWu9on9Y.webp`,import.meta.url).href,Ut=new URL(`../../assets/images/design/parallax_gas_02-tllysNB-.webp`,import.meta.url).href,Wt=new URL(`../../assets/images/design/parallax_gas_03-Oy6tdcnw.webp`,import.meta.url).href,Gt=new URL(`../../assets/images/design/parallax_gas_04-0ou03WPm.webp`,import.meta.url).href,Kt=new URL(`../../assets/images/design/parallax_stars_01-BvUvNJWX.webp`,import.meta.url).href,qt=new URL(`../../assets/images/design/parallax_stars_02-Go0lxy7S.webp`,import.meta.url).href,Jt=new URL(`../../assets/images/design/parallax_stars_03-CBRUcGwF.webp`,import.meta.url).href,Yt=new URL(`../../assets/images/design/parallax_stars_04-BIJUpOH9.webp`,import.meta.url).href,Xt=new URL(`../../assets/images/design/alien-ocean-planet-B2baMIF3.webp`,import.meta.url).href,Zt=new URL(`../../assets/images/design/asteroid-cluster-C3G5yvqn.webp`,import.meta.url).href,Qt=new URL(`../../assets/images/design/black-hole-7cGzU3jK.webp`,import.meta.url).href,$t=new URL(`../../assets/images/design/city-lights-planet-CxW5_hgb.webp`,import.meta.url).href,en=new URL(`../../assets/images/design/cracked-ice-planet-Ds9Yudud.webp`,import.meta.url).href,tn=new URL(`../../assets/images/design/cratered-moon-B4MFBRRH.webp`,import.meta.url).href,nn=new URL(`../../assets/images/design/cyber-tech-planet-DIfgBkz8.webp`,import.meta.url).href,rn=new URL(`../../assets/images/design/dark-spiral-vortex-CXJLy2et.webp`,import.meta.url).href,an=new URL(`../../assets/images/design/desert-planet-CdtACT1R.webp`,import.meta.url).href,on=new URL(`../../assets/images/design/earth-like-planet-Dkm4easI.webp`,import.meta.url).href,sn=new URL(`../../assets/images/design/oceanic-continents-planet-C3ED9Shw.webp`,import.meta.url).href,cn=new URL(`../../assets/images/design/pulsar-star-C6DFBoq3.webp`,import.meta.url).href,ln=new URL(`../../assets/images/design/purple-gas-giant-LpmFIQjj.webp`,import.meta.url).href,un=new URL(`../../assets/images/design/ringed-gas-giant-D9WibCb6.webp`,import.meta.url).href,dn=new URL(`../../assets/images/design/ringworld-megastructure-CJKbe3_R.webp`,import.meta.url).href,fn=new URL(`../../assets/images/design/shattered-molten-planet-cVIZ4PgD.webp`,import.meta.url).href,pn=new URL(`../../assets/images/design/toxic-gas-planet-BrlW7zW-.webp`,import.meta.url).href,mn=new URL(`../../assets/images/design/volcanic-lava-planet-CSz6Amz1.webp`,import.meta.url).href,hn=new URL(`../../assets/images/design/background-layer-extension-tile-01-p4z8jn4d.webp`,import.meta.url).href,gn=new URL(`../../assets/images/design/background-layer-extension-tile-02-Dq6JygfT.webp`,import.meta.url).href,_n=new URL(`../../assets/images/design/background-layer-extension-tile-03-7E-1LCdE.webp`,import.meta.url).href,vn=new URL(`../../assets/images/design/background-layer-extension-tile-04-Doc_pRsp.webp`,import.meta.url).href,yn=new URL(`../../assets/images/design/background-layer-extension-tile-05-CSnohciY.webp`,import.meta.url).href,bn=new URL(`../../assets/images/design/background-layer-extension-tile-06-jKMgN8Mn.webp`,import.meta.url).href,xn=new URL(`../../assets/images/design/background-layer-extension-tile-07-4tQbcWQs.webp`,import.meta.url).href,Sn=new URL(`../../assets/images/design/background-layer-extension-tile-08-C6zr-l9W.webp`,import.meta.url).href,Cn=new URL(`../../assets/images/design/background-layer-extension-tile-09-BfJdxBpx.webp`,import.meta.url).href,wn=new URL(`../../assets/images/design/background-layer-extension-tile-10-Chu00bNh.webp`,import.meta.url).href,Tn=new URL(`../../assets/images/design/background-layer-extension-tile-11-aa7wszFz.webp`,import.meta.url).href,En=new URL(`../../assets/images/design/background-layer-extension-tile-12-Bp9FENNu.webp`,import.meta.url).href,Dn=new URL(`../../assets/images/design/background-layer-extension-tile-13-kfstcyZb.webp`,import.meta.url).href,On=new URL(`../../assets/images/design/paralax-layer-gas-tile01-CnZ-Gx8e.webp`,import.meta.url).href,kn=new URL(`../../assets/images/design/paralax-layer-gas-tile02-uN0A5MFr.webp`,import.meta.url).href,An=new URL(`../../assets/images/design/paralax-layer-gas-tile03-DRQrFVUo.webp`,import.meta.url).href,jn=new URL(`../../assets/images/design/paralax-layer-gas-tile04-vxpTb6o6.webp`,import.meta.url).href,Mn=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-01-K1uTBrkH.webp`,import.meta.url).href,Nn=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-02-CvbCvla4.webp`,import.meta.url).href,Pn=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-03-BSK2Pd8_.webp`,import.meta.url).href,Fn=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-04-eKu8vJit.webp`,import.meta.url).href,In=new URL(`../../assets/images/design/paralax-layer-stars-tile01-S6RN12V6.webp`,import.meta.url).href,Ln=new URL(`../../assets/images/design/paralax-layer-stars-tile02-B3uMWA7f.webp`,import.meta.url).href,Rn=new URL(`../../assets/images/design/paralax-layer-stars-tile03-CxccAF-W.webp`,import.meta.url).href,zn=new URL(`../../assets/images/design/paralax-layer-stars-tile04-uPgOtP50.webp`,import.meta.url).href,N=[`base`,`stars`,`gas`,`galaxy`,`object`],P=(e,t,n)=>e===`base`?0:-n*t[e];function Bn({fit:e,at:t},n,r){let i=e===`cover`?Math.max(n.width/r.width,n.height/r.height):n.height*e/r.height,a=r.width*i,o=r.height*i;return{x:n.x+(n.width-a)*t[0],y:n.y+(n.height-o)*t[1],width:a,height:o}}function F(e,{x:t,y:n,width:r,height:i},a){e.globalCompositeOperation=`saturation`,e.globalAlpha=1-a,e.fillStyle=`#000`,e.fillRect(t,n,r,i)}function Vn(e,{x:t,y:n,width:r,height:i},[a,o]){e.globalCompositeOperation=`destination-in`,e.globalAlpha=1;for(let[s,c]of[[e.createLinearGradient(t,0,t+r,0),a],[e.createLinearGradient(0,n,0,n+i),o]])s.addColorStop(0,`transparent`),s.addColorStop(c,`#000`),s.addColorStop(1-c,`#000`),s.addColorStop(1,`transparent`),e.fillStyle=s,e.fillRect(t,n,r,i)}function Hn(e,t,n,r,i){let a=t.box(r),o=t.window?.(r)??a,s=Bn(t,a,{width:n.naturalWidth,height:n.naturalHeight});e.imageSmoothingQuality=s.width*i<n.naturalWidth/2?`high`:`low`,e.beginPath(),e.rect(o.x,o.y,o.width,o.height),e.clip();let c=t.repeat===!0?s.x-Math.ceil((s.x-a.x)/s.width)*s.width:s.x,l=t.repeat===!0?a.x+a.width:c+1;for(let t=c;t<l;t+=s.width)e.drawImage(n,t,s.y,s.width,s.height)}function Un(e,t,n,r,i,a,o){for(let n of[e,t])n.setTransform(r,0,0,r,0,0);e.globalCompositeOperation=`source-over`,e.globalAlpha=1,e.clearRect(0,0,n.width,n.height),a.ground!==void 0&&(e.fillStyle=a.ground,e.fillRect(0,0,n.width,n.height));for(let s of i){let i=o.get(s.url);if(i===void 0)continue;let c=s.fade!==void 0,l=c?t:e;if(l.save(),c?l.clearRect(0,0,n.width,n.height):l.globalCompositeOperation=a.join,Hn(l,s,i,n,r),s.fade!==void 0){let e=s.box(n);a.saturation!==void 0&&F(l,e,a.saturation),Vn(l,e,s.fade)}l.restore(),c&&(e.globalCompositeOperation=a.join,e.drawImage(t.canvas,0,0,t.canvas.width/r,t.canvas.height/r))}let s={x:0,y:0,...n};a.saturation!==void 0&&!i.some(({fade:e})=>e!==void 0)&&F(e,s,a.saturation),e.globalCompositeOperation=`source-atop`,e.globalAlpha=1-a.brightness,e.fillStyle=`#000`,e.fillRect(0,0,n.width,n.height)}var Wn=.12,Gn=1920,Kn=3;async function qn(e){let t=new Image;t.src=e;try{return await t.decode(),t}catch(t){if(!(t instanceof DOMException))throw t;return i.warning(`background.loadFailed`,{url:e,...r(t)}),null}}var Jn=class{#e;#t;#n;#r;#i;#a;#o={width:0,height:0};#s=1;#c=null;#l=0;#u=0;#d=0;constructor(e,{load:t=qn,nextFrame:n=e=>{requestAnimationFrame(e)}}={}){this.#i=t,this.#a=n;let r=()=>e.ownerDocument.createElement(`canvas`).getContext(`2d`);this.#e=e.ownerDocument.createElement(`canvas`),this.#e.className=`starfield-canvas`,this.#t=this.#e.getContext(`2d`),this.#n=r(),this.#r=new Map(N.flatMap(e=>{let t=r();return t===null?[]:[[e,t]]})),e.append(this.#e),new ResizeObserver(e=>{let t=e.at(-1)?.contentRect;t!==void 0&&this.#_(t)}).observe(e)}show(e,t){n(this.#f(e,t),`background.prepareRejected`)}move(e,t){this.#u=e,this.#d=t,this.#v()}async#f(e,t){let n=++this.#l,r=[...new Set(N.flatMap(t=>e.pictures[t].map(({url:e})=>e)))],i=await Promise.all(r.map(async e=>[e,await this.#i(e)]));if(n!==this.#l)return;let a=new Map(i.flatMap(([e,t])=>t===null?[]:[[e,t]])),o=this.#c===null;this.#c={composition:e,images:a},this.#e.dataset.pictures=N.map(t=>e.pictures[t].filter(({url:e})=>a.has(e)).length).join(` `),o||t?this.#m():this.#p(n,[...N],0)}#p(e,t,n){if(e!==this.#l)return;let[r]=t;if(r===void 0)return;let i=n%Kn===0;i&&(this.#h(r),this.#v()),this.#a(()=>{this.#p(e,i?t.slice(1):t,n+1)})}#m(){for(let e of N)this.#h(e);this.#v()}#h(e){let t=this.#r.get(e);if(t===void 0||this.#n===null||this.#c===null||this.#o.width===0)return;let{composition:n,images:r}=this.#c;Un(t,this.#n,this.#g(),this.#s,n.pictures[e],n.looks[e],r)}#g(){return{width:this.#o.width*1.24,height:this.#o.height*1.24}}#_({width:e,height:t}){if(e===0||t===0||e===this.#o.width&&t===this.#o.height)return;this.#o={width:e,height:t},this.#s=Math.min(devicePixelRatio,Gn/e);let n=this.#g(),r=(e,t)=>{e.width=Math.round(t.width*this.#s),e.height=Math.round(t.height*this.#s)};r(this.#e,this.#o),this.#e.style.width=`${String(this.#e.width/this.#s)}px`,this.#e.style.height=`${String(this.#e.height/this.#s)}px`;for(let e of[this.#n,...this.#r.values()])e!==null&&r(e.canvas,n);this.#m()}#v(){let e=this.#t;if(e===null||this.#c===null||this.#o.width===0)return;let{looks:t,speeds:n}=this.#c.composition,r=(e,t)=>Math.round((t-Wn*e)*this.#s);e.globalCompositeOperation=`source-over`,e.globalAlpha=1,e.clearRect(0,0,this.#e.width,this.#e.height);for(let[i,{canvas:a}]of this.#r)e.globalCompositeOperation=t[i].blend,e.globalAlpha=t[i].opacity,e.drawImage(a,r(this.#o.width,P(i,n,this.#u)),r(this.#o.height,P(i,n,this.#d)))}},Yn=new URL(`../../assets/images/design/alien-ocean-planet-HLci53K_.webp`,import.meta.url).href,Xn=new URL(`../../assets/images/design/asteroid-cluster-CkMYtK4_.webp`,import.meta.url).href,Zn=new URL(`../../assets/images/design/black-hole-qNspVi-j.webp`,import.meta.url).href,Qn=new URL(`../../assets/images/design/continents-planet-db8D9u0w.webp`,import.meta.url).href,$n=new URL(`../../assets/images/design/cracked-ice-planet-CMX9OVGF.webp`,import.meta.url).href,er=new URL(`../../assets/images/design/cratered-moon-C4COfqOL.webp`,import.meta.url).href,tr=new URL(`../../assets/images/design/cyber-tech-planet-BueiGSdu.webp`,import.meta.url).href,nr=new URL(`../../assets/images/design/desert-planet-awrJpkmE.webp`,import.meta.url).href,rr=new URL(`../../assets/images/design/earth-like-planet-CPoynsPT.webp`,import.meta.url).href,ir=new URL(`../../assets/images/design/oceanic-world-1b_rTRQP.webp`,import.meta.url).href,ar=new URL(`../../assets/images/design/pulsar-star-xS-BWerl.webp`,import.meta.url).href,or=new URL(`../../assets/images/design/purple-gas-giant-2aRPsTUr.webp`,import.meta.url).href,sr=new URL(`../../assets/images/design/ringed-gas-giant-BvTgHtWp.webp`,import.meta.url).href,cr=new URL(`../../assets/images/design/ringworld-megastructure-B__9d-yA.webp`,import.meta.url).href,lr=new URL(`../../assets/images/design/shattered-molten-planet-DHFYSodN.webp`,import.meta.url).href,ur=new URL(`../../assets/images/design/spiral-galaxy-DWp6N2cH.webp`,import.meta.url).href,dr=new URL(`../../assets/images/design/toxic-gas-planet-Y6A72JbJ.webp`,import.meta.url).href,fr=new URL(`../../assets/images/design/volcanic-lava-planet-CjDTi0Wi.webp`,import.meta.url).href,pr=new URL(`../../assets/images/design/background-layer-extension-tile-01-DmRGezZ6.webp`,import.meta.url).href,mr=new URL(`../../assets/images/design/background-layer-extension-tile-02-8hnepnUA.webp`,import.meta.url).href,hr=new URL(`../../assets/images/design/background-layer-extension-tile-03-Xh4O-9G2.webp`,import.meta.url).href,gr=new URL(`../../assets/images/design/background-layer-extension-tile-04-5S6hM-64.webp`,import.meta.url).href,_r=new URL(`../../assets/images/design/background-layer-extension-tile-05-DZzpox4o.webp`,import.meta.url).href,vr=new URL(`../../assets/images/design/background-layer-extension-tile-06-C0i_-u9l.webp`,import.meta.url).href,yr=new URL(`../../assets/images/design/background-layer-extension-tile-07-CJwm1n_p.webp`,import.meta.url).href,br=new URL(`../../assets/images/design/background-layer-extension-tile-08-BqcPANi0.webp`,import.meta.url).href,xr=new URL(`../../assets/images/design/background-layer-extension-tile-09-AXI1xif0.webp`,import.meta.url).href,Sr=new URL(`../../assets/images/design/background-layer-extension-tile-10-DmsQ5KKT.webp`,import.meta.url).href,Cr=new URL(`../../assets/images/design/background-layer-extension-tile-11-BAVPZTym.webp`,import.meta.url).href,wr=new URL(`../../assets/images/design/background-layer-extension-tile-12-Bl-2qr3U.webp`,import.meta.url).href,Tr=new URL(`../../assets/images/design/paralax-layer-gas-tile01-DT-4xhDT.webp`,import.meta.url).href,Er=new URL(`../../assets/images/design/paralax-layer-gas-tile02-HaZtNVMH.webp`,import.meta.url).href,Dr=new URL(`../../assets/images/design/paralax-layer-gas-tile03-BTAQQgsa.webp`,import.meta.url).href,Or=new URL(`../../assets/images/design/paralax-layer-gas-tile04-qV1G616o.webp`,import.meta.url).href,kr=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-01-9rcwnst2.webp`,import.meta.url).href,Ar=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-02-Dtmsn0ld.webp`,import.meta.url).href,jr=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-03-BnLut2wB.webp`,import.meta.url).href,Mr=new URL(`../../assets/images/design/paralax-layer-glaxy-object-tile-04-B_84kCZI.webp`,import.meta.url).href,Nr=new URL(`../../assets/images/design/paralax-layer-stars-tile01-DT77ydUG.webp`,import.meta.url).href,Pr=new URL(`../../assets/images/design/paralax-layer-stars-tile02-DtYDVUC3.webp`,import.meta.url).href,Fr=new URL(`../../assets/images/design/paralax-layer-stars-tile03-DWKh7eHI.webp`,import.meta.url).href,Ir=new URL(`../../assets/images/design/paralax-layer-stars-tile04-Ct4fKLuh.webp`,import.meta.url).href;function I(e,t){return Math.min(e-1,Math.max(0,Math.floor(t()*e)))}function L(e,t){let n=e[I(e.length,t)];if(n===void 0)throw Error(`Cannot choose from an empty background layer`);return n}function R(e,t){let n=[...e];for(let e=n.length-1;e>0;e--){let r=I(e+1,t);[n[e],n[r]]=[n[r],n[e]]}return n}function z(e,t,n){let r=new Set;for(let i=0;i<e;i++)n()<t&&r.add(i);return r.size===0&&r.add(I(e,n)),r}var Lr=Object.entries(Object.assign({"../../../assets/images/styles/modern/background/spawnable-objects/alien-ocean-planet.webp":Yn,"../../../assets/images/styles/modern/background/spawnable-objects/asteroid-cluster.webp":Xn,"../../../assets/images/styles/modern/background/spawnable-objects/black-hole.webp":Zn,"../../../assets/images/styles/modern/background/spawnable-objects/continents-planet.webp":Qn,"../../../assets/images/styles/modern/background/spawnable-objects/cracked-ice-planet.webp":$n,"../../../assets/images/styles/modern/background/spawnable-objects/cratered-moon.webp":er,"../../../assets/images/styles/modern/background/spawnable-objects/cyber-tech-planet.webp":tr,"../../../assets/images/styles/modern/background/spawnable-objects/desert-planet.webp":nr,"../../../assets/images/styles/modern/background/spawnable-objects/earth-like-planet.webp":rr,"../../../assets/images/styles/modern/background/spawnable-objects/oceanic-world.webp":ir,"../../../assets/images/styles/modern/background/spawnable-objects/pulsar-star.webp":ar,"../../../assets/images/styles/modern/background/spawnable-objects/purple-gas-giant.webp":or,"../../../assets/images/styles/modern/background/spawnable-objects/ringed-gas-giant.webp":sr,"../../../assets/images/styles/modern/background/spawnable-objects/ringworld-megastructure.webp":cr,"../../../assets/images/styles/modern/background/spawnable-objects/shattered-molten-planet.webp":lr,"../../../assets/images/styles/modern/background/spawnable-objects/spiral-galaxy.webp":ur,"../../../assets/images/styles/modern/background/spawnable-objects/toxic-gas-planet.webp":dr,"../../../assets/images/styles/modern/background/spawnable-objects/volcanic-lava-planet.webp":fr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-01.webp":pr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-02.webp":mr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-03.webp":hr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-04.webp":gr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-05.webp":_r,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-06.webp":vr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-07.webp":yr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-08.webp":br,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-09.webp":xr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-10.webp":Sr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-11.webp":Cr,"../../../assets/images/styles/modern/background/tiled/background-layer-extension-tile-12.webp":wr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-gas-tile01.webp":Tr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-gas-tile02.webp":Er,"../../../assets/images/styles/modern/background/tiled/paralax-layer-gas-tile03.webp":Dr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-gas-tile04.webp":Or,"../../../assets/images/styles/modern/background/tiled/paralax-layer-glaxy-object-tile-01.webp":kr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-glaxy-object-tile-02.webp":Ar,"../../../assets/images/styles/modern/background/tiled/paralax-layer-glaxy-object-tile-03.webp":jr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-glaxy-object-tile-04.webp":Mr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-stars-tile01.webp":Nr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-stars-tile02.webp":Pr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-stars-tile03.webp":Fr,"../../../assets/images/styles/modern/background/tiled/paralax-layer-stars-tile04.webp":Ir})).sort(([e],[t])=>e.localeCompare(t)),B=e=>Lr.filter(([t])=>t.includes(e)).map(([,e])=>e),V={base:B(`/background-layer-`),stars:B(`-stars-`),gas:B(`-gas-tile`),galaxy:B(`-glaxy-object-`),object:B(`/spawnable-objects/`)},Rr={stars:5,gas:15,galaxy:25,object:25},H=3,U=2,W=6,zr={base:{opacity:1,brightness:.28,saturation:.65,join:`lighten`,blend:`source-over`,ground:`#080d14`},stars:{opacity:.24,brightness:.42,join:`lighten`,blend:`screen`},gas:{opacity:.22,brightness:.36,join:`lighten`,blend:`screen`},galaxy:{opacity:.26,brightness:.4,join:`lighten`,blend:`screen`},object:{opacity:.22,brightness:.4,join:`source-over`,blend:`source-over`}},Br=.62,Vr=.26,Hr=({width:e,height:t})=>({x:0,y:0,width:e,height:t}),G=e=>[(8+e%H*42)/100,Math.floor(e/H)];function Ur(e,t){let n=(e,n)=>(e+.15+t()*.7)/n;return[n(e%H,H),n(Math.floor(e/H),U)]}function Wr(e=Math.random){let t=Array.from({length:W},(e,t)=>t),n=z(W,.65,e),r=z(W,.5,e),i=(e,t,n=Br)=>({url:e,box:Hr,fit:n,at:t}),a=(n,r)=>t.filter(e=>r.has(e)).map(t=>i(L(V[n],e),G(t))),o=R(V.base,e);return{pictures:{base:t.flatMap(e=>o.slice(e,e+1).map(t=>i(t,G(e)))),stars:R(V.stars,e).slice(0,U).map((e,t)=>({...i(e,[.5,t]),repeat:!0})),gas:a(`gas`,n),galaxy:a(`galaxy`,r),object:t.filter(e=>r.has(e)).map(t=>i(L(V.object,e),Ur(t,e),Vr))},looks:zr,speeds:Rr}}var K=3,Gr=2,Kr={retro:{stars:5,gas:15,galaxy:25,object:25},futuristic:{stars:5,gas:13,galaxy:25,object:25}},qr={retro:{base:{opacity:1,brightness:.62,saturation:.82,join:`source-over`,blend:`source-over`},stars:{opacity:.72,brightness:1,join:`screen`,blend:`screen`},gas:{opacity:.38,brightness:1,join:`screen`,blend:`screen`},galaxy:{opacity:.48,brightness:1,join:`screen`,blend:`screen`},object:{opacity:.58,brightness:.78,join:`source-over`,blend:`source-over`}},futuristic:{base:{opacity:1,brightness:.44,saturation:.7,join:`source-over`,blend:`source-over`},stars:{opacity:.24,brightness:1,join:`screen`,blend:`screen`},gas:{opacity:.189,brightness:1,join:`screen`,blend:`screen`},galaxy:{opacity:.231,brightness:1,join:`screen`,blend:`screen`},object:{opacity:.34,brightness:.68,join:`source-over`,blend:`source-over`}}},q=(e,t=0,n=0)=>({width:r,height:i})=>{let a=r/K,o=i/Gr;return{x:e%K*a-t*a,y:Math.floor(e/K)*o-n*a,width:a*(1+2*t),height:o+2*n*a}},Jr=(e,t)=>n=>{let{x:r,y:i,width:a,height:o}=q(e)(n),s=t===`longer`?Math.max(a,o):Math.min(a,o);return{x:r+(a-s)/2,y:i+(o-s)/2,width:s,height:s}},Yr=()=>[.15+Math.random()*.7,.15+Math.random()*.7];function Xr(e,t,n,r){let i=t===`object`?{url:r,fit:.5,at:Yr()}:{url:r,fit:`cover`,at:[.5,.5]};return t===`object`&&e===`retro`?{...i,box:q(n)}:t===`base`?{...i,box:q(n,.08,.08),fade:[.14,.16]}:e===`retro`?{...i,box:Jr(n,t===`galaxy`?`shorter`:`longer`),fade:[.02,.02]}:{...i,box:q(n,.103,.1)}}function J(e,t){let n=n=>t.flatMap((t,r)=>{let i=t[n];return i===null?[]:[Xr(e,n,r,i)]});return{pictures:{base:n(`base`),stars:n(`stars`),gas:n(`gas`),galaxy:n(`galaxy`),object:n(`object`)},looks:qr[e],speeds:Kr[e]}}var Y=e=>e.slice(e.lastIndexOf(`/`)+1);function X(e){return Object.keys(e).filter(e=>e.includes(`/spawnable-objects/`)).map(Y).sort()}var Z=Object.assign({"../../../assets/images/styles/retro/background/spawnable-objects/alien-ocean-planet.webp":ct,"../../../assets/images/styles/retro/background/spawnable-objects/arid-mountain-planet.webp":lt,"../../../assets/images/styles/retro/background/spawnable-objects/asteroid-cluster.webp":ut,"../../../assets/images/styles/retro/background/spawnable-objects/black-hole.webp":dt,"../../../assets/images/styles/retro/background/spawnable-objects/continents-planet.webp":ft,"../../../assets/images/styles/retro/background/spawnable-objects/cracked-ice-planet.webp":pt,"../../../assets/images/styles/retro/background/spawnable-objects/cratered-moon.webp":mt,"../../../assets/images/styles/retro/background/spawnable-objects/cyber-tech-planet.webp":ht,"../../../assets/images/styles/retro/background/spawnable-objects/desert-canyon-planet.webp":gt,"../../../assets/images/styles/retro/background/spawnable-objects/earth-like-planet.webp":_t,"../../../assets/images/styles/retro/background/spawnable-objects/pulsar-star.webp":vt,"../../../assets/images/styles/retro/background/spawnable-objects/purple-gas-giant.webp":yt,"../../../assets/images/styles/retro/background/spawnable-objects/ringed-gas-giant.webp":bt,"../../../assets/images/styles/retro/background/spawnable-objects/shattered-molten-planet.webp":xt,"../../../assets/images/styles/retro/background/spawnable-objects/spiral-galaxy.webp":St,"../../../assets/images/styles/retro/background/spawnable-objects/toxic-swirl-planet.webp":Ct,"../../../assets/images/styles/retro/background/spawnable-objects/volcanic-lava-planet.webp":wt,"../../../assets/images/styles/retro/background/spawnable-objects/yellow-gas-giant.webp":Tt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-01.webp":Et,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-02.webp":Dt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-03.webp":Ot,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-04.webp":kt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-05.webp":At,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-06.webp":jt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-07.webp":Mt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-08.webp":Nt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-09.webp":Pt,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-10.webp":Ft,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-11.webp":It,"../../../assets/images/styles/retro/background/tiled/background-layer-extension-tile-12.webp":Lt,"../../../assets/images/styles/retro/background/tiled/parallax_galaxy_objects_01.webp":Rt,"../../../assets/images/styles/retro/background/tiled/parallax_galaxy_objects_02.webp":zt,"../../../assets/images/styles/retro/background/tiled/parallax_galaxy_objects_03.webp":Bt,"../../../assets/images/styles/retro/background/tiled/parallax_galaxy_objects_04.webp":Vt,"../../../assets/images/styles/retro/background/tiled/parallax_gas_01.webp":Ht,"../../../assets/images/styles/retro/background/tiled/parallax_gas_02.webp":Ut,"../../../assets/images/styles/retro/background/tiled/parallax_gas_03.webp":Wt,"../../../assets/images/styles/retro/background/tiled/parallax_gas_04.webp":Gt,"../../../assets/images/styles/retro/background/tiled/parallax_stars_01.webp":Kt,"../../../assets/images/styles/retro/background/tiled/parallax_stars_02.webp":qt,"../../../assets/images/styles/retro/background/tiled/parallax_stars_03.webp":Jt,"../../../assets/images/styles/retro/background/tiled/parallax_stars_04.webp":Yt}),Zr=new Map(Object.entries(Z).map(([e,t])=>[Y(e),t])),Qr=Array.from({length:12},(e,t)=>`background-layer-extension-tile-${String(t+1).padStart(2,`0`)}.webp`),$r=Array.from({length:4},(e,t)=>`parallax_stars_0${t+1}.webp`),ei=Array.from({length:4},(e,t)=>`parallax_gas_0${t+1}.webp`),ti=Array.from({length:4},(e,t)=>`parallax_galaxy_objects_0${t+1}.webp`),ni=X(Z),Q=Object.assign({"../../../assets/images/styles/futuristic/background/spawnable-objects/alien-ocean-planet.webp":Xt,"../../../assets/images/styles/futuristic/background/spawnable-objects/asteroid-cluster.webp":Zt,"../../../assets/images/styles/futuristic/background/spawnable-objects/black-hole.webp":Qt,"../../../assets/images/styles/futuristic/background/spawnable-objects/city-lights-planet.webp":$t,"../../../assets/images/styles/futuristic/background/spawnable-objects/cracked-ice-planet.webp":en,"../../../assets/images/styles/futuristic/background/spawnable-objects/cratered-moon.webp":tn,"../../../assets/images/styles/futuristic/background/spawnable-objects/cyber-tech-planet.webp":nn,"../../../assets/images/styles/futuristic/background/spawnable-objects/dark-spiral-vortex.webp":rn,"../../../assets/images/styles/futuristic/background/spawnable-objects/desert-planet.webp":an,"../../../assets/images/styles/futuristic/background/spawnable-objects/earth-like-planet.webp":on,"../../../assets/images/styles/futuristic/background/spawnable-objects/oceanic-continents-planet.webp":sn,"../../../assets/images/styles/futuristic/background/spawnable-objects/pulsar-star.webp":cn,"../../../assets/images/styles/futuristic/background/spawnable-objects/purple-gas-giant.webp":ln,"../../../assets/images/styles/futuristic/background/spawnable-objects/ringed-gas-giant.webp":un,"../../../assets/images/styles/futuristic/background/spawnable-objects/ringworld-megastructure.webp":dn,"../../../assets/images/styles/futuristic/background/spawnable-objects/shattered-molten-planet.webp":fn,"../../../assets/images/styles/futuristic/background/spawnable-objects/toxic-gas-planet.webp":pn,"../../../assets/images/styles/futuristic/background/spawnable-objects/volcanic-lava-planet.webp":mn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-01.webp":hn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-02.webp":gn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-03.webp":_n,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-04.webp":vn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-05.webp":yn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-06.webp":bn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-07.webp":xn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-08.webp":Sn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-09.webp":Cn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-10.webp":wn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-11.webp":Tn,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-12.webp":En,"../../../assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-13.webp":Dn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-gas-tile01.webp":On,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-gas-tile02.webp":kn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-gas-tile03.webp":An,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-gas-tile04.webp":jn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-glaxy-object-tile-01.webp":Mn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-glaxy-object-tile-02.webp":Nn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-glaxy-object-tile-03.webp":Pn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-glaxy-object-tile-04.webp":Fn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-stars-tile01.webp":In,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-stars-tile02.webp":Ln,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-stars-tile03.webp":Rn,"../../../assets/images/styles/futuristic/background/tiled/paralax-layer-stars-tile04.webp":zn}),ri=new Map(Object.entries(Q).map(([e,t])=>[Y(e),t])),ii=X(Q),ai=Array.from({length:13},(e,t)=>`background-layer-extension-tile-${String(t+1).padStart(2,`0`)}.webp`),oi=Array.from({length:4},(e,t)=>`paralax-layer-stars-tile0${t+1}.webp`),si=Array.from({length:4},(e,t)=>`paralax-layer-gas-tile0${t+1}.webp`),ci=[`paralax-layer-glaxy-object-tile-01.webp`,`paralax-layer-glaxy-object-tile-02.webp`,`paralax-layer-glaxy-object-tile-03.webp`,`paralax-layer-glaxy-object-tile-04.webp`];function $(e,t){let n=1+I(e,t);return new Set(R(Array.from({length:e},(e,t)=>t),t).slice(0,n))}function li(e=Math.random){let t=R(ai,e).slice(0,6),n=$(t.length,e),r=$(t.length,e);return t.map((t,i)=>({base:t,stars:L(oi,e),gas:n.has(i)?L(si,e):null,galaxy:r.has(i)?L(ci,e):null,object:r.has(i)?L(ii,e):null}))}function ui(e){let t=ri.get(e);if(t===void 0)throw Error(`Missing Futuristic background asset: ${e}`);return t}function di(){let e=e=>e===null?null:ui(e);return J(`futuristic`,li().map(t=>({base:e(t.base),stars:e(t.stars),gas:e(t.gas),galaxy:e(t.galaxy),object:e(t.object)})))}function fi(){let e=e=>{let t=L(e,Math.random),n=Zr.get(t);if(n===void 0)throw Error(`Missing Retro background asset: ${t}`);return n},t=R(Qr,Math.random).slice(0,6),n=z(t.length,.65,Math.random),r=z(t.length,.5,Math.random);return J(`retro`,t.map((t,i)=>({base:e([t]),stars:e($r),gas:n.has(i)?e(ei):null,galaxy:r.has(i)?e(ti):null,object:r.has(i)?e(ni):null})))}var pi={retro:fi,modern:()=>Wr(),futuristic:di},mi=class{#e;#t;#n=0;#r=0;#i=0;#a;#o=new Map;constructor(e,t){this.#e=e,this.#t=new Jn(e,t),this.#a=this.#s(),this.#c(!0)}update(e){let t=this.#s(),n=e?.run.level??this.#i,r=t!==this.#a;if(n!==this.#i&&this.#o.clear(),(r||n!==this.#i)&&(this.#a=t,this.#i=n,this.#c(r)),e===null)return;let{width:i,height:a}=e.config.rules.arena,o=this.#e.ownerDocument.body.classList.contains(`reduced-motion`),s=o?0:e.player.pos.x/i*2-1,c=o?0:e.player.pos.y/a*2-1;Math.abs(s-this.#n)<.004&&Math.abs(c-this.#r)<.004||(this.#n=s,this.#r=c,this.#t.move(s,c))}#s(){let e=this.#e.ownerDocument.body.dataset.style;return o.find(t=>t===e)??s}#c(e){this.#e.dataset.backgroundLevel=String(this.#i);let t=this.#o.get(this.#a)??pi[this.#a]();this.#o.set(this.#a,t),this.#t.show(t,e)}},hi=`<!DOCTYPE html>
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
          <span class="role-icon" id="best-holder-role" aria-hidden="true"><canvas class="role-sign"></canvas></span>
          <span id="best-holder-name" aria-hidden="true"></span>
        </p>
        <p class="topbar-best">
          <img src="assets/images/branding/hud-top-highscore.svg" data-hud-icon="hud-top-highscore.svg" alt="" width="20" height="20">
          <span class="best-label"><span data-i18n="hud.best">Best</span>:</span>
          <span id="global-best" class="best-label" data-i18n="hud.bestNone">No scores yet</span>
          <span id="global-best-number" class="best-number" aria-hidden="true">0</span>
        </p>
      </div>
      <div class="music-display" data-size="strip">
        <p class="music-label"><span class="music-name"></span><span class="music-tempo"></span></p>
        <canvas class="music-bars" aria-hidden="true"></canvas>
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
          <span class="role-icon" id="hud-pilot-role" aria-hidden="true"></span>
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
          <img src="assets/images/branding/hud-player-freeze.svg" data-hud-icon="hud-player-freeze.svg" alt="" width="24" height="24">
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
        <li class="hud-item" id="hud-next-boss-item" hidden>
          <span class="hud-label" data-i18n="hud.nextBoss">Next boss</span>
          <output id="hud-next-boss" class="hud-value" aria-live="off"></output>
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
        <div class="lemnet-card" id="lemnet-card" hidden></div>
        <div class="lemnet-fleet" id="lemnet-fleet" hidden></div>
        <div class="lemnet-message" id="lemnet-message" hidden></div>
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
      <button type="button" class="cockpit-side" id="cockpit-pilot" data-side="pilot" aria-expanded="false" aria-controls="start-window"><b data-i18n="hud.pilot">Pilot</b> <span id="cockpit-pilot-name"></span> <span id="cockpit-best"></span> <span id="cockpit-holder"></span> <span class="cockpit-unread" id="cockpit-unread" hidden></span> <span class="cockpit-warning" id="cockpit-offline" hidden data-i18n="console.offline">No connection to the server</span></button>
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
          <p itemprop="description" data-i18n="intro.body">Collect 10 Gold Stars to clear each level. Every 15th level is a boss, with mini bosses in between. Beat a boss to unlock a power-up.</p>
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
              <p id="pause-saved" role="status"></p>
            </div>
            <div class="holo-side">
              <h3 data-i18n="pause.thisRun">This run</h3>
              <dl class="holo-facts is-paired" id="pause-facts"></dl>
              <p class="holo-row">
                <label for="pause-muted" data-i18n="settings.muted">Mute all sound</label>
                <input id="pause-muted" name="muted" type="checkbox">
              </p>
              <p class="holo-row view-slider touch-only">
                <label for="pause-touch-opacity" data-i18n="settings.touchOpacity">Visibility of the controls</label>
                <input id="pause-touch-opacity" name="touchOpacity" type="range" min="40" max="100" step="5" value="100">
              </p>
              <p class="holo-row view-slider">
                <label for="pause-dim" data-i18n="settings.backgroundDim">Dim the background</label>
                <input id="pause-dim" name="backgroundDim" type="range" min="0" max="80" step="5" value="0">
              </p>
              <div class="pause-tests">
                <button type="button" class="holo-button" id="pause-report" hidden data-i18n="pause.report">Report a problem</button>
                <button type="button" class="holo-button" id="pause-recording" hidden data-i18n="recording.save">Save play recording</button>
              </div>
            </div>
          </div>
        </div>
      </form>
    </dialog>

    <dialog id="dlg-report" class="holo" aria-labelledby="report-title">
      <div class="holo-head">
        <h2 id="report-title" data-i18n="report.heading">Report a problem</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <form class="holo-main is-solo" id="report-form">
        <div class="holo-page">
          <div class="holo-body">
            <p class="holo-row">
              <label for="report-kind" data-i18n="report.kind">What is it about?</label>
              <select id="report-kind" name="kind" autocomplete="off">
                <option value="broken" data-i18n="report.kind.broken">Something does not work</option>
                <option value="unfair" data-i18n="report.kind.unfair">Something is unfair</option>
                <option value="text" data-i18n="report.kind.text">A text or a picture is wrong</option>
                <option value="idea" data-i18n="report.kind.idea">I have an idea</option>
              </select>
            </p>
            <p class="holo-row">
              <label for="report-text" data-i18n="report.text">What happened, and what did you expect?</label>
              <textarea id="report-text" name="text" rows="4" required aria-describedby="report-where"></textarea>
            </p>
            <p class="holo-note" id="report-where"></p>
            <div id="report-pictures"></div>
            <p id="report-status" role="status"></p>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button is-main" id="report-send" data-i18n="report.send">Send</button>
          </div>
        </div>
      </form>
    </dialog>
    <dialog id="dlg-install" class="holo" aria-labelledby="install-title" aria-describedby="install-text" data-small>
      <div class="holo-head">
        <h2 id="install-title" data-i18n="install.heading">Install the game</h2>
        <button type="button" class="holo-close" aria-label="Close" data-i18n-label="settings.close"></button>
      </div>
      <form method="dialog" class="holo-main is-solo">
        <div class="holo-page">
          <div class="holo-body">
            <p id="install-text" data-i18n="install.text">Keep Star Eater Retro on your home screen. It then opens like an app, on the full screen and without the bars of the browser.</p>
            <p id="install-steps" hidden data-i18n="install.steps">In the menu of your browser choose Share, then Add to Home Screen.</p>
          </div>
          <div class="holo-foot">
            <button type="submit" class="holo-button" value="later" data-i18n="install.later">Not now</button>
            <button type="submit" class="holo-button is-main" value="install" id="install-go" hidden data-i18n="install.go">Install</button>
          </div>
        </div>
      </form>
    </dialog>
    <dialog id="dlg-survey" class="holo" aria-labelledby="survey-title">
      <div class="holo-head">
        <h2 id="survey-title" data-i18n="survey.heading">Two minutes for the game?</h2>
        <button type="button" class="holo-close" aria-label="Later" data-i18n-label="survey.later"></button>
      </div>
      <form class="holo-main is-solo" id="survey-form">
        <div class="holo-page">
          <div class="holo-body">
            <p data-i18n="survey.intro">You have played for a while as a beta tester. Your answers help us most now.</p>
            <div id="survey-questions"></div>
            <div id="survey-pictures"></div>
            <p class="form-error" id="survey-status" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" id="survey-later" data-i18n="survey.later">Later</button>
            <button type="submit" class="holo-button is-main" id="survey-send" data-i18n="survey.send">Send</button>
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
            <button type="button" class="holo-button" id="over-recording" hidden data-i18n="recording.save">Save play recording</button>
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
          <button type="button" role="tab" id="tab-newcomer" aria-controls="scores-panel" aria-selected="false" tabindex="-1" data-board="newcomer" data-i18n="scores.newcomer">New pilots</button>
          <button type="button" role="tab" id="tab-weekly" aria-controls="scores-panel" aria-selected="false" tabindex="-1" data-board="weekly" data-i18n="scores.weekly">Weekly</button>
          <button type="button" role="tab" id="tab-assist" aria-controls="scores-panel" aria-selected="false" tabindex="-1" data-board="assist" data-i18n="scores.assist">Assist</button>
          <button type="button" role="tab" id="tab-device" aria-controls="scores-panel" aria-selected="false" tabindex="-1" data-board="device" data-i18n="scores.device">This device</button>
          <button type="button" role="tab" id="tab-santa" aria-controls="scores-panel" aria-selected="false" tabindex="-1" data-board="santa" hidden data-i18n="santa.heading">Santa Adventure</button>
        </div>
        <div class="holo-page" id="scores-panel" role="tabpanel" aria-labelledby="tab-campaign">
          <div class="holo-body" role="group" aria-labelledby="scores-title" tabindex="0">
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
              <p data-i18n="hangar.note">Weapons grow with use in the campaign, Survival and Santa Adventure together, and what they gain stays. Survival uses the grown values; the campaign always uses the starting values. Practice runs and test ships do not count.</p>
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
          <div class="test-ship" id="test-ship" role="group" aria-labelledby="test-ship-name" hidden>
            <span class="test-ship-name" id="test-ship-name" data-i18n="testShip.name">Test ship</span>
            <button type="button" class="test-ship-key" id="test-ship-own" aria-pressed="true" data-i18n="testShip.own">Own</button>
            <button type="button" class="test-ship-key" id="test-ship-less" aria-label="Lower level" data-i18n-label="testShip.less">&minus;</button>
            <output id="test-ship-level">Off</output>
            <button type="button" class="test-ship-key" id="test-ship-more" aria-label="Higher level" data-i18n-label="testShip.more">+</button>
          </div>
          <div class="music-display" data-size="film">
            <p class="music-label"><span class="music-name"></span><span class="music-tempo"></span></p>
            <canvas class="music-bars" aria-hidden="true"></canvas>
          </div>
        </div>
        <div class="bay-bubble" id="bay-bubble" hidden>
          <div class="bay-card-head">
            <button type="button" class="bay-card-turn" id="bay-card-previous" aria-label="Previous card" data-i18n-label="bay.previousCard">&lsaquo;</button>
            <p class="bay-card-heading" aria-live="polite"><span class="visually-hidden" id="bay-card-part"></span> <span id="bay-card-count"></span> <strong id="bay-card-title"></strong></p>
            <button type="button" class="bay-card-turn" id="bay-card-next" aria-label="Next card" data-i18n-label="bay.nextCard">&rsaquo;</button>
          </div>
          <dl class="bay-card-rows" id="bay-card-rows"></dl>
          <div class="bay-card-meter" id="bay-card-meter"></div>
          <p class="bay-card-counts" id="bay-card-counts" data-i18n="hangar.counts">Campaign, Survival and Santa Adventure count together. Practice runs and test ships do not.</p>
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
          <div class="music-display" data-size="panel">
            <p class="music-label"><span class="music-name"></span><span class="music-tempo"></span></p>
            <canvas class="music-bars" aria-hidden="true"></canvas>
          </div>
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
          <button type="button" role="tab" id="profile-tab-messages" aria-controls="profile-messages" aria-selected="false" tabindex="-1"><span data-i18n="inbox.tab">Messages</span> <span class="holo-count-badge" id="profile-messages-badge" hidden></span></button>
          <button type="button" role="tab" id="profile-tab-account" aria-controls="profile-account" aria-selected="false" tabindex="-1" data-i18n="auth.messageHeading">Account</button>
        </div>
        <div class="holo-page" id="profile-page" role="tabpanel" aria-labelledby="profile-tab-pilot">
          <form class="holo-form" id="profile-form">
          <div class="holo-body">
          <div class="holo-person">
            <button type="button" class="profile-avatar" id="profile-avatar" data-step="portrait-page" aria-label="Enlarge the picture" data-i18n-label="pilot.enlarge"></button>
            <div>
              <h3><span class="rank-icon" id="profile-rank" data-rank="rookie" aria-hidden="true"><canvas class="rank-sign" id="profile-rank-sign"></canvas></span><span class="role-icon" id="profile-role" aria-hidden="true"><canvas class="role-sign"></canvas></span> <span id="profile-name">Profile</span></h3>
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
          <p class="holo-row">
            <label for="profile-age" data-i18n="profile.age">Age group</label>
            <select id="profile-age" name="ageGroup" autocomplete="off" aria-describedby="profile-about-hint"></select>
          </p>
          <p class="holo-row">
            <label for="profile-gender" data-i18n="profile.gender">Gender</label>
            <select id="profile-gender" name="gender" autocomplete="off" aria-describedby="profile-about-hint"></select>
            <small id="profile-about-hint" data-i18n="profile.aboutHint">Both are optional, for players of at least 18.</small>
          </p>
          <p class="holo-row">
            <label for="profile-show-about" data-i18n="profile.showAbout">Show age group and gender on my public profile</label>
            <input id="profile-show-about" name="showAbout" type="checkbox">
          </p>
          <p class="holo-row">
            <label for="profile-portrait-about" data-i18n="profile.portraitAbout">Draw my new pilot with my age group and gender</label>
            <input id="profile-portrait-about" name="portraitAbout" type="checkbox" aria-describedby="profile-portrait-hint">
            <small id="profile-portrait-hint" data-i18n="profile.portraitHint">It counts from your next new pilot. Without it, or with one of the two missing, your pilot is mostly a robot or an alien.</small>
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
        <div class="holo-page" id="profile-messages" role="tabpanel" aria-labelledby="profile-tab-messages" data-title="inbox.tab" hidden>
          <div class="holo-body">
            <p class="holo-note" id="profile-messages-empty" data-i18n="inbox.empty">No messages yet.</p>
            <ul class="holo-list" id="profile-messages-list"></ul>
            <p class="form-error" id="profile-messages-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <div class="holo-pager" data-list="profile-messages-list" data-entries="li">
              <button type="button" class="holo-button holo-turn" data-turn="previous" aria-label="Previous page" data-i18n-label="holo.previous"></button>
              <span class="holo-count" role="status"></span>
              <button type="button" class="holo-button holo-turn" data-turn="next" aria-label="Next page" data-i18n-label="holo.next"></button>
            </div>
          </div>
        </div>
        <div class="holo-page" id="profile-message-page" role="group" aria-labelledby="profile-message-title" data-of="profile-tab-messages" data-title="inbox.tab" hidden>
          <div class="holo-body">
            <h3 id="profile-message-title">Message</h3>
            <p class="holo-note" id="profile-message-meta"></p>
            <div class="message-body" id="profile-message-body"></div>
            <p class="form-error" id="profile-message-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="profile-messages" data-i18n="holo.back">Back</button>
            <button type="button" class="holo-button is-danger" id="profile-message-delete" data-i18n="inbox.delete" hidden>Delete</button>
            <button type="button" class="holo-button is-main" id="profile-message-mark" data-i18n="inbox.markRead" hidden>Mark read</button>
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
            <button type="button" role="tab" id="staff-tab-beta" aria-controls="staff-beta-page" aria-selected="false" tabindex="-1" data-admin data-i18n="staff.tab.beta">Applications</button>
            <button type="button" role="tab" id="staff-tab-feedback" aria-controls="staff-feedback-page" aria-selected="false" tabindex="-1" data-admin data-i18n="staff.tab.feedback">Feedback</button>
            <button type="button" role="tab" id="staff-tab-messages" aria-controls="staff-messages-page" aria-selected="false" tabindex="-1" data-admin data-i18n="staff.tab.messages">Messages</button>
            <button type="button" role="tab" id="staff-tab-audit" aria-controls="staff-audit-page" aria-selected="false" tabindex="-1" data-admin data-i18n="staff.audit">Audit log</button>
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
        <div class="holo-page" id="staff-beta-page" role="tabpanel" aria-labelledby="staff-tab-beta" hidden>
          <div class="holo-body">
          <p class="holo-row">
            <label for="staff-beta-list" data-i18n="beta.show">Show</label>
            <select id="staff-beta-list" autocomplete="off">
              <option value="new" data-i18n="beta.list.new">New</option>
              <option value="waiting" data-i18n="beta.list.waiting">Waiting list</option>
              <option value="accepted" data-i18n="beta.list.accepted">Accepted</option>
              <option value="rejected" data-i18n="beta.list.rejected">Rejected</option>
            </select>
          </p>
          <ul class="holo-list" id="staff-beta-rows"></ul>
          <p class="form-error" id="staff-beta-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" id="staff-invite-open" data-step="staff-invite-page" data-i18n="staff.invite">Invite a player</button>
            <div class="holo-pager" data-list="staff-beta-rows" data-entries="li">
              <button type="button" class="holo-button holo-turn" data-turn="previous" aria-label="Previous page" data-i18n-label="holo.previous"></button>
              <span class="holo-count" role="status"></span>
              <button type="button" class="holo-button holo-turn" data-turn="next" aria-label="Next page" data-i18n-label="holo.next"></button>
            </div>
          </div>
        </div>
        <div class="holo-page" id="staff-invite-page" role="group" aria-labelledby="staff-title" data-of="staff-tab-beta" data-title="staff.invite" hidden>
          <form class="holo-form" id="staff-invite-form">
          <div class="holo-body">
          <p class="holo-row">
            <label for="staff-invite-email" data-i18n="auth.email">Email</label>
            <input id="staff-invite-email" name="email" type="email" required maxlength="254" autocomplete="email" spellcheck="false">
          </p>
          <p class="form-error" id="staff-invite-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="staff-beta-page" data-i18n="holo.back">Back</button>
            <button type="submit" class="holo-button is-main" data-i18n="staff.sendInvite">Send invitation</button>
          </div>
          </form>
        </div>
        <div class="holo-page" id="staff-feedback-page" role="tabpanel" aria-labelledby="staff-tab-feedback" data-title="staff.tab.feedback" hidden>
          <div class="holo-body">
            <p class="holo-row">
              <label for="staff-feedback-list" data-i18n="feedback.show">Show</label>
              <select id="staff-feedback-list" name="feedback" autocomplete="off">
                <option value="open" data-i18n="feedback.open">Open reports</option>
                <option value="done" data-i18n="feedback.done">Finished reports</option>
                <option value="team" data-i18n="team.heading">Beta team</option>
                <option value="ships" data-i18n="testShip.results">Test ships</option>
                <option value="first-flight" data-i18n="feedback.survey.first-flight">Survey after 1 hour</option>
                <option value="weapons" data-i18n="feedback.survey.weapons">Survey after 6 hours</option>
                <option value="bosses" data-i18n="feedback.survey.bosses">Survey after 12 hours</option>
                <option value="survival" data-i18n="feedback.survey.survival">Survey after 24 hours</option>
                <option value="staying" data-i18n="feedback.survey.staying">Survey after 48 hours</option>
                <option value="last-word" data-i18n="feedback.survey.last-word">Survey after 100 hours</option>
              </select>
            </p>
            <p class="form-error" id="staff-feedback-error" role="alert"></p>
            <ul class="holo-list" id="staff-feedback-rows"></ul>
            <div id="staff-feedback-results"></div>
          </div>
        </div>
        <div class="holo-page" id="staff-end-page" role="group" aria-labelledby="staff-end-ask" data-of="staff-tab-feedback" data-title="staff.tab.feedback" hidden>
          <form class="holo-form" id="staff-end-form">
          <div class="holo-body">
            <h3 id="staff-end-ask" data-i18n="team.endAsk">End the beta test?</h3>
            <p data-i18n="team.endWhat">All testers become players again. They keep their rank and the badge Test Pilot. Reports and answers stay without names, and accepted applications are deleted. Download what you need first, and delete the folders of the testers in Google Drive afterwards.</p>
            <p class="holo-row">
              <label for="staff-end-confirm" data-i18n="team.endConfirm">End the test; this cannot be undone.</label>
              <input id="staff-end-confirm" name="confirm" type="checkbox" required>
            </p>
            <p class="form-error" id="staff-end-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="staff-feedback-page" data-i18n="holo.back">Back</button>
            <button type="submit" class="holo-button is-danger" data-i18n="team.end">End the test</button>
          </div>
          </form>
        </div>
        <div class="holo-page" id="staff-tester-page" role="group" aria-labelledby="staff-tester-name" data-of="staff-tab-feedback" data-title="staff.tab.feedback" hidden>
          <div class="holo-body">
            <h3 id="staff-tester-name">Player</h3>
            <p class="holo-note" id="staff-tester-since"></p>
            <dl class="holo-facts" id="staff-tester-facts"></dl>
            <form id="staff-folder-form" novalidate>
              <p class="holo-row">
                <label for="staff-folder-url" data-i18n="team.folder">Google Drive folder for pictures</label>
                <input id="staff-folder-url" name="folder" type="url" maxlength="300" autocomplete="off" spellcheck="false" aria-describedby="staff-folder-hint">
              </p>
              <p class="holo-note" id="staff-folder-hint" data-i18n="team.folderHint">Share a folder with this tester in Google Drive, then paste its link here. The tester sees it in the game.</p>
              <p><button type="submit" class="holo-button" data-i18n="team.folderSave">Save the folder</button> <a id="staff-folder-open" data-i18n="team.folderOpen" hidden>Open the folder</a></p>
              <p id="staff-folder-status" role="status"></p>
              <p class="form-error" id="staff-folder-error" role="alert"></p>
            </form>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="staff-feedback-page" data-i18n="holo.back">Back</button>
          </div>
        </div>
        <div class="holo-page" id="staff-report-page" role="group" aria-labelledby="staff-report-name" data-of="staff-tab-feedback" data-title="staff.tab.feedback" hidden>
          <div class="holo-body">
            <h3 id="staff-report-name">Player</h3>
            <p class="holo-note" id="staff-report-kind"></p>
            <p id="staff-report-text"></p>
            <p id="staff-report-place"></p>
            <p class="holo-note" id="staff-report-device"></p>
            <div id="staff-report-resolution">
              <p class="holo-row">
                <label for="staff-report-version" data-i18n="feedback.resolvedVersion">Resolved in version</label>
                <input id="staff-report-version" name="version" type="text" maxlength="20" autocomplete="off">
              </p>
              <p class="holo-row">
                <label for="staff-report-deployed-at" data-i18n="feedback.deployedAt">Deployed at (optional)</label>
                <input id="staff-report-deployed-at" name="deployedAt" type="datetime-local">
              </p>
            </div>
            <p class="form-error" id="staff-report-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="staff-feedback-page" data-i18n="holo.back">Back</button>
            <button type="button" class="holo-button is-main" id="staff-report-mark" data-i18n="feedback.finish">Mark as finished</button>
          </div>
        </div>
        <div class="holo-page" id="staff-messages-page" role="tabpanel" aria-labelledby="staff-tab-messages" data-title="staff.tab.messages" hidden>
          <div class="holo-body">
            <ul class="holo-list" id="staff-messages-rows"></ul>
            <p class="form-error" id="staff-messages-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button is-main" id="staff-announce-open" data-step="staff-announce-page" data-i18n="messages.new">New announcement</button>
            <div class="holo-pager" data-list="staff-messages-rows" data-entries="li">
              <button type="button" class="holo-button holo-turn" data-turn="previous" aria-label="Previous page" data-i18n-label="holo.previous"></button>
              <span class="holo-count" role="status"></span>
              <button type="button" class="holo-button holo-turn" data-turn="next" aria-label="Next page" data-i18n-label="holo.next"></button>
            </div>
          </div>
        </div>
        <div class="holo-page" id="staff-announce-page" role="group" aria-labelledby="staff-announce-title" data-of="staff-tab-messages" data-title="messages.new" hidden>
          <form class="holo-form" id="staff-announce-form">
          <div class="holo-body">
            <h3 id="staff-announce-title" data-i18n="messages.new">New announcement</h3>
            <div id="staff-announce-text">
              <p class="holo-row">
                <label for="staff-msg-title-en" data-i18n="messages.titleEn">Title (English)</label>
                <input id="staff-msg-title-en" name="titleEn" type="text" required maxlength="80" autocomplete="off">
              </p>
              <p class="holo-row">
                <label for="staff-msg-body-en" data-i18n="messages.bodyEn">Message (English)</label>
                <textarea id="staff-msg-body-en" name="bodyEn" rows="2" required maxlength="1000"></textarea>
              </p>
              <p class="holo-row">
                <label for="staff-msg-title-hr" data-i18n="messages.titleHr">Title (Croatian, optional)</label>
                <input id="staff-msg-title-hr" name="titleHr" type="text" maxlength="80" autocomplete="off">
              </p>
              <p class="holo-row">
                <label for="staff-msg-body-hr" data-i18n="messages.bodyHr">Message (Croatian, optional)</label>
                <textarea id="staff-msg-body-hr" name="bodyHr" rows="2" maxlength="1000"></textarea>
              </p>
            </div>
            <div id="staff-announce-target" hidden>
              <fieldset class="holo-group">
                <legend data-i18n="messages.roles">Audience (leave empty for everyone)</legend>
                <p class="holo-choices">
                  <label><input id="staff-msg-role-player" type="checkbox"> <span data-i18n="staff.rolePlayer">Player</span></label>
                  <label><input id="staff-msg-role-tester" type="checkbox"> <span data-i18n="auth.role.tester">Beta Tester</span></label>
                  <label><input id="staff-msg-role-moderator" type="checkbox"> <span data-i18n="auth.tier.moderator">Moderator</span></label>
                  <label><input id="staff-msg-role-admin" type="checkbox"> <span data-i18n="auth.tier.admin">Admin</span></label>
                </p>
              </fieldset>
              <fieldset class="holo-group">
                <legend data-i18n="messages.ranks">Ranks (leave empty for all ranks)</legend>
                <p class="holo-choices">
                  <label><input id="staff-msg-rank-pilot" type="checkbox"> <span data-i18n="rank.pilot">Pilot</span></label>
                  <label><input id="staff-msg-rank-ace" type="checkbox"> <span data-i18n="rank.ace">Ace</span></label>
                  <label><input id="staff-msg-rank-elite" type="checkbox"> <span data-i18n="rank.elite">Elite Ace</span></label>
                  <label><input id="staff-msg-rank-veteran" type="checkbox"> <span data-i18n="rank.veteran">Veteran</span></label>
                </p>
              </fieldset>
              <p class="holo-row">
                <label for="staff-msg-match-any" data-i18n="messages.matchAny">Match either selected role or rank</label>
                <input id="staff-msg-match-any" name="matchAny" type="checkbox">
              </p>
              <p class="holo-row">
                <label for="staff-msg-pinned" data-i18n="messages.pinned">Pin on start screen until dismissed</label>
                <input id="staff-msg-pinned" name="pinned" type="checkbox">
              </p>
              <p class="holo-row">
                <label for="staff-msg-publish-at" data-i18n="messages.publishAt">Publish at (optional)</label>
                <input id="staff-msg-publish-at" name="publishAt" type="datetime-local">
              </p>
              <p class="holo-row">
                <label for="staff-msg-expires" data-i18n="messages.expires">Expires after (days, optional)</label>
                <input id="staff-msg-expires" name="expiresInDays" type="number" min="1" max="365">
              </p>
            </div>
            <p class="form-error" id="staff-announce-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" id="staff-announce-back" data-back="staff-messages-page" data-i18n="holo.back">Back</button>
            <button type="button" class="holo-button" id="staff-announce-prev" data-i18n="holo.back" hidden>Back</button>
            <button type="button" class="holo-button is-main" id="staff-announce-next" data-i18n="messages.nextAudience">Audience and schedule</button>
            <button type="submit" class="holo-button is-main" id="staff-announce-submit" data-i18n="messages.post" hidden>Post announcement</button>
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
              <button type="button" class="holo-button" id="staff-profile-open" data-i18n="staff.viewProfile">View profile</button>
              <button type="button" class="holo-button" id="staff-profile-full" data-admin data-i18n="staff.viewFull">View full profile</button>
              <button type="button" class="holo-button" id="staff-rank-open" data-step="staff-rank-page" data-i18n="staff.rank">Rank</button>
              <button type="button" class="holo-button" id="staff-gift-open" data-step="staff-gift-page" data-admin data-i18n="staff.gift">Gift a token</button>
              <button type="button" class="holo-button" id="staff-dm-open" data-step="staff-dm-page" data-admin data-i18n="staff.messagePlayer">Message player</button>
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
        <div class="holo-page" id="staff-beta-detail" role="group" aria-labelledby="staff-beta-name" data-of="staff-tab-beta" data-title="staff.tab.beta" hidden>
          <div class="holo-body">
            <h3 id="staff-beta-name">Player</h3>
            <p class="holo-note" id="staff-beta-from"></p>
            <p id="staff-beta-gear"></p>
            <p id="staff-beta-habits"></p>
            <p id="staff-beta-games"></p>
            <p id="staff-beta-reason"></p>
            <p class="holo-note" id="staff-beta-state"></p>
            <p class="form-error" id="staff-beta-detail-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="staff-beta-page" data-i18n="holo.back">Back</button>
            <button type="button" class="holo-button is-danger" id="staff-beta-reject" data-i18n="beta.reject">Reject</button>
            <button type="button" class="holo-button" id="staff-beta-wait" data-i18n="beta.wait">Wait</button>
            <button type="button" class="holo-button is-main" id="staff-beta-accept" data-i18n="beta.accept">Accept</button>
            <button type="button" class="holo-button" id="staff-beta-mail" data-i18n="beta.mail">Send the email again</button>
          </div>
        </div>
        <div class="holo-page" id="staff-beta-confirm" role="group" aria-labelledby="staff-beta-ask" data-of="staff-tab-beta" data-title="staff.tab.beta" hidden>
          <form class="holo-form" id="staff-beta-form">
          <div class="holo-body">
            <h3 id="staff-beta-ask">Accept?</h3>
            <p id="staff-beta-what"></p>
            <p class="form-error" id="staff-beta-confirm-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="staff-beta-detail" data-i18n="holo.back">Back</button>
            <button type="submit" class="holo-button is-main" id="staff-beta-send">Accept and send</button>
          </div>
          </form>
        </div>
        <div class="holo-page" id="staff-profile-page" role="group" aria-labelledby="staff-profile-name" data-of="staff-tab-players" data-title="staff.player" hidden>
          <div class="holo-body">
            <h3 id="staff-profile-name">Player</h3>
            <p class="holo-note" id="staff-profile-note"></p>
            <div class="staff-portraits" id="staff-profile-portrait"></div>
            <dl class="holo-facts" id="staff-profile-facts"></dl>
            <p id="staff-profile-badges"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="staff-detail" data-i18n="holo.back">Back</button>
          </div>
        </div>
        <div class="holo-page" id="staff-dm-page" role="group" aria-labelledby="staff-dm-title" data-of="staff-tab-players" data-title="staff.messagePlayer" hidden>
          <form class="holo-form" id="staff-dm-form">
          <div class="holo-body">
            <h3 id="staff-dm-title">Message</h3>
            <p class="holo-row">
              <label for="staff-dm-title-en" data-i18n="messages.titleEn">Title (English)</label>
              <input id="staff-dm-title-en" name="titleEn" type="text" required maxlength="80" autocomplete="off">
            </p>
            <p class="holo-row">
              <label for="staff-dm-body-en" data-i18n="messages.bodyEn">Message (English)</label>
              <textarea id="staff-dm-body-en" name="bodyEn" rows="3" required maxlength="1000"></textarea>
            </p>
            <p class="holo-row">
              <label for="staff-dm-title-hr" data-i18n="messages.titleHr">Title (Croatian, optional)</label>
              <input id="staff-dm-title-hr" name="titleHr" type="text" maxlength="80" autocomplete="off">
            </p>
            <p class="holo-row">
              <label for="staff-dm-body-hr" data-i18n="messages.bodyHr">Message (Croatian, optional)</label>
              <textarea id="staff-dm-body-hr" name="bodyHr" rows="3" maxlength="1000"></textarea>
            </p>
            <p class="form-error" id="staff-dm-error" role="alert"></p>
          </div>
          <div class="holo-foot">
            <button type="button" class="holo-button" data-back="staff-detail" data-i18n="holo.back">Back</button>
            <button type="submit" class="holo-button is-main" data-i18n="messages.send">Send message</button>
          </div>
          </form>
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
                <option value="tester" data-i18n="auth.role.tester">Beta Tester</option>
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
            <div id="auth-message" class="message-body"></div>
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
            <p class="holo-note" id="perk-note" data-i18n="perk.note">The boss is down. Pick one perk for the rest of this run.</p>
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
          <div class="music-display" data-size="wide">
            <p class="music-label"><span class="music-name"></span><span class="music-tempo"></span></p>
            <canvas class="music-bars" aria-hidden="true"></canvas>
          </div>
          </div>
        </div>
        <div class="holo-page" id="settings-game" role="tabpanel" aria-labelledby="settings-tab-game" hidden>
          <div class="holo-body">
          <p class="holo-row">
            <label for="set-motion" data-i18n="settings.reducedMotion">Reduce motion</label>
            <input id="set-motion" name="motion" type="checkbox">
          </p>
          <p class="holo-row">
            <label for="set-background-dim" data-i18n="settings.backgroundDim">Dim the background</label>
            <input id="set-background-dim" name="backgroundDim" type="range" min="0" max="80" step="5" value="0">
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
          <p id="set-install" hidden>
            <button type="button" class="holo-button" id="set-install-open" data-i18n="install.heading">Install the game</button>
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
`;function gi(){let n=new DOMParser().parseFromString(hi,`text/html`),r=e(`game`,HTMLElement,n);M(r,`retro`);for(let e of r.querySelectorAll(`img[src^="assets/"]`))e.removeAttribute(`src`);let i=t(`div`,void 0,r.className);return i.id=r.id,i.append(...r.childNodes),i}export{x as a,ge as i,mi as n,M as r,gi as t};
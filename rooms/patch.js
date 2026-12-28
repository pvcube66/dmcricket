// Adds room hooks to the downloaded game in memory. The files on disk stay untouched.
// Every edit must match exactly once, otherwise the server refuses to start.
const EDITS = [
  // Build the same match on both laptops, with each player's own team first.
  [
    'S=new ap(Ht,Rt,Ds(cn?.selectedIndex??0),Mo,pn.value,Ds(Ve?.selectedIndex??1),vn.value)',
    'S=next??(window.ROOM?(ROOM.prepare(S),new ap(Ht=ROOM.overs,ROOM.batsFirst?"batting":"bowling",Ds(ROOM.us),0,ROOM.name,Ds(ROOM.them),vn.value,ROOM.opponentName)):new ap(Ht,Rt,Ds(cn?.selectedIndex??0),Mo,pn.value,Ds(Ve?.selectedIndex??1),vn.value)),window.ROOM&&(S.mode="match",S.surface=ROOM.surface,ROOM.newMatch(S))',
  ],
  ['constructor(e,r,i,n=0,s="",o=i===0?1:0,a){', 'constructor(e,r,i,n=0,s="",o=i===0?1:0,a,opponentName=""){'],
  ['this.opponent=Rr[o],', 'this.setup=[i,0,s,o,a,opponentName],this.opponent=vc(Rr[o],opponentName),'],
  // Bowler: send the ball, then wait for the batter's shot before showing it.
  // Batter: only face a ball the other player has bowled.
  [
    'function Da(t,e){if(X!=="ready")return;',
    'function Da(t,e){if(X!=="ready")return;if(t&&!F())t=AIM.apply(J?t:SKY.ball(CAPTAIN.vary(t)),b=>os(b,1));if(window.ROOM&&!J){if(F()){if(!ROOM.ball){Re("Waiting for the bowler","Take guard");return}t=ROOM.ball;Wa()}else if(ROOM.shot)t=ROOM.shot.delivery;else{ROOM.bowl(t);return}}',
  ],
  ['Gt=os(i,Gn?.7:1);', 'Gt=window.ROOM&&!F()?os(i,ROOM.shot.rate,ROOM.shot.advance):os(i,Gn?.7:F()?BAT.rate:1);'],
  [
    'F()||(Xt=Cc(Gt,Ne,S.innings.entries.at(-1)?.ball,Math.random,ze),pr=Io(Gt,Xt,ze,{field:Ne}))',
    'F()||(window.ROOM?(Xt=ROOM.shot.swing??void 0,ze=ROOM.shot.side,Ne=ROOM.shot.field,pr=SHOTS.play(Io,Gt,Xt,ze,{field:Ne,pads:ROOM.shot.pads??void 0})):(Xt=Cc(Gt,Ne,S.innings.entries.at(-1)?.ball,Math.random,ze),pr=SHOTS.play(Io,Gt,Xt,ze,{field:Ne})))',
  ],
  [
    'if(S.innings.record(e.delivery,st),',
    'if(S.innings.record(e.delivery,st),window.ROOM&&!J&&ROOM.recorded(F(),{delivery:e.delivery,rate:e.rate,advance:e.advance,swing:Xt,side:ze,field:Ne,pads:n,runs:st.runs,wicket:st.wicket,extra:st.extra}),',
  ],
  ['if(X==="ready"&&!F()&&!un.message(d)', 'if(X==="ready"&&!F()&&!(window.ROOM&&(ROOM.sent||ROOM.shot))&&!un.message(d)'],
  ['X==="ready"){const i=un.message(t)', 'AIM.frame(X==="ready"&&!F()&&!window.ROOM?.sent),X==="ready"&&window.ROOM?.shot&&!F()&&Da(),X==="ready"){const i=un.message(t)'],
  [':Re("Bowl now",', ':window.ROOM?.sent?Re("Ball sent","Waiting for the batter\'s shot"):Re("Bowl now",'],
  // Bowler's target: follow the hand, and move the landing marker on the pitch.
  ['if(!(!m||!$t)){if(l-Nr>700', 'if(!(!m||!$t)){UMP.track(m,d);X==="ready"&&!F()&&!window.ROOM?.sent&&!un.message(d)&&AIM.track(m,d);if(l-Nr>700'],
  ['L.position.set(re?.x??Tt,.018,wt(re?.d??A.aimLength))', 'L.position.set(re?.x??(j?Tt:AIM.x),.018,wt(re?.d??(j?A.aimLength:AIM.d)))'],
  ['"Run in or stand · Bring your arm over"', '"Hold a hand still at your chest to aim · Drop it, then bowl"'],
  ['r.tip:"CPU  ·  "+qi(r)', 'r.tip:(window.ROOM?"Batter  ·  ":"CPU  ·  ")+qi(r)'],
  // Match lengths: the game only knows 1 and 10 overs. These add 3 and 5.
  ['if(t===1)return Object.freeze([i]);', 'if(t<10)return Object.freeze(r.slice(0,t));'],
  ['if(e!=="1"&&e!=="10")return;', 'if(!["1","3","5","10"].includes(e))return;'],
  ['limit:e==="1"?1:10}', 'limit:+e}'],
  ['const e=Ht===1?"six balls":"ten overs";', 'const e={1:"six balls",3:"three overs",5:"five overs",10:"ten overs"}[Ht];'],
  [
    'Wn($("ten"),Ht===10),Wn($("quick"),Ht===1),W("formatTitle",Ht===10?"Ten-over":"One over")',
    'Wn($("ten"),Ht===10),Wn($("quick"),Ht===1),Wn($("three"),Ht===3),Wn($("five"),Ht===5),W("formatTitle",{1:"One over",3:"Three-over",5:"Five-over",10:"Ten-over"}[Ht])',
  ],
  ['$("ten").onclick=()=>Ss(10);', '$("ten").onclick=()=>Ss(10);$("three").onclick=()=>Ss(3);$("five").onclick=()=>Ss(5);'],
  ['(S.limit===1?"One over":"Ten overs")', '(S.previous?"Super over":{1:"One over",3:"Three overs",5:"Five overs",10:"Ten overs"}[S.limit])'],
  ['t.limit===1?"1 over":"10 overs"', 't.limit===1?"1 over":t.limit+" overs"'],
  ['(Ht===1?"1 over":"10 overs")', '(S.previous?"Super over":Ht===1?"1 over":Ht+" overs")'],
  ['(h===1?"one":"ten")', '({1:"one",3:"three",5:"five",10:"ten"}[h])'],
  ['["1 over","10 overs"],B=>h=[1,10][B]', '["1 over","3 overs","5 overs","10 overs"],B=>h=[1,3,5,10][B]'],
  ['[1,10][L]===h', '[1,3,5,10][L]===h'],
  // Batter tracking: accept slower or blurred camera readings, wait longer for late ones,
  // and replay an unclear ball only once while the batter's body is in view.
  [
    'return l<=150&&u.length>=4||s&&l<=Math.min(218,n*1.65)&&u.length>=3?!0:u.length>=3&&l<=130&&u.at(-1).time-u[0].time>=165}',
    'return l<=240&&r.length>=3}',
  ],
  ['return n<275?"wait":J0(t,e)?"score":s<e+160&&n<440?"wait":"retry"', 'return n<400?"wait":J0(t,e)?"score":s<e+160&&n<700?"wait":"retry"'],
  // Batting help: allow for the camera's delay, see more of the follow-through, and keep fast blurred swings.
  ['a=o?215:i<e-110?180:120;if(s<e+a&&n<(o?330:275))return"wait"', 'a=170+Math.max(0,Math.min(250,i-e));if(s<e+a&&n<620)return"wait"'],
  ['if(i<.015||i>.22)return 0;', 'if(i<.015||i>.42)return 0;'],
  ['if(u<-320||u>225||', 'if(u<-340||u>300||'],
  ['Xt=lm(Ct,Xe,Vt,e.impact,e.contact,Qt)', 'Xt=lm(Ct,Xe,Vt+BAT.lag,e.impact,e.contact,Qt)'],
  ['Z0(Ct,Vt+e.impact,t,Xt?Vt+Xt.time:void 0)', 'Z0(Ct,Vt+BAT.lag+e.impact,t,Xt?Vt+BAT.lag+Xt.time:void 0)'],
  ['im(Ct,Xe,Vt+e.padTime,ze)', 'im(Ct,Xe,Vt+BAT.lag+e.padTime,ze)'],
  ['Re("",n,!0),', 'Re("",J?n:BAT.call(e,ze),!0),BAT.meter(r,e),'],
  [
    'if(i==="retry"){kr(!0);return}if(i==="score"){',
    'if(i==="retry"){const seen=t-un.torso<2e3;trackingUnclear({again:Xi,fps:Dn.fps,body:t-un.torso,hands:t-un.hands,times:Ct.map(o=>o.time-Vt-e.impact)});if(!Xi||!seen){kr(!0);return}}if(i!=="wait"){',
  ],
  ['this.latest-this.torso>1e3?', 'this.latest-this.torso>2e3?'],
  ['this.latest-this.hands>1e3?', 'this.latest-this.hands>2e3?'],
  // Wides, no-balls and free hits: runs count, but the ball is bowled again.
  [
    'const i=Vc(e,r,this.striker,this.bowler),{runs:n,wicket:s}=r,',
    'this.previousBall=this.#t;if(!r.wicket&&r.dismissal)r={...r,dismissal:void 0};if(r.extra)return this.extraBall(e,r);const i=Vc(e,r,this.striker,this.bowler),{runs:n,wicket:s}=r,',
  ],
  ['bowlers:Object.freeze(l)},i}nextOver(){', `bowlers:Object.freeze(l),extraRuns:this.extraRuns},i}
    get extraRuns(){return this.#t.extraRuns??0}get extra(){return this.#t.extra}get freeHit(){return !!this.#t.freeHit}get overRuns(){return this.runs-this.#e.runs}
    extraBall(e,r){
      const i=Vc(e,r,this.striker,this.bowler),n=r.runs,no=r.extra==="noball",a=this.batters.slice(),c=a[this.striker],l=this.bowlers.slice(),u=l[this.bowler],swap=n%2===1;
      a[this.striker]=Object.freeze({...c,runs:c.runs+n,balls:c.balls+ +no,fours:c.fours+ +(n===4),sixes:c.sixes+ +(n===6)});
      l[this.bowler]=Object.freeze({...u,runs:u.runs+n+1});
      this.#t={...this.#t,runs:this.runs+n+1,striker:swap?this.nonStriker:this.striker,nonStriker:swap?this.striker:this.nonStriker,batters:Object.freeze(a),bowlers:Object.freeze(l),extraRuns:this.extraRuns+1,extra:i,freeHit:no||this.freeHit};
      return i}
    undoBall(){this.#t=this.previousBall}
    nextOver(){`],
  ['st=pr??Io(e,Xt,ze,{field:Ne,pads:n})', 'F()&&!J&&(Xt=BAT.find(Xt,o=>lm(Ct,Xe,Vt+BAT.lag+o,e.impact,e.contact,Qt)),Xt=BAT.shape(SHOTS.study(Xt,Ct,Xe,Vt+BAT.lag,e),e,Ct,Xe,Vt+BAT.lag)),st=pr??SHOTS.play(Io,e,Xt,ze,{field:Ne,pads:n}),J||(st=RULES.judge(st,e,S.innings))'],
  ['p&&b&&Da(p,b.time)', 'p&&b&&Da(RULES.step(p,m,$t),b.time)'],
  ['lr,S.innings.card.map(o=>o.ball));Gt=', 'lr,S.innings.card.map(o=>o.ball));if(!t&&!J&&F()&&!Un)i=SKY.ball(RULES.cpu(i,b=>os(b,1)));Gt='],
  ['const i=J?ha(S.innings.inOver,Qt,xe.arm):t??', 'let i=J?ha(S.innings.inOver,Qt,xe.arm):t??'],
  ['st.strike&&Ga(st),Re("")),!J)', 'st.strike&&Ga(st),Re("")),F()&&!J&&(SHOTS.count(st),BAT.report(Xt,st)),J||LIVE.ball(S,st,e.delivery),!J&&!st.extra)'],
  // Walk-out music while the players come out.
  ['const{team:e,opponent:r}=S;$("setup")', 'SONG.walk(F());const{team:e,opponent:r}=S;$("setup")'],
  // Real cricket shot names on screen.
  ['W("shotName",r.name)', 'W("shotName",SHOTS.title(r))'],
  ['W("shotName",e.name),W("shotSector",e.sector)', 'W("shotName",SHOTS.title(e)),W("shotSector",e.sector+SHOTS.choice(e))'],
  ['mt("clipName").textContent=a.strike?.name??', 'mt("clipName").textContent=(a.strike&&SHOTS.title(a.strike))??'],
  ['batterIndex:st?S.innings.entries.at(-1).striker:', 'batterIndex:st?(st.extra?S.innings.extra:S.innings.entries.at(-1)).striker:'],
  ['r=zi(S,X==="result")', 'r=zi(S,X==="result"&&!S.innings.extra)'],
  ['gr=J||t||!U.enabled', 'gr=J||t||S.innings.extra||!U.enabled'],
  ['function So(t,e,r){if(!J){', 'function amendBall(e,n){const o=S.innings.entries.at(-1),v=dr.get(o);S.innings.undoBall();const x=S.innings.record(e.delivery,n);if(v){v.view={...v.view,outcome:n};v.score=S.batting.code+" "+S.innings.score;dr.set(x,v)}S.innings.complete&&!S.previous&&O0(S);return n}function So(t,e,r){J||UMP.review(S,r,F(),e,{amend:n=>{st=amendBall(e,n);Ha();W("result",n.label);W("tip",n.tip)},touch(){On=performance.now()}},()=>SHOW.result(S,st,Y.enabled));if(!J&&r.extra)U.say(r.label+"."+(S.verdict?" "+S.verdict+".":r.extra==="noball"?" Free hit coming up.":""),Y.enabled,"live");if(!J&&!r.extra){'],
  ['if(!J&&(s||[1,4].includes(i.inOver)||i.overComplete)){', 'if(!J&&!r.extra&&(s||[1,4].includes(i.inOver)||i.overComplete)){'],
  ['i.card.reduce((y,w)=>y+w.result.runs,0)+" runs this over"', 'i.overRuns+" runs this over"'],
  ['r.runs,r.balls,r.fours,r.sixes]}))', 'r.runs,r.balls,r.fours,r.sixes]}).concat(e.extraRuns?[["Extras","Wides and no-balls",e.extraRuns,"","",""]]:[]))'],
  // Fielding captain, extra runs and reviews.
  ['Ne=Bc(r,ze,e),lp(r,Ne,F())', 'Ne=J?Bc(r,ze,e):CAPTAIN.field(Bc(r,ze,e),S,F(),ze),lp(!J&&CAPTAIN.label||r,Ne,F())'],
  ['i>=Ot.duration&&So(t,e,st),an=r', '(J?i>=Ot.duration:UMP.running(S,st,F(),i,Ot.duration))&&(!J&&UMP.canRun(S,st)&&(n=>{n!==st&&(st=amendBall(e,n))})(UMP.runs(S,st,F(),e.delivery)),So(t,e,st)),an=r'],
  ['wickets:u.wickets+Number(s)', 'wickets:u.wickets+Number(s&&r.dismissal!=="Run out")'],
  ['(q?.padHit||q?.dismissal==="Bowled")&&Q>=E.stumps', '(q?.padHit&&(!q.truth||q.tracking)||q?.dismissal==="Bowled")&&Q>=E.stumps'],
  ['time:Gt?t-Vt:-Qr.runUpMs', 'time:Gt?UMP.time(t-Vt):-Qr.runUpMs'],
  ['outcome:st,path:Ot', 'outcome:UMP.view(st),path:Ot'],
  ['X==="result"&&t-On>=Zr&&', 'X==="result"&&!UMP.busy()&&t-On>=Zr&&'],
  ['st.dismissal==="LBW"&&Y.play("appeal")', '(st.dismissal==="LBW"||st.truth)&&Y.play("appeal")'],
  ['function li(){if(', 'function li(){if(UMP.busy()||'],
  // Super over: a tied match is settled by one over each, two wickets at most.
  ['get allOut(){return this.wickets===10}', 'get allOut(){return this.wickets===(this.maxWickets??10)}'],
  ['this.first.runs+1),!0)', 'this.first.runs+1),this.innings.maxWickets=this.first.maxWickets,!0)'],
  ['get chase(){', `get tied(){return this.mode==="match"&&!!this.first&&this.innings.complete&&this.first.runs===this.innings.runs}
    superOver(){const n=new ap(1,this.role,...this.setup);n.mode="match";n.surface=this.surface;n.innings.maxWickets=2;n.previous=this;return n}
    get chase(){`],
  ['if(!e)return"Match tied";', 'if(!e)return this.previous?"Super over tied":"Match tied";if(this.previous)return(e>0?this.fielding:this.batting).name+" won the super over";'],
  ['function Ms(){', 'function Ms(next){'],
  [':Ms(),vr())', ':Ms(S.tied?S.superOver():void 0),vr())'],
  ['S.innings.complete&&!J&&O0(S)', 'S.innings.complete&&!J&&!S.previous&&O0(S)'],
  ['S.first?"Match complete"', 'S.first?S.tied?S.verdict:"Match complete"'],
  [':!S.first&&Ht===1?"Play another over"', ':S.tied?"Play super over":!S.first&&Ht===1?"Play another over"'],
  // Celebrations, awards and the cheer squads.
  ['H("voiceStatus",J),ce.showModal()', 'H("voiceStatus",J),SHOW.clear(),SHOW.end(S,e&&!J),ce.showModal()'],
  ['t-On>(!J&&U.enabled&&(S.innings.overComplete||S.innings.complete)?3950:2540)', 't-On>SHOW.hold(!J&&U.enabled&&(S.innings.overComplete||S.innings.complete)?3950:2540)'],
  ['H("stroke",!0),W("stats",S.innings.balls', 'H("stroke",!0),SHOW.ready(S),BAT.clear(),J||LIVE.update(S),J||CAPTAIN.ready(S,F(),Wa),W("stats",S.innings.balls'],
  ['X="menu",mn?.idle()', 'X="menu",SHOW.clear(),mn?.idle()'],
  ['p.root.position.set(0,0,-ln-1.35);', 'p.root.position.set(0,0,-ln-1.35);e||(CHEER.attach(n),SKY.attach(n));'],
  ['s.updateProjectionMatrix();const Bt=ue;', 'const cheer=e?0:CHEER.frame(A,s);cheer&&(We=cheer);s.updateProjectionMatrix();const Bt=ue;'],
];

function apply(source, edits) {
  for (const [from, to] of edits) {
    const found = source.split(from).length - 1;
    if (found !== 1) throw new Error(`Game file changed: expected 1 match, found ${found} for: ${from.slice(0, 70)}`);
    source = source.replace(from, () => to);
  }
  return source;
}
const PAGE_EDITS = [
  ['<head>', '<head><script src="/sky.js"></script><script src="/song.js"></script><script src="/live.js"></script><script src="/aim.js"></script><script src="/umpire.js"></script><script src="/captain.js"></script><script src="/shots.js"></script><script src="/bat.js"></script><script src="/rules.js"></script><script src="/cheer.js"></script><script src="/show.js"></script><script src="/cup.js"></script><script src="/room.js"></script>'],
  ['<button id="ten"', '<button id="three" aria-pressed="false">3 overs</button><button id="five" aria-pressed="false">5 overs</button><button id="ten"'],
];
module.exports = { apply, patchGame: (source) => apply(source, EDITS), patchPage: (source) => apply(source, PAGE_EDITS) };

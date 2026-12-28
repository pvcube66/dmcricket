// Test only: stands in for the camera so two headless browsers can play a match.
module.exports = [
  ['function bm(t,e,r){', 'window.__game={get S(){return S},make(o,r){const m=new ap(o,r,0,0,"Asha",1,"IN","Ravi");m.mode="match";return m},fly:os,read:lm,wait:Z0,outcome:(f,s,side,o)=>Io(f,s,side,o),cpu:(f,field,hand)=>Cc(f,field,void 0,Math.random,hand),get state(){return X},get prompt(){return document.getElementById("prompt").textContent},play(){un.waiting=()=>!1;un.message=()=>"";mm()},bowl(d){Da(d,performance.now())},resume(){Cs()},pause(){li()},next(){S.switchEnds()?(Kn=S.role,Ra()):Ms(S.tied?S.superOver():void 0);mm()}};function bm(t,e,r){'],
  ['Xt=lm(Ct,Xe,Vt+BAT.lag,e.impact,e.contact,Qt)', 'Xt=window.__swing?.(e)'],
  ['BAT.find(Xt,o=>lm(Ct,', 'BAT.find(Xt,o=>window.__swing?void 0:lm(Ct,'],
  ['F()?Z0(Ct,Vt+BAT.lag+e.impact,t,Xt?Vt+BAT.lag+Xt.time:void 0):"score"', 'F()&&window.__unclear?(window.__unclear++,un.torso=t,"retry"):"score"'],
];

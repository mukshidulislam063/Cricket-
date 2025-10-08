// Utility
function rand(n){return Math.floor(Math.random()*n)}
function randChoice(arr){return arr[rand(arr.length)]}
function clamp(v,min,max){return Math.max(min,Math.min(max,v))}

const state = {
  teams: {A:{name:'Team A', players:[]}, B:{name:'Team B', players:[] }},
  overs:5,
  playersPerTeam:11,
  tossWinner:null,
  tossDecision:null,
  innings:[],
  currentInningsIndex:-1,
  ballHistory:[],
  matchOver:true,
  aiControl:true
};

const el=id=>document.getElementById(id);
const log=txt=>{
  const c=el('logContents');
  const line=document.createElement('div');
  line.textContent=txt;
  c.prepend(line);
};

function makePlayers(n,prefix){
  const players=[];
  for(let i=1;i<=n;i++){
    players.push({name:`${prefix} Player ${i}`, runs:0, balls:0, fours:0, sixes:0, out:false, dismissal:'', isBowler:false});
  }
  return players;
}

// --- Match setup ---
function newMatch(){
  state.teams.A.name = el('teamAName').value || 'Team A';
  state.teams.B.name = el('teamBName').value || 'Team B';
  state.overs = clamp(parseInt(el('oversInput').value||5),1,50);
  state.playersPerTeam = clamp(parseInt(el('playersInput').value||11),5,11);
  state.teams.A.players = makePlayers(state.playersPerTeam,'A');
  state.teams.B.players = makePlayers(state.playersPerTeam,'B');
  state.innings=[];state.currentInningsIndex=-1;
  state.matchOver=false;state.ballHistory=[];
  el('logContents').innerHTML='';
  el('matchSummary').innerHTML='';
  el('scoreSummary').innerHTML='';
  el('batsmenList').innerHTML='';
  el('bowlerList').innerHTML='';
  log(`Match created: ${state.teams.A.name} vs ${state.teams.B.name}, ${state.overs} overs`);
}

function performToss(){
  const t=el('tossChoice').value;
  let winner=(t==='random')?randChoice(['A','B']):(t==='teamA'?'A':'B');
  state.tossWinner=winner;
  const decision=randChoice(['bat','bowl']);
  state.tossDecision=decision;
  log(`${state.teams[winner].name} won the toss and chose to ${decision}`);
}

function startMatch(){
  newMatch(); performToss();
  state.innings=[createInnings('A','B'),createInnings('B','A')];
  state.currentInningsIndex = state.tossDecision==='bat'?(state.tossWinner==='A'?0:1):(state.tossWinner==='A'?1:0);
  prepareInnings(state.currentInningsIndex);
  renderUI();
}

function createInnings(batting, bowling){
  return {batting, bowling, overs:state.overs, balls:0, runs:0, wickets:0,
          strikerIndex:0, nonStrikerIndex:1, nextBatsmanIndex:2,
          bowlers:[], completed:false};
}
function prepareInnings(idx){
  const inn=state.innings[idx];
  inn.strikerIndex=0; inn.nonStrikerIndex=1; inn.nextBatsmanIndex=2;
  inn.balls=0; inn.runs=0; inn.wickets=0; inn.completed=false;
  inn.bowlers=[0,1,2,3,4];
  log(`Innings: ${state.teams[inn.batting].name} batting`);
}
function currentInnings(){return state.innings[state.currentInningsIndex];}

// --- Simulation ---
function bowlBall(){
  if(state.matchOver) return;
  const inn=currentInnings();
  if(inn.completed) return;
  const bowlerIdx=randChoice(inn.bowlers);
  const bowler=state.teams[inn.bowling].players[bowlerIdx];
  bowler.isBowler=true;
  let shot=el('shotSelect').value;
  if(el('aiToggle').checked && isAIControlledBatting()){ shot=aiChooseShot(inn); }
  const outcome=simulateOutcome(shot);
  applyOutcome(outcome,inn,bowlerIdx);
  animateBall(outcome);
  inn.balls++;
  if(inn.balls>=inn.overs*6 || inn.wickets>=state.playersPerTeam-1){
    inn.completed=true;
    log(`Innings complete: ${inn.runs}/${inn.wickets}`);
    if(state.currentInningsIndex===0){state.currentInningsIndex=1;prepareInnings(1);} else {endMatch();}
  }
  renderUI();
}
function isAIControlledBatting(){return el('aiToggle').checked;}
function aiChooseShot(inn){return randChoice(['defend','drive','pull','slog']);}
function simulateOutcome(shot){
  const base={dot:40,one:30,two:10,three:2,four:8,six:4,wicket:6};
  if(shot==='defend'){base.dot+=15;base.wicket-=2;}
  if(shot==='drive'){base.one+=6;base.four+=4;base.wicket+=1;}
  if(shot==='pull'){base.four+=6;base.six+=2;base.wicket+=2;}
  if(shot==='slog'){base.six+=12;base.wicket+=6;base.dot-=10;}
  if(shot==='leave'){base.dot+=30;base.wicket-=3;}
  const total=Object.values(base).reduce((a,b)=>a+b,0);
  let r=Math.random()*total;
  for(const k in base){r-=base[k];if(r<=0){if(k==='wicket'){return{type:'wicket',detail:randChoice(['bowled','caught','run out'])};}else{return{type:'runs',runs:{dot:0,one:1,two:2,three:3,four:4,six:6}[k]};}}}
  return{type:'runs',runs:0};
}
function applyOutcome(outcome,inn,bowlerIdx){
  const striker=state.teams[inn.batting].players[inn.strikerIndex];
  if(outcome.type==='runs'){inn.runs+=outcome.runs; striker.runs+=outcome.runs; striker.balls++; log(`${striker.name} scores ${outcome.runs}`); if(outcome.runs%2===1)swapStrike(inn);}
  else if(outcome.type==='wicket'){inn.wickets++; striker.balls++; striker.out=true; striker.dismissal=outcome.detail; log(`${striker.name} is out (${outcome.detail})`); if(inn.nextBatsmanIndex<state.playersPerTeam){inn.strikerIndex=inn.nextBatsmanIndex; inn.nextBatsmanIndex++;}else{inn.completed=true;}}
}
function swapStrike(inn){[inn.strikerIndex,inn.nonStrikerIndex]=[inn.nonStrikerIndex,inn.strikerIndex];}

// --- Animation ---
function animateBall(outcome){
  const ballEl=el('ball'); ballEl.style.transition='top 400ms linear'; ballEl.style.top='160px';
  setTimeout(()=>{ballEl.style.top='12px';},450);
}

// --- Match end ---
function endMatch(){
  state.matchOver=true;
  const r1=state.innings[0].runs, r2=state.innings[1].runs;
  let summary=(r1>r2)?`${state.teams[state.innings[0].batting].name} won by ${r1-r2} runs`:(r2>r1?`${state.teams[state.innings[1].batting].name} won`:'Match tied');
  el('matchSummary').textContent=summary; log('Match finished: '+summary);
}

// --- UI ---
function renderUI(){
  if(state.currentInningsIndex<0){el('inningsInfo').textContent='No innings';}
  else {const inn=currentInnings(); el('inningsInfo').textContent=`${state.teams[inn.batting].name}: ${inn.runs}/${inn.wickets}`;}
  const s0=state.innings[0]?`${state.teams[state.innings[0].batting].name}: ${state.innings[0].runs}/${state.innings[0].wickets}`:'';
  const s1=state.innings[1]?`${state.teams[state.innings[1].batting].name}: ${state.innings[1].runs}/${state.innings[1].wickets}`:'';
  el('scoreSummary').textContent=[s0,s1].filter(Boolean).join(' | ');
}

// --- Events ---
window.addEventListener('DOMContentLoaded',()=>{
  el('startMatchBtn').onclick=startMatch;
  el('newMatchBtn').onclick=()=>{newMatch();renderUI();};
  el('bowlBtn').onclick=()=>{if(state.currentInningsIndex<0)return alert('Start match'); bowlBall();};
  el('saveBtn').onclick=()=>localStorage.setItem('cricketSave',JSON.stringify(state));
  el('loadBtn').onclick=()=>{const d=localStorage.getItem('cricketSave'); if(d){Object.assign(state,JSON.parse(d));renderUI();log('Match loaded');}};
  el('clearLogBtn').onclick=()=>el('logContents').innerHTML='';
  el('replayOverBtn').onclick=()=>alert('Replay not fully implemented in this minimal split.');
  renderUI();
});
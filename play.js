(()=>{
"use strict";
const $=id=>document.getElementById(id);
const pieces={wk:"♔",wq:"♕",wr:"♖",wb:"♗",wn:"♘",wp:"♙",bk:"♚",bq:"♛",br:"♜",bb:"♝",bn:"♞",bp:"♟"};
const levels={
 beginner:{skill:0,depth:8,name:"DYING ANT",image:"Assets/DyingAnt.jpg",tag:"BARELY FUNCTIONAL",note:"Training wheels. Even the ant is having a rough day.",lines:["I have calculated your position. I need a nap.","That move was almost legal in spirit.","Please stop attacking me. I am literally an ant.","I blundered. Let us never speak of this."]},
 easy:{skill:5,depth:10,name:"COUGHING BABY",image:"Assets/CoughingBaby.jpg",tag:"THE DEFAULT MENACE",note:"A little chaos. You might survive.",lines:["Cough. Cough. Anyway, that was MY square.","I may be small, but your king is still in danger.","Was that a move or a cry for help?","Hold on. I need to cough before I calculate."]},
 club:{skill:10,depth:12,name:"NUKE",image:"Assets/nuke.jpg",tag:"SOME ASSEMBLY REQUIRED",note:"Knows tactics. Has absolutely no chill.",lines:["I have entered the chat. Your position has left.","That piece had a family. Anyway.","Tactical evaluation: yikes.","I was saving that move for dramatic effect."]},
 strong:{skill:15,depth:14,name:"TON-618",image:"Assets/TON-618.jpg",tag:"GRAVITATIONAL PROBLEM",note:"Serious opponent. Bring an actual plan.",lines:["Your pieces are now in my gravitational field.","Escape velocity: unavailable.","I have seen stars collapse with better coordination.","That move is being stretched by spacetime."]},
 master:{skill:20,depth:16,name:"FINAL BOSS",image:"Assets/Analyse.jpg",tag:"YOU HAVE BEEN WARNED",note:"Maximum Stockfish strength. Your lawyer has been notified.",lines:["You have reached the final exam. There is no partial credit.","I calculated every line. You chose that one.","The tutorial ends here. Good luck.","Your move has been reviewed by the entire universe."]}
};
let game=new Chess(),engine=null,engineReady=false,thinking=false,selected=null,legal=[],flipped=false,lastMove=null,gameOver=false,uciStarted=false;
function status(message){$("gameStatus").textContent=message;}
function render(){
 const board=$("board");board.innerHTML="";
 const ranks=flipped?[1,2,3,4,5,6,7,8]:[8,7,6,5,4,3,2,1];
 const files=flipped?["h","g","f","e","d","c","b","a"]:["a","b","c","d","e","f","g","h"];
 ranks.forEach((rank,ri)=>files.forEach((file,fi)=>{
  const square=file+rank,piece=game.get(square),btn=document.createElement("button");
  btn.type="button";btn.className="square "+((ri+fi)%2===0?"light":"dark");
  if(selected===square)btn.classList.add("selected");
  if(lastMove&&(lastMove.from===square||lastMove.to===square))btn.classList.add("last");
  if(legal.some(m=>m.to===square))btn.classList.add(piece?"capture":"legal");
  if(piece){const span=document.createElement("span");span.className="piece "+(piece.color==="w"?"white":"black");span.textContent=pieces[piece.color+piece.type];btn.appendChild(span);}
  btn.setAttribute("aria-label",square+(piece?" "+piece.color+" "+piece.type:" empty"));
  btn.addEventListener("click",()=>onSquare(square));board.appendChild(btn);
 }));
 renderMoves();
}
function renderMoves(){
 const list=$("moveList"),history=game.history({verbose:true});list.innerHTML="";
 if(!history.length){list.innerHTML='<p class="empty">No crimes committed yet.</p>';return;}
 for(let i=0;i<history.length;i+=2){
  const pair=document.createElement("div");pair.className="move-pair";
  const n=document.createElement("span");n.className="move-number";n.textContent=(Math.floor(i/2)+1)+".";
  pair.appendChild(n);
  [history[i],history[i+1]].forEach((m,j)=>{const s=document.createElement("span");s.className="move-san"+(i+j===history.length-1?" latest":"");s.textContent=m?m.san:"";pair.appendChild(s);});
  list.appendChild(pair);
 }
 list.scrollTop=list.scrollHeight;
}
function onSquare(square){
 if(thinking||gameOver||game.turn()!=="w")return;
 const piece=game.get(square);
 if(selected){
  const target=legal.find(m=>m.to===square);
  if(target){
   let promotion="q";
   if(target.flags.includes("p")){const choice=prompt("Promote to (q, r, b, n)?","q");promotion=/^[qrbn]$/i.test(choice||"q")?(choice||"q").toLowerCase():"q";}
   const move=game.move({from:selected,to:square,promotion});
   if(move){lastMove={from:move.from,to:move.to};selected=null;legal=[];render();afterHumanMove();return;}
  }
 }
 if(piece&&piece.color==="w"){selected=square;legal=game.moves({square,verbose:true});}
 else{selected=null;legal=[];}
 render();
}
function updateMood(text,badge="READY?"){$("engineMood").textContent=text;$("engineBadge").textContent=badge;}
function characterLine(){const lines=levels[$("difficulty").value].lines;return lines[Math.floor(Math.random()*lines.length)];}
function chooseOpponent(key){$("difficulty").value=key;setDifficulty();$("opponentSelect").hidden=true;$("gameLayout").hidden=false;newGame();}
function showOpponentSelect(){if(thinking&&engine)engine.postMessage("stop");thinking=false;$("gameLayout").hidden=true;$("opponentSelect").hidden=false;updateMood("Choose your next questionable life decision.","SELECT ONE");}
function setDifficulty(){
 const level=levels[$("difficulty").value];$("difficultyNote").textContent=level.note;
 $("difficultyImage").src=level.image;$("difficultyImage").alt=level.name;
 $("difficultyName").textContent=level.name;$("difficultyTag").textContent=level.tag;
 $("engineAvatar").src=level.image;$("engineAvatar").alt=level.name;
 if(engineReady){engine.postMessage("setoption name Skill Level value "+level.skill);engine.postMessage("isready");}
}
function initEngine(){
 if(engine)return;
 $("engineStatus").textContent="Loading Stockfish 19. First boot may take a moment…";
 try{engine=new Worker("./Assets/stockfish/stockfish-19-lite-single.js?v=1");}
 catch(e){$("engineStatus").textContent="Could not start the engine: "+e.message;status("Engine failed to start. Check that the Stockfish files are deployed.");return;}
 engine.onmessage=e=>{
  const line=String(e.data||"").trim();
  if(line==="uciok"){const level=levels[$("difficulty").value];engine.postMessage("setoption name Skill Level value "+level.skill);engine.postMessage("isready");}
  else if(line==="readyok"){engineReady=true;$("engineStatus").textContent="Stockfish is ready. Pick a difficulty and start causing problems.";}
  else if(line.startsWith("bestmove ")){
   if(!thinking)return;
   const uci=line.split(/\s+/)[1];
   if(uci&&uci!=="(none)"&&thinking){
    const move=game.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci.length>4?uci[4]:"q"});
    if(move)lastMove={from:move.from,to:move.to};
   }
   thinking=false;render();finishTurn();
  }
 };
 engine.onerror=e=>{$("engineStatus").textContent="Stockfish worker error. Reload and check the engine JS/WASM files.";thinking=false;status("The engine has rage-quit. Please reload.");};
 engine.postMessage("uci");
}
function afterHumanMove(){
 if(game.game_over()){finishGame();return;}
 thinking=true;status("Stockfish is thinking. It is doing maths about your mistakes…");updateMood("Calculating your downfall…","THINKING");
 $("undoBtn").disabled=true;
 if(!engineReady){$("engineStatus").textContent="Waiting for Stockfish to finish loading…";const wait=setInterval(()=>{if(engineReady){clearInterval(wait);askEngine();}},150);}
 else askEngine();
}
function askEngine(){
 const level=levels[$("difficulty").value];
 engine.postMessage("setoption name Skill Level value "+level.skill);
 engine.postMessage("position fen "+game.fen());
 engine.postMessage("go depth "+level.depth);
}
function finishTurn(){
 $("undoBtn").disabled=false;
 if(game.game_over()){finishGame();return;}
 status(game.turn()==="w"?"Your turn. The engine has made its move.":"Engine is thinking…");
 updateMood(characterLine(),"YOUR TURN");
}
function finishGame(){
 gameOver=true;thinking=false;$("undoBtn").disabled=false;
 if(game.in_checkmate())status(game.turn()==="w"?"CHECKMATE. Stockfish wins. The court is disappointed.":"YOU WIN! The engine is requesting a rematch.");
 else if(game.in_stalemate())status("STALEMATE. Nobody wins. Everybody is confused.");
 else if(game.in_draw())status("DRAW. A rare moment of peace.");
 else status("GAME OVER.");
 updateMood("Game finished. The roasting may continue.","GAME OVER");
}
function newGame(){
 if(thinking&&engine)engine.postMessage("stop");
 thinking=false;
 game.reset();selected=null;legal=[];lastMove=null;gameOver=false;render();
 status("New game. You have the white pieces. Please behave.");updateMood(characterLine(),"READY");
 $("undoBtn").disabled=false;
 if(engineReady){engine.postMessage("setoption name Skill Level value "+levels[$("difficulty").value].skill);engine.postMessage("isready");}
 else initEngine();
}
$("noop");
$("flipBtn").addEventListener("click",()=>{flipped=!flipped;render();});
$("undoBtn").addEventListener("click",()=>{
 if(thinking)return;
 if(game.history().length){game.undo();if(game.turn()==="b"&&game.history().length)game.undo();lastMove=null;selected=null;legal=[];gameOver=false;render();status("Took it back. We saw nothing.");updateMood("A suspicious rewind detected.","YOUR TURN");}
});
$("resignBtn").addEventListener("click",()=>{
 if(gameOver||!game.history().length)return;
 gameOver=true;if(thinking&&engine)engine.postMessage("stop");thinking=false;status("You resigned. At least you know when to stop.");updateMood("Victory by paperwork.","YOU RESIGNED");
});
render();
$("engineMood").textContent="Choose an opponent. They are all deeply unpleasant.";
$("engineBadge").textContent="AWAITING VICTIM";
document.querySelectorAll(".choose-opponent").forEach(button=>button.addEventListener("click",()=>chooseOpponent(button.dataset.level)));
$("newGameBtn").addEventListener("click",newGame);
$("changeOpponentBtn").addEventListener("click",showOpponentSelect);
$("flipBtn").addEventListener("click",()=>{flipped=!flipped;render();});
$("undoBtn").addEventListener("click",()=>{
 if(thinking)return;
 if(game.history().length){game.undo();if(game.turn()==="b"&&game.history().length)game.undo();lastMove=null;selected=null;legal=[];gameOver=false;render();status("Took it back. We saw nothing.");updateMood("A suspicious rewind detected.","YOUR TURN");}
});
$("resignBtn").addEventListener("click",()=>{
 if(gameOver||!game.history().length)return;
 gameOver=true;if(thinking&&engine)engine.postMessage("stop");thinking=false;status("You resigned. At least you know when to stop.");updateMood("Victory by paperwork.","YOU RESIGNED");
});
})();
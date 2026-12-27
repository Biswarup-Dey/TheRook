(()=>{
"use strict";
const $=id=>document.getElementById(id);
function choosePromotion(color){
 return new Promise(resolve=>{
  const glyphs=color==="w"?{q:"♕",r:"♖",b:"♗",n:"♘"}:{q:"♛",r:"♜",b:"♝",n:"♞"};
  const overlay=document.createElement("div");overlay.className="promotion-overlay";overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label","Choose promotion piece");
  const panel=document.createElement("div");panel.className="promotion-picker";
  const heading=document.createElement("div");heading.className="promotion-picker-title";heading.textContent="PROMOTE YOUR PAWN";
  const subtitle=document.createElement("p");subtitle.className="promotion-picker-subtitle";subtitle.textContent="Choose the piece you want.";
  const choices=document.createElement("div");choices.className="promotion-choices";
  const finish=value=>{overlay.remove();document.removeEventListener("keydown",onKey);resolve(value);};
  const onKey=e=>{if(e.key==="Escape")finish(null);};
  [["q","QUEEN"],["r","ROOK"],["b","BISHOP"],["n","KNIGHT"]].forEach(([type,label])=>{
   const button=document.createElement("button");button.type="button";button.className="promotion-choice";button.setAttribute("aria-label",label);
   const piece=document.createElement("span");piece.className="promotion-piece "+(color==="w"?"white":"black");piece.textContent=glyphs[type];
   const name=document.createElement("span");name.className="promotion-name";name.textContent=label;
   button.append(piece,name);button.addEventListener("click",()=>finish(type));choices.appendChild(button);
  });
  panel.append(heading,subtitle,choices);overlay.appendChild(panel);overlay.addEventListener("click",e=>{if(e.target===overlay)finish(null);});
  document.addEventListener("keydown",onKey);document.body.appendChild(overlay);choices.querySelector("button")?.focus();
 });
}

const pieces={wk:"♔",wq:"♕",wr:"♖",wb:"♗",wn:"♘",wp:"♙",bk:"♚",bq:"♛",br:"♜",bb:"♝",bn:"♞",bp:"♟"};
const levels={
 beginner:{skill:0,depth:8,name:"DYING ANT",image:"Assets/DyingAnt.jpg",tag:"BARELY FUNCTIONAL",note:"Training wheels. Even the ant is having a rough day.",lines:["I have calculated your position. I need a nap.","That move was almost legal in spirit.","Please stop attacking me. I am literally an ant.","I blundered. Let us never speak of this."]},
 easy:{skill:5,depth:10,name:"COUGHING BABY",image:"Assets/CoughingBaby.jpg",tag:"THE DEFAULT MENACE",note:"A little chaos. You might survive.",lines:["Cough. Cough. Anyway, that was MY square.","I may be small, but your king is still in danger.","Was that a move or a cry for help?","Hold on. I need to cough before I calculate."]},
 club:{skill:10,depth:12,name:"NUKE",image:"Assets/nuke.jpg",tag:"SOME ASSEMBLY REQUIRED",note:"Knows tactics. Has absolutely no chill.",lines:["I have entered the chat. Your position has left.","That piece had a family. Anyway.","Tactical evaluation: yikes.","I was saving that move for dramatic effect."]},
 strong:{skill:15,depth:14,name:"TON-618",image:"Assets/TON-618.jpg",tag:"GRAVITATIONAL PROBLEM",note:"Serious opponent. Bring an actual plan.",lines:["Your pieces are now in my gravitational field.","Escape velocity: unavailable.","I have seen stars collapse with better coordination.","That move is being stretched by spacetime."]},
 master:{skill:20,depth:16,name:"FINAL BOSS",image:"Assets/Analyse.jpg",tag:"YOU HAVE BEEN WARNED",note:"Maximum Stockfish strength. Your lawyer has been notified.",lines:["You have reached the final exam. There is no partial credit.","I calculated every line. You chose that one.","The tutorial ends here. Good luck.","Your move has been reviewed by the entire universe."]}
};
let game=new Chess(),engine=null,engineReady=false,thinking=false,selected=null,legal=[],flipped=false,lastMove=null,gameOver=false,uciStarted=false,currentDifficulty="easy",replyTimer=null,premove=null,premoveFrom=null,playerColor="w",gameStarted=false;
function status(message){$("gameStatus").textContent=message;}
function terminalBadge(color){
 if(!game.game_over())return "";
 if(game.in_draw()||game.in_stalemate()||game.in_threefold_repetition()||game.insufficient_material())return "draw";
 if(game.in_checkmate())return color===game.turn()?"loss":"win";
 return "";
}
function render(){
 const board=$("board");board.innerHTML="";
 const ranks=flipped?[1,2,3,4,5,6,7,8]:[8,7,6,5,4,3,2,1];
 const files=flipped?["h","g","f","e","d","c","b","a"]:["a","b","c","d","e","f","g","h"];
 $("board").parentElement.querySelector(".rank-labels").innerHTML=ranks.map(n=>"<span>"+n+"</span>").join("");
 $("board").parentElement.querySelector(".file-labels").innerHTML=files.map(n=>"<span>"+n+"</span>").join("");
 ranks.forEach((rank,ri)=>files.forEach((file,fi)=>{
  const square=file+rank,piece=game.get(square),btn=document.createElement("button");
  btn.type="button";btn.className="square "+((ri+fi)%2===0?"light":"dark");
  if(selected===square)btn.classList.add("selected");
  if(premoveFrom===square||premove&&(premove.from===square||premove.to===square))btn.classList.add("premove-mark");
  if(lastMove&&(lastMove.from===square||lastMove.to===square))btn.classList.add("last");
  if(legal.some(m=>m.to===square))btn.classList.add(piece?"capture":"legal");
  if(piece){const span=document.createElement("span");span.className="piece "+(piece.color==="w"?"white":"black");span.textContent=pieces[piece.color+piece.type];btn.appendChild(span);if(piece.type==="k"){const outcome=terminalBadge(piece.color);if(outcome){const badge=document.createElement("img");badge.className="king-result-badge";badge.src="Assets/"+outcome+".png";badge.alt=outcome.toUpperCase();btn.appendChild(badge);}}}
  btn.draggable=!!piece&&piece.color===playerColor&&gameStarted&&!thinking&&!gameOver;
  btn.setAttribute("aria-label",square+(piece?" "+piece.color+" "+piece.type:" empty"));
  btn.addEventListener("click",()=>onSquare(square));
  btn.addEventListener("dragstart",event=>{
   if(!btn.draggable){event.preventDefault();return;}
   event.dataTransfer.setData("text/plain",square);
   event.dataTransfer.effectAllowed="move";
   selected=square;legal=game.moves({square,verbose:true});btn.classList.add("dragging");
  });
  btn.addEventListener("dragend",()=>{btn.classList.remove("dragging");document.querySelectorAll(".square.drop-target").forEach(el=>el.classList.remove("drop-target"));});
  btn.addEventListener("dragover",event=>{if(selected&&legal.some(m=>m.to===square)){event.preventDefault();event.dataTransfer.dropEffect="move";btn.classList.add("drop-target");}});
  btn.addEventListener("dragleave",()=>btn.classList.remove("drop-target"));
  btn.addEventListener("drop",event=>{
   event.preventDefault();btn.classList.remove("drop-target");
   const from=event.dataTransfer.getData("text/plain");
   if(from)attemptHumanMove(from,square);
  });
  board.appendChild(btn);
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
function updatePremoveHint(){
 const hint=$("premoveHint");
 if(!hint)return;
 if(premove){hint.hidden=false;hint.textContent="PREMOVE QUEUED: "+premove.from.toUpperCase()+" → "+premove.to.toUpperCase()+" · It will play instantly if legal.";}
 else if(premoveFrom){hint.hidden=false;hint.textContent="PREMOVE: "+premoveFrom.toUpperCase()+" selected · Choose its destination.";}
 else hint.hidden=true;
}
function clearPremove(){premove=null;premoveFrom=null;updatePremoveHint();}
function handlePremoveSquare(square){
 const piece=game.get(square);
 if(premoveFrom===square){premoveFrom=null;premove=null;updatePremoveHint();render();return;}
 if(piece&&piece.color===playerColor){premoveFrom=square;premove=null;updatePremoveHint();render();return;}
 if(premoveFrom){premove={from:premoveFrom,to:square,promotion:"q"};premoveFrom=null;updatePremoveHint();render();return;}
 status("Premove: select one of your white pieces first.");
}
async function attemptHumanMove(from,to){
 if(gameOver||thinking||!gameStarted||game.turn()!==playerColor)return false;
 const target=game.moves({square:from,verbose:true}).find(m=>m.to===to);
 if(!target)return false;
 let promotion="q";
 if(target.flags.includes("p")){const choice=await choosePromotion(game.turn());if(choice===null)return false;promotion=choice;}
 const move=game.move({from,to,promotion});
 if(!move)return false;
 lastMove={from:move.from,to:move.to};selected=null;legal=[];render();afterHumanMove();return true;
}
function onSquare(square){
 if(gameOver)return;
 if(thinking&&game.turn()!==playerColor){handlePremoveSquare(square);return;}
 if(thinking||game.turn()!==playerColor||!gameStarted)return;
 const piece=game.get(square);
 if(selected&&legal.some(m=>m.to===square)&&attemptHumanMove(selected,square))return;
 if(piece&&piece.color===playerColor){selected=square;legal=game.moves({square,verbose:true});}
 else{selected=null;legal=[];}
 render();
}
function updateMood(text,badge="READY?"){$("engineMood").textContent=text;$("engineBadge").textContent=badge;}
const reactions={
 beginner:{capture:["WAIT. YOU TOOK MY {piece}? I DIDN'T KNOW WE COULD DO THAT.","MY {piece} WAS HOLDING THE TEAM TOGETHER. RUDE."],check:["CHECK?! I THOUGHT WE WERE JUST PLAYING.","MY KING HAS REQUESTED A SMALL BREAK."],castle:["YOU MOVED TWO PIECES AT ONCE. THAT FEELS ILLEGAL.","THE KING GOT A LITTLE HOUSE. NICE."],promotion:["A PAWN EVOLVED? THIS GAME HAS UPDATES?","THAT PAWN GOT PROMOTED BEFORE I DID."],quiet:["YOU MOVED A {piece}. I WILL NEED A MOMENT TO PROCESS THIS.","A QUIET MOVE. SUSPICIOUSLY RESPONSIBLE."]},
 easy:{capture:["COUGH—YOU TOOK MY {piece}?! THAT WAS IMPORTANT. PROBABLY.","OKAY, THAT {piece} IS GONE. I AM NOT PANICKING. COUGH.","YOU CAPTURED SOMETHING. MY RESPIRATORY SYSTEM IS FILING A COMPLAINT."],check:["CHECK? COUGH. I WAS USING THAT KING.","MY KING IS IN DANGER. THIS IS BAD FOR MY HEALTH."],castle:["CASTLING? VERY FANCY. I WAS JUST TRYING TO BREATHE.","THE KING HAS RELOCATED. COUGH. STRATEGIC."],promotion:["YOUR PAWN GOT PROMOTED?! COUGHING INTENSIFIES.","THAT PAWN HAS A BETTER CAREER THAN ME."],quiet:["YOU DEVELOPED A {piece}. COUGH. I SEE YOU.","A QUIET MOVE. I DON'T TRUST QUIET THINGS."]},
 club:{capture:["MATERIAL TAKEN. YOUR POSITION JUST LOST A STAFF MEMBER.","THAT {piece} WAS PART OF THE PLAN. THE PLAN IS UNDER INVESTIGATION.","CLEAN CAPTURE. I RESPECT IT. BRIEFLY."],check:["CHECK. THE KING IS NOW THE MAIN CHARACTER.","THAT CHECK ACTUALLY NEEDS AN ANSWER. HOW INCONVENIENT."],castle:["KING SAFETY? BORINGLY RESPONSIBLE. I HATE IT.","YOU CASTLED. THE KING HAS ENTERED THE BUNKER."],promotion:["PROMOTION?! THAT PAWN JUST GOT A MASSIVE UPGRADE.","A NEW QUEEN. THIS ESCALATED QUICKLY."],quiet:["A {piece} MOVE. I AM LOOKING FOR THE TACTICAL CATCH.","QUIET DEVELOPMENT. THE CALM BEFORE SOMETHING EXPENSIVE."]},
 strong:{capture:["A {piece} HAS LEFT THE BOARD. THE GRAVITATIONAL FIELD GROWS.","MATERIAL DISAPPEARING. EVEN LIGHT CANNOT ESCAPE THAT TRADE."],check:["CHECK. YOUR KING'S ORBIT JUST COLLAPSED.","THE KING IS UNDER PRESSURE. ESCAPE VELOCITY IS LOW."],castle:["THE KING HAS CHANGED ORBIT. TEMPORARY SAFETY.","CASTLING DETECTED. THE EVENT HORIZON HAS MOVED."],promotion:["PROMOTION. A PAWN HAS BECOME A STELLAR OBJECT.","THAT PAWN JUST COLLAPSED INTO A QUEEN."],quiet:["A {piece} MOVES THROUGH THE GRAVITATIONAL FIELD.","QUIET MOVE. SPACETIME IS STILL KEEPING SCORE."]},
 master:{capture:["WHAT ARE WE DOING?! YOU JUST TOOK MY {piece}! LET'S LOOK AT THAT.","A CAPTURE. NOW SHOW ME THE FOLLOW-UP. DON'T CELEBRATE YET.","THAT {piece} IS OFF THE BOARD. CHAT, WE NEED TO REVIEW THIS."],check:["CHECK! THE KING IS IN TROUBLE. FIND THE RESPONSE.","YOU FOUND CHECK. NOW THE QUESTION IS: WHAT'S THE FOLLOW-UP?","THAT'S CHECK. THE POSITION JUST GOT VERY SERIOUS."],castle:["CASTLING. KING SAFETY. FINALLY, SOME FUNDAMENTALS.","THE KING TUCKS AWAY. GOOD, NOW LET'S SEE THE PLAN."],promotion:["PROMOTION! THAT PAWN JUST BECAME A QUEEN. THIS IS HUGE.","A NEW QUEEN ON THE BOARD. THE GAME JUST CHANGED."],quiet:["A {piece} MOVE. OKAY. WHAT IS THE IDEA?","QUIET MOVE. I NEED TO SEE THE PLAN BEFORE I APPROVE.","THAT'S A DEVELOPING MOVE. NOW BACK IT UP WITH A PLAN."]}};
function pickLine(lines){return lines[Math.floor(Math.random()*lines.length)];}
// Backward-compatible alias for any older startup flow still calling this name.
function characterLine(){return pickLine(levels[currentDifficulty].lines);}
function moveReaction(move){
 const flags=move.flags||"",kind=flags.includes("p")?"promotion":game.in_check()?"check":flags.includes("k")||flags.includes("q")?"castle":flags.includes("c")||flags.includes("e")?"capture":"quiet";
 const names={p:"PAWN",n:"KNIGHT",b:"BISHOP",r:"ROOK",q:"QUEEN",k:"KING"};
 return pickLine(reactions[currentDifficulty][kind]).replaceAll("{piece}",names[move.captured||move.piece]||"PIECE");
}
function replyDelay(){
 const ranges={beginner:[9000,18000],easy:[4500,8500],club:[1800,4200],strong:[1800,4200],master:[0,1000]};
 const [min,max]=ranges[currentDifficulty]||ranges.easy;
 return min+Math.random()*(max-min);
}
function chooseOpponent(key){if(!levels[key])return;currentDifficulty=key;setDifficulty(key);$("opponentSelect").hidden=true;$("gameLayout").hidden=false;showStartChoice();}
function showOpponentSelect(){if(thinking&&engine)engine.postMessage("stop");if(replyTimer)clearTimeout(replyTimer);replyTimer=null;thinking=false;gameStarted=false;clearPremove();$("gameLayout").hidden=true;$("opponentSelect").hidden=false;updateMood("Choose your next questionable life decision.","SELECT ONE");}
function setChoiceMode(mode){const overlay=$("sideChoiceOverlay");overlay.classList.remove("is-collapsed","is-result","is-start");overlay.classList.add(mode);$("choiceCard").hidden=false;$("choiceReopenBtn").hidden=true;$("choiceCloseBtn").hidden=(mode==="is-start");}
function collapseChoice(){ const overlay=$("sideChoiceOverlay"); overlay.hidden=true; overlay.setAttribute("aria-hidden","true"); overlay.style.setProperty("display","none","important"); }
function showStartChoice(){gameStarted=false;gameOver=false;$("sideChoiceStart").hidden=false;$("sideChoiceResult").hidden=true;$("sideChoiceOverlay").hidden=false;$("sideChoiceOverlay").removeAttribute("aria-hidden");$("sideChoiceOverlay").style.removeProperty("display");$("newGameBtn").textContent="CHOOSE SIDE FIRST";$("newGameBtn").disabled=true;$("engineStatus").textContent="Choose White, Black, or Random to start the game." ;setChoiceMode("is-start");}
function showResultChoice(){gameStarted=true;$("sideChoiceStart").hidden=true;$("sideChoiceResult").hidden=false;$("sideChoiceOverlay").hidden=false;$("sideChoiceOverlay").removeAttribute("aria-hidden");$("sideChoiceOverlay").style.removeProperty("display");setChoiceMode("is-result");}
function beginWithSide(side){playerColor=side==="random"?(Math.random()<.5?"w":"b"):side;flipped=playerColor==="b";newGame();$("sideChoiceOverlay").hidden=true;status(playerColor==="w"?"You are White. Your move. Try not to donate the queen.":"You are Black. Stockfish moves first — good luck.");render();}
function startEngineTurn(){if(gameOver||!gameStarted||game.turn()===playerColor)return;thinking=true;status("Stockfish is thinking. It is doing maths about your mistakes…");$("undoBtn").disabled=true;if(!engineReady){$("engineStatus").textContent="Waiting for Stockfish to finish loading…";return;}askEngine();}
function setDifficulty(key=currentDifficulty){
 if(!levels[key])return;currentDifficulty=key;
 const level=levels[currentDifficulty];$("difficultyNote").textContent=level.note;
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
  if(line==="uciok"){const level=levels[currentDifficulty];engine.postMessage("setoption name Skill Level value "+level.skill);engine.postMessage("isready");}
  else if(line==="readyok"){engineReady=true;$("engineStatus").textContent="Stockfish is ready. Pick a difficulty and start causing problems.";if(thinking&&gameStarted)askEngine();}
  else if(line.startsWith("bestmove ")){
   if(!thinking)return;
   const uci=line.split(/\s+/)[1];
   if(uci&&uci!=="(none)"&&thinking){
    updateMood("I have a move. Let me make a dramatic entrance…","THINKING");
    replyTimer=setTimeout(()=>{
     if(!thinking||gameOver)return;
     const move=game.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci.length>4?uci[4]:"q"});
     if(move){lastMove={from:move.from,to:move.to};window.__rookLastReaction=moveReaction(move);}
     thinking=false;replyTimer=null;
     const queued=premove;
     let premoveCancelled=false;
     clearPremove();
     if(move&&queued){
      let premovePromotion=queued.promotion||"q";const queuedTarget=game.moves({square:queued.from,verbose:true}).find(m=>m.to===queued.to);if(queuedTarget&&queuedTarget.flags.includes("p")){const choice=prompt("Your premove promotes. Choose: Q = Queen · R = Rook · B = Bishop · N = Knight","q");if(choice===null||!["q","r","b","n"].includes(choice.trim().toLowerCase())){premovePromotion=null;}else premovePromotion=choice.trim().toLowerCase();}const premoveMove=premovePromotion?game.move({from:queued.from,to:queued.to,promotion:premovePromotion}):null;
      if(premoveMove){
       lastMove={from:premoveMove.from,to:premoveMove.to};
       window.__rookLastReaction=moveReaction(premoveMove);
       render();
       afterHumanMove();
       return;
      }
      premoveCancelled=true;
     }
     render();finishTurn();
     if(premoveCancelled)status("Premove cancelled — that move was no longer legal after the engine replied.");
    },replyDelay());
    return;
   }
   thinking=false;render();finishTurn();
  }
 };
 engine.onerror=e=>{$("engineStatus").textContent="Stockfish worker error. Reload and check the engine JS/WASM files.";thinking=false;status("The engine has rage-quit. Please reload.");};
 engine.postMessage("uci");
}
function afterHumanMove(){
 if(game.game_over()){finishGame();return;}
 const history=game.history({verbose:true}),last=history[history.length-1];
 if(last)updateMood(moveReaction(last),"YOUR MOVE");
 startEngineTurn();
}
function askEngine(){
 const level=levels[currentDifficulty];
 engine.postMessage("setoption name Skill Level value "+level.skill);
 engine.postMessage("position fen "+game.fen());
 engine.postMessage("go depth "+level.depth);
}
function finishTurn(){
 $("undoBtn").disabled=false;
 if(game.game_over()){finishGame();return;}
 status(game.turn()===playerColor?"Your turn. The engine has made its move.":"Engine is thinking…");
 updateMood(window.__rookLastReaction||"Your move. The board is waiting.","YOUR TURN");window.__rookLastReaction=null;
}
function showGameOver(result,title){
 $("gameOverTitle").textContent=title;
 const humanWon=(result==="1-0"&&playerColor==="w")||(result==="0-1"&&playerColor==="b");
 $("resultEyebrow").textContent=result==="1/2-1/2"?"THE BOARD CALLS IT EVEN":humanWon?"VICTORY LAP":"THE ENGINE GOT YOU";
 $("gameOverDetail").textContent=result==="1/2-1/2"?"A draw. Nobody gets to brag.":humanWon?"You win. The engine is filing an appeal.":"The bot wins this round. The rematch button is right there.";
 $("sideChoiceOverlay").dataset.result=result;
 $("sideChoiceOverlay").dataset.outcome=result==="1/2-1/2"?"draw":humanWon?"win":"loss";
 showResultChoice();
}
function gamePgn(){
 const result=$("sideChoiceOverlay").dataset.result||(game.in_checkmate()?(game.turn()==="w"?"0-1":"1-0"):game.in_draw()?"1/2-1/2":"*");
 const opponent=levels[currentDifficulty].name;
 const white=playerColor==="w"?"You":opponent,black=playerColor==="b"?"You":opponent;
 const moves=game.pgn({max_width:80,newline:"\n"}).replace(/\s\*$/,"");
 return '[Event "TheRook Play the Engine"]\n[White "'+white+'"]\n[Black "'+black+'"]\n[Result "'+result+'"]\n\n'+moves+' '+result;
}
function finishGame(){
 gameOver=true;thinking=false;gameStarted=true;$("undoBtn").disabled=false;
 if(game.in_checkmate())status(game.turn()===playerColor?"YOU WIN! The engine is requesting a rematch.":"CHECKMATE. Stockfish wins. The court is disappointed.");
 else if(game.in_stalemate())status("STALEMATE. Nobody wins. Everybody is confused.");
 else if(game.in_draw())status("DRAW. A rare moment of peace.");
 else status("GAME OVER.");
 updateMood("Game finished. The roasting may continue.","GAME OVER");
 const result=game.in_checkmate()?(game.turn()==="w"?"0-1":"1-0"):"1/2-1/2";
 const humanWon=(result==="1-0"&&playerColor==="w")||(result==="0-1"&&playerColor==="b");
 showGameOver(result,game.in_checkmate()?(humanWon?"YOU WIN!":"STOCKFISH WINS!"):"IT'S A DRAW!");
}
function newGame(){
 if(thinking&&engine)engine.postMessage("stop");if(replyTimer)clearTimeout(replyTimer);replyTimer=null;
 thinking=false;game.reset();selected=null;legal=[];lastMove=null;gameOver=false;clearPremove();gameStarted=true;$("sideChoiceOverlay").hidden=true;$("newGameBtn").textContent="REMATCH →";$("newGameBtn").disabled=false; if(engineReady)$("engineStatus").textContent="Stockfish is ready. Make your move.";render();
 status(playerColor==="w"?"New game. You have White. Your move.":"New game. You have Black. Stockfish moves first.");updateMood(pickLine(levels[currentDifficulty].lines),"READY");
 $("undoBtn").disabled=false;
 if(engineReady){engine.postMessage("setoption name Skill Level value "+levels[currentDifficulty].skill);engine.postMessage("isready");}
 else initEngine();
 if(playerColor==="b")startEngineTurn();
}
render();
$("engineMood").textContent="Choose an opponent. They are all deeply unpleasant.";
$("engineBadge").textContent="AWAITING VICTIM";
document.addEventListener("click",event=>{const button=event.target.closest(".choose-opponent");if(!button)return;event.preventDefault();try{chooseOpponent(button.dataset.level);}catch(error){console.error("Opponent selection failed:",error);status("Opponent selection failed: "+error.message);$("engineStatus").textContent="Selection error: "+error.message;}});
$("newGameBtn").addEventListener("click",newGame);
$("changeOpponentBtn").addEventListener("click",showOpponentSelect);
$("flipBtn").addEventListener("click",()=>{flipped=!flipped;render();});
$("undoBtn").addEventListener("click",()=>{
 if(thinking)return;
 if(game.history().length){game.undo();if(game.turn()!==playerColor&&game.history().length)game.undo();lastMove=null;selected=null;legal=[];gameOver=false;gameStarted=true;$("sideChoiceOverlay").hidden=true;render();status("Took it back. We saw nothing.");updateMood("A suspicious rewind detected.","YOUR TURN");}
});
$("resignBtn").addEventListener("click",()=>{
 if(gameOver||!game.history().length)return;
 gameOver=true;if(thinking&&engine)engine.postMessage("stop");if(replyTimer)clearTimeout(replyTimer);replyTimer=null;thinking=false;clearPremove();
 status("You resigned. At least you know when to stop.");updateMood("Victory by paperwork.","YOU RESIGNED");
 showGameOver(playerColor==="w"?"0-1":"1-0","YOU RESIGNED.");
});
$("analyseGameBtn").addEventListener("click",()=>{
 const pgn=gamePgn();
 window.location.href="./analysis.html?pgn="+encodeURIComponent(pgn);
});
$("gameRematchBtn").addEventListener("click",newGame);
$("choiceCloseBtn").addEventListener("click",collapseChoice);

document.querySelectorAll("[data-side]").forEach(button=>button.addEventListener("click",()=>beginWithSide(button.dataset.side)));
$("gameChangeOpponentBtn").addEventListener("click",showOpponentSelect);
})();
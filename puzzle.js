(()=>{"use strict";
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
const KEY="therook-puzzle-progress-v1";
const glyph={K:"♔",Q:"♕",R:"♖",B:"♗",N:"♘",P:"♙",k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"};
const names={fork:"Fork",pin:"Pin",skewer:"Skewer",mate:"Checkmate",sacrifice:"Sacrifice",discoveredAttack:"Discovered attack",defensiveMove:"Defensive move",endgame:"Endgame",opening:"Opening",hangingPiece:"Hanging piece",quietMove:"Quiet move",mateIn1:"Mate in 1",mateIn2:"Mate in 2",mateIn3:"Mate in 3",mateIn4:"Mate in 4",mateIn5:"Mate in 5",crushing:"Crushing advantage",advantage:"Advantage",middlegame:"Middlegame",short:"Short combination",long:"Long combination",veryLong:"Very long combination",master:"Master level",oneMove:"One-move tactic",kingsideAttack:"Kingside attack",queensideAttack:"Queenside attack",attackingF2F7:"Attack on f2/f7",trappedPiece:"Trapped piece",deflection:"Deflection",attraction:"Attraction",intermezzo:"Zwischenzug / in-between move",backRankMate:"Back-rank mate",capturingDefender:"Capture the defender",exposedKing:"Exposed king",smotheredMate:"Smothered mate",advancedPawn:"Advanced pawn",doubleCheck:"Double check",bodenMate:"Boden's mate",masterVsMaster:"Master vs master",castling:"Castling tactic",interference:"Interference",doubleBishopMate:"Double-bishop mate",xRayAttack:"X-ray attack",enPassant:"En passant",promotion:"Promotion"};
const tips={fork:"One piece may be attacking two targets at once. Which target cannot escape?",pin:"Look for a piece that cannot move without exposing something more valuable.",skewer:"An important piece may be in front of another target. Check the line behind it.",mate:"Look for forcing checks. The king's escape squares matter.",sacrifice:"A temporary material loss may open a decisive attack. Calculate the reply.",discoveredAttack:"Can one piece move away and reveal an attack from another?",defensiveMove:"Find the move that stops the opponent's threat before looking for your own.",endgame:"King activity and passed pawns matter. Check every pawn race.",opening:"Look for an exposed king, loose development or a tactical opening trap.",hangingPiece:"Scan for undefended pieces and forcing captures.",quietMove:"The strongest move may be a threat rather than a check or capture."};
let pack=[],puzzle=null,game=null,solution=[],solutionIndex=1,selected=null,legal=[],flipped=false,finished=false,missed=false,mistakesThisPuzzle=0,hintsThisPuzzle=0,retryPending=false,wrongEngine=null,bestArrow=null,progress={rating:1200,solved:0,attempted:0,streak:0,bestStreak:0,recent:[],themes:{}};
try{progress=Object.assign(progress,JSON.parse(localStorage.getItem(KEY)||"{}"));}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(progress));}catch(e){}renderStats();renderWeakness();}
function parseUci(s){return{from:s.slice(0,2),to:s.slice(2,4),promotion:s[4]||"q"};}
function status(t,k){$("puzzleStatus").textContent=t;$("puzzleStatus").className="puzzle-status "+(k||"");}
function feedback(t,k){$("puzzleFeedback").textContent=t;$("puzzleFeedback").className="puzzle-feedback "+(k||"");}
function renderStats(){$("playerRating").textContent=progress.rating;$("solvedCount").textContent=progress.solved;$("streakCount").textContent=progress.streak+" 🔥";$("accuracy").textContent=progress.attempted?Math.round(progress.solved/progress.attempted*100)+"%":"—";}
function renderWeakness(){const entries=Object.entries(progress.themes||{}).filter(x=>x[1].attempts>0).sort((a,b)=>(a[1].rating||1200)-(b[1].rating||1200));$("weaknessText").textContent=entries.length?"Your lowest-rated skill: "+(names[entries[0][0]]||entries[0][0])+". The board has receipts.":"Solve some puzzles and we'll build your tactical ELO ratings."; $("weaknessBars").innerHTML="";entries.slice(0,5).forEach(x=>{const rating=x[1].rating||1200,fillPct=Math.max(0,Math.min(100,(rating-400)/1600*100)),row=document.createElement("div");row.className="weakness-row";const label=document.createElement("span"),track=document.createElement("div"),fill=document.createElement("span"),score=document.createElement("b");track.className="weakness-track";fill.style.width=fillPct+"%";track.appendChild(fill);label.textContent=names[x[0]]||x[0];score.textContent=rating+" ELO";row.append(label,track,score);$("weaknessBars").appendChild(row);});}
function mainTheme(p){return p.themes.find(t=>tips[t])||p.themes.find(t=>!["middlegame","short","long","veryLong","master","crushing","advantage","oneMove"].includes(t))||p.themes[0]||"fork";}
function populateThemes(){
 const select=$("themeFilter"),selected=select.value;
 const counts={};pack.forEach(p=>(p.themes||[]).forEach(t=>counts[t]=(counts[t]||0)+1));
 const options=Object.keys(counts).sort((a,b)=>(names[a]||a).localeCompare(names[b]||b));
 select.innerHTML='<option value="all">ALL THEMES · '+pack.length+' PUZZLES</option>';
 options.forEach(key=>{const option=document.createElement("option");option.value=key;option.textContent=(names[key]||key.replace(/([A-Z])/g," $1").replace(/^./,c=>c.toUpperCase()))+" · "+counts[key];select.appendChild(option);});
 if(options.includes(selected))select.value=selected;
}
function matches(p){const d=$("difficultyFilter").value,r=p.rating,th=$("themeFilter").value;if(th!=="all"&&!p.themes.includes(th))return false;if(d==="easy"&&r>=1000)return false;if(d==="medium"&&(r<1000||r>=1600))return false;if(d==="hard"&&(r<1600||r>=2000))return false;if(d==="master"&&r<2000)return false;if(d==="adaptive"&&Math.abs(r-progress.rating)>500)return false;return true;}
function choose(daily){let pool=pack.filter(p=>matches(p)&&!progress.recent.includes(p.id));if(!pool.length)pool=pack.filter(matches);if(!pool.length)pool=pack;if(!pool.length)return;pool.sort((a,b)=>Math.abs(a.rating-progress.rating)-Math.abs(b.rating-progress.rating));let p;if(daily){const d=new Date(),seed=Number(d.getFullYear()+String(d.getMonth()+1).padStart(2,"0")+String(d.getDate()).padStart(2,"0"));p=pool[seed%pool.length];}else p=pool[Math.floor(Math.random()*Math.min(pool.length,Math.max(1,Math.ceil(pool.length*.4))) )];start(p);}
function start(p,isRetry=false){if(!isRetry){mistakesThisPuzzle=0;hintsThisPuzzle=0;}bestArrow=null;retryPending=false;finished=false;$("continueBtn").textContent="NEXT PUZZLE →";$("continueBtn").disabled=true;puzzle=p;solution=p.moves.slice();game=new Chess(p.fen);const first=parseUci(solution[0]);if(!game.move({from:first.from,to:first.to,promotion:first.promotion})){status("This puzzle's starting move failed to load. Skipping the suspicious specimen.","retry");return choose(false);}solutionIndex=1;selected=null;legal=[];finished=false;missed=false;flipped=game.turn()==="b";$("puzzleRating").textContent=p.rating;$("puzzleMeta").textContent=p.themes.map(t=>names[t]||t).slice(0,3).join(" · ")+" · "+p.id;$("sideToMove").textContent=(game.turn()==="w"?"WHITE":"BLACK")+" TO MOVE";$("themeText").textContent=p.themes.map(t=>names[t]||t).join(" · ")+" · "+p.rating+" puzzle rating";$("puzzleTip").textContent=tips[mainTheme(p)]||"Look for forcing moves. Checks, captures and threats are a good place to start.";$("continueBtn").disabled=true;$("sourceBtn").disabled=!p.gameUrl;feedback("Your move, detective.");status("Find the best move. The opponent has already moved. No pressure.");draw();}
function puzzleKingBadge(color){
 if(!game||!game.game_over())return "";
 if(game.in_draw()||game.in_stalemate()||game.in_threefold_repetition()||game.insufficient_material())return "draw";
 if(game.in_checkmate())return color===game.turn()?"loss":"win";
 return "";
}
function draw(){if(!game)return;const ranks=flipped?[1,2,3,4,5,6,7,8]:[8,7,6,5,4,3,2,1],files=flipped?["h","g","f","e","d","c","b","a"]:["a","b","c","d","e","f","g","h"],board=$("puzzleBoard");board.innerHTML="";$("rankLabels").classList.add("rank-labels");$("fileLabels").classList.add("file-labels");$("rankLabels").innerHTML=ranks.map(x=>"<span>"+x+"</span>").join("");$("fileLabels").innerHTML=files.map(x=>"<span>"+x+"</span>").join("");const last=game.history({verbose:true}).slice(-1)[0];ranks.forEach((rank,ri)=>files.forEach((file,fi)=>{const sq=file+rank,piece=game.get(sq),btn=document.createElement("button");btn.type="button";btn.className="square puzzle-square "+((ri+fi)%2===0?"light":"dark");if(selected===sq)btn.classList.add("selected");if(legal.some(m=>m.to===sq))btn.classList.add(game.get(sq)?"capture":"legal");if(last&&(last.from===sq||last.to===sq))btn.classList.add("last");if(piece){const span=document.createElement("span");span.className="piece piece-glyph "+(piece.color==="w"?"white":"black");span.textContent=glyph[piece.color==="w"?piece.type.toUpperCase():piece.type];btn.appendChild(span);if(piece.type==="k"){const outcome=puzzleKingBadge(piece.color);if(outcome){const badge=document.createElement("img");badge.className="king-result-badge";badge.src="./Assets/"+outcome+".png";badge.alt=outcome.toUpperCase();btn.appendChild(badge);}}}btn.setAttribute("aria-label",sq+(piece?" "+piece.color+" "+piece.type:" empty"));btn.addEventListener("click",()=>click(sq));board.appendChild(btn);}));if(bestArrow){const pos=s=>{const f=files.indexOf(s[0]),r=ranks.indexOf(Number(s[1]));return{x:f*100+50,y:r*100+50};},a=pos(bestArrow.from),b=pos(bestArrow.to),svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("class","engine-best-arrow");svg.setAttribute("viewBox","0 0 800 800");svg.setAttribute("aria-label","Stockfish best reply arrow");svg.innerHTML=`<defs><marker id="engineArrowHead" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#20d36b"/></marker></defs><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#102d1b" stroke-width="20" stroke-linecap="round" opacity=".75"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#20d36b" stroke-width="12" stroke-linecap="round" marker-end="url(#engineArrowHead)"/>`;board.appendChild(svg);}}
function click(sq){if(finished||!game)return;const piece=game.get(sq);if(selected&&legal.some(m=>m.to===sq)){attempt(selected,sq);return;}if(piece&&piece.color===game.turn()){selected=sq;legal=game.moves({square:sq,verbose:true});draw();return;}selected=null;legal=[];draw();}
async function attempt(from,to){const move=game.moves({square:from,verbose:true}).find(m=>m.to===to);if(!move)return;const expected=solution[solutionIndex];let promo="";if(move.flags.includes("p")){const choice=await choosePromotion(game.turn());if(choice===null)return;promo=choice;}const uci=from+to+(move.flags.includes("p")?promo:"");if(uci!==expected){missed=true;mistakesThisPuzzle++;const played=game.move({from:from,to:to,promotion:move.flags.includes("p")?promo:undefined});selected=null;legal=[];draw();status("That move gives the opponent a chance. Stockfish is calculating the punishment…","retry");feedback("Your move: "+played.san+". Let's see what the engine finds.","bad");runWrongMoveReview();return;}game.move({from:from,to:to,promotion:promo});selected=null;legal=[];draw();solutionIndex++;if(solutionIndex>=solution.length){complete();return;}status("Correct move. Waiting for the opponent's reply…","solved");setTimeout(()=>{if(finished)return;const reply=parseUci(solution[solutionIndex]);const result=game.move({from:reply.from,to:reply.to,promotion:reply.promotion});if(!result){complete(false);return;}solutionIndex++;draw();if(solutionIndex>=solution.length){complete();return;}status("Good move. The opponent replied. Keep calculating.");feedback("Correct. The engine is mildly impressed.","good");$("sideToMove").textContent=(game.turn()==="w"?"WHITE":"BLACK")+" TO MOVE";},420);}
function runWrongMoveReview(){
 if(wrongEngine){try{wrongEngine.terminate();}catch(e){}wrongEngine=null;}
 try{
  wrongEngine=new Worker("./Assets/stockfish/stockfish-19-lite-single.js?v=1");
  let ready=false;
  wrongEngine.onmessage=e=>{
   const line=String(e.data||"").trim();
   if(line==="uciok"){wrongEngine.postMessage("isready");return;}
   if(line==="readyok"&&!ready){ready=true;wrongEngine.postMessage("position fen "+game.fen());wrongEngine.postMessage("go depth 13");return;}
   if(line.startsWith("bestmove ")){
    const uci=line.split(/\s+/)[1];
    if(!uci||uci==="(none)"){finishWrongMoveReview("Stockfish found no legal reply. The position is over.");return;}
    const from=uci.slice(0,2),to=uci.slice(2,4),promotion=uci[4]||"q";
    const before=game.get(to),reply=game.move({from,to,promotion});
    if(!reply){finishWrongMoveReview("Stockfish returned an invalid reply. You can retry the puzzle.");return;}
    draw();
    let why="Stockfish replies "+reply.san+". This is the engine's strongest continuation from the position your move created.";
    if(reply.captured)why="Stockfish replies "+reply.san+", winning your "+reply.captured.toUpperCase()+". Your move left that piece tactically vulnerable.";
    else if(reply.san.includes("#"))why="Stockfish replies "+reply.san+" — checkmate. Your move allowed a forced mate.";
    else if(reply.san.includes("+"))why="Stockfish replies "+reply.san+" with check, forcing your king to respond and keeping the initiative.";
    else if(reply.flags.includes("c"))why="Stockfish replies "+reply.san+", using a capture to exploit the weakness created by your move.";
    finishWrongMoveReview(why);
    try{wrongEngine.terminate();}catch(e){}wrongEngine=null;
   }
  };
  wrongEngine.onerror=()=>{finishWrongMoveReview("The move was played, but Stockfish could not start. Retry to try the puzzle again.");try{wrongEngine.terminate();}catch(e){}wrongEngine=null;};
  wrongEngine.postMessage("uci");
 }catch(e){finishWrongMoveReview("The move was played, but Stockfish could not start. Retry the puzzle to try again.");}
}
function finishWrongMoveReview(message){
 retryPending=true;finished=true;draw();
 feedback(message+" The puzzle's intended move was "+solution[solutionIndex].toUpperCase()+".","bad");
 status("POSITION REVIEW · See the engine's reply on the board. Retry when ready.","retry");
 $("continueBtn").disabled=false;$("continueBtn").textContent="↻ RETRY PUZZLE";
 $("sideToMove").textContent="ENGINE REVIEW";
}
function retryCurrentPuzzle(){
 if(wrongEngine){try{wrongEngine.terminate();}catch(e){}wrongEngine=null;}
 retryPending=false;
 start(puzzle);
}
function complete(ok=true){finished=true;draw();const t=mainTheme(puzzle),entry=progress.themes[t]||{solved:0,attempts:0,rating:1200};if(typeof entry.rating!=="number")entry.rating=1200;entry.attempts++;const penalty=mistakesThisPuzzle>=3||hintsThisPuzzle>1;const clean=ok&&mistakesThisPuzzle===0&&hintsThisPuzzle===0;if(clean){entry.solved++;entry.rating+=15;progress.solved++;progress.streak++;progress.bestStreak=Math.max(progress.bestStreak,progress.streak);progress.rating+=15;status("CLEAN SOLVE. No mistakes, no hints. +15 ELO.","solved");feedback("Perfect solve. +15 ELO in your overall and "+(names[t]||t)+" rating.","good");}else{progress.streak=0;if(!ok||penalty){entry.rating=Math.max(400,entry.rating-10);progress.rating=Math.max(400,progress.rating-10);status("PUZZLE COMPLETE · PENALTY APPLIED: -10 ELO.","retry");feedback("Mistakes: "+mistakesThisPuzzle+" · Hints: "+hintsThisPuzzle+". Your overall and "+(names[t]||t)+" ELO both lose 10.","bad");}else{status("PUZZLE SOLVED · NO ELO AWARDED.","retry");feedback("You solved it, but used "+mistakesThisPuzzle+" mistake(s) and "+hintsThisPuzzle+" hint(s). No ELO change.","bad");}}progress.attempted++;progress.themes[t]=entry;progress.recent=[puzzle.id].concat(progress.recent.filter(id=>id!==puzzle.id)).slice(0,80);save();$("continueBtn").disabled=false;$("sideToMove").textContent="PUZZLE COMPLETE";}
function hint(){if(!puzzle||finished)return;hintsThisPuzzle++;const m=parseUci(solution[solutionIndex]);if(!m)return;const piece=game.get(m.from);feedback("Hint: look at the "+(piece?piece.type:"piece")+" on "+m.from.toUpperCase()+". Its destination is on the "+m.to[0].toUpperCase()+"-file. We're being generous.");}
function reveal(){if(!puzzle||finished)return;hintsThisPuzzle=Math.max(2,hintsThisPuzzle);feedback("Solution: "+solution.slice(solutionIndex).join(" → ").toUpperCase()+". The reveal counts as multiple hints.");complete(false);}
async function init(){renderStats();renderWeakness();try{const res=await fetch("./puzzles/puzzle-pack.json");if(!res.ok)throw Error("Puzzle pack unavailable");const data=await res.json();pack=data.puzzles||[];if(!pack.length)throw Error("No puzzles in pack");$("puzzleMeta").textContent=pack.length.toLocaleString()+" puzzles loaded";populateThemes();choose(false);}catch(e){status("Puzzle pack failed to load. Refresh the page and try again.","retry");feedback("The puzzle goblin has gone missing. Check your connection.");}}
$("newPuzzleBtn").addEventListener("click",()=>choose(false));$("continueBtn").addEventListener("click",()=>retryPending?retryCurrentPuzzle():choose(false));$("dailyBtn").addEventListener("click",()=>choose(true));$("difficultyFilter").addEventListener("change",()=>choose(false));$("themeFilter").addEventListener("change",()=>choose(false));$("hintBtn").addEventListener("click",hint);$("showSolutionBtn").addEventListener("click",reveal);$("sourceBtn").addEventListener("click",()=>{if(puzzle&&puzzle.gameUrl)window.open(puzzle.gameUrl,"_blank","noopener");});init();
})();
(() => {
  const $ = id => document.getElementById(id);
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

  let moves = [], positions = [], current = 0, flipped = false, selected = null, legalTargets = [], engine = null, engineObjectUrl = null, analysisRunning = false;
  let lines = [], activeLineId = 0, nextLineId = 1;
  let pythonPromise = null, analysedEvals = [], moveReviews = [], bestMoveSuggestions = [], commentaryData = null;
  const pieceGlyph = {wk:"♔",wq:"♕",wr:"♖",wb:"♗",wn:"♘",wp:"♙",bk:"♚",bq:"♛",br:"♜",bb:"♝",bn:"♞",bp:"♟"};
  const files = "abcdefgh";
  const sample = '[Event "TheRook sample crime"]\n[Site "TheRook"]\n[White "Future Grandmaster (allegedly)"]\n[Black "Stockfish"]\n[Result "*"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# *';
  function message(text, bad=false){ $("importMessage").textContent=text; $("importMessage").style.color=bad?"#b02d57":""; }
  async function parsePGN(text){
    // PGN loading must not depend on Pyodide, micropip, or a network package install.
    // chess.js is already loaded by analysis.html and handles import locally.
    if(typeof Chess!=="function")throw new Error("Chess.js did not load. Refresh the page and try again.");
    if(!text||!text.trim())throw new Error("Paste or upload a PGN first.");
    const game=new Chess();
    const loaded=game.load_pgn(text,{sloppy:true});
    if(loaded===false)throw new Error("Could not read this PGN. Check its headers and move notation.");
    const headers=game.header?game.header():{};
    const verbose=game.history({verbose:true});
    if(!verbose.length)throw new Error("No moves were found in this PGN.");
    const replay=new Chess(), parsedMoves=[], parsedPositions=[replay.fen()];
    for(const item of verbose){
      parsedMoves.push({
        san:item.san,uci:item.from+item.to+(item.promotion||""),
        from:item.from,to:item.to,piece:item.piece,
        color:replay.turn(),captured:item.captured||null,
        promotion:item.promotion||null
      });
      replay.move({from:item.from,to:item.to,promotion:item.promotion||"q"});
      parsedPositions.push(replay.fen());
    }
    moves=parsedMoves;
    positions=parsedPositions;
    moveReviews=[];analysedEvals=[];bestMoveSuggestions=[];
    lines=[{id:0,name:"ORIGINAL GAME",parentId:null,branchAt:0,moves:moves.slice(),positions:positions.slice(),reviews:null,evals:null,bestMoves:null}];
    $("playerStats").hidden=true;
    activeLineId=0;nextLineId=1;
    current=0;selected=null;legalTargets=[];
    $("whiteName").textContent=headers.White||"White";
    $("blackName").textContent=headers.Black||"Black";
    $("whiteRating").value=/^\d+$/.test(headers.WhiteElo||"")?headers.WhiteElo:"1200";
    $("blackRating").value=/^\d+$/.test(headers.BlackElo||"")?headers.BlackElo:"1200";
    $("workspace").hidden=false;
    renderBranches();renderMoves();renderPosition();
    $("reviewPanel").hidden=true;$("reviewList").innerHTML="";
    $("verdict").textContent="READY FOR JUDGEMENT";$("verdict").className="verdict neutral";
    $("engineStatus").textContent="Game loaded. Engine has not started.";
    $("engineDetail").textContent=moves.length+" half-moves found. Run the engine when you're ready.";
    $("analysisProgress").hidden=true;$("analyseBtn").disabled=false;
    message("Evidence accepted. The court is concerned.");
    $("workspace").scrollIntoView({behavior:"smooth",block:"start"});
  }
  async function loadCommentary(){
    try{
      const response=await fetch("./Assets/commentary.json?v=3");
      if(!response.ok)throw new Error("Commentary file unavailable");
      commentaryData=await response.json();
      updateCommentary();
    }catch(error){
      $("commentaryLine").textContent="Commentary has gone missing. Even the commentator rage-quit.";
      $("commentaryTag").textContent="OFFLINE";
    }
  }
  function updateCommentary(){
    if(!commentaryData)return;
    const line=$("commentaryLine"),name=$("commentaryName"),tag=$("commentaryTag");
    let pool=commentaryData.idle||["Waiting for a move."],title="THE ROOK COMMENTATOR",kind="LIVE";
    if(current>0&&moveReviews.length){
      const review=moveReviews[current-1];
      if(review){
        const played=moves[current-1]||{};
        const classification=review.kind;
        const special=played.piece==="r"&&classification==="brilliant"
          ?commentaryData.special.rook_sacrifice
          :played.piece==="r"&&classification==="blunder"
            ?commentaryData.special.rook_blunder:null;
        const entry=commentaryData.classifications[classification];
        title=entry?.title||classification.toUpperCase();
        pool=special?[special]:(entry?.lines||commentaryData.idle);
        kind=review.label||classification.toUpperCase();
      }
    }else if(current>0){
      pool=["Move "+current+" is on the board. The engine verdict is still cooking.","Interesting move. No judgement until Stockfish has had its coffee.","The commentator is waiting for the engine to finish its investigation."];
      title="LIVE COMMENTARY";
      kind="ANALYSIS PENDING";
    }
    const chosen=pool[(current*7+(moveReviews.length*3))%pool.length]||pool[0];
    line.textContent=chosen;
    name.textContent=title;
    tag.textContent=kind;
  }
  function fenAt(index){return positions[index];}
  function activeLine(){return lines.find(line=>line.id===activeLineId)||lines[0];}
  function useLine(line){
    activeLineId=line.id;moves=line.moves;positions=line.positions;
    moveReviews=(line.reviews||[]).slice();analysedEvals=(line.evals||[]).slice();bestMoveSuggestions=(line.bestMoves||[]).slice();
    current=Math.min(current,moves.length);selected=null;legalTargets=[];
    if(line.reviews)renderReviews(line.reviews,true);
    else{$("reviewPanel").hidden=true;$("playerStats").hidden=true;$("reviewList").innerHTML="";}
    renderBranches();renderMoves();renderPosition();
    $("moveHint").textContent="Viewing "+line.name+". The original game is safely preserved.";
  }
  function renderBranches(){
    $("analyseBtn").textContent=activeLineId===0?"ANALYSE THIS GAME":"ANALYSE THIS VARIATION";
    const resumeButton=$("resumeMainBtn");if(resumeButton)resumeButton.hidden=activeLineId===0;
    let nav=$("branchNav");
    if(!nav){nav=document.createElement("div");nav.id="branchNav";nav.className="branch-nav";$("moveList").parentNode.insertBefore(nav,$("moveList"));}
    nav.innerHTML="";
    lines.forEach(line=>{
      const btn=document.createElement("button");btn.type="button";btn.disabled=analysisRunning;btn.className="branch-btn"+(line.id===activeLineId?" active":"");btn.textContent=line.name;
      btn.addEventListener("click",()=>{current=line.moves.length;useLine(line);});
      nav.appendChild(btn);
    });
  }
  function arrowPoint(square){
    const file=files.indexOf(square[0]),rank=Number(square[1]);
    return {x:((flipped?7-file:file)+.5)*100,y:((flipped?rank-1:8-rank)+.5)*100};
  }
  function renderArrows(board){
    const line=activeLine(),bestList=line.bestMoves||bestMoveSuggestions;
    const ply=current>0?current-1:0,best=bestList&&bestList[ply];
    const played=current>0?moves[current-1]:null,review=current>0?moveReviews[current-1]:null;
    if(!best||best==="(none)")return;
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("class","analysis-arrows");svg.setAttribute("viewBox","0 0 800 800");svg.setAttribute("aria-hidden","true");
    const defs=document.createElementNS(svg.namespaceURI,"defs");
    [["best","#159447"],["played","#e33b45"]].forEach(([id,color])=>{
      const marker=document.createElementNS(svg.namespaceURI,"marker");
      marker.setAttribute("id","arrow-"+id);marker.setAttribute("markerWidth","8");marker.setAttribute("markerHeight","8");
      marker.setAttribute("refX","6");marker.setAttribute("refY","3");marker.setAttribute("orient","auto");marker.setAttribute("markerUnits","strokeWidth");
      const path=document.createElementNS(svg.namespaceURI,"path");path.setAttribute("d","M0,0 L0,6 L7,3 z");path.setAttribute("fill",color);marker.appendChild(path);defs.appendChild(marker);
    });
    svg.appendChild(defs);
    const add=(uci,color,kind)=>{
      if(!uci||uci.length<4)return;
      const a=arrowPoint(uci.slice(0,2)),b=arrowPoint(uci.slice(2,4));
      const arrow=document.createElementNS(svg.namespaceURI,"line");
      arrow.setAttribute("x1",String(a.x));arrow.setAttribute("y1",String(a.y));
      arrow.setAttribute("x2",String(b.x));arrow.setAttribute("y2",String(b.y));
      arrow.setAttribute("stroke",color);arrow.setAttribute("stroke-width",kind==="best"?"12":"10");
      arrow.setAttribute("stroke-linecap","round");arrow.setAttribute("opacity",kind==="best"?"0.92":"0.88");
      arrow.setAttribute("marker-end","url(#arrow-"+kind+")");svg.appendChild(arrow);
    };
    const poor=["blunder","mistake","miss","inaccuracy"];
    if(played&&review&&poor.includes(review.kind)&&played.uci!==best)add(played.uci,"#e33b45","played");
    add(best,"#159447","best");
    board.appendChild(svg);
  }
  function renderPosition(){
    const fen=fenAt(current), boardFen=fen.split(" ")[0].split("/");
    const board=$("board"); board.innerHTML="";
    const rows=flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7];
    const cols=flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7];
    const lastMove=current?moves[current-1]:null;
    const moveReview=current?moveReviews[current-1]:null;
    const reviewLogos={book:"Assets/book.png",blunder:"Assets/blunder.png",mistake:"Assets/miss.png",miss:"Assets/mistake.png",inaccuracy:"Assets/mistake.png",good:"Assets/good.png",excellent:"Assets/good.png",best:"Assets/good.png",great:"Assets/Great.png",brilliant:"Assets/Brilliant.png",checkmate:"Assets/win.png"};
    rows.forEach((rankIndex,row)=>{
      let expanded=[];
      for(const ch of boardFen[rankIndex]){if(/[1-8]/.test(ch)) expanded.push(...Array(Number(ch)).fill(""));else expanded.push(ch);}
      cols.forEach(fileIndex=>{
        const piece=expanded[fileIndex], square=files[fileIndex]+(8-rankIndex), btn=document.createElement("button");
        btn.type="button"; btn.className="square "+((rankIndex+fileIndex)%2===0?"light":"dark");
        if(lastMove&&(lastMove.from===square||lastMove.to===square))btn.classList.add("last");
        if(moveReview&&lastMove){if(lastMove.from===square)btn.classList.add("review-from",moveReview.kind);if(lastMove.to===square)btn.classList.add("review-to",moveReview.kind);}
        if(selected===square)btn.classList.add("selected");
        if(legalTargets.some(m=>m.to===square))btn.classList.add(piece?"capture":"legal");
        if(piece){const glyph=document.createElement("span");glyph.className="piece-glyph "+(piece===piece.toUpperCase()?"white":"black");glyph.textContent=pieceGlyph[(piece===piece.toUpperCase()?"w":"b")+piece.toLowerCase()];btn.appendChild(glyph);}
        if(moveReview&&lastMove&&lastMove.to===square){const logo=reviewLogos[moveReview.kind];if(logo){const mark=document.createElement("img");mark.className="move-type-mark";mark.src=logo;mark.alt="";mark.draggable=false;mark.title=moveReview.label||moveReview.kind;btn.appendChild(mark);}else{const mark=document.createElement("span");mark.className="move-type-mark move-type-fallback";mark.textContent="⚠";mark.title=moveReview.label||moveReview.kind;btn.appendChild(mark);}}
        btn.setAttribute("aria-label",square+(piece?" "+piece:" empty"));
        btn.addEventListener("click",()=>onSquare(square));
        board.appendChild(btn);
      });
    });
    renderArrows(board);
    const side=fen.split(" ")[1]==="w"?"White":"Black";
    $("turnText").textContent=new Chess(fen).game_over()?"Game over":side+" to move";
    $("fenText").textContent=fen;
    const evalFill=$("evalFill"), evalText=$("evalText"), score=analysedEvals[current];
    if(typeof score==="number"&&Number.isFinite(score)){
      const bounded=Math.max(-1000,Math.min(1000,score));
      const height=Math.max(4,Math.min(96,50+(bounded/(Math.abs(bounded)+400))*46));
      evalFill.style.height=height+"%";
      evalText.textContent=(bounded>0?"+":"")+(bounded/100).toFixed(1);
    }else{evalFill.style.height="50%";evalText.textContent="—";}
    $("firstBtn").disabled=current===0;$("prevBtn").disabled=current===0;
    $("nextBtn").disabled=current===moves.length;$("lastBtn").disabled=current===moves.length;
    document.querySelectorAll(".move-btn").forEach(b=>b.classList.toggle("active",Number(b.dataset.ply)===current));
    updateCommentary();
  }
  async function onSquare(square){
    if(analysisRunning){$("moveHint").textContent="Let Stockfish finish this pass first. You can branch as soon as the verdict is ready.";return;}
    const position=new Chess(fenAt(current));
    if(selected){const candidate=legalTargets.find(m=>m.to===square);if(candidate){let promotion="q";if(candidate.flags&&candidate.flags.includes("p")){const choice=await choosePromotion(position.turn());if(choice===null)return;promotion=choice;}const move={from:selected,to:square,promotion};const made=position.move(move);if(made){
          const originalNext=moves[current];
          const same=originalNext&&originalNext.from===made.from&&originalNext.to===made.to&&(originalNext.promotion||"q")===(made.promotion||"q");
          if(same){current++;selected=null;legalTargets=[];renderPosition();$("moveHint").textContent="You followed the game. Try a different move to create a new branch.";return;}
          const parent=activeLine(), branchMoves=moves.slice(0,current).concat(made), branchPositions=positions.slice(0,current+1);
          const next=new Chess(positions[current]);next.move(made);branchPositions.push(next.fen());
          const branchNumber=lines.filter(line=>line.parentId===parent.id&&line.branchAt===current).length+1;
          const branch={id:nextLineId++,name:"BRANCH "+branchNumber+" · "+made.san,parentId:parent.id,branchAt:current,moves:branchMoves,positions:branchPositions,
            reviews:parent.reviews?parent.reviews.slice(0,current):null,
            evals:parent.evals?parent.evals.slice(0,current+1):null,
            bestMoves:parent.bestMoves?parent.bestMoves.slice(0,current+1):null};
          lines.push(branch);current=branch.moves.length;selected=null;legalTargets=[];useLine(branch);
          $("moveHint").textContent="New branch created with "+made.san+". The original game and other branches are untouched.";
          return;
        }}}
    const piece=position.get(square);
    if(piece && piece.color===position.turn()){selected=square;legalTargets=position.moves({square,verbose:true});}
    else{selected=null;legalTargets=[];}
    renderPosition();
  }
  function renderMoves(){
    const list=$("moveList");list.innerHTML="";
    if(!moves.length){list.innerHTML='<p class="empty">No moves. Suspicious.</p>';return;}
    for(let i=0;i<moves.length;i+=2){
      const pair=document.createElement("div");pair.className="move-pair";
      const num=document.createElement("span");num.className="move-number";num.textContent=(Math.floor(i/2)+1)+".";
      pair.appendChild(num);
      [moves[i],moves[i+1]].forEach((move,j)=>{
        const btn=document.createElement("button");btn.type="button";btn.className="move-btn";btn.textContent=move?move.san:"";
        if(move){btn.dataset.ply=String(i+j+1);btn.addEventListener("click",()=>{current=i+j+1;selected=null;legalTargets=[];renderPosition();$("moveHint").textContent="Viewing move "+btn.textContent+". Use the arrows to inspect the game.";});}
        pair.appendChild(btn);
      });
      list.appendChild(pair);
    }
    renderPosition();
  }
  const LAST_ANALYSIS_ACCOUNT_KEY="therook:lastAnalysisAccount:v1";
  let lastGamesRefreshAt=0,gamesFetchInFlight=false;
  function saveLastAnalysisAccount(source,username){
    try{localStorage.setItem(LAST_ANALYSIS_ACCOUNT_KEY,JSON.stringify({source,username,updatedAt:Date.now()}));}catch{}
  }
  async function fetchRecentGames({silent=false}={}){
    const source=$("gameSource").value,username=$("gameUsername").value.trim();
    const status=$("fetchGamesStatus"),list=$("fetchedGamesList"),button=$("fetchGamesBtn");
    if(!username){if(!silent)status.textContent="Enter a username first.";return;}
    if(!/^[a-zA-Z0-9_-]{2,30}$/.test(username)){if(!silent)status.textContent="That username format doesn't look right.";return;}
    if(gamesFetchInFlight)return;
    gamesFetchInFlight=true;
    button.disabled=true;
    if(!silent){list.hidden=true;list.innerHTML="";}
    status.textContent=(silent?"Refreshing saved account…":"Contacting ")+(source==="chesscom"?"Chess.com":"Lichess")+"…";
    try{
      let games=[];
      if(source==="lichess"){
        const url="https://lichess.org/api/games/user/"+encodeURIComponent(username)+"?max=20&sort=dateDesc";
        const response=await fetch(url,{headers:{Accept:"application/x-chess-pgn"}});
        if(response.status===404)throw new Error("Lichess username not found, or the profile has no public games.");
        if(response.status===429)throw new Error("Lichess rate limit reached. Wait a moment and try again.");
        if(!response.ok)throw new Error("Lichess returned HTTP "+response.status+".");
        const pgnText=await response.text();
        games=pgnText.split(/(?=\[Event )/g).map(pgn=>pgn.trim()).filter(pgn=>pgn.includes("\n\n")&&pgn.includes("[White ")&&pgn.includes("[Black ")).map(pgn=>({pgn}));
      }else{
        const base="https://api.chess.com/pub/player/"+encodeURIComponent(username.toLowerCase());
        const archiveResponse=await fetch(base+"/games/archives");
        if(archiveResponse.status===404)throw new Error("Chess.com username not found.");
        if(archiveResponse.status===429)throw new Error("Chess.com rate limit reached. Wait a moment and try again.");
        if(!archiveResponse.ok)throw new Error("Chess.com returned HTTP "+archiveResponse.status+".");
        const archiveData=await archiveResponse.json(),archives=(archiveData.archives||[]).slice().reverse();
        if(!archives.length)throw new Error("No public game archives were found for this account.");
        for(const archiveUrl of archives){
          const response=await fetch(archiveUrl);
          if(response.status===429)throw new Error("Chess.com rate limit reached. Please try again shortly.");
          if(!response.ok)continue;
          const data=await response.json();
          const monthGames=(data.games||[]).filter(game=>game.pgn).reverse();
          games.push(...monthGames);
          if(games.length>=20)break;
        }
        games=games.slice(0,20);
      }
      if(!games.length)throw new Error("No public games with PGN were found for this username.");
      saveLastAnalysisAccount(source,username);
      lastGamesRefreshAt=Date.now();
      status.textContent="Found "+games.length+" recent games for "+username+". Auto-refresh is on.";
      const fragment=document.createDocumentFragment();
      games.forEach((game,index)=>{
        const pgn=game.pgn||"";
        const getHeader=(key)=>{const row=pgn.split("\n").find(line=>line.startsWith("["+key+" "));return row?row.slice(key.length+2,-2):"Unknown";};
        const white=game.white?.username||getHeader("White"),black=game.black?.username||getHeader("Black");
        const headerDate=getHeader("Date"),dateValue=game.end_time?new Date(game.end_time*1000):new Date(headerDate.replace(/\./g,"-")+"T12:00:00");
        const date=Number.isNaN(dateValue.getTime())?"Date unavailable":dateValue.toLocaleString(undefined,{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
        const result=game.white?.result&&game.black?.result?(game.white.result==="win"?"1-0":game.black.result==="win"?"0-1":"½-½"):getHeader("Result");
        const row=document.createElement("button");row.type="button";row.className="fetched-game";
        const title=document.createElement("strong");title.textContent=white+" vs "+black;
        const meta=document.createElement("span");meta.textContent=date+" · "+result+(game.time_class?" · "+game.time_class:"");
        const number=document.createElement("small");number.textContent="GAME "+(index+1)+" →";
        row.append(title,meta,number);
        row.addEventListener("click",()=>{
          if(!pgn)return;
          saveLastAnalysisAccount(source,username);
          $("pgnInput").value=pgn;
          loadText(pgn);
          status.textContent="Loaded "+white+" vs "+black+". Run Stockfish analysis when ready. This account will refresh automatically.";
        });
        fragment.appendChild(row);
      });
      list.replaceChildren(fragment);
      list.hidden=false;
    }catch(error){
      status.textContent=silent?"Auto-refresh failed: "+(error.message||"Could not reach the account.")+" The previous game list is kept.":(error.message||"Could not fetch games. Check the username and try again.");
    }finally{
      gamesFetchInFlight=false;
      button.disabled=false;
    }
  }
  async function loadText(text){try{message("Python is preparing the evidence…");await parsePGN(text);}catch(err){message(err.message,true);}}
  loadCommentary();
  $("loadBtn").addEventListener("click",()=>loadText($("pgnInput").value.trim()));
  $("fetchGamesBtn").addEventListener("click",()=>fetchRecentGames());
  $("gameUsername").addEventListener("keydown",e=>{if(e.key==="Enter")fetchRecentGames();});
  function restoreLastAnalysisAccount(){
    try{
      const saved=JSON.parse(localStorage.getItem(LAST_ANALYSIS_ACCOUNT_KEY)||"null");
      if(!saved||!["chesscom","lichess"].includes(saved.source)||!saved.username)return;
      $("gameSource").value=saved.source;
      $("gameUsername").value=saved.username;
      $("fetchGamesStatus").textContent="Restored "+(saved.source==="chesscom"?"Chess.com":"Lichess")+" account "+saved.username+". Fetching latest public games…";
      fetchRecentGames({silent:true});
    }catch{}
  }
  restoreLastAnalysisAccount();
  window.setInterval(()=>{
    if(document.visibilityState==="visible"&&$("gameUsername").value.trim())fetchRecentGames({silent:true});
  },5*60*1000);
  window.addEventListener("focus",()=>{
    if(document.visibilityState==="visible"&&$("gameUsername").value.trim()&&Date.now()-lastGamesRefreshAt>60*1000)fetchRecentGames({silent:true});
  });

  $("sampleBtn").addEventListener("click",()=>{$("pgnInput").value=sample;loadText(sample);});
  $("pgnFile").addEventListener("change",async e=>{const file=e.target.files[0];if(!file)return;try{$("pgnInput").value=await file.text();loadText($("pgnInput").value);}catch{message("Could not read that file.",true);}});
  const sharedPgn=new URLSearchParams(window.location.search).get("pgn");
  if(sharedPgn){$("pgnInput").value=sharedPgn;loadText(sharedPgn);}
  $("resumeMainBtn").addEventListener("click",()=>{if(activeLineId===0)return;let branch=activeLine();while(branch.parentId!==0){branch=lines.find(line=>line.id===branch.parentId)||lines[0];if(branch.id===0)break;}const main=lines[0];current=Math.min(branch.branchAt,main.moves.length);useLine(main);$("moveHint").textContent="Back on the original game at the point where this variation began. Continue the main line.";});
  $("firstBtn").addEventListener("click",()=>{current=0;selected=null;legalTargets=[];renderPosition();});
  $("prevBtn").addEventListener("click",()=>{current=Math.max(0,current-1);selected=null;legalTargets=[];renderPosition();});
  $("nextBtn").addEventListener("click",()=>{current=Math.min(moves.length,current+1);selected=null;legalTargets=[];renderPosition();});
  $("lastBtn").addEventListener("click",()=>{current=moves.length;selected=null;legalTargets=[];renderPosition();});
  $("flipBtn").addEventListener("click",()=>{flipped=!flipped;renderPosition();});
  function stopEngine(worker=engine){
    if(worker){try{worker.terminate();}catch{}}
    if(worker===engine)engine=null;
  }
  function startEngine(){
    if(engine)return engine;
    // Stockfish's published browser build is itself the Worker.
    // Keep its matching WASM beside it in the same directory.
    engine=new Worker("./Assets/stockfish/stockfish-19-lite-single.js?v=1");
    return engine;
  }
  async function getPythonReviewer(){
    if(!pythonPromise){
      pythonPromise=(async()=>{
        if(typeof loadPyodide!=="function") throw new Error("Pyodide did not load.");
        const py=await loadPyodide();
        await py.loadPackage("micropip");
        await py.runPythonAsync(`import micropip
await micropip.install("python-chess==1.999")`);
        const source=await fetch("./python/review.py?v=20270102-brilliant-1").then(r=>{if(!r.ok)throw new Error("Could not load Python review module.");return r.text();});
        await py.runPythonAsync(source);
        return py;
      })();
    }
    return pythonPromise;
  }
  async function runPythonReview(gameMoves, evaluations, bestMoves, mateScores, ratings){
    const py=await getPythonReviewer();
    py.globals.set("moves_json",JSON.stringify(gameMoves));
    py.globals.set("evals_json",JSON.stringify(evaluations));
    py.globals.set("bestmoves_json",JSON.stringify(bestMoves));
    py.globals.set("mates_json",JSON.stringify(mateScores));
    py.globals.set("ratings_json",JSON.stringify(ratings));
    const result=await py.runPythonAsync("review_game(moves_json, evals_json, bestmoves_json, mates_json, ratings_json)");
    try{return JSON.parse(typeof result==="string"?result:result.toJs());}finally{if(result&&typeof result.destroy==="function")result.destroy();}
  }
  function renderPlayerStats(reviews){
    const panel=$("playerStats");panel.innerHTML="";panel.hidden=false;
    const logos={book:"Assets/book.png",brilliant:"Assets/Brilliant.png",great:"Assets/Great.png",best:"Assets/good.png",excellent:"Assets/good.png",good:"Assets/good.png",inaccuracy:"Assets/mistake.png",miss:"Assets/mistake.png",mistake:"Assets/miss.png",blunder:"Assets/blunder.png",checkmate:"Assets/win.png"};
    const categories=["book","brilliant","great","best","excellent","good","inaccuracy","mistake","miss","blunder","checkmate"];
    [["w","WHITE","whiteRating"],["b","BLACK","blackRating"]].forEach(([color,label,ratingId])=>{
      const own=reviews.filter(item=>item.color===color),card=document.createElement("article");card.className="player-stat-card";
      const heading=document.createElement("h3");heading.textContent=label;card.appendChild(heading);
      const meanLoss=own.length?own.reduce((sum,item)=>sum+Number(item.ep_loss||0),0)/own.length:0;
      // Calibrated TheRook estimate: the previous 4.4 multiplier over-penalised
      // ordinary evaluation swings and produced systematically depressed scores.
      const accuracy=own.length?Math.max(0,Math.min(100,100*Math.exp(-2.4*meanLoss))):null;
      const base=Math.max(400,Math.min(3000,Number($(ratingId).value)||1200));
      const gameElo=accuracy===null?null:Math.max(400,Math.min(3000,Math.round(base+(accuracy-75)*5)));
      const metrics=document.createElement("div");metrics.className="player-stat-metrics";
      const acc=document.createElement("div");acc.innerHTML='<span>ACCURACY</span><strong>'+(accuracy===null?"—":accuracy.toFixed(1)+"%")+'</strong>';
      const elo=document.createElement("div");elo.innerHTML='<span>PERFORMANCE EST.*</span><strong>'+(gameElo===null?"—":gameElo)+'</strong>';
      metrics.append(acc,elo);card.appendChild(metrics);
      const phaseRow=document.createElement("div");phaseRow.className="phase-accuracy";
      const phases=[["OPENING",1,10],["MIDDLEGAME",11,30],["ENDGAME",31,Infinity]];
      const phaseLogo=value=>value<20?["blunder","Assets/blunder.png"]:value<40?["mistake","Assets/mistake.png"]:value<60?["miss","Assets/miss.png"]:value<80?["good","Assets/good.png"]:value<90?["great","Assets/Great.png"]:["brilliant","Assets/Brilliant.png"];
      phases.forEach(([phaseName,firstMove,lastMove])=>{
        const phaseMoves=own.filter(item=>{const moveNumber=Math.ceil(Number(item.ply)/2);return moveNumber>=firstMove&&moveNumber<=lastMove;});
        const cell=document.createElement("div");cell.className="phase-accuracy-item";
        const label=document.createElement("small");label.textContent=phaseName;
        if(!phaseMoves.length){
          const dash=document.createElement("span");dash.className="phase-dash";dash.textContent="—";
          cell.append(dash,label);cell.title=phaseName+" accuracy: not reached";
          cell.setAttribute("aria-label",phaseName+" accuracy not reached");
        }else{
          const phaseLoss=phaseMoves.reduce((sum,item)=>sum+Number(item.ep_loss||0),0)/phaseMoves.length;
          const phaseAccuracy=Math.max(0,Math.min(100,100*Math.exp(-2.4*phaseLoss)));
          const [kind,path]=phaseLogo(phaseAccuracy);
          const icon=document.createElement("img");icon.src=path;icon.alt=kind+" accuracy";
          icon.draggable=false;
          cell.append(icon,label);
          cell.title=phaseName+" accuracy: "+phaseAccuracy.toFixed(1)+"% · "+kind.toUpperCase();
          cell.setAttribute("aria-label",cell.title);
        }
        phaseRow.appendChild(cell);
      });
      card.appendChild(phaseRow);
      const counts=document.createElement("div");counts.className="player-type-counts";
      categories.forEach(kind=>{
        const count=own.filter(item=>item.kind===kind).length;if(!count)return;
        const chip=document.createElement("span");chip.className="player-type-chip";
        const img=document.createElement("img");img.src=logos[kind];img.alt="";img.draggable=false;
        const text=document.createElement("b");text.textContent=String(count);
        const name=document.createElement("small");name.textContent=kind.toUpperCase();
        chip.append(img,text,name);counts.appendChild(chip);
      });
      if(!own.length){const empty=document.createElement("small");empty.textContent="No classified moves yet.";counts.appendChild(empty);}
      card.appendChild(counts);panel.appendChild(card);
    });
    const note=document.createElement("p");note.className="player-stat-note";note.textContent="Accuracy uses TheRook's recalibrated expected-points-loss estimate; it is not Chess.com CAPS2. *Performance estimate is a conservative rating-context estimate, not an official Chess.com Game Rating.";
    panel.appendChild(note);
  }
  function cleanReviews(reviews){
    const base=reviews.map(item=>{
      if(item.kind!=="tricky")return item;
      const loss=Number(item.ep_loss||0);
      const kind=loss<=0.005?"best":loss<=0.02?"excellent":loss<=0.05?"good":loss<=0.10?"inaccuracy":loss<=0.20?"mistake":"blunder";
      return {...item,kind,label:kind.toUpperCase()};
    });
    return base;
  }
  const shareLines=[
    "A move so clean, the board needs a replay.",
    "Calculated? Absolutely. Lucky? Let's not discuss it.",
    "The opponent is still looking for the receipt.",
    "One move. Maximum disrespect.",
    "The position changed. So did the mood.",
    "No screenshot needed. The evidence speaks.",
    "Chess is 99% tactics and 1% pretending it was planned.",
    "Please allow the opponent a moment to recover."
  ];
  const shareColors={brilliant:"#29b7ad",great:"#3d9d8b",good:"#65a95b",best:"#65a95b",book:"#9b8a68",miss:"#e7a33d",mistake:"#e9c34b",inaccuracy:"#e9c34b",blunder:"#ed5365"};
  function makeMoveShareImage(item){
    const width=1200,height=1240,canvas=document.createElement("canvas");
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext("2d");
    const bg=ctx.createLinearGradient(0,0,width,height);bg.addColorStop(0,"#fff8d7");bg.addColorStop(1,"#f2e9bd");
    ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);
    ctx.strokeStyle="#171323";ctx.lineWidth=14;ctx.strokeRect(12,12,width-24,height-24);
    const kind=(item.kind||"good").toLowerCase(),color=shareColors[kind]||"#65a95b";
    const player=item.color==="w"?"WHITE":"BLACK",moveNumber=Math.ceil(item.ply/2);
    ctx.fillStyle="#211c2c";ctx.font="bold 35px Arial";ctx.fillText("YOUR MOVE",58,82);
    ctx.fillStyle=color;ctx.fillRect(58,112,300,12);
    ctx.fillStyle="#171323";ctx.font="bold 76px Arial";ctx.fillText((item.label||kind).toUpperCase(),58,218);
    ctx.font="bold 48px Arial";ctx.fillText(player+"  ·  MOVE "+moveNumber,60,285);
    ctx.font="bold 112px Georgia";ctx.fillStyle=color;ctx.fillText(item.san||"—",58,415);
    const boardSize=500,bx=640,by=190,square=boardSize/8;
    const afterFen=positions[item.ply]||positions[Math.max(0,item.ply-1)]||"";
    const rows=(afterFen.split(" ")[0]||"").split("/");
    const glyphs={K:"♔",Q:"♕",R:"♖",B:"♗",N:"♘",P:"♙",k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"};
    const played=moves[item.ply-1]||{};
    for(let rank=0;rank<8;rank++){
      let cells=[];
      for(const ch of (rows[rank]||"")){if(/[1-8]/.test(ch))cells.push(...Array(Number(ch)).fill(""));else cells.push(ch);}
      while(cells.length<8)cells.push("");
      for(let file=0;file<8;file++){
        const x=bx+file*square,y=by+rank*square,algebraic=String.fromCharCode(97+file)+(8-rank);
        const isMove=algebraic===played.from||algebraic===played.to;
        ctx.fillStyle=isMove?"#f5cf70":((rank+file)%2===0?"#f5e9c5":"#a9bd91");
        ctx.fillRect(x,y,square,square);
        const piece=cells[file];
        if(piece){ctx.font="54px 'DejaVu Sans', 'Arial Unicode MS', serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle=piece===piece.toUpperCase()?"#fffdf3":"#211c2c";ctx.shadowColor=piece===piece.toUpperCase()?"#211c2c":"#fffdf3";ctx.shadowBlur=2;ctx.fillText(glyphs[piece]||"",x+square/2,y+square/2+2);ctx.shadowBlur=0;}
      }
    }
    ctx.strokeStyle="#171323";ctx.lineWidth=7;ctx.strokeRect(bx,by,boardSize,boardSize);
    const logoFiles={book:"Assets/book.png",blunder:"Assets/blunder.png",mistake:"Assets/miss.png",miss:"Assets/mistake.png",inaccuracy:"Assets/mistake.png",good:"Assets/good.png",excellent:"Assets/good.png",best:"Assets/good.png",great:"Assets/Great.png",brilliant:"Assets/Brilliant.png",checkmate:"Assets/win.png"};
    const loadIcon=()=>new Promise(resolve=>{
      const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>resolve(null);
      img.src=new URL(logoFiles[kind]||logoFiles.good,document.baseURI).href;
    });
    const wrapText=(text,x,y,maxWidth,lineHeight,font,colorValue,maxLines=3)=>{
      ctx.font=font;ctx.fillStyle=colorValue;
      const words=String(text||"").trim().split(/\s+/);let line="",lineY=y,lines=0;
      for(const word of words){
        const test=line?line+" "+word:word;
        if(ctx.measureText(test).width>maxWidth&&line){
          ctx.fillText(line,x,lineY);line=word;lineY+=lineHeight;lines++;
          if(lines>=maxLines-1)break;
        }else line=test;
      }
      if(line&&lines<maxLines)ctx.fillText(line,x,lineY);
      return lineY+lineHeight;
    };
    return loadIcon().then(moveLogo=>{
      // The move-type badge is pinned to the destination square, above the piece that moved.
      if(played.to){
        const file=played.to.charCodeAt(0)-97,rank=8-Number(played.to[1]);
        if(file>=0&&file<8&&rank>=0&&rank<8){
          const cx=bx+file*square+square-3,cy=by+rank*square+3;
          ctx.beginPath();ctx.arc(cx,cy,25,0,Math.PI*2);ctx.fillStyle="#fffdf3";ctx.fill();ctx.lineWidth=3;ctx.strokeStyle="#171323";ctx.stroke();
          if(moveLogo)ctx.drawImage(moveLogo,cx-20,cy-20,40,40);
          else{ctx.fillStyle=color;ctx.font="bold 22px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText((item.label||kind).slice(0,1).toUpperCase(),cx,cy);}
        }
      }
      ctx.textAlign="left";ctx.textBaseline="alphabetic";
      const quote=shareLines[Math.floor(Math.random()*shareLines.length)];
      ctx.fillStyle="#fffdf3";ctx.strokeStyle="#171323";ctx.lineWidth=4;
      ctx.beginPath();ctx.roundRect(48,740,1104,285,18);ctx.fill();ctx.stroke();
      ctx.fillStyle="#211c2c";ctx.font="bold 30px Arial";ctx.fillText("THE COMMENTARY",76,790);
      ctx.fillStyle=color;ctx.fillRect(76,805,250,7);
      let nextY=wrapText(item.comment||"A move worth remembering.",76,855,1048,42,"bold 30px Arial","#211c2c",3);
      const detail="Expected points lost: "+(Number(item.ep_loss||0)*100).toFixed(1)+"%  ·  Rating model: "+(item.rating_used??"—")+"  ·  Eval change: "+(Number(item.loss_cp||0)/100).toFixed(2)+" pawns"+(item.bestmove&&item.bestmove!==played.uci?"  ·  Engine preferred "+item.bestmove:"");
      nextY=wrapText(detail,76,Math.max(nextY+4,965),1048,28,"19px Arial","#655b6b",2);
      ctx.font="bold 23px Arial";ctx.fillStyle="#211c2c";ctx.fillText(quote,58,1080,{maxWidth:1080});
      ctx.font="bold 21px Arial";ctx.fillStyle="#655b6b";ctx.fillText("MOVE "+(played.san||item.san)+"  ·  "+(item.label||kind).toUpperCase(),58,1130,{maxWidth:820});
      ctx.textAlign="right";ctx.fillStyle="#211c2c";ctx.font="900 22px Arial";ctx.fillText("The Rook",1142,1165);
      ctx.fillStyle="#655b6b";ctx.font="bold 15px Arial";ctx.fillText("by LOKOU Studios",1142,1192);
      ctx.textAlign="left";
      return new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
    });
  }
  async function shareReviewMove(item,button){
    const old=button.textContent;button.disabled=true;button.textContent="MAKING CARD…";
    try{
      const blob=await makeMoveShareImage(item);
      if(!blob)throw new Error("Could not create the image.");
      const file=new File([blob],"therook-"+(item.kind||"move")+"-"+item.ply+".png",{type:"image/png"});
      if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){
        await navigator.share({files:[file],title:"TheRook move highlight",text:"My "+(item.label||item.kind)+" move on TheRook."});
      }else{
        const url=URL.createObjectURL(blob),link=document.createElement("a");
        link.href=url;link.download=file.name;document.body.appendChild(link);link.click();link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),1500);
        button.textContent="IMAGE SAVED";
      }
    }catch(error){
      if(error.name!=="AbortError"){$("moveHint").textContent="Share card failed: "+(error.message||"try again");}
    }finally{button.disabled=false;if(button.textContent==="MAKING CARD…")button.textContent=old;}
  }
  function renderReviews(reviews,preserveCurrent=false){
    reviews=cleanReviews(reviews);
    const panel=$("reviewPanel"),list=$("reviewList");list.innerHTML="";panel.hidden=false;
    moveReviews=reviews.slice();activeLine().reviews=reviews.slice();
    renderPlayerStats(reviews);
    // Jump to the first classified move after a fresh analysis.
    if(reviews.length&&!preserveCurrent){current=1;selected=null;legalTargets=[];}
    const summary=document.createElement("p");summary.className="review-summary";
    summary.textContent=reviews.length+" moves classified · White and Black breakdown below.";
    list.appendChild(summary);
    reviews.forEach(item=>{
      const card=document.createElement("article");card.className="review-item "+item.kind;
      const meta=document.createElement("div");meta.className="review-meta";
      const player=item.color==="w"?"WHITE":"BLACK";
      meta.textContent="MOVE "+Math.ceil(item.ply/2)+"."+ (item.color==="w"?"":"..")+" "+player+" · "+item.san;
      const cardHead=document.createElement("div");cardHead.className="review-card-head";
      cardHead.appendChild(meta);
      const reviewLogos={book:"Assets/book.png",blunder:"Assets/blunder.png",mistake:"Assets/miss.png",miss:"Assets/mistake.png",inaccuracy:"Assets/mistake.png",good:"Assets/good.png",excellent:"Assets/good.png",best:"Assets/good.png",great:"Assets/Great.png",brilliant:"Assets/Brilliant.png",checkmate:"Assets/win.png"};
      const logoPath=reviewLogos[item.kind];
      if(logoPath){const logo=document.createElement("img");logo.className="review-card-logo";logo.src=logoPath;logo.alt=(item.label||item.kind)+" logo";logo.loading="lazy";logo.draggable=false;cardHead.appendChild(logo);}
      const label=document.createElement("span");label.className="review-label";label.textContent=item.label||item.kind.toUpperCase();
      const quote=document.createElement("p");quote.textContent=item.comment;
      const detail=document.createElement("small");detail.className="review-detail";
      detail.textContent="Expected points lost: "+(Number(item.ep_loss||0)*100).toFixed(1)+"% · Rating model: "+item.rating_used+" · Eval change: "+(item.loss_cp/100).toFixed(2)+" pawns"+(item.bestmove&&item.bestmove!==moves[item.ply-1]?.uci?" · Engine preferred "+item.bestmove:"");
      card.append(cardHead,label,quote,detail);
      const shareButton=document.createElement("button");shareButton.type="button";shareButton.className="share-move-btn";shareButton.textContent="↗ SHARE MOVE";
      shareButton.addEventListener("click",event=>{event.stopPropagation();shareReviewMove(item,shareButton);});
      card.appendChild(shareButton);
      card.tabIndex=0;card.setAttribute("role","button");card.title="Show this move on the board";
      card.addEventListener("click",()=>{current=item.ply;selected=null;legalTargets=[];renderPosition();$("moveHint").textContent="Showing "+item.label+" move "+item.san+" on the board.";});
      list.appendChild(card);
    });
    renderPosition();
  }
  function analyse(){
    if(!moves.length||analysisRunning)return;
    let worker;
    try{worker=startEngine();}catch(err){$("engineStatus").textContent="Could not start engine."; $("engineDetail").textContent="Worker creation failed: "+(err.message||String(err))+". Check browser site permissions or extensions. PGN loading and board navigation still work.";return;}
    analysisRunning=true;$("analyseBtn").disabled=true;$("analysisProgress").hidden=false;renderBranches();
    $("engineStatus").textContent="Stockfish is warming up. Please do not feed it your GPU.";
    $("verdict").textContent="CALCULATING...";$("verdict").className="verdict neutral";
    const depth=Number($("depthSelect").value), results=Array(positions.length).fill(null), bestMoves=Array(positions.length).fill(null), mateResults=Array(positions.length).fill(false);let ply=0, ready=false, bestSeenDepth=-1;
    $("progressFill").style.width="0%";analysedEvals=[];renderPosition();
    const timeout=setTimeout(()=>{if(analysisRunning){analysisRunning=false;stopEngine(worker);$("analyseBtn").disabled=false;renderBranches();$("engineStatus").textContent="Engine timed out or failed to load.";$("engineDetail").textContent="Check your internet connection and reload the page. The engine downloads on first use."; }},240000);
    worker.onmessage=e=>{
      const line=String(e.data||"").trim();
      if(line==="uciok"&&!ready){clearTimeout(uciHandshake);worker.postMessage("setoption name Threads value 1");worker.postMessage("setoption name Hash value 32");worker.postMessage("setoption name MultiPV value 1");worker.postMessage("setoption name UCI_AnalyseMode value true");worker.postMessage("ucinewgame");worker.postMessage("isready");return;}
      if(line==="readyok"&&!ready){ready=true;runNext();return;}
      if(line.startsWith("info ")&&line.includes(" score ")&&!/\b(lowerbound|upperbound)\b/.test(line)){
        const depthMatch=line.match(/\bdepth (\d+)/), scoreMatch=line.match(/score (cp|mate) (-?\d+)/);
        const infoDepth=depthMatch?Number(depthMatch[1]):-1;
        if(scoreMatch&&infoDepth>=bestSeenDepth){
          bestSeenDepth=infoDepth;
          const isMate=scoreMatch[1]==="mate", value=Number(scoreMatch[2]);
          // UCI mate 0 means the side to move is already checkmated (a loss).
          const sideScore=isMate?(value===0?-30000:(value>0?1:-1)*(30000-Math.min(299,Math.abs(value))*100)):value;
          results[ply]=(ply%2===0)?sideScore:-sideScore;
          mateResults[ply]=isMate;
        }
      }
      if(line.startsWith("bestmove ")){
        const bestMatch=line.match(/^bestmove\s+(\S+)/);if(bestMatch)bestMoves[ply]=bestMatch[1];
        ply++;bestSeenDepth=-1;$("progressFill").style.width=(ply/positions.length*100)+"%";
        if(ply>=positions.length){clearTimeout(timeout);finish();return;}
        runNext();
      }
    };
    worker.onerror=(e)=>{clearTimeout(timeout);analysisRunning=false;stopEngine(worker);$("analyseBtn").disabled=false;renderBranches();$("engineStatus").textContent="Stockfish could not start."; $("verdict").textContent="ENGINE ERROR"; $("verdict").className="verdict bad"; $("engineDetail").textContent="Could not load the local engine at Assets/stockfish/stockfish-19-lite-single.js or its matching WASM file. "+(e.message||"The browser reported a worker loading error.")+(e.filename?" ("+e.filename+":"+e.lineno+")":"")+". Check that both files are published by GitHub Pages.";};
    const uciHandshake=setTimeout(()=>{if(analysisRunning&&!ready){analysisRunning=false;stopEngine(worker);$("analyseBtn").disabled=false;renderBranches();$("engineStatus").textContent="Stockfish did not answer UCI."; $("engineDetail").textContent="Stockfish is still starting. On slower mobile connections, its WebAssembly download may take longer. Wait up to 90 seconds, then check that the JavaScript and matching WASM files are reachable."; }},90000);
    worker.postMessage("uci");
    function runNext(){
      const fen=positions[ply];
      worker.postMessage("setoption name Clear Hash");
      worker.postMessage("position fen "+fen);
      worker.postMessage("go depth "+depth);
      $("engineStatus").textContent="Analysing position "+(ply+1)+" of "+positions.length+"…";
    }
    async function finish(){
      const swings=results.filter((v,i)=>i>0&&v!==null&&results[i-1]!==null&&Math.abs(v-results[i-1])>180).length;
      const valid=results.filter(v=>v!==null);
      const avg=valid.reduce((a,b)=>a+Math.abs(b),0)/Math.max(1,valid.length);
      $("engineStatus").textContent="Analysis complete · depth "+depth;
      $("verdict").textContent=swings===0?"SURVIVED THE COURT":swings<3?"A FEW QUESTIONABLE CHOICES":"THE BLUNDER CINEMA";
      $("verdict").className="verdict "+(swings===0?"good":swings<3?"neutral":"bad");
      $("engineDetail").textContent="Stockfish checked "+positions.length+" positions at depth "+depth+". "+swings+" large evaluation swings detected. Average absolute evaluation: "+(avg/100).toFixed(2)+" pawns. Python is preparing the court commentary.";
      try{
        const reviews=await runPythonReview(moves,results,bestMoves,mateResults,{
          white:Number($("whiteRating").value)||1200,
          black:Number($("blackRating").value)||1200
        });
        renderReviews(reviews);
        $("engineDetail").textContent="Stockfish checked "+positions.length+" positions. Python classified all "+reviews.length+" moves.";
      }catch(error){
        $("engineDetail").textContent="Stockfish finished, but Python commentary could not load: "+error.message+". Check your internet connection and reload.";
        renderReviews([]);
      }
      analysedEvals=results.slice();bestMoveSuggestions=bestMoves.slice();
      const completedLine=activeLine();completedLine.evals=results.slice();completedLine.bestMoves=bestMoves.slice();completedLine.reviews=moveReviews.slice();
      $("progressFill").style.width="100%";renderPosition();
      analysisRunning=false;$("analyseBtn").disabled=false;renderBranches();
      worker.postMessage("quit");stopEngine(worker);
    }
  }
  $("analyseBtn").addEventListener("click",analyse);
})();
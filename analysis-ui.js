(() => {
  const $ = id => document.getElementById(id);
  const logoFor = {
    book:"Assets/book.png", brilliant:"Assets/Brilliant.png", great:"Assets/Great.png",
    best:"Assets/good.png", excellent:"Assets/good.png", good:"Assets/good.png",
    inaccuracy:"Assets/mistake.png", mistake:"Assets/mistake.png",
    miss:"Assets/miss.png", blunder:"Assets/blunder.png"
  };
  function decorateMoveList(){
    const reviewCards=[...document.querySelectorAll("#reviewList .review-item")];
    const classifications=new Map();
    reviewCards.forEach(card=>{
      const meta=card.querySelector(".review-meta")?.textContent||"";
      const label=card.querySelector(".review-label")?.textContent||"";
      const match=meta.match(/MOVE\s+(\d+)\.(\.\.)?\s+(WHITE|BLACK)/i);
      if(!match)return;
      const moveNo=Number(match[1]), black=!!match[2]||match[3].toUpperCase()==="BLACK";
      const ply=(moveNo-1)*2+(black?2:1);
      classifications.set(ply,{kind:[...card.classList].find(x=>logoFor[x])||"good",label});
    });
    document.querySelectorAll("#moveList .move-btn[data-ply]").forEach(btn=>{
      const review=classifications.get(Number(btn.dataset.ply));
      if(!review)return;
      btn.classList.add("has-review");
      btn.title=review.label+" · Select to inspect this move";
      btn.setAttribute("aria-label",btn.textContent+" · "+review.label);
      if(btn.querySelector(".move-class-icon"))return;
      const img=document.createElement("img");
      img.className="move-class-icon";img.src=logoFor[review.kind];img.alt="";
      img.loading="lazy";img.draggable=false;
      btn.appendChild(img);
    });
  }
  const moveList=$("moveList"),reviewList=$("reviewList");
  if(moveList)new MutationObserver(decorateMoveList).observe(moveList,{childList:true,subtree:true});
  if(reviewList)new MutationObserver(decorateMoveList).observe(reviewList,{childList:true,subtree:true});
  decorateMoveList();

  $("copyFenBtn")?.addEventListener("click",async()=>{
    const fen=$("fenText")?.textContent||"";
    if(!fen)return;
    const button=$("copyFenBtn");
    try{
      await navigator.clipboard.writeText(fen);
      button.textContent="COPIED ✓";
      setTimeout(()=>button.textContent="COPY FEN",1400);
    }catch{
      button.textContent="COPY FAILED";
      setTimeout(()=>button.textContent="COPY FEN",1400);
    }
  });

  const tabs=[...document.querySelectorAll(".analysis-tabs a")];
  const targets=tabs.map(a=>document.querySelector(a.getAttribute("href"))).filter(Boolean);
  if("IntersectionObserver" in window){
    const observer=new IntersectionObserver(entries=>{
      const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
      if(!visible)return;
      tabs.forEach(a=>a.classList.toggle("active",a.hash==="#"+visible.target.id));
    },{rootMargin:"-15% 0px -65% 0px",threshold:[0,.2,.5]});
    targets.forEach(el=>observer.observe(el));
  }
})();
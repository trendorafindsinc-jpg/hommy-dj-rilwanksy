const search=document.querySelector("#music-search");
const category=document.querySelector("#music-category");
function filterMusic(){
 const q=(search?.value||"").trim().toLowerCase();
 const c=(category?.value||"all").toLowerCase();
 document.querySelectorAll("#music-grid .track").forEach(card=>{
  const text=card.textContent.toLowerCase();
  const matchesText=!q||text.includes(q);
  const matchesCategory=c==="all"||text.includes(c);
  card.style.display=matchesText&&matchesCategory?"":"none";
 });
}
search?.addEventListener("input",filterMusic);
category?.addEventListener("change",filterMusic);
const form=document.querySelector("#promotion-form");
form?.addEventListener("submit",async event=>{
 event.preventDefault();
 const data=Object.fromEntries(new FormData(form));
 const message=document.querySelector("#promotion-message");
 const submit=form.querySelector('button[type="submit"]');
 submit.disabled=true;submit.textContent="Sending request…";
 try{
  const response=await fetch("/api/promotions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||"Could not submit your request");
  message.textContent=result.message+" Reference: "+result.id;
  message.classList.remove("hidden");form.reset();
 }catch(error){message.textContent=error.message;message.classList.remove("hidden");}
 finally{submit.disabled=false;submit.textContent="Submit promotion request ↗";}
});

async function loadSponsoredMusic(){
 const grid=document.querySelector("#sponsored-grid");if(!grid)return;
 try{
  const response=await fetch("/api/promotions");if(!response.ok)return;
  const data=await response.json();
  if(!data.items?.length){grid.innerHTML='<div class="event-empty" style="grid-column:1/-1">No active artist campaigns right now. Check back soon.</div>';return;}
  grid.innerHTML=data.items.map(item=>'<article class="track"><div class="cover">'+(item.artwork_url?'<img src="'+String(item.artwork_url).replace(/&/g,"&amp;").replace(/"/g,"&quot;")+'" alt="" style="width:100%;height:100%;object-fit:cover">':'<span>RLS</span>')+'</div><div class="track-info"><small>RLS NATION ARTIST SPOTLIGHT</small><h3>'+String(item.song_title).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'</h3><p>'+String(item.artist_name).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'</p></div><a class="play" href="'+String(item.streaming_url).replace(/"/g,"%22")+'" target="_blank" rel="noopener" aria-label="Listen to '+String(item.song_title).replace(/"/g,"")+'">▶</a></article>').join("");
 }catch(error){console.error("Artist spotlight unavailable",error);}
}
loadSponsoredMusic();

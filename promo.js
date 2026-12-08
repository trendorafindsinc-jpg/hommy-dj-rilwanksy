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

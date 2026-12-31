/* TRIVIAS WRESTLING — LEGACY
   Slammy Awards documentados en Slammys.pdf, página 1.
   Las posiciones visibles son exactamente las registradas en la fuente.
*/
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const THEME_KEY = "tw-legacy-theme";
const state = { theme:"dark", section:null, year:2026, lastFocus:null };

const C = (name, entries) => ({name, entries});
const SLAMMYS = {
  2026:{categories:[
    C("SUPERSTAR OF THE YEAR",["Cody Rhodes","Christian","Bret Hart","Randy Orton"]),
    C("TAG TEAM OF THE YEAR",["Blackpool Combat Club — Daniel Bryan & Dean Ambrose","The Vision — Seth Rollins & Bron Breakker","The Hart Re-Foundation — Christian & Shawn Spears","The Legacy — Cody Rhodes & Randy Orton"]),
    C("MATCH OF THE YEAR",["Inaugural AAA Mega Ladder Match (NXT TakeOver XXII)","WarGames Match (Survivor Series: WarGames 2026)","Cody Rhodes vs Seth Rollins (Royal Rumble 2026)","Kyle O'Reilly vs Daniel Bryan (Clash in Italy 2026)"]),
    C("RIVALRY OF THE YEAR",["Seth Rollins vs Christian","Bret Hart vs Jacob Fatu","LA Knight vs Finn Bálor","Kyle O'Reilly vs Randy Orton"]),
    C("ROOKIE OF THE YEAR",["Bravo Americano","Charlie Dempsey","Buddy Murphy","Carmelo Hayes"]),
    C("OMG! MOMENT OF THE YEAR",["The return of Daniel Bryan at Royal Rumble","LA Knight winning the Intercontinental Championship at Randy Orton's IC Open Challenge on SmackDown","The re-death of Chris Benoit","Swerve Strickland winning the back-to-back Royal Rumble match"]),
    C("FACTION OF THE YEAR",["The Hart Re-Foundation"]),
    C("NXT SUPERSTAR OF THE YEAR",["Karrion Kross — 19 wins","Bo Dallas — 11 wins","Charlie Dempsey — 10 wins","Axiom — 10 wins","Jimmy Uso — 9 wins","Chris Benoit — 9 wins","Jon Moxley — 9 wins","Bravo Americano — 9 wins"]),
    C("SUPERSTAR WITH THE MOST MATCHES",["Jacob Fatu — 60","Seth Rollins — 57","Cody Rhodes — 57","Randy Orton — 56","Christian — 53","Bret Hart — 53","Kyle O'Reilly — 53"])
  ]},
  2025:{categories:[
    C("SUPERSTAR OF THE YEAR",["Cody Rhodes","Randy Orton","Bret Hart","Pete Dunne"]),
    C("TAG TEAM OF THE YEAR",["The Vision — Seth Rollins & Bron Breakker","Blackpool Combat Club — Dean Ambrose & Cody Rhodes","Edge & Christian","The Undisputed Era — Bret Hart & Kyle O'Reilly"]),
    C("MATCH OF THE YEAR",["Sin City Deathmatch: Cody Rhodes vs Jeff Jarrett (WrestleMania III Sunday)","Steel Cage Match: Randy Orton vs Christian (Royal Rumble)","Cody Rhodes vs Bret Hart (Clash in Paris)","Tables, Ladders & Chairs Match: Jeff Jarrett vs Bret Hart (TLC)"]),
    C("RIVALRY OF THE YEAR",["The Hart Re-Foundation vs The Vision","Christian vs Randy Orton","Cody Rhodes vs Jeff Jarrett","Trick Williams vs Jacob Fatu"]),
    C("ROOKIE OF THE YEAR",["Trick Williams","Seth Rollins","Rey Fenix","Shinsuke Nakamura"]),
    C("OMG! MOMENT OF THE YEAR",["Swerve Strickland winning the Royal Rumble match","Shawn Michaels returns to face The Hart Re-Foundation at WarGames","Chris Benoit reveals himself as The Riddler after murdering Tommaso Ciampa","Trick Williams finally defeats Jacob Fatu for the Speed Championship in their fifth consecutive title match"]),
    C("FACTION OF THE YEAR",["The Hart Re-Foundation"]),
    C("NXT SUPERSTAR OF THE YEAR",["Bron Breakker — 17 wins","Trick Williams — 16 wins","Seth Rollins — 14 wins","Timothy Thatcher — 12 wins"]),
    C("SUPERSTAR WITH THE MOST MATCHES",["Trick Williams — 73","Jacob Fatu — 66","Cody Rhodes — 61","Christian — 59"])
  ]},
  2024:{categories:[
    C("SUPERSTAR OF THE YEAR",["Cody Rhodes","Bret Hart","Jeff Jarrett","Daniel Bryan"]),
    C("TAG TEAM OF THE YEAR",["Blackpool Combat Club — Daniel Bryan & Dean Ambrose","The Nexus — Tommaso Ciampa & Bron Breakker","The Undisputed Era — Jey Uso & AJ Styles","The Banger Bros — Sheamus & Drew McIntyre"]),
    C("MATCH OF THE YEAR",["Tables, Ladders & Chairs Match: Jeff Jarrett (c) vs Daniel Bryan (TLC)","Cody Rhodes (c) vs Bret Hart (Backlash)","Jeff Jarrett (c) vs Cody Rhodes (Bash in Berlin)","Undisputed Era (c) vs Nexus (Backlash)"]),
    C("RIVALRY OF THE YEAR",["Bret Hart vs Bron Breakker vs Tommaso Ciampa","Jeff Jarrett vs Pete Dunne","Roman Reigns vs Jey Uso","MJF vs Adam Cole"]),
    C("ROOKIE OF THE YEAR",["Kyle O'Reilly","Tama Tonga","Edge","Tommaso Ciampa"]),
    C("OMG! MOMENT OF THE YEAR",["R-Truth winning the Royal Rumble match","Bron Breakker having four matches in NXT TakeOver VI","Bret Hart joining The Undisputed Era","Axiom revealed as Jey Uso"]),
    C("FACTION OF THE YEAR",["The Undisputed Era — Adam Cole, Bret Hart, Kyle O'Reilly & Roderick Strong"]),
    C("NXT SUPERSTAR OF THE YEAR",["Dean Ambrose — 18 wins"]),
    C("SUPERSTAR WITH THE MOST MATCHES",["Bron Breakker — 60","Daniel Bryan — 59","Bret Hart — 58","Tommaso Ciampa — 58","Adam Cole — 57"])
  ]},
  2023:{categories:[
    C("SUPERSTAR OF THE YEAR",["Daniel Bryan"]),
    C("TAG TEAM OF THE YEAR",["Blackpool Combat Club — Daniel Bryan & Dean Ambrose"]),
    C("MATCH OF THE YEAR",["WarGames Match: Blackpool Combat Club & The Bar vs The Bloodline (Survivor Series: WarGames)"]),
    C("RIVALRY OF THE YEAR",["Daniel Bryan vs Jeff Jarrett"]),
    C("ROOKIE OF THE YEAR",["Bret Hart"]),
    C("OMG! MOMENT OF THE YEAR",["Roman Reigns being added to the main event of WrestleMania I"]),
    C("FACTION OF THE YEAR",["Blackpool Combat Club — Daniel Bryan, Dean Ambrose, Cody Rhodes & Finn Bálor"]),
    C("NXT SUPERSTAR OF THE YEAR",["Bret Hart — 11 wins"]),
    C("SUPERSTAR WITH THE MOST MATCHES",["Daniel Bryan — 71"])
  ]}
};

const COLLECTIONS = {
  awards:{title:"GALARDONES",eyebrow:"SPECIAL RECOGNITION",description:"Distinciones y reconocimientos especiales."},
  "hall-of-fame":{title:"HALL OF FAME",eyebrow:"IMMORTALIZED",description:"Los nombres que hicieron historia."},
  tournaments:{title:"TORNEOS",eyebrow:"TOURNAMENT HISTORY",description:"Campeones y ganadores de cada competencia."},
  records:{title:"RÉCORDS",eyebrow:"ALL-TIME RECORDS",description:"Marcas, estadísticas y hazañas históricas."},
  moments:{title:"MOMENTOS",eyebrow:"UNFORGETTABLE",description:"Los acontecimientos que marcaron una época."}
};

function safeGet(key){try{return localStorage.getItem(key)}catch(_){return null}}
function safeSet(key,value){try{localStorage.setItem(key,value)}catch(_){}}

function setTheme(theme){
  state.theme=theme;
  document.documentElement.dataset.recapsTheme=theme;
  safeSet(THEME_KEY,theme);
  const label=theme==="dark"?"CLARO":"OSCURO";
  $$("[data-theme-label]").forEach(el=>el.textContent=label);
  $$("[data-theme-icon]").forEach(el=>el.textContent=theme==="dark"?"☼":"☾");
  const detail=$("[data-detail-theme]");
  if(detail) detail.textContent=theme==="dark"?"☼":"☾";
}

function toggleTheme(){
  setTheme(state.theme==="dark"?"light":"dark");
}

function openPanel(section){
  const overlay=$("[data-legacy-detail]");
  if(!overlay)return;

  state.lastFocus=document.activeElement;
  state.section=section;

  if(section==="slammys") renderSlammys();
  else renderCollection(section);

  overlay.inert=false;
  overlay.setAttribute("aria-hidden","false");
  overlay.classList.add("is-open");
  document.body.classList.add("legacy-panel-open");

  requestAnimationFrame(()=>$(".legacy-panel",overlay)?.focus());
}

function closePanel(){
  const overlay=$("[data-legacy-detail]");
  if(!overlay?.classList.contains("is-open"))return;

  overlay.classList.remove("is-open");
  overlay.setAttribute("aria-hidden","true");
  overlay.inert=true;
  document.body.classList.remove("legacy-panel-open");
  state.section=null;

  if(state.lastFocus?.focus)state.lastFocus.focus();
}

function renderCollection(key){
  const data=COLLECTIONS[key];

  $("[data-legacy-detail-eyebrow]").textContent=data?.eyebrow||"LEGACY ARCHIVE";
  $("[data-legacy-detail-title]").textContent=data?.title||"LEGACY";
  $("[data-legacy-detail-description]").textContent=data?.description||"";

  $("[data-legacy-detail-content]").innerHTML=
    '<div class="slammy-empty">Esta colección todavía no tiene registros documentales cargados. No vamos a inventar nombres ni resultados.</div>';
}

function renderSlammys(){
  $("[data-legacy-detail-eyebrow]").textContent="THE ANNUAL AWARDS";
  $("[data-legacy-detail-title]").textContent="SLAMMY AWARDS";
  $("[data-legacy-detail-description]").textContent="Cuatro ediciones. Nueve categorías. Los ganadores están a la vista; tocá una tarjeta para desplegar las posiciones registradas.";

  const years=Object.keys(SLAMMYS).map(Number).sort((a,b)=>b-a);
  const root=$("[data-legacy-detail-content]");

  root.innerHTML=`
    <div class="slammy-years" role="group" aria-label="Elegir edición">
      ${years.map(year=>`<button class="slammy-year ${year===state.year?"is-active":""}" type="button" data-slammy-year="${year}" aria-pressed="${year===state.year}">
        <strong>${year}</strong><span>SLAMMY AWARDS</span><small>${SLAMMYS[year].categories.length} CATEGORÍAS</small>
      </button>`).join("")}
    </div>
    <section class="slammy-edition" aria-label="Categorías de la edición">
      <header class="slammy-edition__head"><div><h3>EDICIÓN ${state.year}</h3><p>GANADORES Y POSICIONES DOCUMENTADAS</p></div></header>
      <div class="slammy-grid">${renderAwardCards(state.year)}</div>
      <p class="legacy-note">FUENTE: SLAMMYS.PDF · PÁGINA 1. SOLO SE MUESTRAN LAS POSICIONES QUE FIGURAN EN EL REGISTRO.</p>
    </section>`;

  root.querySelectorAll("[data-slammy-year]").forEach(button=>button.addEventListener("click",()=>{
    state.year=Number(button.dataset.slammyYear);
    renderSlammys();
  }));

  bindAwardCards(root);
}

function renderAwardCards(year){
  return SLAMMYS[year].categories.map((category,index)=>{
    const winner=category.entries[0];
    const losers=category.entries.slice(1);
    const hasLosers=losers.length>0;

    return `<article class="slammy-award" data-award-card="${index}">
      <button class="slammy-award__winner" type="button" aria-expanded="false" aria-controls="slammy-details-${year}-${index}" data-award-toggle="${index}">
        <span class="slammy-award__art">
          <span class="slammy-award__symbol">${String(index+1).padStart(2,"0")}</span>
          <span class="slammy-award__art-label">SLAMMY AWARDS · ${year}</span>
        </span>
        <span class="slammy-award__body">
          <span class="slammy-award__category">${escapeHTML(category.name)}</span>
          <strong class="slammy-award__winner-name">${escapeHTML(winner)}</strong>
          <span class="slammy-award__winner-note">GANADOR · ${year}</span>
          <span class="slammy-award__expand">${hasLosers?"VER DEMÁS POSICIONES":"SIN OTRAS POSICIONES REGISTRADAS"} <span class="slammy-award__chevron">⌄</span></span>
        </span>
      </button>
      <div class="slammy-award__details" id="slammy-details-${year}-${index}" aria-hidden="true">
        <div class="slammy-award__details-inner">
          <div class="slammy-nominees">
            <p class="slammy-nominees__title">${hasLosers?"OTRAS POSICIONES REGISTRADAS":"NO HAY OTRAS POSICIONES EN LA FUENTE"}</p>
            ${losers.map((name,i)=>`<div class="slammy-nominee"><span class="slammy-nominee__rank">${i+2}</span><div class="slammy-nominee__name">${escapeHTML(name)}<span class="slammy-nominee__note">PUESTO ${i+2}</span></div></div>`).join("")}
          </div>
        </div>
      </div>
    </article>`;
  }).join("");
}

function bindAwardCards(root){
  root.querySelectorAll("[data-award-toggle]").forEach(button=>button.addEventListener("click",()=>{
    const card=button.closest(".slammy-award");
    const details=card.querySelector(".slammy-award__details");
    const open=!card.classList.contains("is-expanded");

    card.classList.toggle("is-expanded",open);
    button.setAttribute("aria-expanded",String(open));
    details.setAttribute("aria-hidden",String(!open));
  }));
}

function escapeHTML(value){
  return String(value).replace(/[&<>"']/g,ch=>({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  }[ch]));
}

function init(){
  if(document.body.dataset.page!=="recaps")return;

  setTheme(safeGet(THEME_KEY)==="light"?"light":"dark");

  $$("[data-theme-toggle],[data-detail-theme]").forEach(button=>
    button.addEventListener("click",toggleTheme)
  );

  $$("[data-legacy-open]").forEach(button=>
    button.addEventListener("click",()=>openPanel(button.dataset.legacyOpen))
  );

  $("[data-legacy-back]")?.addEventListener("click",closePanel);

  $("[data-legacy-detail]")?.addEventListener("click",event=>{
    if(event.target===$("[data-legacy-detail]"))closePanel();
  });

  document.addEventListener("keydown",event=>{
    if(event.key==="Escape")closePanel();

    if(event.key==="Tab"&&$("[data-legacy-detail].is-open")){
      const panel=$(".legacy-panel");
      const focusable=$$("button:not([disabled]),[href],[tabindex]:not([tabindex='-1'])",panel)
        .filter(el=>el.offsetParent!==null);

      if(!focusable.length)return;

      if(event.shiftKey&&document.activeElement===focusable[0]){
        event.preventDefault();
        focusable[focusable.length-1].focus();
      }else if(!event.shiftKey&&document.activeElement===focusable[focusable.length-1]){
        event.preventDefault();
        focusable[0].focus();
      }
    }
  });

  console.info("[Trivias Wrestling] LEGACY listo.");
}

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",init,{once:true});
}else{
  init();
}
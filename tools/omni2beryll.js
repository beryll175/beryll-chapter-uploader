(async()=>{
"use strict";

/* OMNI → BERYLL EXPORTER V4.6 */

const API="https://api.readomni.com/translation/";
const DB="omni2beryll-v2";

const CONCURRENCY=4;
const RETRIES=3;
const SAVE_BATCH=10;

if(document.getElementById("o2b-panel")){
 alert("Exporter is already open.");
 return;
}

let db,threadId,firstId,novelTitle="Omni Export";
let records=[],selected=new Set();
let scanning=false,running=false,paused=false;
let filter="all",mode="all",batchSize=50;
let downloadMode="both";

const $=id=>document.getElementById(id);

/* PANEL */

const panel=document.createElement("div");
panel.id="o2b-panel";

panel.style.cssText=`
position:fixed;
z-index:2147483647;
top:6px;
left:6px;
right:6px;
bottom:6px;
overflow:auto;
background:#171717;
color:white;
padding:15px;
border:2px solid #ff9800;
border-radius:14px;
font:14px Arial,sans-serif;
box-shadow:0 5px 30px #0009;
`;

panel.innerHTML=`
<div style="font-size:21px;font-weight:bold;color:#ff9800">
Omni → Beryll Exporter
<span style="font-size:11px;color:#aaa">V4.6</span>
</div>

<div id="o2b-novel" style="
background:#292929;
padding:12px;
border-radius:9px;
margin:12px 0;
line-height:1.6">
Identifying novel...
</div>

<details open style="margin:12px 0">
<summary style="font-size:16px;font-weight:bold;padding:8px">
⚙️ Scraping settings
</summary>

<div style="padding:10px;background:#292929;border-radius:9px">

<label>Chapter status</label>

<select id="o2b-filter" style="width:100%;padding:11px;margin:7px 0">
<option value="all">All chapters</option>
<option value="finished">Finished only</option>
<option value="unfinished">Unfinished only</option>
</select>

<label>Chapter selection</label>

<select id="o2b-mode" style="width:100%;padding:11px;margin:7px 0">
<option value="all">Entire novel</option>
<option value="range">Specific chapter range</option>
<option value="individual">Select individual chapters</option>
</select>

<div id="o2b-range" style="display:none">

<label>Starting chapter position</label>

<input id="o2b-from" type="number" min="1" value="1"
style="width:100%;padding:10px;margin:5px 0">

<label>Ending chapter position</label>

<input id="o2b-to" type="number" min="1" value="100"
style="width:100%;padding:10px;margin:5px 0">

</div>

<div id="o2b-individual" style="display:none">

<div style="margin:10px 0">
<button id="o2b-selectall">Select all visible</button>
<button id="o2b-clear">Clear selection</button>
</div>

<div id="o2b-list" style="
max-height:220px;
overflow:auto;
background:#171717;
padding:8px;
border-radius:8px">
Scan the chapter list first.
</div>

</div>

<label>Batch size</label>

<select id="o2b-batch" style="width:100%;padding:11px;margin:7px 0">
<option value="25">25 chapters</option>
<option value="50" selected>50 chapters</option>
<option value="100">100 chapters</option>
<option value="200">200 chapters</option>
</select>

<button id="o2b-scan" style="
width:100%;
padding:13px;
margin-top:12px;
background:#7952b3;
color:white;
border:0;
border-radius:8px;
font-weight:bold">
🔎 SCAN CHAPTER LIST
</button>

</div>
</details>

<details style="margin:12px 0">
<summary style="font-size:16px;font-weight:bold;padding:8px">
📚 Download settings
</summary>

<div style="padding:10px;background:#292929;border-radius:9px">

<select id="o2b-download" style="width:100%;padding:12px">
<option value="finished">Finished EPUB only</option>
<option value="unfinished">Unfinished EPUB only</option>
<option value="both" selected>Both in separate EPUBs</option>
<option value="combined">All chapters in one EPUB</option>
</select>

<label style="display:block;margin-top:12px">Custom export filename</label>

<input id="o2b-export-name" type="text"
placeholder="Enter filename"
style="width:100%;padding:12px;margin-top:7px;box-sizing:border-box">

<div style="font-size:11px;color:#aaa;margin-top:5px">
The ZIP and EPUB filenames will use this name.
</div>

</div>
</details>

<div id="o2b-count" style="
padding:12px;
background:#292929;
border-radius:9px;
margin:12px 0;
line-height:1.6">
No chapters scanned yet.
</div>

<div id="o2b-status" style="
padding:13px;
background:#292929;
border-radius:9px;
white-space:pre-line;
line-height:1.5;
margin:12px 0">
Ready.
</div>

<div style="height:12px;background:#444;border-radius:20px;overflow:hidden">
<div id="o2b-bar" style="
height:100%;
width:0%;
background:#4caf50;
transition:width .2s"></div>
</div>

<button id="o2b-start" style="
width:100%;
padding:17px;
margin-top:14px;
background:#168b45;
color:white;
border:0;
border-radius:10px;
font-size:17px;
font-weight:bold">
▶ START / RESUME SCRAPING
</button>

<button id="o2b-stop" style="
width:100%;
padding:17px;
margin-top:9px;
background:#f0a02b;
color:#171717;
border:0;
border-radius:10px;
font-size:17px;
font-weight:bold">
⏸ PAUSE SCRAPING
</button>

<button id="o2b-build" style="
width:100%;
padding:17px;
margin-top:9px;
background:#1976d2;
color:white;
border:0;
border-radius:10px;
font-size:17px;
font-weight:bold">
📦 BUILD & DOWNLOAD EPUBS
</button>

<button id="o2b-docx" style="
width:100%;
padding:17px;
margin-top:9px;
background:#7b4caf;
color:white;
border:0;
border-radius:10px;
font-size:17px;
font-weight:bold">
📄 BUILD & DOWNLOAD DOCX
</button>

<button id="o2b-clear-session" style="
width:100%;
padding:14px;
margin-top:9px;
background:#a83232;
color:white;
border:0;
border-radius:10px;
font-size:15px;
font-weight:bold">
🗑 CLEAR THIS NOVEL'S SAVED SESSION
</button>

<button id="o2b-close" style="
width:100%;
padding:14px;
margin-top:9px;
background:#555;
color:white;
border:0;
border-radius:10px;
font-size:15px">
✕ CLOSE PANEL
</button>

<div style="font-size:12px;color:#bbb;margin-top:14px;line-height:1.6">
Keep this tab open during scraping. Your progress is saved in Chrome on this device. Android may suspend background tabs, so return periodically.
</div>
`;

document.body.appendChild(panel);

const status=t=>$("o2b-status").textContent=t;

/* TEXT FORMATTING */

function esc(s){
 return String(s).replace(/[&<>"']/g,c=>({
  "&":"&amp;",
  "<":"&lt;",
  ">":"&gt;",
  '"':"&quot;",
  "'":"&#39;"
 }[c]));
}

function formatMarkdown(s){

 let text=esc(s);
 const code=[];

 text=text.replace(/`([^`]+)`/g,(_,value)=>{
  const token="@@CODE"+code.length+"@@";
  code.push("<code>"+value+"</code>");
  return token;
 });

 text=text.replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>");

 text=text.replace(
  /(?<!\*)\*([^*\n]+?)\*(?!\*)/g,
  "<em>$1</em>"
 );

 text=text.replace(
  /(?<!_)_([^_\n]+?)_(?!_)/g,
  "<em>$1</em>"
 );

 text=text.replace(/~~(.+?)~~/g,"<del>$1</del>");

 text=text.replace(
  /@@CODE(\d+)@@/g,
  (_,i)=>code[Number(i)]
 );

 return text.replace(/\n/g,"<br/>");
}

function filename(s){
 return String(s)
  .replace(/[\\/:*?"<>|]/g,"")
  .replace(/\s+/g," ")
  .trim()
  .slice(0,100)||"Omni Export";
}

/* DATABASE */

function openDB(){

 return new Promise((resolve,reject)=>{

  const q=indexedDB.open(DB,1);

  q.onupgradeneeded=()=>{
   if(!q.result.objectStoreNames.contains("records")){
    q.result.createObjectStore("records",{keyPath:"id"});
   }
  };

  q.onsuccess=()=>{
   db=q.result;
   resolve();
  };

  q.onerror=()=>reject(q.error);

 });
}

function saveMany(list){

 return new Promise((resolve,reject)=>{

  const tx=db.transaction("records","readwrite");
  const store=tx.objectStore("records");

  list.forEach(r=>store.put(r));

  tx.oncomplete=resolve;
  tx.onerror=()=>reject(tx.error);

  tx.onabort=()=>{
   reject(tx.error||Error("Database batch save failed."));
  };

 });
}

function save(r){
 return saveMany([r]);
}

function getAll(){

 return new Promise((resolve,reject)=>{

  const q=db.transaction("records")
   .objectStore("records")
   .getAll();

  q.onsuccess=()=>resolve(q.result);
  q.onerror=()=>reject(q.error);

 });
}

async function getRecords(){

 return (await getAll())
  .filter(r=>r.threadId===threadId)
  .sort((a,b)=>a.recordNumber-b.recordNumber);

}

/* IDENTIFY NOVEL */

async function initialise(){

 const match=location.pathname.match(
  /\/translation\/([a-f0-9-]+)/i
 );

 if(!match){
  throw Error("Open an individual OmniTranslate chapter page first.");
 }

 firstId=match[1];

 const response=await fetch(API+firstId,{
  credentials:"include"
 });

 if(!response.ok){
  throw Error("Could not access chapter.");
 }

 const data=await response.json();

 threadId=data.threadId;

 if(!threadId){
  throw Error("Could not identify novel.");
 }

 novelTitle=(
  document.querySelector('meta[property="og:title"]')?.content||
  document.title||
  "Omni Export"
 ).replace(/\s*[-|]\s*(OmniTranslate|ReadOmni).*$/i,"").trim();

 $("o2b-export-name").value=filename(novelTitle);

 $("o2b-novel").innerHTML=
  "<b>Novel:</b> "+esc(novelTitle)+
  "<br><b>Thread:</b> "+threadId+
  "<br><b>Starting record:</b> "+firstId;

 await refreshCount();
}

async function refreshCount(){

 records=await getRecords();

 const scraped=records.filter(r=>r.text).length;

 $("o2b-count").innerHTML=
  "<b>Records scanned:</b> "+records.length+
  "<br><b>Chapters with saved text:</b> "+scraped+
  "<br><b>Finished:</b> "+
  records.filter(r=>r.status==="finished").length+
  "<br><b>Unfinished:</b> "+
  records.filter(r=>r.status!=="finished").length;
}

/* SETTINGS */

$("o2b-mode").onchange=()=>{

 mode=$("o2b-mode").value;

 $("o2b-range").style.display=
  mode==="range"?"block":"none";

 $("o2b-individual").style.display=
  mode==="individual"?"block":"none";
};

$("o2b-filter").onchange=()=>{

 filter=$("o2b-filter").value;

 renderList();
};

$("o2b-batch").onchange=()=>{
 batchSize=Number($("o2b-batch").value);
};

$("o2b-download").onchange=()=>{
 downloadMode=$("o2b-download").value;
};

/* SCAN CHAPTER LIST */

$("o2b-scan").onclick=async()=>{

 if(scanning||running)return;

 scanning=true;
 $("o2b-scan").disabled=true;

 try{

  status("Fetching complete chapter list...");

  const response=await fetch(
   "https://api.readomni.com/thread/"+threadId+"/translation",
   {credentials:"include"}
  );

  if(!response.ok){
   throw Error("Bulk API error "+response.status);
  }

  const list=await response.json();

  if(!Array.isArray(list)){
   throw Error("Unexpected chapter list response.");
  }

  const sorted=list
   .filter(r=>r&&r.id)
   .sort((a,b)=>Number(a.position)-Number(b.position));

  if(!sorted.length){
   throw Error("No chapter records found.");
  }

  status("Organising "+sorted.length+" chapter records...");

  const existing=await getRecords();
  const byId=new Map(existing.map(r=>[r.id,r]));

  const batch=[];

  for(let i=0;i<sorted.length;i++){

   const item=sorted[i];
   const old=byId.get(item.id)||{};

   batch.push({
    ...old,
    id:item.id,
    threadId,
    recordNumber:i+1,
    title:item.title||old.title||"",
    status:item.status||old.status||"unknown",
    text:old.text||"",
    nextId:sorted[i+1]?.id||null
   });

   if(batch.length>=100){

    await saveMany(batch.splice(0));

    status(
     "Saving chapter list...\n"+
     "Processed "+(i+1)+" of "+sorted.length
    );
   }
  }

  if(batch.length){
   await saveMany(batch);
  }

  await refreshCount();
  renderList();

  status(
   "Fast scan complete!\n"+
   sorted.length+" chapter records discovered."
  );

 }catch(e){

  status("Scan failed: "+e.message);

 }finally{

  scanning=false;
  $("o2b-scan").disabled=false;

 }
};

/* CHAPTER CHECKBOXES */

function matchesFilter(r){

 if(filter==="finished"){
  return r.status==="finished";
 }

 if(filter==="unfinished"){
  return r.status!=="finished";
 }

 return true;
}

function renderList(){

 if(mode!=="individual")return;

 const list=$("o2b-list");

 const visible=records.filter(matchesFilter);

 list.innerHTML=visible.map(r=>`
  <label style="
  display:flex;
  gap:9px;
  align-items:flex-start;
  padding:9px;
  border-bottom:1px solid #444">

   <input type="checkbox"
   data-id="${esc(r.id)}"
   ${selected.has(r.id)?"checked":""}
   style="width:19px;height:19px;flex-shrink:0">

   <span>
    <b>${r.recordNumber}. ${esc(r.title||"Untitled")}</b>
    <br>
    <small style="color:#aaa">${esc(r.status)}</small>
   </span>

  </label>
 `).join("")||"No chapters match this filter.";

 list.querySelectorAll("input").forEach(box=>{

  box.onchange=()=>{

   if(box.checked){
    selected.add(box.dataset.id);
   }else{
    selected.delete(box.dataset.id);
   }

  };

 });
}

$("o2b-selectall").onclick=()=>{

 records.filter(matchesFilter)
  .forEach(r=>selected.add(r.id));

 renderList();
};

$("o2b-clear").onclick=()=>{

 selected.clear();

 renderList();
};

/* CHAPTER SELECTION */

function getSelection(){

 let list=records.filter(matchesFilter);

 if(mode==="range"){

  const from=Number($("o2b-from").value);
  const to=Number($("o2b-to").value);

  if(
   !Number.isInteger(from)||
   !Number.isInteger(to)||
   from<1||
   to<from
  ){
   throw Error("Enter a valid chapter range.");
  }

  list=list.filter(r=>
   r.recordNumber>=from&&
   r.recordNumber<=to
  );
 }

 if(mode==="individual"){
  list=list.filter(r=>selected.has(r.id));
 }

 return list;
}

/* SCRAPING ENGINE V4.3 */

function sleep(ms){
 return new Promise(resolve=>setTimeout(resolve,ms));
}

/* FETCH WITH RETRIES
   Translation is preferred.
   If no translation exists, use original draft text.
*/

async function fetchChapter(record){

 let lastError;

 for(let attempt=1;attempt<=RETRIES;attempt++){

  try{

   const response=await fetch(API+record.id,{
    credentials:"include"
   });

   if(!response.ok){
    throw Error("API returned HTTP "+response.status);
   }

   const data=await response.json();

   if(data.threadId!==threadId){
    throw Error("Different novel detected.");
   }

   const chunks=data.state?.chunks||{};

   const translated=Object.keys(chunks)
    .sort((a,b)=>Number(a)-Number(b))
    .map(k=>chunks[k]?.translation||"")
    .filter(Boolean)
    .join("\n\n");

   /* FALLBACK TO ORIGINAL DRAFT TEXT */

   const draftText=
    typeof data.input?.text==="string"
     ?data.input.text.trim()
     :"";

   const chapterText=
    translated.trim()
     ?translated
     :draftText;

   if(!chapterText){
    throw Error("No translated or draft text found.");
   }

   const chapterTitle=
    data.title||
    data.input?.title||
    data.metadata?.sourceTitle||
    record.title||
    "";

   return {
    ...record,
    text:chapterText,
    status:data.status||record.status,
    title:chapterTitle
   };

  }catch(e){

   lastError=e;

   if(attempt<RETRIES){
    await sleep(500*attempt);
   }

  }

 }

 throw lastError||Error("Chapter failed after retries.");
}

/* GROUPED DATABASE SAVING */

let pendingSaves=[];
let saveChain=Promise.resolve();

function flushSaves(){

 if(!pendingSaves.length){
  return saveChain;
 }

 const batch=pendingSaves.splice(0);

 saveChain=saveChain.then(
  ()=>saveMany(batch),
  ()=>saveMany(batch)
 );

 return saveChain;
}

async function queueSave(record){

 pendingSaves.push(record);

 if(pendingSaves.length>=SAVE_BATCH){
  await flushSaves();
 }

}

/* SCRAPE CHAPTER TEXT */

$("o2b-start").onclick=async()=>{

 if(running||scanning)return;

 try{

  const chosen=getSelection();

  if(!chosen.length){
   throw Error("No chapters selected.");
  }

  running=true;
  paused=false;

  $("o2b-start").disabled=true;

  const total=chosen.length;
  const todo=chosen.filter(r=>!r.text);

  const alreadySaved=total-todo.length;

  let completed=0;
  let succeeded=0;
  let failed=0;
  const failures=[];

  pendingSaves=[];
  saveChain=Promise.resolve();

  $("o2b-bar").style.width=
   (alreadySaved/total*100)+"%";

  status(
   "Starting optimized scraping...\n"+
   "Selected chapters: "+total+
   "\nAlready saved: "+alreadySaved+
   "\nRemaining: "+todo.length+
   "\nConcurrent requests: "+CONCURRENCY+
   "\nRetries per chapter: "+RETRIES
  );

  async function processGroup(group){

   let nextIndex=0;

   async function worker(){

    while(!paused){

     const index=nextIndex++;

     if(index>=group.length)return;

     const original=group[index];

     try{

      const saved=await fetchChapter(original);

      await queueSave(saved);

      Object.assign(original,saved);

      succeeded++;

     }catch(e){

      failed++;

      failures.push({
       chapter:original.recordNumber,
       title:original.title||"Untitled",
       error:e.message
      });

      console.warn(
       "Beryll exporter: chapter failed",
       original.recordNumber,
       e
      );

     }

     completed++;

     const percent=Math.round(
      (alreadySaved+completed)/total*100
     );

     $("o2b-bar").style.width=percent+"%";

     status(
      "Scraping chapters...\n"+
      "Completed this session: "+completed+
      "\nSuccessful: "+succeeded+
      "\nFailed: "+failed+
      "\nAlready saved: "+alreadySaved+
      "\nRemaining: "+(todo.length-completed)+
      "\nCurrent chapter: "+original.recordNumber+
      "\n"+(original.title||"Untitled")+
      "\nConcurrent requests: "+CONCURRENCY
     );

    }

   }

   const workers=Array.from(
    {length:Math.min(CONCURRENCY,group.length)},
    ()=>worker()
   );

   await Promise.all(workers);

  }

  for(let i=0;i<todo.length;i+=batchSize){

   if(paused)break;

   const group=todo.slice(i,i+batchSize);

   await processGroup(group);

   if(paused)break;

   await flushSaves();

   await refreshCount();

   status(
    "Batch checkpoint saved.\n"+
    "Successful: "+succeeded+
    "\nFailed: "+failed+
    "\nCompleted: "+completed+
    "\nPreparing next batch..."
   );

  }

  await flushSaves();

  await refreshCount();

  if(paused){

   status(
    "PAUSED SAFELY.\n"+
    "Completed this session: "+completed+
    "\nSuccessful: "+succeeded+
    "\nFailed: "+failed+
    "\nSaved chapters are retained.\n"+
    "Press START / RESUME to continue."
   );

  }else{

   status(
    "SCRAPING FINISHED!\n"+
    "Selected chapters: "+total+
    "\nAlready saved: "+alreadySaved+
    "\nNewly scraped: "+succeeded+
    "\nFailed: "+failed+
    "\nTotal saved: "+records.filter(r=>r.text).length+
    (
     failures.length
      ?"\n\nFailed chapters:\n"+
       failures.map(f=>
        "Chapter "+f.chapter+": "+f.error
       ).join("\n")
      :""
    )+
    (
     failed
      ?"\n\nPress START / RESUME to retry missing chapters."
      :""
    )
   );

  }

  if(failures.length){
   console.table(failures);
  }

 }catch(e){

  status("Scraping stopped: "+e.message);

 }finally{

  running=false;
  $("o2b-start").disabled=false;

 }

};

$("o2b-stop").onclick=()=>{

 if(!running){
  status("No scraping is running.");
  return;
 }

 paused=true;

 status(
  "Pause requested.\n"+
  "Current requests will finish and save before scraping stops."
 );

};

/* EPUB STYLES */

const epubCSS=`
html{
 font-family:serif;
 -webkit-text-size-adjust:100%;
 text-size-adjust:100%;
}

body{
 margin:5%;
 line-height:1.65;
 font-family:serif;
 font-size:1em;
 text-align:justify;
}

h1{
 font-family:sans-serif;
 font-size:1.45em;
 line-height:1.3;
 text-align:center;
 margin:0 0 2em;
 padding:0 0 .8em;
 border-bottom:1px solid #999;
 page-break-before:always;
 break-before:page;
}

h2,h3,h4,h5,h6{
 font-family:sans-serif;
 line-height:1.4;
 margin:1.5em 0 .7em;
 text-align:left;
}

p{
 margin:0 0 1em;
 text-indent:1.2em;
 orphans:2;
 widows:2;
}

p:first-of-type{
 text-indent:0;
}

strong,b{
 font-weight:bold;
}

em,i{
 font-style:italic;
}

del,s{
 text-decoration:line-through;
}

code{
 font-family:monospace;
 font-size:.9em;
}

blockquote{
 margin:1em 1.2em;
 padding-left:1em;
 border-left:.2em solid #999;
}

hr{
 border:0;
 border-top:1px solid #999;
 margin:2em auto;
 width:40%;
}

a{
 color:inherit;
 text-decoration:underline;
}
`;

/* EPUB MARKDOWN BLOCKS */

function formatBlock(p){

 const trimmed=p.trim();

 if(!trimmed)return "";

 if(/^#{1,6}\s/.test(trimmed)){

  const level=Math.min(
   6,
   (trimmed.match(/^#+/)||["#"])[0].length
  );

  const content=trimmed.replace(/^#{1,6}\s*/,"");

  return "<h"+level+">"+
   formatMarkdown(content)+
   "</h"+level+">";
 }

 if(/^>\s?/.test(trimmed)){

  return "<blockquote><p>"+
   formatMarkdown(trimmed.replace(/^>\s?/gm,""))+
   "</p></blockquote>";
 }

 if(/^---+$/.test(trimmed)){
  return "<hr/>";
 }

 return "<p>"+formatMarkdown(trimmed)+"</p>";
}

/* SPLIT CHAPTER MERGING
   Joins consecutive parts such as (1/2), (2/2) or (1/3), (2/3), (3/3).
   Also removes Omni's record-number prefix from exported chapter titles.
*/
function stripOmniRecordPrefix(title){
 let value=String(title||"").trim();

 // Omni may prepend its own record number. Remove repeated prefixes,
 // but do not remove a bare chapter number such as "1. The Beginning".
 for(let i=0;i<3;i++){
  const next=value.replace(/^\s*\d+\s*[.)、\-–—:：]\s*/,"").trim();
  if(next===value)break;
  value=next;
 }
 return value;
}

function getChapterNumber(title){
 const value=stripOmniRecordPrefix(title);

 // Recognise common English and Chinese chapter prefixes, including
 // prefixes wrapped in brackets.
 const patterns=[
  /^[\s\[【（(「『]*chapter\s*[\[【（(]?\s*(\d+)\s*[\]】）)]?/i,
  /^[\s\[【（(「『]*ch\.?\s*[\[【（(]?\s*(\d+)\s*[\]】）)]?/i,
  /^[\s\[【（(「『]*第\s*(\d+)\s*章/
 ];

 for(const pattern of patterns){
  const match=value.match(pattern);
  if(match)return Number(match[1]);
 }
 return null;
}

function cleanChapterTitle(title,recordNumber){
 let value=stripOmniRecordPrefix(title);

 // Remove common part counters without disturbing meaningful bracketed
 // text elsewhere in the title.
 value=value
  .replace(/\s*[\[(（【]\s*(?:part\s*)?\d+\s*\/\s*\d+\s*[\])）】]\s*$/i,"")
  .replace(/\s*[\[(（【]\s*part\s*\d+\s*[\])）】]\s*$/i,"")
  .replace(/\s*(?:[-–—,:：]\s*)?(?:part|pt\.?)\s*\d+\s*$/i,"")
  .trim();

 // Remove a bracket that wraps only the chapter prefix:
 // "[Chapter 12] [The Return]" -> "Chapter 12 [The Return]".
 value=value.replace(/^[\[【（(]\s*(chapter\s*\d+|ch\.?\s*\d+|第\s*\d+\s*章)\s*[\]】）)]/i,"$1").trim();

 // Collapse accidental repeated chapter prefixes while keeping the title.
 value=value.replace(/^(chapter\s*\d+)\s*[-:：]\s*(?:chapter\s*\d+)\b/i,"$1");

 if(!value)return "Chapter "+(getChapterNumber(title)||recordNumber);
 return value;
}

function mergeSplitChapters(list){
 const groups=new Map();
 const order=[];

 for(const record of list){
  const chapterNumber=getChapterNumber(record.title);

  // Records without a recognised chapter prefix remain separate.
  const key=chapterNumber===null
   ? "record:"+record.id
   : "chapter:"+chapterNumber;

  if(!groups.has(key)){
   groups.set(key,[]);
   order.push(key);
  }
  groups.get(key).push(record);
 }

 return order.map(key=>{
  const group=groups.get(key);
  const first=group[0];
  const chapterNumber=getChapterNumber(first.title);

  if(group.length===1){
   return {
    ...first,
    title:cleanChapterTitle(first.title,first.recordNumber)
   };
  }

  return {
   ...first,
   title:cleanChapterTitle(first.title,chapterNumber||first.recordNumber),
   text:group.map(record=>record.text||"").filter(Boolean).join("\n\n"),
   status:group.every(record=>record.status==="finished")?"finished":first.status,
   recordNumber:first.recordNumber
  };
 });
}

/* EPUB GENERATOR */

async function makeEPUB(list,title){
 list=mergeSplitChapters(list);

 const zip=new JSZip();

 zip.file("mimetype","application/epub+zip",{
  compression:"STORE"
 });

 zip.file("META-INF/container.xml",
  '<?xml version="1.0" encoding="UTF-8"?>'+
  '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">'+
  '<rootfiles>'+
  '<rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>'+
  '</rootfiles>'+
  '</container>'
 );

 zip.file("OEBPS/styles.css",epubCSS);

 let manifest="";
 let spine="";
 let nav="";

 const modified=new Date().toISOString()
  .replace(/\.\d{3}Z$/,"Z");

 list.forEach((r,i)=>{

  const fn="chapter-"+String(i+1).padStart(5,"0")+".xhtml";

  const chapterTitle=r.title||"Chapter "+r.recordNumber;

  const body=(r.text||"[No translated text available.]")
   .split(/\n\s*\n/)
   .map(formatBlock)
   .join("");

  zip.file("OEBPS/"+fn,

   '<?xml version="1.0" encoding="UTF-8"?>'+

   '<html xmlns="http://www.w3.org/1999/xhtml" '+
   'xmlns:epub="http://www.idpf.org/2007/ops" '+
   'lang="en" xml:lang="en">'+

   '<head>'+
   '<title>'+esc(chapterTitle)+'</title>'+
   '<link rel="stylesheet" type="text/css" href="styles.css"/>'+
   '</head>'+

   '<body>'+
   '<section epub:type="chapter" role="doc-chapter">'+
   '<h1>'+esc(chapterTitle)+'</h1>'+
   body+
   '</section>'+
   '</body></html>'
  );

  manifest+=
   '<item id="c'+i+'" href="'+fn+'" media-type="application/xhtml+xml"/>';

  spine+=
   '<itemref idref="c'+i+'"/>';

  nav+=
   '<li><a href="'+fn+'">'+esc(chapterTitle)+'</a></li>';

 });

 zip.file("OEBPS/nav.xhtml",

  '<?xml version="1.0" encoding="UTF-8"?>'+

  '<html xmlns="http://www.w3.org/1999/xhtml" '+
  'xmlns:epub="http://www.idpf.org/2007/ops" '+
  'lang="en" xml:lang="en">'+

  '<head>'+
  '<title>Table of Contents</title>'+
  '<link rel="stylesheet" type="text/css" href="styles.css"/>'+
  '</head>'+

  '<body>'+

  '<nav epub:type="toc" id="toc" role="doc-toc">'+
  '<h1>Table of Contents</h1>'+
  '<ol>'+nav+'</ol>'+
  '</nav>'+

  '<nav epub:type="landmarks" hidden="hidden">'+
  '<h2>Guide</h2>'+
  '<ol>'+
  '<li><a epub:type="toc" href="nav.xhtml#toc">Table of Contents</a></li>'+
  '<li><a epub:type="bodymatter" href="chapter-00001.xhtml">Start of content</a></li>'+
  '</ol>'+
  '</nav>'+

  '</body></html>'
 );

 zip.file("OEBPS/content.opf",

  '<?xml version="1.0" encoding="UTF-8"?>'+

  '<package xmlns="http://www.idpf.org/2007/opf" '+
  'version="3.0" unique-identifier="bookid" xml:lang="en" '+
  'prefix="dcterms: http://purl.org/dc/terms/">'+

  '<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">'+

  '<dc:identifier id="bookid">urn:uuid:'+
  esc(threadId+"-"+title.toLowerCase())+
  '</dc:identifier>'+

  '<dc:title>'+
  esc(novelTitle+(title==="Complete"?"":" - "+title))+
  '</dc:title>'+

  '<dc:language>en</dc:language>'+
  '<dc:creator>Beryll TL</dc:creator>'+
  '<dc:publisher>Beryll TL</dc:publisher>'+

  '<dc:description>'+
  esc("EPUB export of "+novelTitle+" from OmniTranslate.")+
  '</dc:description>'+

  '<meta property="dcterms:modified">'+modified+'</meta>'+

  '</metadata>'+

  '<manifest>'+

  '<item id="nav" href="nav.xhtml" '+
  'media-type="application/xhtml+xml" properties="nav"/>'+

  '<item id="css" href="styles.css" media-type="text/css"/>'+

  manifest+

  '</manifest>'+

  '<spine>'+spine+'</spine>'+

  '</package>'
 );

 return zip.generateAsync({
  type:"uint8array",
  compression:"DEFLATE"
 });

}

/* DOCX GENERATOR
   Creates one standalone DOCX file per finished chapter.
*/
function xmlEsc(s){
 return String(s).replace(/&/g,"&amp;")
  .replace(/</g,"&lt;").replace(/>/g,"&gt;")
  .replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}

async function makeDOCX(record){
 const docx=new JSZip();
 // Omni text may separate paragraphs with either single or multiple line breaks.
 // Split every newline into a paragraph so the DOCX blank-line separator is applied consistently.
 const paragraphs=(record.text||"").split(/[\r\n]+/);
 let body="";

 function runXml(value,bold,italic,strike,code){
  const props=(bold?"<w:b/>":"")+
   (italic?"<w:i/>":"")+
   (strike?"<w:strike/>":"")+
   (code?'<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>':"");
  return "<w:r>"+(props?"<w:rPr>"+props+"</w:rPr>":"")+
   '<w:t xml:space="preserve">'+xmlEsc(value)+"</w:t></w:r>";
 }

 function paragraphXml(value){
  const trimmed=value.trim();
  if(!trimmed)return "";
  let heading=trimmed.match(/^(#{1,6})\s+(.*)$/);
  const isHeading=!!heading;
  const text=isHeading?heading[2]:trimmed;
  let pPr=isHeading?'<w:pPr><w:pStyle w:val="Heading'+Math.min(heading[1].length,3)+'"/></w:pPr>':"";
  let content="";
  const token=/\*\*(.+?)\*\*|(?<!\*)\*([^*\n]+?)\*(?!\*)|~~(.+?)~~|`([^`]+)`/g;
  let last=0,m;
  while((m=token.exec(text))){
   if(m.index>last)content+=runXml(text.slice(last,m.index),false,false,false,false);
   if(m[1]!==undefined)content+=runXml(m[1],true,false,false,false);
   else if(m[2]!==undefined)content+=runXml(m[2],false,true,false,false);
   else if(m[3]!==undefined)content+=runXml(m[3],false,false,true,false);
   else content+=runXml(m[4],false,false,false,true);
   last=token.lastIndex;
  }
  if(last<text.length)content+=runXml(text.slice(last),false,false,false,false);
  return "<w:p>"+pPr+content+"</w:p>";
 }

 /* Add a real empty Word paragraph between paragraphs. Spacing alone is not an extra Enter. */
 body=paragraphs.map(paragraphXml).filter(Boolean)
  .join('<w:p><w:pPr><w:pStyle w:val="Normal"/><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">&#160;</w:t></w:r></w:p>');
 if(!body)body="<w:p><w:r><w:t></w:t></w:r></w:p>";

 docx.file("[Content_Types].xml",
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
  '<Default Extension="xml" ContentType="application/xml"/>'+
  '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'+
  '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'+
  '</Types>'
 );
 docx.folder("_rels").file(".rels",
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'+
  '</Relationships>'
 );
 docx.folder("word").file("document.xml",
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
  '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'+
  '<w:body>'+body+
  '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/>'+
  '<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>'+
  '</w:sectPr></w:body></w:document>'
 );
 docx.folder("word").file("styles.xml",
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
  '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'+
  '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/>'+
  '<w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>'+
  '<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr></w:style>'+
  '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style>'+
  '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>'+
  '<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style>'+
  '</w:styles>'
 );
 docx.folder("word").folder("_rels").file("document.xml.rels",
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'+
  '</Relationships>'
 );
 return docx.generateAsync({type:"uint8array",compression:"DEFLATE"});
}

/* ZIP LIBRARY */

async function loadZip(){

 if(window.JSZip)return;

 await new Promise((resolve,reject)=>{

  const s=document.createElement("script");

  s.src="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";

  s.onload=resolve;

  s.onerror=()=>{
   reject(Error("Could not load ZIP library."));
  };

  document.head.appendChild(s);

 });

}

/* BUILD DOWNLOAD */

$("o2b-build").onclick=async()=>{

 if(running||scanning){
  alert("Wait until scraping or scanning has stopped.");
  return;
 }

 if(!confirm(
  "Create EPUB files for "+novelTitle+"?\n\n"+
  "This will download a ZIP file.\n"+
  "Your saved records will not be deleted."
 ))return;

 try{

  await loadZip();

  let chosen=getSelection();

  chosen=chosen.filter(r=>r.text);

  if(!chosen.length){
   throw Error("No scraped chapters in the current selection.");
  }

  const finished=chosen.filter(r=>r.status==="finished");
  const unfinished=chosen.filter(r=>r.status!=="finished");

  const zip=new JSZip();

  const enteredName=$("o2b-export-name").value.trim();

  if(!enteredName){
   throw Error("Enter a filename before building the EPUB.");
  }

  const name=filename(enteredName);

  if(downloadMode==="finished"){

   if(!finished.length){
    throw Error("No finished chapters were scraped.");
   }

   zip.file(
    name+"-finished.epub",
    await makeEPUB(finished,"Finished")
   );
  }

  if(downloadMode==="unfinished"){

   if(!unfinished.length){
    throw Error("No unfinished chapters were scraped.");
   }

   zip.file(
    name+"-unfinished.epub",
    await makeEPUB(unfinished,"Unfinished")
   );
  }

  if(downloadMode==="both"){

   if(finished.length){

    zip.file(
     name+"-finished.epub",
     await makeEPUB(finished,"Finished")
    );

   }

   if(unfinished.length){

    zip.file(
     name+"-unfinished.epub",
     await makeEPUB(unfinished,"Unfinished")
    );

   }
  }

  if(downloadMode==="combined"){

   zip.file(
    name+".epub",
    await makeEPUB(chosen,"Complete")
   );

  }

  status("Preparing ZIP download...");

  const blob=await zip.generateAsync({
   type:"blob"
  });

  const url=URL.createObjectURL(blob);

  const a=document.createElement("a");

  a.href=url;
  a.download=name+"-EPUBs.zip";

  document.body.appendChild(a);

  a.click();

  a.remove();

  setTimeout(()=>{
   URL.revokeObjectURL(url);
  },60000);

  status(
   "DOWNLOAD READY!\n"+
   "Exported chapters: "+chosen.length+
   "\nFinished: "+finished.length+
   "\nUnfinished: "+unfinished.length+
   "\nCheck Chrome Downloads."
  );

 }catch(e){

  status("Download failed: "+e.message);

 }

};


/* BUILD FINISHED-ONLY DOCX ZIP */
$("o2b-docx").onclick=async()=>{
 if(running||scanning){
  alert("Wait until scraping or scanning has stopped.");
  return;
 }
 if(!confirm(
  "Create DOCX files for finished chapters in "+novelTitle+"?\\n\\n"+
  "Only finished chapters with saved text will be included.\\n"+
  "This will download a ZIP containing individual Word documents."
 ))return;
 try{
  await loadZip();
  let chosen=getSelection().filter(r=>r.text&&r.status==="finished");
  chosen=mergeSplitChapters(chosen);
  if(!chosen.length){
   throw Error("No finished chapters with saved text in the current selection.");
  }
  const enteredName=$("o2b-export-name").value.trim();
  if(!enteredName){
   throw Error("Enter a filename before building the DOCX files.");
  }
  const name=filename(enteredName);
  const zip=new JSZip();
  const usedNames=new Set();
  status("Building finished-chapter DOCX files...\\n0 of "+chosen.length);
  for(let i=0;i<chosen.length;i++){
   const chapter=chosen[i];
   const title=filename(cleanChapterTitle(chapter.title,chapter.recordNumber));
   let docName=title+".docx";
   let suffix=2;
   while(usedNames.has(docName.toLowerCase())){
    docName=chapter.recordNumber+" - "+title+" ("+(suffix++)+").docx";
   }
   usedNames.add(docName.toLowerCase());
   zip.file(docName,await makeDOCX(chapter));
   status("Building finished-chapter DOCX files...\\n"+(i+1)+" of "+chosen.length);
  }
  status("Preparing DOCX ZIP download...");
  const blob=await zip.generateAsync({type:"blob",compression:"DEFLATE"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url;
  a.download=name+"-DOCX.zip";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  status(
   "DOCX DOWNLOAD READY!\\n"+
   "Finished chapters exported: "+chosen.length+
   "\\nEach chapter is a separate Word document.\\n"+
   "Check Chrome Downloads."
  );
 }catch(e){
  status("DOCX download failed: "+e.message);
 }
};


/* CLEAR CURRENT NOVEL SESSION */
$("o2b-clear-session").onclick=async()=>{
 if(running||scanning){
  alert("Pause scraping or wait for scanning to finish first.");
  return;
 }
 const savedCount=records.filter(r=>r.text).length;
 if(!confirm(
  "Permanently clear the saved scraping session for this novel?\\n\\n"+
  "This will delete "+records.length+" saved chapter records, including "+
  savedCount+" chapters with downloaded text.\\n\\n"+
  "Other novels' sessions and files already downloaded to your device will not be affected."
 ))return;
 const button=$("o2b-clear-session");
 button.disabled=true;
 try{
  await new Promise((resolve,reject)=>{
   const tx=db.transaction("records","readwrite");
   const store=tx.objectStore("records");
   const request=store.openCursor();
   request.onsuccess=()=>{
    const cursor=request.result;
    if(!cursor)return;
    if(cursor.value.threadId===threadId)cursor.delete();
    cursor.continue();
   };
   request.onerror=()=>reject(request.error);
   tx.oncomplete=resolve;
   tx.onerror=()=>reject(tx.error);
   tx.onabort=()=>reject(tx.error||Error("Could not clear saved session."));
  });
  records=[];
  selected.clear();
  $("o2b-bar").style.width="0%";
  renderList();
  await refreshCount();
  status("This novel's saved session has been cleared.\\nYou can scan the chapter list and start again.");
 }catch(e){
  status("Could not clear session: "+e.message);
 }finally{
  button.disabled=false;
 }
};

/* CLOSE */

$("o2b-close").onclick=()=>{

 if(running||scanning){
  alert("Pause scraping or wait for scanning to finish first.");
  return;
 }

 panel.remove();

};

/* STARTUP */

try{

 await openDB();

 await initialise();

}catch(e){

 status("Setup error: "+e.message);

}

})();

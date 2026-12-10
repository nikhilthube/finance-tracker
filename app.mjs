import {EXPENSES, INCOME, empty, amountToPaise, validate, monthReport, budgetRollover, visible, money, toCSV, sample} from './ledger.mjs';
import {STORAGE_KEY, saveSnapshot} from './storage.mjs';

const $=id=>document.getElementById(id);

const fmt=new Intl.DateTimeFormat('en-GB',{month:'short',year:'2-digit',timeZone:'UTC'});
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const titleMonth=m=>fmt.format(new Date(m+'-01T00:00:00Z'));
const state={db:empty(),editing:null,demo:false,loadError:false,stored:undefined,saving:false};
const month=$('month');
month.value=today().slice(0,7);
function msg(text,bad=false){$('status').textContent=text;$('status').classList.toggle('bad',bad);}
const readError='Saved data could not be read. No data will be overwritten. Restore a valid backup to continue.';
function readStored(){
  try{
    state.stored=localStorage.getItem(STORAGE_KEY);
    state.db=state.stored===null?empty():validate(JSON.parse(state.stored));
    state.loadError=false;
    return true;
  }catch{
    state.loadError=true;msg(readError,true);return false;
  }
}
readStored();
window.addEventListener('storage', e=>{
  if((e.key!==STORAGE_KEY&&e.key!==null)||state.demo||e.storageArea!==localStorage)return;
  const previous=state.stored;
  if(readStored()){
    render();
    if(previous!==state.stored)msg('Ledger updated from another tab.');
  }
});
function el(tag,text='',cls=''){
  const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;
}
function button(text,fn,label){
  const b=el('button',text,'secondary');b.type='button';b.onclick=fn;
  if(label)b.setAttribute('aria-label',label);return b;
}
function options(target,values){
  target.replaceChildren(...values.map(x=>{const o=el('option',x);o.value=x;return o;}));
}
function refreshCategories(){options($('entry-category'),$('entry-type').value==='income'?INCOME:EXPENSES);}
refreshCategories();
options($('budget-category'),EXPENSES);
async function persist(raw,message,restore=false,expected=state.stored){
  if(state.saving)return false;
  state.saving=true;
  try{
    const next=validate(raw);
    if(!state.demo||restore){
      if(state.loadError&&!restore)throw Error('Restore a valid backup before saving changes.');
      const encoded=JSON.stringify(next);
      const result=await saveSnapshot(localStorage,navigator.locks,expected,encoded);
      if(result==='busy'){
        msg('Another tab is saving. Try again in a moment.',true);
        return false;
      }
      if(result==='changed'){
        if(!state.demo&&readStored())render();
        const retry=restore?'Select the backup again to review and confirm the restore.':'Review the latest records and try again.';
        msg('The ledger changed in another tab. '+retry,true);
        return false;
      }
      state.stored=encoded;
    }
    state.db=next;
    if(restore){state.demo=false;state.loadError=false;$('demo').textContent='Try sample data';}
    msg(message);
    return true;
  }catch(e){msg(e instanceof DOMException?'Browser storage is full or unavailable. Download a backup.':e.message,true);return false;}
  finally{state.saving=false;}
}
function resetForm(){
  state.editing=null;
  $('entry').reset();refreshCategories();
  $('entry-date').value=today().startsWith(month.value)?today():month.value+'-01';
  $('entry-heading').textContent='Add a transaction';$('save').textContent='Add transaction';$('cancel').hidden=true;
}
function render(){
  if(!/^(?:20\d{2})-(?:0[1-9]|1[0-2])$/.test(month.value))return;
  const report=monthReport(state.db,month.value);
  for(const k of ['income','expense','net'])$(k).textContent=money(report[k]);
  $('net').classList.toggle('negative',report.net<0);
  const rate=report.savingsRate;
  $('savings-rate').textContent=rate===null?'—':new Intl.NumberFormat('en-IN',{style:'percent',maximumFractionDigits:1}).format(rate/100);
  $('savings-rate').classList.toggle('negative',rate!==null&&rate<0);
  $('savings-context').textContent=rate===null?'Add income to see your rate':rate<0?'Expenses exceeded income':'Share of income left after expenses';
  $('spending-total').textContent=money(report.expense);
  const mix=$('category-spend');
  mix.replaceChildren();
  if(!report.spending.length)mix.append(el('p','Add an expense to see your spending by category.','muted'));
  for(const row of report.spending){
    const group=el('div','','spend-row'),label=el('div','','spend-label'),bar=el('progress');
    const percent=new Intl.NumberFormat('en-IN',{style:'percent',maximumFractionDigits:1}).format(row.share/100);
    label.append(el('strong',row.category),el('span',money(row.spent)+' · '+percent));
    bar.max=100;bar.value=row.share;bar.setAttribute('aria-label',row.category+' share of expenses: '+percent);
    group.append(label,bar);mix.append(group);
  }
  const copy=budgetRollover(state.db,month.value);
  const rollover=$('rollover');
  rollover.disabled=!copy.additions.length;
  rollover.title=copy.additions.length?'Copy '+copy.additions.length+' missing limit(s) from '+titleMonth(copy.from):'No missing limits to copy from last month';
  const max=Math.max(1,...report.timeline.flatMap(x=>[x.income,x.expense]));
  $('trend').replaceChildren(...report.timeline.map(row=>{
    const box=el('div','','trend-month'),bars=el('div','','bar-pair'),caption=titleMonth(row.month);
    for(const k of ['income','expense']){
      const bar=el('progress','','bar'+(k==='expense'?' out':''));
      bar.max=max;bar.value=row[k];
      const label=caption+' '+k+': '+money(row[k]);
      bar.title=label;bar.setAttribute('aria-label',label);bars.append(bar);
    }
    box.append(bars,el('span',caption));return box;
  }));
  const budgets=$('budgets');budgets.replaceChildren();
  if(!report.budgets.length)budgets.append(el('p','No budgets set for this month.','muted'));
  for(const b of report.budgets){
    const row=el('div','','budget-row'),heading=el('div','','budget-label');
    const remain=b.paise-b.spent;
    heading.append(el('strong',b.category),el('span',remain<0?'Over by '+money(-remain):money(remain)+' left',remain<0?'negative':''),
      el('span',money(b.spent)+' / '+money(b.paise)));
    heading.append(button('Remove',async()=>{
      if(confirm('Remove the '+b.category+' budget for '+titleMonth(b.month)+'?'))
        if(await persist({...state.db,budgets:state.db.budgets.filter(x=>!(x.month===b.month&&x.category===b.category))},'Budget removed.'))render();
    },'Remove '+b.category+' budget'));
    const p=el('progress','',remain<0?'over':'');p.max=b.paise;p.value=Math.min(b.paise,b.spent);p.setAttribute('aria-label',b.category+' spending');row.append(heading,p);budgets.append(row);
  }
  const rows=$('rows'); rows.replaceChildren();
  const entries=visible(state.db,month.value,$('filter').value,$('query').value);
  $('csv').disabled=!entries.length;
  $('counts').textContent=entries.length+' matching transaction'+(entries.length===1?'':'s');
  if(!entries.length){const tr=el('tr'),td=el('td','No matching transactions. Add one or try the sample data.','muted');td.colSpan=4;tr.append(td);rows.append(tr);}
  for(const t of entries){
    const row=el('tr'),details=el('td'),actions=el('td');
    details.append(el('strong',t.category),el('small',t.note||t.type));
    actions.append(button('Edit',()=>edit(t),'Edit '+(t.note||t.category)),button('Delete',async()=>{
      if(confirm('Delete this '+t.type+' of '+money(t.paise)+'?')){
        if(await persist({...state.db,transactions:state.db.transactions.filter(x=>x.id!==t.id)},'Transaction deleted.')){
          if(state.editing?.id===t.id)resetForm();render();
        }
      }
    },'Delete '+(t.note||t.category)));
    row.append(el('td',t.date),details,el('td',(t.type==='expense'?'−':'+')+money(t.paise),t.type==='income'?'in':'negative'),actions);
    rows.append(row);
  }
}
function edit(t){
  state.editing=t;$('entry-heading').textContent='Edit transaction';
  $('entry-type').value=t.type;refreshCategories();$('entry-category').value=t.category;
  $('entry-date').value=t.date;$('entry-amount').value=(t.paise/100).toFixed(2);$('entry-note').value=t.note;
  $('save').textContent='Save changes';$('cancel').hidden=false;$('entry-amount').focus();
}
$('entry-type').onchange=refreshCategories;
$('cancel').onclick=resetForm;
month.onchange=()=>{if(month.checkValidity()&&month.value){resetForm();render();}};
$('query').oninput=render;$('filter').onchange=render;
$('entry').onsubmit=async e=>{
  e.preventDefault();
  try{
    const date=$('entry-date').value;
    if(state.editing){
      const current=state.db.transactions.find(t=>t.id===state.editing.id);
      if(!current||JSON.stringify(current)!==JSON.stringify(state.editing)){
        throw Error('This transaction was changed or deleted in another tab. Copy any draft details you want to keep, then cancel and reopen the transaction if it still exists.');
      }
    }
    const t={id:state.editing?.id??crypto.randomUUID(),date,type:$('entry-type').value,category:$('entry-category').value,
      paise:amountToPaise($('entry-amount').value),note:$('entry-note').value.trim()};
    const transactions=state.editing?state.db.transactions.map(x=>x.id===t.id?t:x):[...state.db.transactions,t];
    const ok=await persist({...state.db,transactions},state.editing?'Transaction updated.':'Transaction added.');
    if(ok){month.value=date.slice(0,7);resetForm();render();}
  }catch(e){msg(e.message,true);}
};
$('budget-form').onsubmit=async e=>{
  e.preventDefault();
  try{
    const category=$('budget-category').value,m=month.value;
    const paise=amountToPaise($('budget-amount').value);
    const budgets=[...state.db.budgets.filter(b=>!(b.month===m&&b.category===category)),{month:m,category,paise}];
    if(await persist({...state.db,budgets},category+' budget saved.')){$('budget-amount').value='';render();}
  }catch(e){msg(e.message,true);}
};
$('rollover').onclick=async()=>{
  const copy=budgetRollover(state.db,month.value);
  if(!copy.additions.length)return;
  const n=copy.additions.length;
  if(await persist({...state.db,budgets:copy.budgets},
    'Copied '+n+' budget limit'+(n===1?'':'s')+' from '+titleMonth(copy.from)+'. Existing limits were kept.'))render();
};
let personalLedger;
$('demo').onclick=()=>{
  if(state.saving)return;
  if(!state.demo){
    if(!month.value)return;
    personalLedger=state.db;state.db=sample(month.value);state.demo=true;
    $('demo').textContent='Leave sample mode';msg('Sample mode: changes will not affect your own records.');
  }else{
    state.db=personalLedger;state.demo=false;$('demo').textContent='Try sample data';
    if(readStored())msg('Returned to your own records.');
  }
  resetForm();render();
};
function download(text,name,type){
  const url=URL.createObjectURL(new Blob([text],{type}));
  const link=el('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('csv').onclick=()=>download('\ufeff'+toCSV(visible(state.db,month.value,$('filter').value,$('query').value)),
  'rupee-desk-'+month.value+'.csv','text/csv;charset=utf-8');
$('backup').onclick=()=>download(JSON.stringify(state.db,null,2),
  'rupee-desk-'+(state.demo?'sample':'backup')+'.json','application/json');
$('restore').onchange=async e=>{
  const input=e.target,file=input.files[0];input.value='';
  if(!file)return;
  try{
    if(file.size>5*1024*1024)throw Error('Backup exceeds 5 MB.');
    // Read the personal snapshot, not sample data, before showing the dialog.
    const expected=localStorage.getItem(STORAGE_KEY);
    const db=validate(JSON.parse(await file.text()));
    if(!confirm('Replace all personal transactions and budgets with this backup?'))return;
    if(await persist(db,'Backup restored.',true,expected)){
      const latest=db.transactions.map(t=>t.date).sort().at(-1)??db.budgets.map(b=>b.month).sort().at(-1);
      if(latest)month.value=latest.slice(0,7);
      resetForm();render();
    }
  }catch(e){msg(e instanceof SyntaxError?'Not a valid JSON backup.':e.message,true);}
};
resetForm();render();

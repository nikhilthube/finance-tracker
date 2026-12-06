export const EXPENSES = ['Housing','Food','Transport','Bills','Shopping','Health','Entertainment','Education','Other'];
export const INCOME = ['Salary','Freelance','Interest','Gift','Other'];
export const MAX_ENTRIES = 10000;
export const empty = () => ({version:1, currency:'INR', transactions:[], budgets:[]});
export function amountToPaise(value) {
  const s = String(value).trim();
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(s)) throw Error('Enter an amount up to ₹99,999,999.99 with at most two decimals.');
  const [whole, cents = ''] = s.split('.');
  const n = Number(whole) * 100 + Number(cents.padEnd(2,'0'));
  if (n < 1) throw Error('Amount must be greater than zero.');
  return n;
}
export function validDay(value) {
  if (typeof value!=='string'||!/^(?:20\d{2})-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/.test(value)) return false;
  return new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
}
const amountOK = n => Number.isSafeInteger(n) && n>0 && n<=9999999999;
const monthOK = s => typeof s==='string' && /^20\d{2}-(?:0[1-9]|1[0-2])$/.test(s);
export function validate(raw) {
  if (!raw || raw.version!==1 || raw.currency!=='INR' || !Array.isArray(raw.transactions) || !Array.isArray(raw.budgets) ||
      raw.transactions.length>MAX_ENTRIES || raw.budgets.length>10800) throw Error('This is not a supported INR finance tracker backup.');
  const ids=new Set(), pairs=new Set();
  const transactions=raw.transactions.map(t=>{
    if(!t||typeof t.id!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(t.id)||ids.has(t.id)||!validDay(t.date)||
       !['expense','income'].includes(t.type)||!(t.type==='expense'?EXPENSES:INCOME).includes(t.category)||
       !amountOK(t.paise)||typeof t.note!=='string'||t.note.length>160) throw Error('Backup contains an invalid or duplicate transaction.');
    ids.add(t.id); return {id:t.id,date:t.date,type:t.type,category:t.category,paise:t.paise,note:t.note};
  });
  const budgets=raw.budgets.map(b=>{
    if(!b||!monthOK(b.month)||!EXPENSES.includes(b.category)||!amountOK(b.paise)||
       pairs.has(b.month+b.category)) throw Error('Backup contains an invalid or duplicate budget.');
    pairs.add(b.month+b.category); return {month:b.month,category:b.category,paise:b.paise};
  });
  return {...empty(),transactions,budgets};
}
export function monthReport(db, month) {
  const totals={income:0,expense:0};
  const categories={};
  const timeline=[];
  for(const entry of db.transactions) {
    if(entry.date.slice(0,7)!==month) continue;
    totals[entry.type]+=entry.paise;
    if(entry.type==='expense') categories[entry.category]=(categories[entry.category]||0)+entry.paise;
  }
  if(monthOK(month)) for(let offset=5;offset>=0;offset--){
    const [y,m]=month.split('-').map(Number);
    const d=new Date(Date.UTC(y,m-1-offset,1));
    timeline.push({month:d.toISOString().slice(0,7),income:0,expense:0});
  }
  const byMonth=new Map(timeline.map(row=>[row.month,row]));
  for(const t of db.transactions) {const row=byMonth.get(t.date.slice(0,7)); if(row) row[t.type]+=t.paise;}
  const budgets=db.budgets.filter(b=>b.month===month).map(b=>({...b,spent:categories[b.category]||0}));
  const net=totals.income-totals.expense;
  const savingsRate=totals.income>0 ? 100*net/totals.income : null;
  const spending=Object.entries(categories).sort(([a,x],[b,y])=>y-x||a.localeCompare(b))
    .map(([category,spent])=>({category,spent,share:100*spent/totals.expense}));
  return {...totals,net,savingsRate,spending,categories,timeline,budgets};
}
export function previousMonth(month) {
  if(!monthOK(month)) return null;
  const [year,number]=month.split('-').map(Number);
  const result=new Date(Date.UTC(year,number-2,1)).toISOString().slice(0,7);
  return monthOK(result)?result:null;
}
export function budgetRollover(db, month) {
  const from=previousMonth(month);
  if(!from) return {from,additions:[],budgets:db.budgets};
  const existing=new Set(db.budgets.filter(b=>b.month===month).map(b=>b.category));
  const additions=db.budgets.filter(b=>b.month===from&&!existing.has(b.category))
    .map(({category,paise})=>({month,category,paise}));
  return {from,additions,budgets:[...db.budgets,...additions]};
}
export function visible(db, month, kind='all', query=''){
  const q=query.trim().toLowerCase();
  return db.transactions.filter(t=>t.date.startsWith(month+'-')&&(kind==='all'||t.type===kind)&&
    (!q||[t.note,t.category,t.date].some(x=>x.toLowerCase().includes(q))))
    .sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
}
export const currency = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
export const money = paise => currency.format(paise/100);
export function toCSV(entries) {
  const quote = x => '"'+String(x).replaceAll('"','""')+'"';
  const protect = x => /^[\s]*[=+\-@]/.test(x)||/^[\t\r\n]/.test(x) ? "'"+x : x;
  return 'Date,Type,Category,Amount (INR),Note\r\n'+entries.map(t=>
    [t.date,t.type,t.category,(t.paise/100).toFixed(2),protect(t.note)].map(quote).join(',')).join('\r\n');
}
export function sample(month) {
  const transactions=[];
  const add=(m,d,type,category,rupees,note)=>
    transactions.push({id:'sample-'+(transactions.length+1),date:m+'-'+d,type,category,paise:rupees*100,note});
  const prev=monthReport(empty(),month).timeline.at(-2)?.month;
  if(prev?.startsWith('20')){
    add(prev,'01','income','Salary',72000,'Monthly salary');
    add(prev,'02','expense','Housing',18500,'Rent');
    add(prev,'14','expense','Food',5600,'Groceries');
    add(prev,'22','expense','Shopping',6200,'Home supplies');
  }
  add(month,'01','income','Salary',72000,'Monthly salary');
  add(month,'02','expense','Housing',18500,'Rent');
  add(month,'03','expense','Food',2450,'Groceries');
  add(month,'04','expense','Bills',1850,'Internet and utilities');
  add(month,'04','expense','Transport',1200,'Fuel');
  return validate({...empty(),transactions,budgets:[
    {month,category:'Food',paise:600000},{month,category:'Transport',paise:400000},{month,category:'Housing',paise:1800000},
    ...(monthOK(prev)?[{month:prev,category:'Shopping',paise:700000},{month:prev,category:'Food',paise:550000}]:[])
  ]});
}

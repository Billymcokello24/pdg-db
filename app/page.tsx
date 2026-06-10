'use client';

import { useEffect, useState, useRef, useCallback } from 'react';

// ── TYPES ──
interface MerchantRecord {
  id: string; name: string; mid: string; status: string;
  source: string; requested: number; deployed: number; notes: string;
}

const DISPOSITIONS = [
  { key: 'hq',       label: 'HQ Warehouse',              color: '#1F497D' },
  { key: 'distrib',  label: 'Distribution Network',      color: '#5B8DB8' },
  { key: 'testing',  label: 'Allocated / Product Testing',color: '#E8520A' },
  { key: 'promenade',label: 'Promenade Store',            color: '#1E7145' },
  { key: 'customer', label: 'Customer Hands',             color: '#2E8B57' },
  { key: 'faulty',   label: 'Faulty',                    color: '#CC0000' },
];

const STATUS_ORDER = ['Pending Commercial Approval','Approved','Onboarding In Progress','Onboarded','Rejected'];

const STATUS_COLORS: Record<string,string> = {
  'Onboarded':'badge-green','Approved':'badge-orange','Onboarding In Progress':'badge-blue',
  'Rejected':'badge-red','Pending Commercial Approval':'badge-amber',
};

// ── HELPERS ──
function uid() { return 'r_'+Math.random().toString(36).slice(2,9)+'_'+Date.now().toString(36); }

declare var Chart: any, Papa: any, XLSX: any;

export default function Dashboard() {
  const [records, setRecords] = useState<MerchantRecord[]>([]);
  const [estateCache, setEstateCache] = useState<Record<string,number>>({});
  const [page, setPage] = useState('page1');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState('');
  const [estateEditMode, setEstateEditMode] = useState(false);
  const [toast, setToast] = useState('');
  const [uploadMsg, setUploadMsg] = useState<{cls:string,msg:string}|null>(null);
  const [formMsg, setFormMsg] = useState<{cls:string,msg:string}|null>(null);

  const donutRef = useRef<any>(null);
  const estateChartRef = useRef<any>(null);
  const overviewBarRef = useRef<any>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // ── API ──
  const api = {
    async load() {
      const [mr, er] = await Promise.all([
        fetch('/api/merchants').then(r=>r.json()),
        fetch('/api/estate').then(r=>r.json()),
      ]);
      setRecords(Array.isArray(mr)?mr:[]);
      if (er && typeof er==='object' && !Array.isArray(er)) {
        const ec: Record<string,number> = {};
        DISPOSITIONS.forEach(d=>{ ec[d.key]=er[d.key]??0; });
        setEstateCache(ec);
      }
    },
    async add(obj: Omit<MerchantRecord,'id'>) {
      const res = await fetch('/api/merchants',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(obj)});
      if(!res.ok) throw new Error('Add failed');
      await api.load();
    },
    async update(id:string, obj:Partial<MerchantRecord>) {
      const res = await fetch(`/api/merchants/${id}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(obj)});
      if(!res.ok) throw new Error('Update failed');
      await api.load();
    },
    async remove(id:string) {
      await fetch(`/api/merchants/${id}`,{method:'DELETE'});
      await api.load();
    },
    async bulkImport(rows: any[]) {
      const res = await fetch('/api/merchants',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(rows)});
      return res.json();
    },
    async saveEstate(map: Record<string,number>) {
      await fetch('/api/estate',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(map)});
    },
  };

  // ── INIT ──
  useEffect(()=>{ api.load(); },[]);
  useEffect(()=>{ setHeaderDate(); },[]);

  function setHeaderDate(){
    const el=document.getElementById('headerDate'); if(!el)return;
    const now=new Date();
    el.textContent=now.toLocaleDateString('en-GB',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
    const rt=document.getElementById('refreshTime'); if(rt) rt.textContent=now.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
  }

  // ── COUNTS ──
  const counts = useCallback(()=>{
    return {
      approved: records.filter(r=>r.status==='Approved').length,
      onboarded: records.filter(r=>r.status==='Onboarded').length,
      rejected: records.filter(r=>r.status==='Rejected').length,
      inprogress: records.filter(r=>r.status==='Onboarding In Progress').length,
      pending: records.filter(r=>r.status==='Pending Commercial Approval').length,
      deployed: records.reduce((s,r)=>s+(r.deployed||0),0),
    };
  },[records]);

  const c = counts();

  // ── CHARTS ──
  const renderDonut = useCallback(()=>{
    const canvas=document.getElementById('donutChart') as HTMLCanvasElement|null;
    if(!canvas)return;
    const ctx=canvas.getContext('2d'); if(!ctx)return;
    if(donutRef.current) donutRef.current.destroy();
    const data=[c.approved,c.onboarded,c.rejected,c.inprogress,c.pending];
    const labels=['Approved','Onboarded','Rejected','In Progress','Pending Approval'];
    const colors=['#E8520A','#1E7145','#CC0000','#1F497D','#B8860B'];
    donutRef.current=new Chart(ctx,{
      type:'doughnut',data:{labels,datasets:[{data,backgroundColor:colors,borderWidth:2,borderColor:'#fff'}]},
      options:{responsive:true,maintainAspectRatio:false,cutout:'62%',plugins:{legend:{display:false},tooltip:{callbacks:{label:(ctx:any)=>` ${ctx.label}: ${ctx.raw}`}}}}
    });
    const legend=document.getElementById('donutLegend'); if(legend) legend.innerHTML=labels.map((l,i)=>`<span style="display:flex;align-items:center;gap:4px"><span style="width:10px;height:10px;border-radius:2px;background:${colors[i]};flex-shrink:0"></span>${l} (${data[i]})</span>`).join('');
  },[c]);

  const renderOverviewBar = useCallback(()=>{
    const canvas=document.getElementById('overviewBarChart') as HTMLCanvasElement|null;
    if(!canvas||records.length===0)return;
    const ctx=canvas.getContext('2d'); if(!ctx)return;
    if(overviewBarRef.current) overviewBarRef.current.destroy();
    const neoReq=records.filter(r=>r.source==='NEO').reduce((s,r)=>s+(r.requested||0),0);
    const neoDep=records.filter(r=>r.source==='NEO').reduce((s,r)=>s+(r.deployed||0),0);
    const crmReq=records.filter(r=>r.source==='CRM').reduce((s,r)=>s+(r.requested||0),0);
    const crmDep=records.filter(r=>r.source==='CRM').reduce((s,r)=>s+(r.deployed||0),0);
    const totalReq=records.reduce((s,r)=>s+(r.requested||0),0);
    const totalDep=records.reduce((s,r)=>s+(r.deployed||0),0);
    overviewBarRef.current=new Chart(ctx,{
      type:'bar',data:{labels:['NEO','CRM','Other'],datasets:[
        {label:'Requested',data:[neoReq,crmReq,totalReq-neoReq-crmReq],backgroundColor:'#E8520A',borderRadius:4,borderSkipped:false},
        {label:'Deployed',data:[neoDep,crmDep,totalDep-neoDep-crmDep],backgroundColor:'#1E7145',borderRadius:4,borderSkipped:false},
      ]},
      options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{usePointStyle:true,padding:20,font:{size:12}}},tooltip:{callbacks:{label:(ctx:any)=>` ${ctx.dataset.label}: ${ctx.raw}`}}},scales:{y:{beginAtZero:true,ticks:{stepSize:1},title:{display:true,text:'PDQ Count'}}}}
    });
  },[records]);

  const renderEstateChart = useCallback(()=>{
    const canvas=document.getElementById('estateChart') as HTMLCanvasElement|null;
    if(!canvas)return;
    const ctx=canvas.getContext('2d'); if(!ctx)return;
    if(estateChartRef.current) estateChartRef.current.destroy();
    const vals=DISPOSITIONS.map(d=>estateCache[d.key]??0);
    const colors=DISPOSITIONS.map(d=>d.color);
    estateChartRef.current=new Chart(ctx,{
      type:'bar',data:{labels:DISPOSITIONS.map(d=>d.label),datasets:[{data:vals,backgroundColor:colors,borderRadius:4,borderSkipped:false}]},
      options:{indexAxis:'y',responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{beginAtZero:true,ticks:{stepSize:1}},y:{ticks:{font:{size:11}}}}}
    });
  },[estateCache]);

  // Re-render charts when data changes
  useEffect(()=>{ setTimeout(renderDonut,50); setTimeout(renderOverviewBar,50); },[renderDonut,renderOverviewBar]);
  useEffect(()=>{ setTimeout(renderEstateChart,50); },[renderEstateChart]);

  // ── ACTIONS ──
  async function addRecord(obj: Omit<MerchantRecord,'id'>){ await api.add(obj); }
  async function updateRecord(id:string, obj:Partial<MerchantRecord>){ await api.update(id,obj); }
  async function deleteRecord(id:string){ if(!confirm('Remove this record?'))return; await api.remove(id); toastMsg('Record removed.'); }
  async function quickStatus(id:string){
    const r=records.find(r=>r.id===id); if(!r)return;
    const cur=STATUS_ORDER.indexOf(r.status);
    const next=STATUS_ORDER[(cur+1)%STATUS_ORDER.length];
    await updateRecord(id,{status:next});
    toastMsg(`Status → ${next}`);
  }

  function openAddModal(){ setEditId(''); setModalOpen(true); }
  function openEditModal(id:string){ setEditId(id); setModalOpen(true); }
  function closeModal(){ setModalOpen(false); setEditId(''); }

  async function submitModal(e: React.FormEvent){
    e.preventDefault();
    const form=e.target as HTMLFormElement;
    const name=(form.querySelector('[name="m-name"]') as HTMLInputElement)?.value?.trim();
    const status=(form.querySelector('[name="m-status"]') as HTMLSelectElement)?.value;
    if(!name||!status){alert('Please fill in Merchant Name and Status.');return;}
    const obj={
      name, status,
      mid: (form.querySelector('[name="m-mid"]') as HTMLInputElement)?.value?.trim()||'',
      source: (form.querySelector('[name="m-source"]') as HTMLSelectElement)?.value||'',
      requested: parseInt((form.querySelector('[name="m-requested"]') as HTMLInputElement)?.value)||0,
      deployed: parseInt((form.querySelector('[name="m-deployed"]') as HTMLInputElement)?.value)||0,
      notes: (form.querySelector('[name="m-notes"]') as HTMLTextAreaElement)?.value?.trim()||'',
    };
    if(editId){ await updateRecord(editId,obj); toastMsg('Record updated.'); }
    else { await addRecord(obj); toastMsg('Record added.'); }
    closeModal();
  }

  async function submitForm(e: React.FormEvent){
    e.preventDefault();
    const form=e.target as HTMLFormElement;
    const name=(form.querySelector('[name="f-name"]') as HTMLInputElement)?.value?.trim();
    const status=(form.querySelector('[name="f-status"]') as HTMLSelectElement)?.value;
    if(!name||!status){ setFormMsg({cls:'alert-error',msg:'Please fill in Merchant Name and Status.'});return;}
    await addRecord({
      name, status,
      mid: (form.querySelector('[name="f-mid"]') as HTMLInputElement)?.value?.trim()||'',
      source: (form.querySelector('[name="f-source"]') as HTMLSelectElement)?.value||'',
      requested: parseInt((form.querySelector('[name="f-requested"]') as HTMLInputElement)?.value)||0,
      deployed: parseInt((form.querySelector('[name="f-deployed"]') as HTMLInputElement)?.value)||0,
      notes: (form.querySelector('[name="f-notes"]') as HTMLTextAreaElement)?.value?.trim()||'',
    });
    setFormMsg({cls:'alert-success',msg:`Record for "${name}" added successfully.`});
    form.reset(); toastMsg('Record added.');
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>){
    const file=e.target.files?.[0]; if(!file)return;
    const ext=file.name.split('.').pop()?.toLowerCase();
    if(ext==='csv') parseCSV(file);
    else if(ext==='xlsx') parseXLSX(file);
    else setUploadMsg({cls:'alert-error',msg:'Unsupported file type. Use .csv or .xlsx.'});
    e.target.value='';
  }

  function parseCSV(file: File){
    if(typeof Papa==='undefined'){setUploadMsg({cls:'alert-error',msg:'PapaParse not loaded yet. Try again.'});return;}
    Papa.parse(file,{header:true,skipEmptyLines:true,complete:(res:any)=>{importRows(res.data,file.name);}});
  }
  function parseXLSX(file: File){
    if(typeof XLSX==='undefined'){setUploadMsg({cls:'alert-error',msg:'XLSX not loaded yet. Try again.'});return;}
    const reader=new FileReader();
    reader.onload=(e)=>{
      const wb=XLSX.read(e.target?.result,{type:'array'});
      const ws=wb.Sheets[wb.SheetNames[0]];
      importRows(XLSX.utils.sheet_to_json(ws,{defval:''}),file.name);
    };
    reader.readAsArrayBuffer(file);
  }

  async function importRows(rows: any[], filename: string){
    if(!rows.length){setUploadMsg({cls:'alert-error',msg:'File appears empty.'});return;}
    const mapped=rows.map((row:any)=>{
      const name=row['Merchant Name']||row['merchant_name']||row['name']||'';
      if(!name)return null;
      return {
        id:uid(), name:name.trim(),
        mid:(row['Merchant ID']||row['merchant_id']||row['mid']||'').trim(),
        status:(row['Status']||row['status']||'').trim(),
        source:(row['Source']||row['source']||'').trim(),
        requested:parseInt(row['PDQs Requested']||row['pdqs_requested']||0)||0,
        deployed:parseInt(row['PDQs Deployed']||row['pdqs_deployed']||0)||0,
        notes:(row['Notes']||row['notes']||'').trim(),
      };
    }).filter(Boolean);
    const result=await api.bulkImport(mapped);
    await api.load();
    setUploadMsg({cls:'alert-success',msg:`Imported from "${filename}": ${result.added||0} new, ${result.updated||0} updated.`});
    toastMsg(`${result.added||0} added, ${result.updated||0} updated.`);
  }

  // ── ESTATE ──
  async function computeEstate(){
    const total=records.reduce((s,r)=>s+(r.deployed||0),0)||0;
    const onboarded=records.filter(r=>r.status==='Onboarded').reduce((s,r)=>s+(r.deployed||0),0);
    const inprog=records.filter(r=>r.status==='Onboarding In Progress').reduce((s,r)=>s+(r.deployed||0),0);
    const computed: Record<string,number> = {
      hq: Math.max(0,total-onboarded-inprog-Math.round(total*0.03)-Math.round(total*0.05)-Math.round(total*0.04)),
      distrib: Math.round(total*0.04), testing: Math.round(total*0.05),
      promenade: records.filter(r=>r.status==='Approved').length,
      customer: onboarded, faulty: Math.round(total*0.03),
    };
    setEstateCache(computed);
    await api.saveEstate(computed);
    toastMsg('Estate computed from records.');
  }
  async function resetEstate(){
    const z: Record<string,number> = {};
    DISPOSITIONS.forEach(d=>{z[d.key]=0;});
    setEstateCache(z);
    await api.saveEstate(z);
    toastMsg('Estate reset to zero.');
  }
  function toggleEstateEdit(){ setEstateEditMode(!estateEditMode); }
  async function commitEstateEdits(){
    // read inputs from the DOM
    const inputs=document.querySelectorAll('#estateRows .estate-input');
    const map: Record<string,number> = {...estateCache};
    inputs.forEach((inp:any)=>{
      const key=inp.dataset.key; const val=parseInt(inp.value,10);
      if(!isNaN(val)&&val>=0) map[key]=val;
    });
    setEstateCache(map);
    await api.saveEstate(map);
    setEstateEditMode(false);
    toastMsg('Estate updated.');
  }
  function editEstateSingle(key:string){
    if(estateEditMode)return;
    // turn the clicked span into an input
    const span=document.querySelector(`#estateRows [data-key="${key}"]`);
    if(!span||span.querySelector('input'))return;
    const cur=span.textContent?.trim()||'0';
    span.innerHTML=`<input type="number" min="0" value="${cur}" class="estate-input" data-key="${key}" style="width:${Math.max(40,(cur.length*12)+16)}px" onkeydown="if(event.key==='Enter'){document.getElementById('estate-save-btn')?.click()}" onblur="document.getElementById('estate-save-btn')?.click()">`;
    (span.querySelector('input') as HTMLInputElement)?.focus();
    // temporary: clicking save button commits
  }
  async function commitEstateSingle(key:string,val:number){
    const map={...estateCache,[key]:val};
    setEstateCache(map);
    await api.saveEstate(map);
    setEstateEditMode(false);
    toastMsg(`Estate "${DISPOSITIONS.find(d=>d.key===key)?.label||key}" → ${val}`);
  }

  function toastMsg(msg:string){ setToast(msg); setTimeout(()=>setToast(''),2800); }

  // ── EXPORT ──
  function exportCSV(){
    const headers=['Merchant Name','Merchant ID','Status','Source','PDQs Requested','PDQs Deployed','Notes'];
    const rows=records.map(r=>[r.name,r.mid,r.status,r.source,r.requested,r.deployed,r.notes]);
    const csv=[headers,...rows].map(r=>r.map(v=>`"${(v||'').toString().replace(/"/g,'""')}"`).join(',')).join('\n');
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download='pdq_records.csv'; a.click();
    toastMsg('CSV downloaded.');
  }
  function downloadTemplate(){
    const csv=`Merchant Name,Merchant ID,Status,Source,PDQs Requested,PDQs Deployed,Notes\nSample Merchant,MID-001,Onboarded,NEO,5,5,Example note`;
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download='pdq_template.csv'; a.click();
  }

  // ── DERIVED ──
  const top5=[...records].sort((a,b)=>(b.requested||0)-(a.requested||0)).slice(0,5);
  const filtered=records.filter(r=>
    (r.name||'').toLowerCase().includes(search.toLowerCase())||
    (r.mid||'').toLowerCase().includes(search.toLowerCase())||
    (r.status||'').toLowerCase().includes(search.toLowerCase())
  );
  const editRecord = editId ? records.find(r=>r.id===editId) : null;

  // ── RENDER ──
  return (
    <>
    {/* HEADER */}
    <div className="header">
      <div className="header-left">
        <div className="header-logo">PDQ</div>
        <div className="header-title">PDQ Onboarding Request</div>
      </div>
      <div className="header-right">
        <span className="header-date" id="headerDate"></span>
        <span className="confidential-badge">Confidential</span>
        <button onClick={async () => { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }}
          style={{ background: 'rgba(255,255,255,.15)', border: '1px solid rgba(255,255,255,.3)', color: '#fff', padding: '4px 12px', borderRadius: 4, fontSize: 11, cursor: 'pointer', fontWeight: 500 }}>
          <i className="ti ti-logout" style={{ fontSize: 13, marginRight: 4 }}></i>Logout
        </button>
      </div>
    </div>

    {/* NAV */}
    <nav className="nav">
      {[{id:'page1',icon:'ti-layout-dashboard',label:'Overview'},
        {id:'page2',icon:'ti-building-store',label:'Merchant Details'},
        {id:'page3',icon:'ti-forms',label:'Add / Import Data'},
      ].map(tab=>(
        <button key={tab.id} className={`nav-tab${page===tab.id?' active':''}`} onClick={()=>setPage(tab.id)}>
          <i className={`ti ${tab.icon}`} style={{fontSize:14,marginRight:5}}></i>{tab.label}
        </button>
      ))}
    </nav>

    {/* PAGE 1: OVERVIEW */}
    {page==='page1'&&<div className="page active">
      <div className="toolbar">
        <span style={{fontSize:13,color:'var(--text-muted)'}}>Last refreshed: <strong id="refreshTime"></strong></span>
        <div className="toolbar-spacer"></div>
        <button className="btn" onClick={()=>{api.load();toastMsg('Dashboard refreshed.');setHeaderDate();}}><i className="ti ti-refresh"></i> Refresh</button>
        <button className="btn btn-primary" onClick={openAddModal}><i className="ti ti-plus"></i> Add Record</button>
      </div>
      <div className="kpi-grid">
        {[{cls:'orange',label:'Approved Requests',src:'CRM',val:c.approved},
          {cls:'green',label:'Onboarded',src:'NEO',val:c.onboarded},
          {cls:'red',label:'Rejected',src:'CRM',val:c.rejected},
          {cls:'blue',label:'Onboarding In Progress',src:'NEO',val:c.inprogress},
          {cls:'green',label:'Merchants Onboarded',src:'NEO',val:c.onboarded},
          {cls:'orange',label:'Total PDQs Deployed',src:'NEO / CRM',val:c.deployed},
          {cls:'amber',label:'Pending Commercial Approval',src:'CRM',val:c.pending},
        ].map((k,i)=>(
          <div key={i} className={`kpi-card ${k.cls}`}>
            <div className="kpi-label">{k.label}</div>
            <div className="kpi-value">{k.val}</div>
            <div className="kpi-source">Source: {k.src}</div>
          </div>
        ))}
      </div>
      <div className="two-col">
        <div className="card">
          <div className="card-title">Onboarding Status Summary</div>
          {[{dot:'var(--orange)',key:'Approved Requests — CRM',val:c.approved},
            {dot:'var(--green)',key:'Successfully Onboarded — NEO',val:c.onboarded},
            {dot:'var(--red)',key:'Rejected — CRM',val:c.rejected},
            {dot:'var(--amber)',key:'Pending Commercial Approval — CRM',val:c.pending},
            {dot:'var(--orange)',key:'Total PDQs Deployed — NEO / CRM',val:c.deployed},
          ].map((s,i)=>(
            <div key={i} className="summary-row">
              <span><span className="dot" style={{background:s.dot}}></span><span className="summary-key">{s.key}</span></span>
              <span className="summary-val">{s.val}</span>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-title">Pipeline Breakdown</div>
          <div style={{position:'relative',height:200}}><canvas id="donutChart"></canvas></div>
          <div id="donutLegend" style={{display:'flex',flexWrap:'wrap',gap:10,marginTop:10,fontSize:12,color:'var(--text-muted)'}}></div>
        </div>
      </div>
      <div className="card" style={{marginBottom:20}}>
        <div className="card-title">PDQs Requested vs Deployed</div>
        <div style={{position:'relative',height:260}}><canvas id="overviewBarChart"></canvas></div>
      </div>
      <div className="card">
        <div className="card-title">Request Breakdown</div>
        <div className="table-wrap"><table>
          <thead><tr><th>Category</th><th>Count</th><th>Source</th><th>Notes</th></tr></thead>
          <tbody>
            {[{cat:'Approved',count:c.approved,source:'NEO / CRM',notes:'Ready for onboarding'},
              {cat:'Onboarded',count:c.onboarded,source:'NEO / CRM',notes:'Devices deployed'},
              {cat:'Rejected',count:c.rejected,source:'CRM',notes:'Missing documents or POS form'},
              {cat:'Onboarding In Progress',count:c.inprogress,source:'NEO',notes:'Configuration active'},
              {cat:'Pending Commercial Approval',count:c.pending,source:'CRM',notes:'Awaiting sign-off'},
            ].map((r,i)=>(
              <tr key={i}><td style={{fontWeight:500}}>{r.cat}</td><td>{r.count}</td><td><span className="badge badge-blue" style={{fontSize:10}}>{r.source}</span></td><td style={{color:'var(--text-muted)',fontSize:12}}>{r.notes}</td></tr>
            ))}
          </tbody>
        </table></div>
      </div>
    </div>}

    {/* PAGE 2: MERCHANT DETAILS */}
    {page==='page2'&&<div className="page active">
      <div className="card" style={{marginBottom:20}}>
        <div className="card-title">Top 5 Merchants by PDQ Devices Requested</div>
        <div className="table-wrap"><table>
          <thead><tr><th>Rank</th><th>Merchant Name</th><th>Merchant ID</th><th>PDQs Requested</th><th>PDQs Deployed</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {top5.map((r,i)=>(
              <tr key={r.id}>
                <td style={{color:'var(--text-hint)',fontSize:12}}>{i+1}</td>
                <td style={{fontWeight:500}}>{r.name||'—'}</td>
                <td style={{color:'var(--text-muted)',fontSize:12}}>{r.mid||'—'}</td>
                <td>{r.requested||0}</td><td>{r.deployed||0}</td>
                <td><span className={`badge ${STATUS_COLORS[r.status]||'badge-orange'} status-badge`} onClick={()=>quickStatus(r.id)} title="Click to change status">{r.status||'—'}</span></td>
                <td><button onClick={()=>openEditModal(r.id)} style={{background:'none',border:'none',cursor:'pointer',color:'var(--blue)',fontSize:14,padding:'2px 4px'}} title="Edit"><i className="ti ti-pencil"></i></button></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>
      <div className="two-col">
        <div className="card">
          <div className="card-title">PDQ Device Position — Estate Overview</div>
          <div id="estateRows">
            {DISPOSITIONS.map(d=>{
              const val=estateCache[d.key]??0;
              const maxC=Math.max(...DISPOSITIONS.map(dd=>estateCache[dd.key]??0),1);
              const pct=Math.round((val/maxC)*100);
              const isFaulty=d.key==='faulty';
              return (
                <div key={d.key} className="estate-row">
                  <div className="estate-meta">
                    <span className="estate-name">{d.label}{isFaulty&&val>0?' ⚠':''}</span>
                    {estateEditMode?(
                      <input type="number" min="0" defaultValue={val} className="estate-input" data-key={d.key}
                        style={{width:Math.max(40,(String(val).length*12)+16)}} />
                    ):(
                      <span className="estate-count estate-editable" data-key={d.key}
                        style={{color:isFaulty&&val>0?'var(--red)':'var(--text-muted)'}}
                        onClick={()=>{if(!estateEditMode) editEstateSingle(d.key);}} title="Click to edit">{val}</span>
                    )}
                  </div>
                  <div className="bar-track"><div className="bar-fill" style={{width:`${pct}%`,background:isFaulty&&val>0?'var(--red)':d.color}}></div></div>
                </div>
              );
            })}
          </div>
          <div style={{display:'flex',gap:8,marginTop:10,flexWrap:'wrap'}}>
            <button id="estate-save-btn" className={`btn${estateEditMode?' btn-primary':''}`} style={{fontSize:11}} onClick={()=>{if(estateEditMode) commitEstateEdits(); else toggleEstateEdit();}}>
              <i className={`ti ${estateEditMode?'ti-check':'ti-pencil'}`}></i> {estateEditMode?'Save Estate':'Edit Estate'}
            </button>
            <button className="btn" style={{fontSize:11}} onClick={computeEstate}><i className="ti ti-calculator"></i> Compute from Records</button>
            <button className="btn" style={{fontSize:11}} onClick={resetEstate}><i className="ti ti-refresh"></i> Reset to Zero</button>
          </div>
        </div>
        <div className="card">
          <div className="card-title">Device Distribution Chart</div>
          <div style={{position:'relative',height:260}}><canvas id="estateChart"></canvas></div>
        </div>
      </div>
    </div>}

    {/* PAGE 3: ADD / IMPORT */}
    {page==='page3'&&<div className="page active">
      <div className="toolbar">
        <div className="toolbar-spacer"></div>
        <button className="btn" onClick={exportCSV}><i className="ti ti-download"></i> Export CSV</button>
      </div>
      <div className="two-col">
        <div className="card">
          <div className="card-title">Add Single Record</div>
          {formMsg&&<div className={`alert show ${formMsg.cls}`}><i className={`ti ${formMsg.cls==='alert-success'?'ti-check':'ti-alert-circle'}`}></i> {formMsg.msg}</div>}
          <form onSubmit={submitForm} ref={formRef}>
            <div className="form-section">
              <div className="form-section-title">Request Details</div>
              <div className="field"><label>Merchant Name</label><input type="text" name="f-name" placeholder="e.g. Acme Ltd" /></div>
              <div className="field"><label>Merchant ID</label><input type="text" name="f-mid" placeholder="e.g. MID-006" /></div>
              <div className="field"><label>Status</label><select name="f-status" defaultValue=""><option value="">Select status…</option><option>Approved</option><option>Onboarded</option><option>Rejected</option><option>Onboarding In Progress</option><option>Pending Commercial Approval</option></select></div>
              <div className="field"><label>Source System</label><select name="f-source" defaultValue=""><option value="">Select source…</option><option>CRM</option><option>NEO</option><option>IMS</option><option>NEO / CRM</option></select></div>
            </div>
            <div className="form-section">
              <div className="form-section-title">Device Details</div>
              <div style={{display:'flex',gap:12}}>
                <div className="field" style={{flex:1}}><label>PDQs Requested</label><input type="number" name="f-requested" min="0" placeholder="0" /></div>
                <div className="field" style={{flex:1}}><label>PDQs Deployed</label><input type="number" name="f-deployed" min="0" placeholder="0" /></div>
              </div>
            </div>
            <div className="field" style={{marginTop:14}}><label>Notes</label><textarea name="f-notes" placeholder="Optional notes…"></textarea></div>
            <div style={{display:'flex',gap:10,marginTop:4}}>
              <button type="submit" className="btn btn-primary"><i className="ti ti-check"></i> Add Record</button>
              <button type="button" className="btn" onClick={()=>formRef.current?.reset()}>Clear</button>
            </div>
          </form>
        </div>
        <div>
          <div className="card" style={{marginBottom:16}}>
            <div className="card-title">Import from File</div>
            {uploadMsg&&<div className={`alert show ${uploadMsg.cls}`}><i className={`ti ${uploadMsg.cls==='alert-success'?'ti-check':'ti-alert-circle'}`}></i> {uploadMsg.msg}</div>}
            <label className="upload-zone">
              <input type="file" accept=".csv,.xlsx" style={{display:'none'}} onChange={handleFileUpload} />
              <i className="ti ti-upload"></i>
              <p>Click to upload CSV or Excel file</p>
              <span>Upserts by Merchant ID — existing records are updated</span>
            </label>
          </div>
          <div className="card">
            <div className="card-title" style={{marginBottom:12}}>Expected Column Format</div>
            <div className="table-wrap"><table>
              <thead><tr><th>Column</th><th>Example Value</th></tr></thead>
              <tbody>
                <tr><td>Merchant Name</td><td>Acme Ltd</td></tr>
                <tr><td>Merchant ID</td><td>MID-001</td></tr>
                <tr><td>Status</td><td>Onboarded</td></tr>
                <tr><td>Source</td><td>NEO</td></tr>
                <tr><td>PDQs Requested</td><td>5</td></tr>
                <tr><td>PDQs Deployed</td><td>4</td></tr>
                <tr><td>Notes</td><td>Activated Q2</td></tr>
              </tbody>
            </table></div>
            <button className="btn" style={{marginTop:12}} onClick={downloadTemplate}><i className="ti ti-download"></i> Download Template</button>
          </div>
        </div>
      </div>
      <div className="card" style={{marginTop:20}}>
        <div className="card-title" style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
          <span>All Records</span>
          <div style={{display:'flex',gap:8}}>
            <input type="text" className="search-input" placeholder="Search by name, MID, or status…" value={search} onChange={e=>setSearch(e.target.value)} style={{padding:'6px 12px',border:'1px solid var(--border)',borderRadius:'var(--radius-sm)',fontSize:13,width:260}} />
            <button className="btn btn-primary" onClick={openAddModal}><i className="ti ti-plus"></i> Add</button>
          </div>
        </div>
        {filtered.length===0?(
          <div style={{textAlign:'center',padding:40,color:'var(--text-hint)',fontSize:14}}>
            {records.length===0?'No records yet. Upload a CSV or add a record to get started.':'No records match your search.'}
          </div>
        ):(
          <div className="table-wrap"><table>
            <thead><tr><th>#</th><th>Name</th><th>Merchant ID</th><th>Status</th><th>Source</th><th>Requested</th><th>Deployed</th><th>Notes</th><th></th></tr></thead>
            <tbody>
              {filtered.map((r,i)=>(
                <tr key={r.id}>
                  <td style={{color:'var(--text-hint)',fontSize:12}}>{i+1}</td>
                  <td style={{fontWeight:500}}>{r.name||'—'}</td>
                  <td style={{color:'var(--text-muted)',fontSize:12}}>{r.mid||'—'}</td>
                  <td><span className={`badge ${STATUS_COLORS[r.status]||'badge-orange'} status-badge`} onClick={()=>quickStatus(r.id)} title="Click to change status">{r.status||'—'}</span></td>
                  <td><span className="badge badge-blue" style={{fontSize:10}}>{r.source||'—'}</span></td>
                  <td>{r.requested||0}</td><td>{r.deployed||0}</td>
                  <td style={{color:'var(--text-muted)',fontSize:12,maxWidth:140,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{r.notes||'—'}</td>
                  <td>
                    <button onClick={()=>openEditModal(r.id)} style={{background:'none',border:'none',cursor:'pointer',color:'var(--blue)',fontSize:14,padding:'2px 4px'}} title="Edit"><i className="ti ti-pencil"></i></button>
                    <button onClick={()=>deleteRecord(r.id)} style={{background:'none',border:'none',cursor:'pointer',color:'var(--text-hint)',fontSize:14,padding:'2px 4px'}} title="Delete"><i className="ti ti-trash"></i></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
    </div>}

    {/* MODAL */}
    {modalOpen&&<div className="modal-overlay open" onClick={closeModal}>
      <div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="modal-header">
          <h2>{editId?'Edit MerchantRecord':'Add New MerchantRecord'}</h2>
          <button className="modal-close" onClick={closeModal}><i className="ti ti-x"></i></button>
        </div>
        <form onSubmit={submitModal}>
          <div className="form-grid">
            <div className="field"><label>Merchant Name</label><input type="text" name="m-name" placeholder="e.g. Acme Ltd" defaultValue={editRecord?.name||''} /></div>
            <div className="field"><label>Merchant ID</label><input type="text" name="m-mid" placeholder="e.g. MID-006" defaultValue={editRecord?.mid||''} /></div>
            <div className="field"><label>Status</label><select name="m-status" defaultValue={editRecord?.status||''}>
              <option value="">Select status…</option><option>Approved</option><option>Onboarded</option><option>Rejected</option><option>Onboarding In Progress</option><option>Pending Commercial Approval</option>
            </select></div>
            <div className="field"><label>Source System</label><select name="m-source" defaultValue={editRecord?.source||''}>
              <option value="">Select source…</option><option>CRM</option><option>NEO</option><option>IMS</option><option>NEO / CRM</option>
            </select></div>
            <div className="field"><label>PDQs Requested</label><input type="number" name="m-requested" min="0" placeholder="0" defaultValue={editRecord?.requested||0} /></div>
            <div className="field"><label>PDQs Deployed</label><input type="number" name="m-deployed" min="0" placeholder="0" defaultValue={editRecord?.deployed||0} /></div>
          </div>
          <div className="field" style={{marginTop:14}}><label>Notes</label><textarea name="m-notes" placeholder="Optional notes…" defaultValue={editRecord?.notes||''}></textarea></div>
          <div className="modal-footer">
            <button type="button" className="btn" onClick={closeModal}>Cancel</button>
            <button type="submit" className="btn btn-primary"><i className={`ti ${editId?'ti-pencil':'ti-check'}`}></i> {editId?'Save Changes':'Add Record'}</button>
          </div>
        </form>
      </div>
    </div>}

    {/* TOAST */}
    {toast&&<div className="toast show"><i className="ti ti-check" style={{color:'#6ee7b7'}}></i> {toast}</div>}

    <footer>Confidential &nbsp;|&nbsp; PDQ Onboarding Request &nbsp;|&nbsp; POS Merchant Operations</footer>
    </>
  );
}

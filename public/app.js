const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];const S={rows:[],cols:[],name:'',source:'',type:'csv',datasets:[],runs:[],active:null,file:null,undo:[],redo:[],notebookId:null,transformations:[],workspaces:[],activeWorkspace:null,qualityRules:[]};const labels={overview:'Analytics overview',datasets:'Data sources',grid:'Editable data grid',clean:'Data preparation',explore:'Explore & EDA',sql:'SQL studio',ml:'Machine learning lab',python:'Python studio',dashboards:'Dashboard studio',insights:'AI insights',reports:'Reports & history'};function toast(t){let e=$('#toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',2600)}function go(v){$$('.view').forEach(e=>e.hidden=true);$('#'+v).hidden=false;$('#heading').textContent=labels[v];$('#crumb').textContent='WORKSPACE / '+v.toUpperCase();$$('[data-view]').forEach(e=>e.classList.toggle('active',e.dataset.view===v));if(v==='grid')gridRender();if(v==='sql')initJoinBuilder();if(v==='ml')initMLLab();if(v==='python')loadNotebooks();if(v==='explore')eda();if(v==='clean'){cleanView();initTransformBuilder();renderQualityRules();}if(v==='dashboards'){dashboard();initDashboardBuilder();}if(v==='datasets')library()}$$('[data-view]').forEach(e=>e.onclick=x=>{x.preventDefault();go(e.dataset.view)});$$('[data-go]').forEach(e=>e.onclick=()=>go(e.dataset.go));function cast(s){if(s==='')return null;let n=Number(s);if(Number.isFinite(n)&&s.trim()!=='')return n;if(['true','false'].includes(s.toLowerCase()))return s.toLowerCase()==='true';return s}function parseCSV(t,delimiter=','){let a=[],r=[],v='',q=false;for(let i=0;i<t.length;i++){let c=t[i];if(c==='"'&&q&&t[i+1]==='"'){v+='"';i++}else if(c==='"')q=!q;else if(c===delimiter&&!q){r.push(v);v=''}else if((c==='\n'||c==='\r')&&!q){if(c==='\r'&&t[i+1]==='\n')i++;r.push(v);if(r.some(x=>x!==''))a.push(r);r=[];v=''}else v+=c}r.push(v);if(r.some(x=>x!==''))a.push(r);let raw=(a.shift()||[]).map((x,i)=>x.trim()||'field_'+i),used=new Set(),cols=raw.map((name)=>{let c=name,k=2;while(used.has(c))c=name+'_'+k++;used.add(c);return c});return{cols,rows:a.map(x=>Object.fromEntries(cols.map((c,i)=>[c,cast(x[i]??'')])))}}function prof(){let miss=0,total=S.rows.length*S.cols.length,fields=S.cols.map(c=>{let v=S.rows.map(r=>r[c]),ok=v.filter(x=>x!==null&&x!==undefined&&x!==''),n=ok.filter(x=>typeof x==='number').sort((a,b)=>a-b);miss+=v.length-ok.length;const mean=n.length?n.reduce((a,b)=>a+b,0)/n.length:null,quantile=q=>{if(!n.length)return null;const x=(n.length-1)*q,i=Math.floor(x),f=x-i;return n[i]+((n[Math.min(i+1,n.length-1)]-n[i])*f)},q1=quantile(.25),q3=quantile(.75),iqr=q1===null?null:q3-q1,median=quantile(.5);return{name:c,type:n.length===ok.length&&n.length?'numeric':'text',missing:v.length-ok.length,unique:new Set(ok.map(String)).size,count:ok.length,min:n.length?n[0]:null,max:n.length?n[n.length-1]:null,mean,median,standardDeviation:mean===null?null:Math.sqrt(n.reduce((a,b)=>a+(b-mean)**2,0)/n.length),outliers:iqr===null?0:n.filter(x=>x<q1-1.5*iqr||x>q3+1.5*iqr).length}});return{fields,missing:miss,quality:total?Math.round((total-miss)/total*100):0,duplicates:S.rows.length-new Set(S.rows.map(r=>JSON.stringify(r))).size}}function esc(s){return String(s??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}function table(rows,cols){return `<div class="table-wrap"><table><thead><tr>${cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0,100).map(r=>`<tr>${cols.map(c=>`<td>${esc(r[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="muted" style="font-size:11px">Showing ${Math.min(rows.length,100)} of ${rows.length} rows</p>`}function loadSample(){S.cols=['Order Date','Region','Category','Revenue','Profit','Units'];let a=[['2026-01-03','North','Technology',12400,3100,18],['2026-01-05','West','Furniture',8300,1120,12],['2026-01-08','South','Office Supplies',4200,840,35],['2026-01-12','East','Technology',18700,5100,22],['2026-02-02','North','Furniture',7600,950,9],['2026-02-07','West','Technology',22100,6600,31],['2026-02-12','South','Office Supplies',5300,1020,41],['2026-02-19','East','Furniture',9100,1400,14],['2026-03-01','North','Technology',26300,7900,38],['2026-03-04','West','Office Supplies',6100,1320,48],['2026-03-11','South','Technology',15900,4200,25],['2026-03-18','East','Furniture',11200,1800,17]];S.rows=a.map(x=>Object.fromEntries(S.cols.map((c,i)=>[c,x[i]])));S.name='Retail sales sample';S.source='Built-in sample';S.type='sample';S.transformations=[];S.qualityRules=[];S.notebookId=null;S.undo=[];S.redo=[];render();toast('Sample dataset loaded')}
async function importFile(f){if(!f)return;if(f.size>5e6)return toast('File exceeds 5 MB limit');try{let cols,rows,ext=f.name.split('.').pop().toLowerCase();if(ext==='json'){let text=await f.text();let j=JSON.parse(text);if(!Array.isArray(j)||!j.length||!j.every(x=>x&&typeof x==='object'&&!Array.isArray(x)))throw Error('JSON must be a non-empty array of objects');cols=[...new Set(j.flatMap(x=>Object.keys(x)))];if(!cols.length)throw Error('JSON objects contain no fields');rows=j.map(x=>Object.fromEntries(cols.map(c=>[c,x[c]??null])))}else if(ext==='xlsx'){if(!window.XLSX)throw Error('Excel parser unavailable');const wb=XLSX.read(await f.arrayBuffer(),{type:'array',cellDates:true});const sheet=wb.Sheets[wb.SheetNames[0]];const data=XLSX.utils.sheet_to_json(sheet,{defval:null,raw:true});if(!data.length)throw Error('First worksheet is empty');cols=[...new Set(data.flatMap(x=>Object.keys(x)))];rows=data.map(x=>Object.fromEntries(cols.map(c=>[c,x[c]??null])))}else{const text=await f.text();({cols,rows}=parseCSV(text,ext==='tsv'?'\t':','))}if(!cols.length||!rows.length)throw Error('No tabular data found');if(cols.length>100||rows.length>50000)throw Error('Maximum 100 columns and 50,000 rows');Object.assign(S,{cols,rows,name:f.name.replace(/\.[^.]+$/,''),source:f.name,type:ext,active:null,file:f,transformations:[],qualityRules:[],notebookId:null,undo:[],redo:[]});render();$('#status').textContent=`Imported ${rows.length} rows × ${cols.length} columns`;go('explore')}catch(e){$('#status').textContent=e.message;toast('Import failed')}}$('#file').onchange=e=>importFile(e.target.files[0]);$('#drop').ondragover=e=>e.preventDefault();$('#drop').ondrop=e=>{e.preventDefault();importFile(e.dataTransfer.files[0])};
function render(){let p=prof();$('#metrics').innerHTML=[['Datasets',S.datasets.length],['Rows analyzed',S.rows.length.toLocaleString()],['Completeness',S.rows.length?p.quality+'%':'—'],['Analysis runs',S.runs.length]].map(([a,b])=>`<div class="panel" style="padding:15px"><div class="muted" style="font-size:11px">${a}</div><div class="metric">${b}</div></div>`).join('');$('#recent').innerHTML=S.datasets.length?S.datasets.slice(0,5).map(d=>`<div style="display:flex;justify-content:space-between;padding:11px 0;border-bottom:1px solid var(--line)"><span><b>${esc(d.name)}</b><small class="muted"> · ${d.row_count} rows</small></span><button class="btn" data-open="${d.id}">Open</button></div>`).join(''):'No saved datasets yet. Import a file to begin.';library();if(!$('#explore').hidden)eda();cleanView();renderQualityRules();dashboard();history()}
async function refresh(){try{let r=await fetch('/api/datasets'+(S.activeWorkspace?'?workspace_id='+S.activeWorkspace:''));if(r.ok)S.datasets=(await r.json()).datasets||[]}catch(e){}render()}async function save(){
 if(!S.rows.length)return toast('Load a dataset first');
 let createdId=null,finalized=false;
 try{
  const meta=await fetch('/api/datasets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({defer_rows:true,name:S.name,source_name:S.source,file_type:S.type,workspace_id:S.activeWorkspace,columns:S.cols,row_count:S.rows.length,sample_rows:S.rows.slice(0,100)})});
  const mj=await meta.json();if(!meta.ok)throw Error(mj.error||'Could not start dataset upload');
  createdId=mj.dataset.id;S.active=createdId;S.notebookId=null;
  const batches=[];for(let start=0;start<S.rows.length;start+=500)batches.push({start,rows:S.rows.slice(start,start+500)});
  for(let i=0;i<batches.length;i+=4){
   const group=batches.slice(i,i+4);
   const results=await Promise.all(group.map(async batch=>{const r=await fetch('/api/dataset-rows',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'append',dataset_id:createdId,start_index:batch.start,rows:batch.rows})});const j=await r.json();if(!r.ok)throw Error(j.error||'A dataset batch failed');return j}));
   const done=Math.min(S.rows.length,Math.max(...group.map(x=>x.start+x.rows.length)));
   if($('#status'))$('#status').textContent='Saving dataset rows: '+done.toLocaleString()+' / '+S.rows.length.toLocaleString();
  }
  const finish=await fetch('/api/dataset-rows',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'finalize',dataset_id:createdId,transformations:S.transformations})});
  const fj=await finish.json();if(!finish.ok)throw Error(fj.error||'Dataset finalization failed');finalized=true;
  if(S.file){const fd=new FormData();fd.append('file',S.file,S.file.name);const fr=await fetch('/api/dataset-file?dataset_id='+createdId,{method:'POST',body:fd});const fj=await fr.json();if(!fr.ok)throw Error(fj.error||'Dataset saved, but original file storage failed')}
  await refresh();await loadNotebooks();toast('Dataset saved and verified · '+S.rows.length.toLocaleString()+' rows');
 }catch(e){
  if(createdId&&!finalized){try{await fetch('/api/datasets?id='+createdId,{method:'DELETE'})}catch(_){}S.active=null;}
  toast('Dataset save failed: '+String(e.message||e).slice(0,160));
 }
}async function openDataset(id){try{let r=await fetch('/api/datasets?id='+id),j=await r.json();if(!r.ok)throw Error(j.error);let d=j.dataset,all=[],cursor=-1;while(true){const pr=await fetch('/api/dataset-rows?dataset_id='+id+'&limit=1000&after='+cursor),pj=await pr.json();if(!pr.ok)throw Error(pj.error||'Row load failed');all.push(...pj.rows);if(pj.next_cursor===null||pj.next_cursor===undefined)break;cursor=pj.next_cursor;if(all.length>=50000)break}try{const hr=await fetch('/api/analysis-runs?dataset_id='+id),hj=hr.ok?await hr.json():{runs:[]};const lineage=(hj.runs||[]).find(x=>x.analysis_type==='transformation_pipeline');S.transformations=lineage?.result_json?.transformations||[];S.qualityRules=[];S.transformations.forEach(t=>{if(t.operation==='add_quality_rule'&&t.rule)S.qualityRules.push(t.rule);if(t.operation==='remove_quality_rule'&&t.rule){const i=S.qualityRules.findIndex(r=>JSON.stringify(r)===JSON.stringify(t.rule));if(i>=0)S.qualityRules.splice(i,1)}})}catch(e){S.transformations=[];S.qualityRules=[]}Object.assign(S,{cols:d.columns_json,rows:all,name:d.name,source:d.source_name,type:d.file_type,active:d.id,activeWorkspace:d.workspace_id||null,file:null,notebookId:null,undo:[],redo:[]});render();await loadWorkspaces();await loadNotebooks();go('explore')}catch(e){toast('Unable to open dataset')}}async function delDataset(id){if(!confirm('Delete this saved dataset?'))return;let r=await fetch('/api/datasets?id='+id,{method:'DELETE'});if(r.ok)refresh();else toast('Delete failed')}
function library(){$('#library').innerHTML=S.datasets.length?S.datasets.map(d=>`<div style="display:flex;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--line);gap:10px"><span><b>${esc(d.name)}</b><div class="muted" style="font-size:11px">${esc(d.source_name)} · ${d.row_count} rows · ${d.column_count} columns</div></span><span><button class="btn" data-open="${d.id}">Open</button> <button class="btn" data-del="${d.id}">Delete</button></span></div>`).join(''):'<p class="muted">No saved datasets. Import a file and click Save dataset.</p>';$$('[data-open]').forEach(b=>b.onclick=()=>openDataset(b.dataset.open));$$('[data-del]').forEach(b=>b.onclick=()=>delDataset(b.dataset.del));if(S.rows.length&&!$('#saveDataset')){}if(S.rows.length&&!$('#saveDataset')){let b=document.createElement('button');b.id='saveDataset';b.className='btn btn-primary';b.textContent='Save current dataset';b.onclick=save;$('#library').prepend(b)}}
function pushUndo(){if(!S.undo)S.undo=[];if(!S.redo)S.redo=[];S.undo.push({rows:JSON.parse(JSON.stringify(S.rows)),cols:[...S.cols],transformations:JSON.parse(JSON.stringify(S.transformations||[]))});if(S.undo.length>20)S.undo.shift();S.redo=[]}
function undoData(){if(!S.undo?.length)return toast('Nothing to undo');S.redo.push({rows:JSON.parse(JSON.stringify(S.rows)),cols:[...S.cols],transformations:JSON.parse(JSON.stringify(S.transformations||[]))});const snap=S.undo.pop();S.rows=snap.rows;S.cols=snap.cols||S.cols;S.transformations=snap.transformations;render();initTransformBuilder();toast('Last data change undone')}
function redoData(){if(!S.redo?.length)return toast('Nothing to redo');S.undo.push({rows:JSON.parse(JSON.stringify(S.rows)),cols:[...S.cols],transformations:JSON.parse(JSON.stringify(S.transformations||[]))});const snap=S.redo.pop();S.rows=snap.rows;S.cols=snap.cols||S.cols;S.transformations=snap.transformations;render();initTransformBuilder();toast('Data change restored')}
function renderQualityRules(){
 if(!S.rows.length){$('#qualityRuleList').textContent='Load a dataset to define validation rules.';return}
 $('#qualityColumn').innerHTML=S.cols.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');
 if(!S.qualityRules)S.qualityRules=[];
 $('#qualityRuleList').innerHTML=S.qualityRules.length?S.qualityRules.map((r,i)=>'<div style="display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid var(--line)"><span>'+esc(r.column)+' · '+esc(r.type)+' '+esc(r.value||'')+'</span><button class="btn" data-remove-quality="'+i+'">Remove</button></div>').join(''):'<span class="muted">No rules added yet.</span>';
 $$('[data-remove-quality]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.removeQuality),rule=S.qualityRules.splice(i,1)[0];S.transformations.push({operation:'remove_quality_rule',rule,at:new Date().toISOString()});renderQualityRules()});
 $('#addQualityRule').onclick=()=>{
  const column=$('#qualityColumn').value,type=$('#qualityType').value,value=$('#qualityValue').value.trim();
  if(['min','max'].includes(type)&&(!value||!Number.isFinite(Number(value))))return toast('Enter a valid numeric threshold');
  if(type==='allowed'&&!value)return toast('Enter one or more allowed values separated by commas');
  const rule={column,type,value};S.qualityRules.push(rule);S.transformations.push({operation:'add_quality_rule',rule,at:new Date().toISOString()});$('#qualityValue').value='';renderQualityRules();toast('Validation rule added');
 };
 $('#runQualityRules').onclick=()=>{
  if(!S.qualityRules.length)return toast('Add at least one validation rule');
  const results=S.qualityRules.map(rule=>{
   let failures=[],seen=new Set(),allowed=rule.type==='allowed'?new Set(rule.value.split(',').map(x=>x.trim())):null;
   S.rows.forEach((row,i)=>{const v=row[rule.column];let bad=false;
    if(rule.type==='not_null')bad=v===null||v===undefined||v==='';
    if(rule.type==='unique'){const k=String(v??'');if(seen.has(k))bad=true;else seen.add(k)}
    if(rule.type==='min')bad=typeof v!=='number'||v<Number(rule.value);
    if(rule.type==='max')bad=typeof v!=='number'||v>Number(rule.value);
    if(rule.type==='allowed')bad=!allowed.has(String(v??''));
    if(bad)failures.push(i+1);
   });
   return {column:rule.column,type:rule.type,value:rule.value,failed:failures.length,total:S.rows.length,rows:failures.slice(0,10)};
  });
  const failed=results.filter(x=>x.failed>0).length;$('#qualityResults').innerHTML=results.map(r=>'<div style="padding:9px 0;border-bottom:1px solid var(--line);font-size:12px"><b>'+esc(r.column)+' · '+esc(r.type)+'</b> — '+r.failed+'/'+r.total+' failures <span class="tag">'+(r.failed?'Needs review':'Passed')+'</span>'+(r.failed?'<div class="muted" style="font-size:10px">Failing row numbers: '+r.rows.join(', ')+(r.failed>10?' …':'')+'</div>':'')+'</div>').join('')+'<div class="muted" style="font-size:11px;margin-top:8px">'+(failed?'Some rules failed. Review the flagged rows before publishing.':'All configured rules passed for this dataset.')+'</div>';
  S.transformations.push({operation:'quality_validation',failed_rules:failed,total_rules:results.length,results,at:new Date().toISOString()});
 };
}
function initTransformBuilder(){
 if(!$('#transformColumn'))return;
 const options=S.cols.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');
 $('#transformColumn').innerHTML=options;$('#transformColumn2').innerHTML=options;
 $('#transformOperator').hidden=$('#transformColumn2').hidden=true;
 const update=()=>{const op=$('#transformAction').value;const derived=['derive','date_year','date_month','date_day'].includes(op);$('#transformNewColumn').hidden=!derived;$('#transformColumn2').hidden=op!=='derive';$('#transformOperator').hidden=op!=='derive';};
 $('#transformAction').onchange=update;update();
 $('#applyTransform').onclick=()=>{
  if(!S.rows.length)return toast('Load a dataset first');
  const op=$('#transformAction').value,col=$('#transformColumn').value,col2=$('#transformColumn2').value,operator=$('#transformOperator').value,newCol=$('#transformNewColumn').value.trim();
  const needsNew=['derive','date_year','date_month','date_day'].includes(op);
  if(needsNew&&(!newCol||S.cols.includes(newCol)))return toast('Enter a unique new column name');
  if(needsNew&&S.cols.length>=100)return toast('Column limit of 100 reached');
  if(op==='derive'&&col===col2)return toast('Choose two different source columns');
  const values=S.rows.map(r=>r[col]),nums=values.filter(v=>typeof v==='number'&&Number.isFinite(v));
  if(['minmax','zscore'].includes(op)&&!nums.length)return toast('Selected column has no numeric values');
  if(op==='derive'&&(!S.rows.some(r=>typeof r[col]==='number'&&Number.isFinite(r[col]))||!S.rows.some(r=>typeof r[col2]==='number'&&Number.isFinite(r[col2]))))return toast('Both source columns need numeric values');
  if(op.startsWith('date_')&&!S.rows.some(r=>r[col]!==null&&r[col]!==''&&Number.isFinite(Date.parse(r[col]))))return toast('Selected column contains no parseable dates');
  pushUndo();let changed=0,excluded=0;
  if(op==='lowercase'){S.rows.forEach(r=>{if(typeof r[col]==='string'){const v=r[col].toLowerCase();if(v!==r[col])changed++;r[col]=v;}})}
  if(op==='to_number'){S.rows.forEach(r=>{const v=r[col];if(v===null||v==='')return;const n=typeof v==='number'?v:Number(String(v).trim());if(Number.isFinite(n)){if(n!==v)changed++;r[col]=n;}else{r[col]=null;excluded++;}})}
  if(op==='minmax'){const min=Math.min(...nums),max=Math.max(...nums),range=max-min;S.rows.forEach(r=>{if(typeof r[col]==='number'&&Number.isFinite(r[col])){r[col]=range?(r[col]-min)/range:0;changed++;}})}
  if(op==='zscore'){const mean=nums.reduce((a,b)=>a+b,0)/nums.length,sd=Math.sqrt(nums.reduce((a,b)=>a+(b-mean)**2,0)/nums.length);S.rows.forEach(r=>{if(typeof r[col]==='number'&&Number.isFinite(r[col])){r[col]=sd?(r[col]-mean)/sd:0;changed++;}})}
  if(op==='derive'){S.rows.forEach(r=>{const a=r[col],b=r[col2];let v=null;if(typeof a==='number'&&Number.isFinite(a)&&typeof b==='number'&&Number.isFinite(b)){if(operator==='+')v=a+b;if(operator==='-')v=a-b;if(operator==='*')v=a*b;if(operator==='/'&&b!==0)v=a/b;}r[newCol]=Number.isFinite(v)?v:null;if(r[newCol]!==null)changed++;else excluded++;});S.cols.push(newCol);}
  if(op.startsWith('date_')){const part=op.slice(5);S.rows.forEach(r=>{const t=Date.parse(r[col]);let v=null;if(Number.isFinite(t)){const d=new Date(t);v=part==='year'?d.getUTCFullYear():part==='month'?d.getUTCMonth()+1:d.getUTCDate();changed++;}else excluded++;r[newCol]=v;});S.cols.push(newCol);}
  const labels={lowercase:'Lowercase text',to_number:'Convert to numeric',minmax:'Min-max scale',zscore:'Z-score standardization',derive:'Calculated column',date_year:'Extract year',date_month:'Extract month',date_day:'Extract day'};
  S.transformations.push({operation:'feature_engineering',method:op,label:labels[op],column:col,column2:col2||null,operator:op==='derive'?operator:null,new_column:needsNew?newCol:null,rows_before:S.rows.length,rows_after:S.rows.length,changed_values:changed,excluded_values:excluded,at:new Date().toISOString()});
  if(S.transformations.length>1000)S.transformations.shift();render();initTransformBuilder();$('#transformStatus').textContent=changed+' values updated · '+excluded+' missing/invalid';toast('Transformation applied and added to lineage');
 };
}
function cleanView(){if(!S.rows.length)return $('#cleanSummary').innerHTML='<p class="muted">Import a dataset to begin.</p>';let p=prof();$('#cleanSummary').innerHTML=`<div class="grid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">${[['Rows',S.rows.length],['Columns',S.cols.length],['Missing cells',p.missing],['Duplicates',p.duplicates]].map(([a,b])=>`<div class="panel" style="padding:13px"><div class="muted" style="font-size:11px">${a}</div><div class="metric">${b}</div></div>`).join('')}</div><div style="margin-top:15px">${table(S.rows.slice(0,12),S.cols)}</div><div class="panel" style="padding:13px;margin-top:12px"><b>Transformation lineage</b><div class="muted" style="font-size:11px;margin-top:8px">Data validation rules are available in this panel.</div><div style="margin-top:8px">${S.transformations.length?S.transformations.slice(-20).reverse().map(t=>'<div style="padding:6px 0;border-bottom:1px solid var(--line);font-size:11px">'+esc(t.operation)+' · '+(t.rows_before??'')+' → '+(t.rows_after??'')+' · '+new Date(t.at).toLocaleString()+'</div>').join(''):'<span class="muted" style="font-size:11px">No transformations recorded in this working session.</span>'}</div></div>`}$$('[data-clean]').forEach(b=>b.onclick=()=>{if(!S.rows.length)return toast('Load a dataset first');pushUndo();let op=b.dataset.clean,n=S.rows.length;if(op==='duplicates'){let seen=new Set();S.rows=S.rows.filter(r=>{let k=JSON.stringify(r);if(seen.has(k))return false;seen.add(k);return true})}if(op==='empty')S.rows=S.rows.filter(r=>S.cols.some(c=>r[c]!==null&&r[c]!==''));if(op==='fill')S.cols.forEach(c=>{let v=S.rows.map(r=>r[c]).filter(x=>typeof x==='number');if(v.length){let m=v.reduce((a,b)=>a+b,0)/v.length;S.rows.forEach(r=>{if(r[c]===null||r[c]==='')r[c]=m})}});if(op==='median')S.cols.forEach(c=>{let v=S.rows.map(r=>r[c]).filter(x=>typeof x==='number').sort((a,b)=>a-b);if(v.length){let m=v.length%2?v[(v.length-1)/2]:(v[v.length/2-1]+v[v.length/2])/2;S.rows.forEach(r=>{if(r[c]===null||r[c]==='')r[c]=m})}});if(op==='mode')S.cols.forEach(c=>{let v=S.rows.map(r=>r[c]).filter(x=>x!==null&&x!==''&&typeof x!=='object');if(v.length){let freq=new Map();v.forEach(x=>freq.set(x,(freq.get(x)||0)+1));let mode=[...freq].sort((a,b)=>b[1]-a[1])[0][0];S.rows.forEach(r=>{if(r[c]===null||r[c]==='')r[c]=mode})}});if(op==='outliers'){const bounds=S.cols.map(c=>{let v=S.rows.map(r=>r[c]).filter(x=>typeof x==='number').sort((a,b)=>a-b);if(v.length<4)return null;let q1=v[Math.floor((v.length-1)*.25)],q3=v[Math.floor((v.length-1)*.75)],iqr=q3-q1;return {c,lo:q1-1.5*iqr,hi:q3+1.5*iqr}}).filter(Boolean);S.rows=S.rows.filter(r=>bounds.every(b=>typeof r[b.c]!=='number'||(r[b.c]>=b.lo&&r[b.c]<=b.hi)))}if(op==='trim')S.rows.forEach(r=>S.cols.forEach(c=>{if(typeof r[c]==='string')r[c]=r[c].trim()}));S.transformations.push({operation:op,rows_before:n,rows_after:S.rows.length,at:new Date().toISOString()});if(S.transformations.length>1000)S.transformations.shift();render();toast(`${n-S.rows.length} rows removed where applicable`) });$('#undoClean').onclick=undoData;$('#redoClean').onclick=redoData;renderQualityRules();
function fieldDiagnostics(){const n=S.rows.length;return S.cols.map(name=>{const vals=S.rows.map(r=>r[name]),valid=vals.filter(v=>v!==null&&v!==undefined&&v!=='');const types=new Set(valid.map(v=>v instanceof Date?'date':Array.isArray(v)?'array':v===null?'null':typeof v));const distinct=new Set(valid.map(v=>typeof v==='object'?JSON.stringify(v):String(v))).size;const nums=valid.filter(v=>typeof v==='number'&&Number.isFinite(v));const sorted=nums.slice().sort((a,b)=>a-b);const q=p=>{if(!sorted.length)return null;const x=(sorted.length-1)*p,i=Math.floor(x),f=x-i;return sorted[i]+((sorted[Math.min(i+1,sorted.length-1)]-sorted[i])*f)};const mean=nums.length?nums.reduce((a,b)=>a+b,0)/nums.length:null;const variance=nums.length?nums.reduce((a,x)=>a+(x-mean)**2,0)/nums.length:null;const sd=variance>0?Math.sqrt(variance):0;const skew=sd?nums.reduce((a,x)=>a+((x-mean)/sd)**3,0)/nums.length:null;const kurtosis=sd?nums.reduce((a,x)=>a+((x-mean)/sd)**4,0)/nums.length-3:null;const missing=n-valid.length,missingPct=n?missing/n*100:0,uniquePct=valid.length?distinct/valid.length*100:0;const flags=[];if(missingPct>=20)flags.push('high missingness');if(types.size>1)flags.push('mixed types');if(valid.length&&distinct===1)flags.push('constant');if(valid.length>=30&&uniquePct>=98)flags.push('possible identifier');if(nums.length>=8&&Math.abs(skew??0)>2)flags.push('high skew');return{name,missing,missingPct,distinct,uniquePct,type:types.size>1?'mixed':(types.values().next().value||'empty'),numericCount:nums.length,skew,kurtosis,q1:q(.25),median:q(.5),q3:q(.75),flags}})}function renderQualityDiagnostics(){const rows=fieldDiagnostics();$('#qualityDiagnostics').innerHTML='<table><thead><tr><th>Field</th><th>Inferred type</th><th>Missing</th><th>Distinct</th><th>Numeric rows</th><th>Skewness</th><th>Flags</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+esc(x.type)+'</td><td>'+x.missing+' ('+x.missingPct.toFixed(1)+'%)</td><td>'+x.distinct+' ('+x.uniquePct.toFixed(1)+'%)</td><td>'+x.numericCount+'</td><td>'+(x.skew===null?'—':x.skew.toFixed(2))+'</td><td>'+esc(x.flags.join(', ')||'No major flag')+'</td></tr>').join('')+'</tbody></table><p class="muted" style="font-size:10px;margin-top:8px">Skewness is the population standardized third moment; kurtosis is excess kurtosis. Estimates are descriptive and sensitive to small samples.</p>'}function eda(){if(!S.rows.length)return;let p=prof();$('#column').innerHTML=S.cols.map(c=>`<option>${esc(c)}</option>`).join('');$('#edaMetrics').innerHTML=[['Records',S.rows.length],['Variables',S.cols.length],['Completeness',p.quality+'%']].map(([a,b])=>`<div class="panel" style="padding:14px"><div class="muted" style="font-size:11px">${a}</div><div class="metric">${b}</div></div>`).join('');$('#profile').innerHTML=p.fields.map(f=>`<div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line);font-size:11px"><span>${esc(f.name)} <span class="tag">${f.type}</span></span><span class="muted">${f.unique} unique · ${f.missing} missing</span></div>`).join('');$('#stats').innerHTML=`<table><thead><tr><th>Column</th><th>Type</th><th>Count</th><th>Min</th><th>Median</th><th>Mean</th><th>Std dev</th><th>Max</th><th>Outliers</th></tr></thead><tbody>${p.fields.map(f=>`<tr><td>${esc(f.name)}</td><td>${f.type}</td><td>${f.count}</td><td>${f.min??'—'}</td><td>${f.median===null?'—':f.median.toFixed(2)}</td><td>${f.mean===null?'—':f.mean.toFixed(2)}</td><td>${f.standardDeviation===null?'—':f.standardDeviation.toFixed(2)}</td><td>${f.max??'—'}</td><td>${f.outliers}</td></tr>`).join('')}</tbody></table>`;renderQualityDiagnostics();drawChart();correlation();initPivot();initStatTests()}$('#column').onchange=drawChart;function drawChart(){if(!S.rows.length)return;let c=$('#chart'),ctx=c.getContext('2d'),w=c.clientWidth||400,h=220,d=window.devicePixelRatio||1;c.width=w*d;c.height=h*d;ctx.scale(d,d);ctx.clearRect(0,0,w,h);let col=$('#column').value||S.cols[0],vals=S.rows.map(r=>r[col]).filter(x=>x!==null),bins;if(vals.every(x=>typeof x==='number')){let min=vals.reduce((a,b)=>Math.min(a,b),Infinity),max=vals.reduce((a,b)=>Math.max(a,b),-Infinity),step=(max-min||1)/8;bins=Array(8).fill(0);vals.forEach(x=>bins[Math.min(7,Math.floor((x-min)/step))]++)}else{let m=new Map();vals.forEach(x=>{const k=String(x);m.set(k,(m.get(k)||0)+1)});bins=[...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8).map(x=>x[1])}let max=Math.max(1,...bins);bins.forEach((v,i)=>{let bw=(w-50)/bins.length-8,bh=(h-42)*v/max,x=30+i*(bw+8);ctx.fillStyle='#7594ff';ctx.beginPath();ctx.roundRect(x,h-25-bh,bw,bh,4);ctx.fill()})}
function dashboard(){if(!S.rows.length)return $('#dashboard').innerHTML='<p class="muted">Load a dataset to create a dashboard.</p>';let p=prof();$('#dashboard').innerHTML=`<div class="grid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:14px">${[['Rows',S.rows.length],['Columns',S.cols.length],['Completeness',p.quality+'%'],['Duplicates',p.duplicates]].map(([a,b])=>`<div class="panel" style="padding:14px"><div class="muted" style="font-size:11px">${a}</div><div class="metric">${b}</div></div>`).join('')}</div><div class="panel" style="padding:15px;margin-top:14px"><b>Field completeness</b>${p.fields.map(f=>`<div style="display:grid;grid-template-columns:110px 1fr 35px;gap:10px;align-items:center;margin-top:12px;font-size:11px"><span>${esc(f.name)}</span><div style="height:7px;background:#25334a;border-radius:8px"><div style="height:7px;width:${(S.rows.length-f.missing)/S.rows.length*100}%;background:#7594ff;border-radius:8px"></div></div>${Math.round((S.rows.length-f.missing)/S.rows.length*100)}%</div>`).join('')}</div>`}
let lastMLCode='';
function initMLLab(){
 if(!S.rows.length){$('#mlStatus').textContent='Import a dataset to run models.';return}
 const numeric=S.cols.filter(c=>S.rows.some(r=>typeof r[c]==='number'));
 $('#mlTarget').innerHTML=S.cols.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');$('#mlTarget').value=numeric[0]||S.cols[0];
 $('#mlFeatures').innerHTML=numeric.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');$('#mlTimeColumn').innerHTML=S.cols.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');$('#mlTimeColumn').value=S.cols.find(c=>/date|time|timestamp/i.test(c))||S.cols[0];
 if(numeric.length>1){[...$('#mlFeatures').options].forEach(o=>o.selected=o.value!==numeric[0])}
 $('#mlAlgorithm').onchange=()=>{$('#mlTimeField').hidden=$('#mlAlgorithm').value!=='timeseries';$('#mlStatus').textContent='Selected '+$('#mlAlgorithm').selectedOptions[0].textContent+'. Configure the target and feature columns.'};$('#mlTimeField').hidden=$('#mlAlgorithm').value!=='timeseries';
 $('#mlRun').onclick=runMLModel;
 $('#mlSendNotebook').onclick=()=>{if(!lastMLCode)return toast('Generate a model cell first');$('#py').value=lastMLCode;localStorage.setItem('if_py',lastMLCode);go('python')};
 $('#mlStatus').textContent=numeric.length?'Ready · '+numeric.length+' numeric columns detected.':'This dataset has no numeric columns for the current baseline models.';
}
function buildMLCode(){
 const algorithm=$('#mlAlgorithm').value,target=$('#mlTarget').value,timeColumn=$('#mlTimeColumn').value,features=[...$('#mlFeatures').selectedOptions].map(o=>o.value),split=Number($('#mlSplit').value)||.2;
 if(!['forecast','timeseries'].includes(algorithm)&&features.length===0)throw Error('Select at least one numeric feature');
 if(['linear','logistic','rf_regression','rf_classification','knn'].includes(algorithm)&&(!target||features.includes(target)))throw Error('Choose a target different from the feature columns');
 if(['linear','rf_regression','forecast','timeseries'].includes(algorithm)&&!S.rows.some(r=>typeof r[target]==='number'))throw Error('Choose a numeric target for this algorithm');if(algorithm==='timeseries'&&(!timeColumn||timeColumn===target))throw Error('Choose a date/time column different from the numeric target.');
 if(algorithm==='linear')return [
"import numpy as np",
"features = "+JSON.stringify(features),
"target = "+JSON.stringify(target),
"data = df[features + [target]].dropna()",
"if len(data) < 5: raise ValueError('At least five complete rows are required for regression.')",
"X = data[features].astype(float).to_numpy()",
"y = data[target].astype(float).to_numpy()",
"rng = np.random.default_rng(42)",
"idx = rng.permutation(len(y))",
"n_test = max(1, int(len(y) * "+split+"))",
"train, test = idx[n_test:], idx[:n_test]",
"if len(train) < 2: raise ValueError('Not enough training rows after the split.')",
"mu = X[train].mean(axis=0); sd = X[train].std(axis=0); sd[sd == 0] = 1",
"Xtr = np.column_stack([np.ones(len(train)), (X[train] - mu) / sd])",
"Xte = np.column_stack([np.ones(len(test)), (X[test] - mu) / sd])",
"beta = np.linalg.lstsq(Xtr, y[train], rcond=None)[0]",
"pred = Xte @ beta; actual = y[test]",
"mae = np.mean(np.abs(actual - pred)); rmse = np.sqrt(np.mean((actual - pred) ** 2))",
"den = np.sum((actual - actual.mean()) ** 2); r2 = 1 - np.sum((actual - pred) ** 2) / den if den else float('nan')",
"print('MODEL: Ordinary least squares linear regression')",
"print('Rows used:', len(data), '| Train:', len(train), '| Test:', len(test))",
"print('Features:', features, '| Target:', target)",
"print('MAE:', round(float(mae), 4), '| RMSE:', round(float(rmse), 4), '| R²:', round(float(r2), 4))",
"print('Predictions vs actual:')",
"for a, p in zip(actual[:20], pred[:20]): print('actual=', round(float(a),4), 'predicted=', round(float(p),4))",
"print('Standardized coefficients:', {f: round(float(v),5) for f,v in zip(features,beta[1:])})"
].join('\n');
 if(algorithm==='rf_regression')return [
"import numpy as np",
"from sklearn.ensemble import RandomForestRegressor",
"from sklearn.model_selection import train_test_split, KFold, cross_val_score",
"from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score",
"features = "+JSON.stringify(features),
"target = "+JSON.stringify(target),
"data = df[features + [target]].dropna()",
"if len(data) < 8: raise ValueError('Random forest regression requires at least eight complete rows.')",
"X=data[features].astype(float).to_numpy(); y=data[target].astype(float).to_numpy()",
"X_train,X_test,y_train,y_test=train_test_split(X,y,test_size="+split+",random_state=42)",
"cv_folds=min(5,max(2,len(y_train)//2));cv_scores=cross_val_score(RandomForestRegressor(n_estimators=80,min_samples_leaf=2,random_state=42,n_jobs=1),X_train,y_train,cv=KFold(n_splits=cv_folds,shuffle=True,random_state=42),scoring='r2',n_jobs=1)",
	"model=RandomForestRegressor(n_estimators=120,min_samples_leaf=2,random_state=42,n_jobs=1)",
"model.fit(X_train,y_train);pred=model.predict(X_test)",
"print('MODEL: Random forest regression (scikit-learn)')",
"print('Rows:',len(data),'| Train:',len(y_train),'| Test:',len(y_test))",
"print('Holdout MAE:',round(float(mean_absolute_error(y_test,pred)),4),'| RMSE:',round(float(np.sqrt(mean_squared_error(y_test,pred))),4),'| R²:',round(float(r2_score(y_test,pred)),4))",
	"print(str(cv_folds)+'-fold training CV R²: mean',round(float(cv_scores.mean()),4),'| std',round(float(cv_scores.std()),4))",
"print('Feature importance:',{f:round(float(v),5) for f,v in zip(features,model.feature_importances_)})"
].join('\n');
 if(algorithm==='rf_classification')return [
"import numpy as np",
"from sklearn.ensemble import RandomForestClassifier",
"from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score",
"from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix, balanced_accuracy_score",
"features = "+JSON.stringify(features),
"target = "+JSON.stringify(target),
"data = df[features + [target]].dropna()",
"if len(data) < 8: raise ValueError('Random forest classification requires at least eight complete rows.')",
"X=data[features].astype(float).to_numpy(); y=data[target].astype(str).to_numpy()",
"if len(np.unique(y)) < 2: raise ValueError('Classification requires at least two target classes.')",
"classes,counts=np.unique(y,return_counts=True)",
    "if counts.min()<2 or int(np.ceil(len(y)*"+split+"))<len(classes) or len(y)-int(np.ceil(len(y)*"+split+"))<len(classes): raise ValueError('Each class needs enough examples for a stratified train/test split.')",
    "X_train,X_test,y_train,y_test=train_test_split(X,y,test_size="+split+",random_state=42,stratify=y)",
"model=RandomForestClassifier(n_estimators=150,min_samples_leaf=2,class_weight='balanced',random_state=42,n_jobs=1)",
"model.fit(X_train,y_train);pred=model.predict(X_test)",
"train_classes,train_counts=np.unique(y_train,return_counts=True);cv_folds=min(5,int(train_counts.min()));cv_scores=cross_val_score(RandomForestClassifier(n_estimators=80,min_samples_leaf=2,class_weight='balanced',random_state=42,n_jobs=1),X_train,y_train,cv=StratifiedKFold(n_splits=cv_folds,shuffle=True,random_state=42),scoring='balanced_accuracy',n_jobs=1) if cv_folds>=2 else None",
"print('MODEL: Random forest classification (scikit-learn)')",
"print('Classes:',list(model.classes_),'| Train:',len(y_train),'| Test:',len(y_test))",
"print('Accuracy:',round(float(accuracy_score(y_test,pred)),4),'| Balanced accuracy:',round(float(balanced_accuracy_score(y_test,pred)),4),'| Precision:',round(float(precision_score(y_test,pred,average='weighted',zero_division=0)),4),'| Recall:',round(float(recall_score(y_test,pred,average='weighted',zero_division=0)),4),'| F1:',round(float(f1_score(y_test,pred,average='weighted',zero_division=0)),4))",
"print('Confusion matrix:');print(confusion_matrix(y_test,pred));print('Training CV balanced accuracy:',round(float(cv_scores.mean()),4),'| std:',round(float(cv_scores.std()),4)) if cv_scores is not None else print('Training CV skipped: each class needs at least two training examples.')",
"print('Feature importance:',{f:round(float(v),5) for f,v in zip(features,model.feature_importances_)})"
].join('\n');
 if(algorithm==='knn')return [
"import numpy as np",
"from sklearn.neighbors import KNeighborsClassifier",
"from sklearn.preprocessing import StandardScaler",
	"from sklearn.model_selection import StratifiedKFold, cross_val_score",
	"from sklearn.pipeline import make_pipeline",
"from sklearn.model_selection import train_test_split",
"from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix, balanced_accuracy_score",
"features = "+JSON.stringify(features),
"target = "+JSON.stringify(target),
"data = df[features + [target]].dropna()",
"if len(data) < 8: raise ValueError('KNN requires at least eight complete rows.')",
"X=data[features].astype(float).to_numpy(); y=data[target].astype(str).to_numpy()",
"if len(np.unique(y)) < 2: raise ValueError('Classification requires at least two target classes.')",
"classes,counts=np.unique(y,return_counts=True)",
"if counts.min()<2 or int(np.ceil(len(y)*"+split+"))<len(classes) or len(y)-int(np.ceil(len(y)*"+split+"))<len(classes): raise ValueError('Each class needs enough examples for a stratified train/test split.')",
"X_train,X_test,y_train,y_test=train_test_split(X,y,test_size="+split+",random_state=42,stratify=y)",
"scaler=StandardScaler();X_train=scaler.fit_transform(X_train);X_test=scaler.transform(X_test)",
"k=min(5,max(1,len(X_train)))",
"model=KNeighborsClassifier(n_neighbors=k);model.fit(X_train,y_train);pred=model.predict(X_test)",
	"train_classes,train_counts=np.unique(y_train,return_counts=True);cv_folds=min(5,int(train_counts.min()));cv_model=make_pipeline(StandardScaler(),KNeighborsClassifier(n_neighbors=min(k,max(1,len(y_train)//2))));cv_scores=cross_val_score(cv_model,X_train,y_train,cv=StratifiedKFold(n_splits=cv_folds,shuffle=True,random_state=42),scoring='balanced_accuracy',n_jobs=1) if cv_folds>=2 else None",
"print('MODEL: K-nearest neighbors classification (scikit-learn)')",
"print('Neighbors:',k,'| Train:',len(y_train),'| Test:',len(y_test))",
"print('Accuracy:',round(float(accuracy_score(y_test,pred)),4),'| Balanced accuracy:',round(float(balanced_accuracy_score(y_test,pred)),4),'| Precision:',round(float(precision_score(y_test,pred,average='weighted',zero_division=0)),4),'| Recall:',round(float(recall_score(y_test,pred,average='weighted',zero_division=0)),4),'| F1:',round(float(f1_score(y_test,pred,average='weighted',zero_division=0)),4))",
"print('Confusion matrix:');print(confusion_matrix(y_test,pred));print('Training CV balanced accuracy:',round(float(cv_scores.mean()),4),'| std:',round(float(cv_scores.std()),4)) if cv_scores is not None else print('Training CV skipped: each class needs at least two training examples.')"
].join('\n');
 if(algorithm==='logistic')return [
"import numpy as np",
"features = "+JSON.stringify(features),
"target = "+JSON.stringify(target),
"data = df[features + [target]].dropna()",
"classes = np.unique(data[target].to_numpy())",
"if len(classes) != 2: raise ValueError('Binary logistic regression requires exactly two target classes.')",
"X = data[features].astype(float).to_numpy(); y = (data[target].to_numpy() == classes[1]).astype(float)",
"rng = np.random.default_rng(42); idx = rng.permutation(len(y)); n_test = max(1, int(len(y) * "+split+")); train, test = idx[n_test:], idx[:n_test]",
"if len(train) < 3: raise ValueError('Not enough training rows after the split.')",
"mu = X[train].mean(axis=0); sd = X[train].std(axis=0); sd[sd == 0] = 1",
"Xtr = np.column_stack([np.ones(len(train)), (X[train]-mu)/sd]); Xte = np.column_stack([np.ones(len(test)), (X[test]-mu)/sd])",
"w = np.zeros(Xtr.shape[1]); sigmoid = lambda z: 1/(1+np.exp(-np.clip(z,-35,35)))",
"for _ in range(2500): w -= 0.1 * (Xtr.T @ (sigmoid(Xtr @ w)-y[train])) / len(train)",
"prob = sigmoid(Xte @ w); pred = (prob >= 0.5).astype(float); actual = y[test]",
"tp=int(((pred==1)&(actual==1)).sum());tn=int(((pred==0)&(actual==0)).sum());fp=int(((pred==1)&(actual==0)).sum());fn=int(((pred==0)&(actual==1)).sum())",
"acc=float((pred==actual).mean()); precision=tp/(tp+fp) if tp+fp else 0.0; recall=tp/(tp+fn) if tp+fn else 0.0; f1=2*precision*recall/(precision+recall) if precision+recall else 0.0; eps=1e-9; loss=float(-np.mean(actual*np.log(prob+eps)+(1-actual)*np.log(1-prob+eps)))",
"print('MODEL: Binary logistic regression (NumPy gradient descent)')",
"print('Classes:', list(classes), '| Positive class:', classes[1])",
"print('Rows:',len(data),'| Train:',len(train),'| Test:',len(test))\nprint('Accuracy:',round(acc,4),'| Precision:',round(precision,4),'| Recall:',round(recall,4),'| F1:',round(f1,4),'| Log loss:',round(loss,4))",
"print('Confusion matrix [[TN, FP], [FN, TP]]:'); print([[tn,fp],[fn,tp]])",
"print('Feature weights:',{f:round(float(v),5) for f,v in zip(features,w[1:])})"
].join('\n');
 if(algorithm==='timeseries')return [
  "import numpy as np",
  "target = "+JSON.stringify(target),
  "time_column = "+JSON.stringify(timeColumn),
  "source_rows = len(df)",
  "data = df[[time_column,target]].copy(); data[time_column]=pd.to_datetime(data[time_column],errors='coerce',utc=True); data[target]=pd.to_numeric(data[target],errors='coerce'); data=data.dropna().sort_values(time_column,kind='mergesort')",
  "series = data[target].to_numpy(dtype=float)",
  "print('Rows used:',len(data),'| Excluded:',source_rows-len(data))",
  "if len(data[time_column].unique())<2: raise ValueError('Choose a valid date/time column with at least two distinct timestamps.')",
  "print('Time span:',str(data[time_column].iloc[0]),'to',str(data[time_column].iloc[-1]))",
  "if len(series) < 12: raise ValueError('Time-series benchmarking requires at least 12 ordered numeric observations.')",
  "if not np.isfinite(series).all(): raise ValueError('Time-series values must be finite and contain no missing values.')",
  "h=max(3,min(12,len(series)//5)); train=series[:-h]; test=series[-h:]; period=7; window=min(5,max(2,len(train)//4))",
  "if len(train)<5: raise ValueError('Not enough training observations for a chronological holdout.')",
  "trend=np.polyfit(np.arange(len(train)),train,1)",
  "history=list(train); preds={'Naive':[],'Moving average':[],'Linear trend':[],'Seasonal naive (period 7)':[]}",
  "for step,actual in enumerate(test):",
  " preds['Naive'].append(history[-1]); preds['Moving average'].append(float(np.mean(history[-window:]))); preds['Linear trend'].append(float(np.polyval(trend,len(train)+step))); preds['Seasonal naive (period 7)'].append(history[-period] if len(history)>=period else np.nan); history.append(float(actual))",
  "print('MODEL: Time-series benchmark with chronological rolling one-step holdout')",
  "print('Target:',target,'| Ordered observations:',len(series),'| Train:',len(train),'| Holdout:',len(test),'| Seasonal period:',period,'| Moving-average window:',window)",
  "for name,p in preds.items():",
  " a=np.asarray(p,dtype=float); mask=np.isfinite(a); actual=test[mask]; estimate=a[mask]; mae=float(np.mean(np.abs(actual-estimate))) if len(actual) else float('nan'); rmse=float(np.sqrt(np.mean((actual-estimate)**2))) if len(actual) else float('nan'); smape=float(np.mean(2*np.abs(actual-estimate)/(np.abs(actual)+np.abs(estimate)+1e-9))*100) if len(actual) else float('nan'); print(name,'| scored points:',len(actual),'| MAE:',round(mae,4),'| RMSE:',round(rmse,4),'| sMAPE %:',round(smape,2))",
  "all_series=list(series); future={'Naive':[float(series[-1])]*5,'Moving average':[float(np.mean(series[-window:]))]*5,'Linear trend':[float(x) for x in np.polyval(np.polyfit(np.arange(len(series)),series,1),np.arange(len(series),len(series)+5))],'Seasonal naive (period 7)':[float(series[-period+i%period]) for i in range(5)] if len(series)>=period else []}",
  "print('Next five-step benchmark forecasts:'); [print(name,values) for name,values in future.items()]",
  "print('Method: rolling one-step holdout; actual prior holdout values are revealed before the next step. This is not a fixed-origin multi-step backtest.')",
  "print('Important: the selected date/time column is parsed and sorted oldest-to-newest automatically; rows with invalid dates or missing target values are excluded. Duplicate timestamps are retained in stable order. Period 7 is a default number of observations, not a calendar guarantee; change it to match the business cadence. Compare methods on a suitable time-based holdout; no accuracy is guaranteed.')"
 ].join('\n');
 if(algorithm==='kmeans')return [
"import numpy as np",
"features = "+JSON.stringify(features),
"data = df[features].dropna()",
"if len(data) < 3: raise ValueError('K-means requires at least three complete rows.')",
"X = data.astype(float).to_numpy(); mu=X.mean(axis=0); sd=X.std(axis=0); sd[sd==0]=1; X=(X-mu)/sd",
"k=min(3,len(X)); rng=np.random.default_rng(42); centers=X[rng.choice(len(X),size=k,replace=False)]",
"for _ in range(100):",
"    distances=((X[:,None,:]-centers[None,:,:])**2).sum(axis=2)",
"    labels=distances.argmin(axis=1)",
"    updated=np.array([X[labels==i].mean(axis=0) if np.any(labels==i) else centers[i] for i in range(k)])",
"    if np.allclose(updated,centers): break",
"    centers=updated",
"inertia=float(((X-centers[labels])**2).sum())",
"print('MODEL: K-means clustering')",
"print('Features:',features,'| Clusters:',k,'| Rows:',len(X),'| Inertia:',round(inertia,4))",
"print('Cluster sizes:',{int(i):int((labels==i).sum()) for i in range(k)})",
"print('Cluster centers in standardized feature space:'); print(centers)"
].join('\n');
 return [
"import numpy as np",
"target = "+JSON.stringify(target),
"series = df[target].dropna().astype(float).to_numpy()",
"if len(series) < 4: raise ValueError('At least four observations are required for a moving-average forecast.')",
"window=min(5,max(2,len(series)//3)); level=float(series[-window:].mean())",
"forecast=np.repeat(level,5)",
"print('MODEL: Simple moving-average baseline forecast')",
"print('Target:',target,'| Observations:',len(series),'| Window:',window)",
"print('Recent actual values:',series[-10:].tolist())",
"print('Next five baseline values:',forecast.tolist())",
"print('Note: This is a flat baseline, not a seasonal or causal forecast. Validate against a time-based holdout before using it for decisions.')"
].join('\n');
}
function runMLModel(){
 try{lastMLCode=buildMLCode();S.mlTitle=$('#mlAlgorithm').selectedOptions[0].textContent;$('#mlResults').textContent='Running model in Python Web Worker…';$('#mlStatus').textContent='Model is executing locally.';$('#py').value=lastMLCode;S.mlRunActive=true;$('#mlRun').disabled=true;if(!pyWorker){pyQueued=lastMLCode;$('#mlStatus').textContent='Loading Python runtime and model dependencies…';ensurePythonWorker()}else if(!pyReady){pyQueued=lastMLCode;$('#mlStatus').textContent='Loading Python runtime and model dependencies…';pythonStatus('Python is still loading…')}else executePython(lastMLCode)}catch(e){$('#mlStatus').textContent=e.message;toast(e.message)}
}
function renderDashChart(){
 if(!S.rows.length)return;
 const dim=$('#dashDimension').value,measure=$('#dashMeasure').value,type=$('#dashType').value,map=new Map();
 S.rows.forEach(r=>{const k=String(r[dim]??'(blank)'),v=measure==='__count'?1:(Number(r[measure])||0);map.set(k,(map.get(k)||0)+v)});
 const items=[...map].sort((a,b)=>b[1]-a[1]).slice(0,18),c=$('#dashChart'),ctx=c.getContext('2d'),w=c.clientWidth||600,h=250,d=window.devicePixelRatio||1;c.width=w*d;c.height=h*d;ctx.scale(d,d);ctx.clearRect(0,0,w,h);const max=Math.max(1,...items.map(x=>x[1]));
 if(type==='pie'){const total=items.reduce((s,x)=>s+x[1],0)||1;let angle=-Math.PI/2;const cx=w/2,cy=h/2,radius=Math.min(w,h)*.32;items.forEach((x,i)=>{const next=angle+2*Math.PI*x[1]/total;ctx.beginPath();ctx.moveTo(cx,cy);ctx.fillStyle=['#7594ff','#54d6cf','#b39aff','#f6c76b','#ff8585','#72b7ef'][i%6];ctx.arc(cx,cy,radius,angle,next);ctx.closePath();ctx.fill();angle=next});ctx.font='11px sans-serif';ctx.fillStyle='#aebbd0';items.forEach((x,i)=>ctx.fillText(x[0].slice(0,18)+' · '+Math.round(x[1]/total*100)+'%',14,18+i*16));return}
 if(type==='scatter'){items.forEach((x,i)=>{const px=35+i*(w-65)/Math.max(1,items.length-1),py=h-35-(x[1]/max)*(h-65);ctx.fillStyle='#54d6cf';ctx.beginPath();ctx.arc(px,py,5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#aebbd0';ctx.font='10px sans-serif';ctx.fillText(x[0].slice(0,10),px-15,h-12)});return}
 if(type==='line'){ctx.strokeStyle='#83a0ff';ctx.lineWidth=2;ctx.beginPath();items.forEach((x,i)=>{const px=35+i*(w-65)/Math.max(1,items.length-1),py=h-35-(x[1]/max)*(h-65);if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py)});ctx.stroke();items.forEach((x,i)=>{const px=35+i*(w-65)/Math.max(1,items.length-1),py=h-35-(x[1]/max)*(h-65);ctx.fillStyle='#83a0ff';ctx.beginPath();ctx.arc(px,py,3,0,Math.PI*2);ctx.fill();ctx.fillStyle='#aebbd0';ctx.font='10px sans-serif';ctx.fillText(x[0].slice(0,12),px-15,h-12)})}
 else{const bw=Math.max(8,(w-55)/Math.max(1,items.length)-9);items.forEach((x,i)=>{const bh=(h-65)*x[1]/max,px=32+i*(bw+9);ctx.fillStyle='#7594ff';ctx.beginPath();ctx.roundRect(px,h-35-bh,bw,bh,4);ctx.fill();ctx.fillStyle='#aebbd0';ctx.font='10px sans-serif';ctx.fillText(x[0].slice(0,10),px,h-14,Math.max(25,bw+8))})}
}
function initDashboardBuilder(){
 if(!S.rows.length)return;
 const dims=S.cols,nums=S.cols.filter(c=>S.rows.some(r=>typeof r[c]==='number'));
 $('#dashDimension').innerHTML=dims.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');
 $('#dashMeasure').innerHTML='<option value="__count">Record count</option>'+nums.map(c=>'<option value="'+esc(c)+'">Sum of '+esc(c)+'</option>').join('');
 if(dims.length&&nums.length)$('#dashDimension').value=dims.find(c=>!nums.includes(c))||dims[0];
 $('#buildChart').onclick=renderDashChart;$('#dashDimension').onchange=renderDashChart;$('#dashMeasure').onchange=renderDashChart;$('#dashType').onchange=renderDashChart;renderDashChart();loadSavedDashboards();
}
async function loadSavedDashboards(){try{const r=await fetch('/api/dashboards');if(!r.ok)return;const j=await r.json();$('#savedDashboards').innerHTML=(j.dashboards||[]).length?j.dashboards.map(d=>'<div style="padding:9px 0;border-bottom:1px solid var(--line)"><b>'+esc(d.name)+'</b><span class="muted" style="font-size:11px"> · '+new Date(d.updated_at||d.created_at).toLocaleString()+'</span></div>').join(''):'<span class="muted" style="font-size:12px">No saved dashboards yet.</span>'}catch(e){}}
$('#saveDashboard').onclick=async()=>{if(!S.active)return toast('Save the dataset before saving a dashboard');const config={dataset_id:S.active,workspace_id:S.activeWorkspace,dimension:$('#dashDimension').value,measure:$('#dashMeasure').value,chart_type:$('#dashType').value};const r=await fetch('/api/dashboards',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:(S.name||'Dataset')+' dashboard',config})}),j=await r.json();if(!r.ok)return toast(j.error||'Dashboard save failed');toast('Dashboard saved to your account');loadSavedDashboards()};
async function insights(){if(!S.rows.length)return toast('Load a dataset first');let p=prof(),a=[`${p.quality}% of all cells are populated (${p.missing} missing).`,p.duplicates?`${p.duplicates} exact duplicate records detected.`:'No exact duplicate records detected.'];p.fields.forEach(f=>{if(f.mean!==null)a.push(`${f.name}: mean ${f.mean.toFixed(2)}, range ${f.min} to ${f.max} (${f.count} non-empty values).`);if(f.missing)a.push(`${f.name} has ${f.missing} missing values.`)});$('#insightsResult').innerHTML=a.map((x,i)=>`<div style="padding:12px 0;border-bottom:1px solid var(--line)"><span class="tag">${i+1}</span> ${esc(x)}</div>`).join('')+'<p class="muted" style="font-size:11px">Descriptive statistics only. These observations do not establish causation or predictive accuracy.</p>';S.runs.unshift({title:'Descriptive data insights',at:new Date().toISOString(),insights:a});history();if(S.active){try{await fetch('/api/analysis-runs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dataset_id:S.active,analysis_type:'descriptive',title:'Descriptive data insights',result:{insights:a,profile:p}})})}catch(e){console.log('Could not save analysis history',e.message)}}}$('#insightBtn').onclick=async()=>{await insights();if(!S.active){toast('Save this dataset to your account to request an AI explanation.');return}const b=$('#insightBtn');b.disabled=true;b.textContent='Generating…';try{const r=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dataset_id:S.active})}),j=await r.json();if(!r.ok)throw Error(j.error||'AI request failed');$('#insightsResult').insertAdjacentHTML('afterbegin','<div class="panel" style="padding:15px;margin-bottom:12px"><b>AI-assisted analytical summary</b><p style="white-space:pre-wrap;line-height:1.7;font-size:13px">'+esc(j.summary)+'</p></div>');toast('AI summary generated from computed dataset profile')}catch(e){toast(e.message)}finally{b.disabled=false;b.textContent='✧ Generate insights'}};
function initStatTests(){
 if(!S.rows.length)return;
 const numeric=S.cols.filter(c=>S.rows.some(r=>typeof r[c]==='number')),dims=S.cols;
 $('#statMeasure').innerHTML=numeric.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');
 $('#statGroup').innerHTML=dims.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');
 $('#statSecondGroup').innerHTML=dims.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');
 $('#statMeasure').value=numeric[0]||'';
 $('#statGroup').value=dims.find(c=>!numeric.includes(c))||dims[0];
 $('#statSecondGroup').value=dims.find(c=>c!==$('#statGroup').value&&!numeric.includes(c))||dims.find(c=>c!==$('#statGroup').value)||dims[0];
 $('#runStatTest').onclick=runStatTest;
}
function buildStatCode(){
 const type=$('#statTestType').value,measure=$('#statMeasure').value,group=$('#statGroup').value,second=$('#statSecondGroup').value;
 if(type!=='chi2'&&!measure)throw Error('Select a numeric measure');
 if(!group)throw Error('Select a grouping column');
 if(type==='welch')return [
"import numpy as np",
"from scipy import stats",
"measure = "+JSON.stringify(measure),
"group = "+JSON.stringify(group),
"levels = list(pd.Series(df[group].dropna().unique()).tolist())",
"if len(levels) != 2: raise ValueError('Welch t-test requires exactly two observed groups. Filter the dataset or choose a two-level column.')",
"a=df.loc[df[group]==levels[0],measure].dropna().astype(float).to_numpy();b=df.loc[df[group]==levels[1],measure].dropna().astype(float).to_numpy()",
"if len(a)<2 or len(b)<2: raise ValueError('Each group needs at least two numeric observations.')",
"res=stats.ttest_ind(a,b,equal_var=False)",
"pooled=np.sqrt(((len(a)-1)*a.var(ddof=1)+(len(b)-1)*b.var(ddof=1))/(len(a)+len(b)-2));d=(a.mean()-b.mean())/pooled if pooled else float('nan')",
"print('TEST: Welch independent two-sample t-test')",
"print('Groups:',levels,'| n:',len(a),len(b))",
"print('Means:',round(float(a.mean()),4),round(float(b.mean()),4),'| Mean difference:',round(float(a.mean()-b.mean()),4))",
"print('t statistic:',round(float(res.statistic),5),'| p-value:',round(float(res.pvalue),6),'| Cohen d:',round(float(d),4))",
"print('Interpretation: compare p-value with a pre-specified alpha. Statistical significance does not imply practical importance or causation.')"
].join('\n');
 if(type==='anova')return [
"import numpy as np",
"from scipy import stats",
"measure = "+JSON.stringify(measure),
"group = "+JSON.stringify(group),
"data=df[[measure,group]].dropna()",
"levels=list(data[group].unique())",
"samples=[data.loc[data[group]==g,measure].astype(float).to_numpy() for g in levels]",
"if len(samples)<2 or any(len(x)<2 for x in samples): raise ValueError('One-way ANOVA requires at least two groups with two or more observations each.')",
"res=stats.f_oneway(*samples);allv=np.concatenate(samples);grand=allv.mean();ssb=sum(len(x)*(x.mean()-grand)**2 for x in samples);sst=((allv-grand)**2).sum();eta=ssb/sst if sst else float('nan')",
"print('TEST: One-way ANOVA')",
"print('Groups:',{str(g):len(x) for g,x in zip(levels,samples)})",
"print('F statistic:',round(float(res.statistic),5),'| p-value:',round(float(res.pvalue),6),'| eta-squared:',round(float(eta),4))",
"print('Interpretation: a significant result indicates at least one group mean differs; use a corrected post-hoc test to locate differences.')"
].join('\n');
 if(type==='tukey')return [
"import numpy as np",
"from scipy import stats",
"measure = "+JSON.stringify(measure),
"group = "+JSON.stringify(group),
"data=df[[measure,group]].dropna()",
"levels=list(data[group].unique())",
"samples=[data.loc[data[group]==g,measure].astype(float).to_numpy() for g in levels]",
"if len(samples)<2 or any(len(x)<2 for x in samples): raise ValueError('Tukey HSD requires at least two groups with two observations each.')",
"omnibus=stats.f_oneway(*samples);res=stats.tukey_hsd(*samples);ci=res.confidence_interval()",
"print('TEST: Tukey HSD post-hoc with family-wise error control')",
"print('Omnibus ANOVA p-value:',round(float(omnibus.pvalue),6),'| Groups:',{str(g):len(x) for g,x in zip(levels,samples)})",
"for i in range(len(levels)):",
" for j in range(i+1,len(levels)): print(str(levels[i])+' vs '+str(levels[j])+': mean difference',round(float(res.statistic[i,j]),4),'| simultaneous CI',round(float(ci.low[i,j]),4),'to',round(float(ci.high[i,j]),4),'| adjusted p',round(float(res.pvalue[i,j]),6))",
"print('Interpretation: Tukey intervals and p-values adjust for the family of pairwise comparisons; inspect the omnibus result and assumptions before conclusions.')"
].join('\\n');
 if(type==='kruskal')return [
"import numpy as np",
"from scipy import stats",
"measure = "+JSON.stringify(measure),
"group = "+JSON.stringify(group),
"data=df[[measure,group]].dropna()",
"levels=list(data[group].unique())",
"samples=[data.loc[data[group]==g,measure].astype(float).to_numpy() for g in levels]",
"if len(samples)<2 or any(len(x)<2 for x in samples): raise ValueError('Kruskal-Wallis requires at least two groups with two observations each.')",
"res=stats.kruskal(*samples);n=sum(len(x) for x in samples);eps=max(0.0,(float(res.statistic)-len(samples)+1)/(n-len(samples))) if n>len(samples) else float('nan')",
"print('TEST: Kruskal-Wallis H test (non-parametric)')",
"print('Groups:',{str(g):len(x) for g,x in zip(levels,samples)})",
"print('H statistic:',round(float(res.statistic),5),'| p-value:',round(float(res.pvalue),6),'| epsilon-squared estimate:',round(float(eps),4))",
"print('Interpretation: tests for distributional differences across groups; it is not strictly a test of medians unless group distribution shapes are comparable.')"
].join('\\n');
 if(type==='mannwhitney')return [
"import numpy as np",
"from scipy import stats",
"measure = "+JSON.stringify(measure),
"group = "+JSON.stringify(group),
"data=df[[measure,group]].dropna()",
"levels=list(data[group].unique())",
"if len(levels)!=2: raise ValueError('Mann-Whitney U requires exactly two observed groups.')",
"a=data.loc[data[group]==levels[0],measure].astype(float).to_numpy();b=data.loc[data[group]==levels[1],measure].astype(float).to_numpy()",
"if len(a)<2 or len(b)<2: raise ValueError('Each group needs at least two numeric observations.')",
"res=stats.mannwhitneyu(a,b,alternative='two-sided',method='auto');rb=2*float(res.statistic)/(len(a)*len(b))-1",
"print('TEST: Mann-Whitney U (two-sided, non-parametric)')",
"print('Groups:',levels,'| n:',len(a),len(b),'| Medians:',float(np.median(a)),float(np.median(b)))",
"print('U statistic:',round(float(res.statistic),5),'| p-value:',round(float(res.pvalue),6),'| rank-biserial effect:',round(float(rb),4))",
"print('Interpretation: compares rank distributions; do not describe it as a pure median test unless distribution shapes are comparable.')"
].join('\\n');
 return [
"import numpy as np",
"from scipy.stats import chi2_contingency",
"row = "+JSON.stringify(group),
"col = "+JSON.stringify(second),
"if row == col: raise ValueError('Choose two different categorical columns.')",
"table=pd.crosstab(df[row],df[col])",
"if min(table.shape)<2: raise ValueError('Chi-square requires at least two categories in each column.')",
"chi2,p,dof,expected=chi2_contingency(table)",
"n=table.to_numpy().sum();den=n*min(table.shape[0]-1,table.shape[1]-1);v=np.sqrt(chi2/den) if den else float('nan')",
"print('TEST: Chi-square test of independence')",
"print('Rows:',row,'| Columns:',col,'| N:',int(n),'| Degrees of freedom:',int(dof))",
"print('Chi-square:',round(float(chi2),5),'| p-value:',round(float(p),6),'| Cramer V:',round(float(v),4))",
"print('Observed contingency table:');print(table)",
"print('Expected counts below 5:',int((expected<5).sum()),'of',expected.size,'— interpret sparse tables carefully.')"
].join('\n');
}
function runStatTest(){
 try{const code=buildStatCode();S.statCode=code;S.statTitle=$('#statTestType').selectedOptions[0].textContent;S.statRunActive=true;$('#runStatTest').disabled=true;$('#mlRun').disabled=true;$('#statResult').textContent='Loading Python runtime / SciPy and running the test…';if(!pyWorker){pyQueued=code;ensurePythonWorker()}else if(!pyReady){pyQueued=code;pythonStatus('Python is still loading…')}else executePython(code)}catch(e){$('#statResult').textContent=e.message;toast(e.message)}
}
function initPivot(){
 const dims=S.cols,nums=S.cols.filter(c=>S.rows.some(r=>typeof r[c]==='number'));
 $('#pivotRows').innerHTML=dims.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');
 $('#pivotCols').innerHTML='<option value="">No column dimension</option>'+dims.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');
 $('#pivotValue').innerHTML='<option value="">Record count</option>'+nums.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');
 $('#pivotRows').value=dims.find(c=>!nums.includes(c))||dims[0];
 $('#pivotCols').value=dims.find(c=>c!==$('#pivotRows').value&&!nums.includes(c))||'';
 $('#runPivot').onclick=renderPivot;renderPivot();
}
function renderPivot(){
 if(!S.rows.length)return;
 const rowCol=$('#pivotRows').value,colCol=$('#pivotCols').value,valueCol=$('#pivotValue').value,agg=$('#pivotAgg').value;
 const colKeys=new Set(),matrix=new Map();
 S.rows.forEach(r=>{const rk=String(r[rowCol]??'(blank)'),ck=colCol?String(r[colCol]??'(blank)'):'All';colKeys.add(ck);if(!matrix.has(rk))matrix.set(rk,new Map());const m=matrix.get(rk);if(!m.has(ck))m.set(ck,{sum:0,count:0});const cell=m.get(ck);if(agg==='count'||!valueCol){cell.count++;cell.sum++}else if(typeof r[valueCol]==='number'){cell.sum+=r[valueCol];cell.count++}});
 const cols=[...colKeys].sort(),rows=[...matrix.keys()].sort(),fmt=x=>Number.isFinite(x)?Number(x.toFixed(3)).toLocaleString():'—';
 let html='<table><thead><tr><th>'+esc(rowCol)+'</th>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'<th>Total</th></tr></thead><tbody>';
 const colTotals=new Map(cols.map(c=>[c,{sum:0,count:0}]));
 rows.forEach(rk=>{const m=matrix.get(rk);let total=0,totalCount=0;html+='<tr><th>'+esc(rk)+'</th>';cols.forEach(ck=>{const x=m.get(ck)||{sum:0,count:0},v=agg==='avg'?(x.count?x.sum/x.count:null):x.sum;html+='<td>'+(x.count?fmt(v):'—')+'</td>';colTotals.get(ck).sum+=x.sum;colTotals.get(ck).count+=x.count;total+=x.sum;totalCount+=x.count});const tv=agg==='avg'?(totalCount?total/totalCount:null):total;html+='<td><b>'+(totalCount?fmt(tv):'—')+'</b></td></tr>'});
 html+='</tbody><tfoot><tr><th>Total</th>';let grand=0,gcount=0;cols.forEach(ck=>{const x=colTotals.get(ck),v=agg==='avg'?(x.count?x.sum/x.count:null):x.sum;html+='<th>'+(x.count?fmt(v):'—')+'</th>';grand+=x.sum;gcount+=x.count});const gv=agg==='avg'?(gcount?grand/gcount:null):grand;html+='<th>'+(gcount?fmt(gv):'—')+'</th></tr></tfoot></table>';
 $('#pivotResult').innerHTML=html;
}
function correlation(){
 const allNumeric=S.cols.filter(c=>S.rows.some(r=>typeof r[c]==='number'&&Number.isFinite(r[c])));
 if(allNumeric.length<2){$('#correlation').innerHTML='<p class="muted">At least two numeric columns are required.</p>';return}
 const numeric=allNumeric.slice(0,25),n=numeric.length,matrix=Array.from({length:n},()=>Array(n).fill(null));
 for(let i=0;i<n;i++)for(let j=i;j<n;j++){
  const a=numeric[i],b=numeric[j];let count=0,sx=0,sy=0;
  for(const row of S.rows){const x=row[a],y=row[b];if(typeof x==='number'&&Number.isFinite(x)&&typeof y==='number'&&Number.isFinite(y)){count++;sx+=x;sy+=y}}
  if(count<2)continue;
  const mx=sx/count,my=sy/count;let cov=0,xx=0,yy=0;
  for(const row of S.rows){const x=row[a],y=row[b];if(typeof x==='number'&&Number.isFinite(x)&&typeof y==='number'&&Number.isFinite(y)){const dx=x-mx,dy=y-my;cov+=dx*dy;xx+=dx*dx;yy+=dy*dy}}
  const value=xx>0&&yy>0?Math.max(-1,Math.min(1,cov/Math.sqrt(xx*yy))):null;matrix[i][j]=value;matrix[j][i]=value;
 }
 $('#correlation').innerHTML='<table><thead><tr><th>Variable</th>'+numeric.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+numeric.map((a,i)=>'<tr><th>'+esc(a)+'</th>'+numeric.map((b,j)=>{const v=matrix[i][j];return '<td>'+(v===null?'—':v.toFixed(3))+'</td>'}).join('')+'</tr>').join('')+'</tbody></table>'+(allNumeric.length>25?'<p class="muted" style="font-size:10px;margin-top:8px">Showing the first 25 of '+allNumeric.length+' numeric columns to keep browser memory and execution time bounded.</p>':'')+'<p class="muted" style="font-size:10px;margin-top:8px">Pairwise-complete Pearson correlation. Each cell uses rows with finite numeric values for both fields; correlation does not imply causation.</p>';
}
function runQuery(){if(!S.rows.length)return toast('Load a dataset first');let q=$('#query').value.trim().replace(/;$/,''),m=q.match(/^select\s+(\*|[\w\s,]+)\s+from\s+dataset(?:\s+where\s+(\w+)\s*=\s*['"]?([^'"]+)['"]?)?(?:\s+order\s+by\s+(\w+)(?:\s+(asc|desc))?)?(?:\s+limit\s+(\d+))?$/i);if(!m)return $('#queryStatus').textContent='Unsupported query syntax';let rows=[...S.rows],cols=m[1].trim()==='*'?S.cols:m[1].split(',').map(x=>x.trim());if(cols.some(c=>!S.cols.includes(c)))return $('#queryStatus').textContent='Unknown column';if(m[2])rows=rows.filter(r=>String(r[m[2]])===m[3].trim());if(m[4])rows.sort((a,b)=>String(a[m[4]]).localeCompare(String(b[m[4]]),undefined,{numeric:true})*(m[5]?.toLowerCase()==='desc'?-1:1));if(m[6])rows=rows.slice(0,Math.min(1000,+m[6]));$('#queryStatus').textContent=rows.length+' rows returned';$('#queryResult').innerHTML=table(rows,cols)}async function runSQLServer(){if(!S.active){toast('Save the dataset before running PostgreSQL queries');return}const b=$('#runQuery');b.disabled=true;$('#queryStatus').textContent='Executing on PostgreSQL…';try{const r=await fetch('/api/sql',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dataset_id:S.active,query:$('#query').value})}),j=await r.json();if(!r.ok)throw Error(j.error+(j.details?': '+j.details:''));$('#queryStatus').textContent=j.row_count+' rows · '+j.engine+' · read-only';S.lastQueryRows=j.rows;S.lastQueryCols=j.columns;$('#queryResult').innerHTML=table(j.rows,j.columns);loadHistory()}catch(e){$('#queryStatus').textContent=e.message}finally{b.disabled=false}}$('#exportQuery').onclick=()=>{if(!S.lastQueryRows||!S.lastQueryRows.length)return toast('Run a query before exporting');const cols=S.lastQueryCols||Object.keys(S.lastQueryRows[0]);const field=v=>{const x=String(v??'');return /[",\n\r]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x};download('insightforge-sql-results.csv',[cols.map(field).join(','),...S.lastQueryRows.map(r=>cols.map(c=>field(r[c])).join(','))].join('\n'),'text/csv')};
async function initJoinBuilder(){
 const ds=$('#joinDataset');if(!ds)return;
 ds.innerHTML='<option value="">Choose second dataset</option>'+S.datasets.filter(d=>String(d.id)!==String(S.active)).map(d=>'<option value="'+Number(d.id)+'">'+esc(d.name)+' · '+d.row_count+' rows</option>').join('');
 const fill=(id,cols,selected=[],defaultFirst=true)=>{$(id).innerHTML=cols.map((c,i)=>'<option value="'+esc(c)+'" '+(selected.includes(c)||(defaultFirst&&!selected.length&&i<5)?'selected':'')+'>'+esc(c)+'</option>').join('')};
 const fillAggregate=(leftCols,rightCols=[])=>{const el=$('#joinAggregateColumns'),items=leftCols.map(column=>({dataset:'left',column})).concat(rightCols.map(column=>({dataset:'right',column})));const prior=[...el.selectedOptions].map(o=>o.value);el.innerHTML=items.map(x=>'<option value="'+esc(JSON.stringify(x))+'">'+esc(x.dataset.toUpperCase()+' · '+x.column)+'</option>').join('');for(const o of el.options)if(prior.includes(o.value))o.selected=true};
 fill('#joinLeftKey',S.cols);fill('#joinLeftColumns',S.cols);fill('#joinGroupLeft',S.cols,[],false);
 fillAggregate(S.cols);
 const mode=$('#joinMode');const syncMode=()=>{const grouped=mode.value==='grouped';$('#joinRowsMode').hidden=grouped;$('#joinGroupedMode').hidden=!grouped;$('#runJoin').textContent=grouped?'Run grouped join analysis':'Run dataset join'};mode.onchange=syncMode;syncMode();
 ds.onchange=async()=>{const id=Number(ds.value);if(!id)return;$('#joinStatus').textContent='Loading joined dataset schema…';try{const r=await fetch('/api/datasets?id='+id),j=await r.json();if(!r.ok)throw Error(j.error||'Dataset unavailable');const cols=j.dataset.columns_json||[];fill('#joinRightKey',cols);fill('#joinRightColumns',cols);fill('#joinGroupRight',cols,[],false);fillAggregate(S.cols,cols);const match=S.cols.find(c=>cols.includes(c));if(match){$('#joinLeftKey').value=match;$('#joinRightKey').value=match;}$('#joinStatus').textContent=cols.length+' columns loaded';}catch(e){$('#joinStatus').textContent=e.message}};
 $('#runJoin').onclick=async()=>{if(!S.active)return toast('Save the active dataset before joining');const other=Number(ds.value);if(!other)return toast('Choose a second dataset');const grouped=mode.value==='grouped';const columns=[...$('#joinLeftColumns').selectedOptions].map(o=>({dataset:'left',column:o.value})).concat([...$('#joinRightColumns').selectedOptions].map(o=>({dataset:'right',column:o.value})));const group_by=grouped?[...$('#joinGroupLeft').selectedOptions].map(o=>({dataset:'left',column:o.value})).concat([...$('#joinGroupRight').selectedOptions].map(o=>({dataset:'right',column:o.value}))):[];const aggregates=grouped?[...$('#joinAggregateColumns').selectedOptions].map(o=>({...JSON.parse(o.value),fn:$('#joinAggregateFn').value})):[];if(grouped&&!group_by.length&&!aggregates.length)return toast('Choose at least one grouping column or aggregate measure');if(!grouped&&!columns.length)return toast('Select at least one output column');const btn=$('#runJoin');btn.disabled=true;$('#joinStatus').textContent=grouped?'Calculating grouped analytics on PostgreSQL…':'Joining datasets on PostgreSQL…';try{const r=await fetch('/api/sql-join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dataset_id:S.active,join_dataset_id:other,left_key:$('#joinLeftKey').value,right_key:$('#joinRightKey').value,join_type:$('#joinType').value,columns,group_by,aggregates,limit:500})}),j=await r.json();if(!r.ok)throw Error(j.error+(j.details?': '+j.details:''));S.lastQueryRows=j.rows;S.lastQueryCols=j.columns;$('#queryStatus').textContent=j.row_count+' '+(grouped?'groups':'joined rows')+' · '+j.engine+' · read-only';$('#queryResult').innerHTML=table(j.rows,j.columns);$('#joinStatus').textContent=j.row_count+' '+(grouped?'groups':'rows returned')+' · '+j.join.type.toUpperCase()+' JOIN';loadHistory();}catch(e){$('#joinStatus').textContent=e.message}finally{btn.disabled=false}};
}
$('#runQuery').onclick=runSQLServer;$('#query').value='SELECT "Region", SUM("Revenue") AS revenue FROM dataset GROUP BY "Region" ORDER BY revenue DESC LIMIT 20;';
function csv(){return[S.cols.map(c=>'\"'+String(c).replace(/\"/g,'\"\"')+'\"').join(','),...S.rows.map(r=>S.cols.map(c=>{let x=String(r[c]??'');return/[",\n]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x}).join(','))].join('\n')}function download(n,t,type){let a=document.createElement('a'),u=URL.createObjectURL(new Blob([t],{type}));a.href=u;a.download=n;a.click();URL.revokeObjectURL(u)}$('#exportClean').onclick=$('#exportData').onclick=()=>S.rows.length?download((S.name||'dataset')+'.csv',csv(),'text/csv'):toast('No data');$('#exportJson').onclick=()=>S.rows.length&&download('insightforge-report.json',JSON.stringify({dataset:S.name,profile:prof(),runs:S.runs},null,2),'application/json');$('#printReport').onclick=()=>{if(!S.rows.length)return toast('No data to report');const w=window.open('','_blank');if(!w)return toast('Allow pop-ups to print the report');const p=prof(),stats=p.fields.map(f=>'<tr><td>'+esc(f.name)+'</td><td>'+f.type+'</td><td>'+f.count+'</td><td>'+f.missing+'</td><td>'+(f.mean===null?'—':f.mean.toFixed(2))+'</td><td>'+(f.min??'—')+'</td><td>'+(f.max??'—')+'</td></tr>').join('');w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>'+esc(S.name)+' report</title><style>body{font:13px/1.5 Arial,sans-serif;color:#172033;margin:30px}h1{font-size:24px}table{border-collapse:collapse;width:100%;margin:18px 0}th,td{border:1px solid #ccd4df;padding:8px;text-align:left}th{background:#eef2f7}.cards{display:flex;gap:12px}.card{border:1px solid #ccd4df;padding:12px;border-radius:8px}</style></head><body><h1>'+esc(S.name||'InsightForge analysis')+'</h1><p>Generated '+new Date().toLocaleString()+'</p><div class="cards"><div class="card">Rows: '+S.rows.length+'</div><div class="card">Columns: '+S.cols.length+'</div><div class="card">Completeness: '+p.quality+'%</div><div class="card">Duplicates: '+p.duplicates+'</div></div><h2>Column statistics</h2><table><thead><tr><th>Column</th><th>Type</th><th>Count</th><th>Missing</th><th>Mean</th><th>Min</th><th>Max</th></tr></thead><tbody>'+stats+'</tbody></table><h2>Recent analysis</h2><ul>'+S.runs.map(r=>'<li>'+esc(r.title)+'</li>').join('')+'</ul><p>Descriptive results are not causal evidence. Validate model assumptions before decisions.</p></body></html>');w.document.close();w.focus();setTimeout(()=>w.print(),400)};
$('#exportXlsx').onclick=()=>{if(!S.rows.length)return toast('No data to export');if(!window.XLSX)return toast('Excel export library unavailable');const ws=XLSX.utils.json_to_sheet(S.rows,{header:S.cols});const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Data');XLSX.writeFile(wb,(S.name||'dataset')+'.xlsx')};
$('#exportHtml').onclick=()=>{if(!S.rows.length)return toast('No data to report');const p=prof();const rows=p.fields.map(f=>'<tr><td>'+esc(f.name)+'</td><td>'+f.type+'</td><td>'+f.count+'</td><td>'+f.missing+'</td><td>'+f.unique+'</td><td>'+(f.mean===null?'—':f.mean.toFixed(3))+'</td><td>'+(f.min??'—')+'</td><td>'+(f.max??'—')+'</td></tr>').join('');const html='<!doctype html><html><head><meta charset="utf-8"><title>'+esc(S.name)+' · InsightForge report</title><style>body{font:14px/1.6 Arial,sans-serif;color:#172033;max-width:1100px;margin:40px auto;padding:0 24px}h1,h2{letter-spacing:-.03em}table{border-collapse:collapse;width:100%;margin:18px 0}th,td{border:1px solid #dce2eb;padding:9px;text-align:left;font-size:12px}th{background:#f2f5fa}.cards{display:flex;gap:12px;flex-wrap:wrap}.card{border:1px solid #dce2eb;border-radius:10px;padding:12px;min-width:130px}.muted{color:#617087}@media print{body{margin:0;max-width:none}.card{break-inside:avoid}}</style></head><body><h1>'+esc(S.name||'Dataset')+'</h1><p class="muted">Generated '+new Date().toLocaleString()+' · InsightForge</p><div class="cards"><div class="card"><b>'+S.rows.length.toLocaleString()+'</b><br>Rows</div><div class="card"><b>'+S.cols.length+'</b><br>Columns</div><div class="card"><b>'+p.quality+'%</b><br>Completeness</div><div class="card"><b>'+p.duplicates+'</b><br>Duplicate rows</div></div><h2>Column profile</h2><table><thead><tr><th>Column</th><th>Type</th><th>Non-empty</th><th>Missing</th><th>Unique</th><th>Mean</th><th>Min</th><th>Max</th></tr></thead><tbody>'+rows+'</tbody></table><h2>Analysis history</h2><ul>'+S.runs.map(r=>'<li>'+esc(r.title)+' · '+esc(r.at||'')+'</li>').join('')+'</ul><p class="muted">Descriptive analysis only. Confirm assumptions and validate models before using results for decisions.</p></body></html>';download((S.name||'dataset')+'-insightforge-report.html',html,'text/html')};
$('#savePy').onclick=async()=>{const code=$('#py').value;localStorage.setItem('if_py',code);if(!S.active){$('#pyStatus').textContent='Draft saved in this browser. Save a dataset to store notebooks in your account.';return}try{const r=await fetch('/api/notebooks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dataset_id:S.active,id:S.notebookId,name:(S.name||'Dataset')+' Python notebook',code})}),j=await r.json();if(!r.ok)throw Error(j.error||'Notebook save failed');S.notebookId=j.notebook.id;$('#pyStatus').textContent='Notebook saved to your account.';loadNotebooks()}catch(e){$('#pyStatus').textContent=e.message}};$('#py').value=localStorage.getItem('if_py')||'print(df.head())\nprint(df.describe(include="all"))';
let pyWorker=null,pyReady=false,pyQueued=null,pyTimer=null,pyBootTimer=null;
function pythonStatus(s){$('#pyStatus').textContent=s;$('#pyRuntimeStatus').textContent=s}
function ensurePythonWorker(){
 if(pyWorker)return;
 pythonStatus('Starting local Python runtime…');$('#pyOutput').textContent='Loading CPython WebAssembly, NumPy and pandas. The first startup may take a little while.';
 pyWorker=new Worker('/python-worker.mjs',{type:'module'});
 pyWorker.onmessage=e=>{
  const m=e.data||{};
  if(m.type==='ready'){clearTimeout(pyBootTimer);pyReady=true;pythonStatus('Ready · Python '+m.python+' · NumPy · pandas');$('#pyOutput').textContent='Python runtime ready. DataFrame df and NumPy np are available.';if(pyQueued!==null){const c=pyQueued;pyQueued=null;executePython(c)}}
  if(m.type==='stdout'){$('#pyOutput').textContent+=m.text;if(S.mlRunActive)$('#mlResults').textContent+=m.text;if(S.statRunActive)$('#statResult').textContent+=m.text;}
  if(m.type==='stderr')$('#pyOutput').textContent+='\n'+m.text;
  if(m.type==='result'){clearTimeout(pyTimer);$('#pyOutput').textContent+='\n'+(m.output||'Cell completed.');if(S.mlRunActive){$('#mlRun').disabled=false;$('#mlResults').textContent+='\n'+(m.output||'Model cell completed.');$('#mlStatus').textContent='Model run completed · '+m.rows.toLocaleString()+' rows';if(S.active){fetch('/api/analysis-runs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dataset_id:S.active,analysis_type:'machine_learning',title:S.mlTitle||'Machine learning model',result:{output:$('#mlResults').textContent,code:lastMLCode,rows:m.rows}})}).then(()=>loadHistory()).catch(e=>console.log('Model history save failed',e.message))}S.mlRunActive=false}if(S.statRunActive){$('#runStatTest').disabled=false;$('#mlRun').disabled=false;$('#statResult').textContent+='\n'+(m.output||'Statistical test completed.');/* statistical status shown in result panel */if(S.active){fetch('/api/analysis-runs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dataset_id:S.active,analysis_type:'statistical_test',title:S.statTitle||'Statistical test',result:{output:$('#statResult').textContent,code:S.statCode,rows:m.rows}})}).then(()=>loadHistory()).catch(e=>console.log('Statistical test save failed',e.message))}S.statRunActive=false}pythonStatus('Cell completed · '+m.rows.toLocaleString()+' dataset rows');$('#runPy').disabled=false}
  if(m.type==='error'){clearTimeout(pyBootTimer);clearTimeout(pyTimer);$('#pyOutput').textContent+='\n'+m.message;if(S.mlRunActive){$('#mlRun').disabled=false;$('#mlResults').textContent+='\n'+m.message;$('#mlStatus').textContent='Model execution failed';S.mlRunActive=false}if(S.statRunActive){$('#runStatTest').disabled=false;$('#mlRun').disabled=false;$('#statResult').textContent+='\n'+m.message;S.statRunActive=false}pythonStatus('Python execution error');$('#runPy').disabled=false}
 };
 pyWorker.onerror=e=>{clearTimeout(pyBootTimer);clearTimeout(pyTimer);pythonStatus('Python worker failed');$('#pyOutput').textContent+='\n'+(e.message||'Worker error');pyWorker?.terminate();pyWorker=null;pyReady=false;$('#runPy').disabled=false;$('#mlRun').disabled=false;$('#runStatTest').disabled=false;S.mlRunActive=false;S.statRunActive=false};
 pyWorker.postMessage({type:'init'});pyBootTimer=setTimeout(()=>{if(!pyReady&&pyWorker){pyWorker.terminate();pyWorker=null;pythonStatus('Python startup timed out · check network access to the Pyodide CDN');$('#pyOutput').textContent='Python runtime could not finish loading. Check your connection and retry.';$('#runPy').disabled=false;$('#mlRun').disabled=false;$('#runStatTest').disabled=false;S.mlRunActive=false;S.statRunActive=false}},90000);
}
function executePython(code){
 if(!pyWorker||!pyReady)return;
 $('#runPy').disabled=true;$('#pyOutput').textContent='';pythonStatus('Running Python cell…');if(S.mlRunActive)$('#mlStatus').textContent='Model is executing locally…';
 pyTimer=setTimeout(()=>{pyWorker?.terminate();pyWorker=null;pyReady=false;$('#runPy').disabled=false;$('#mlRun').disabled=false;$('#runStatTest').disabled=false;S.mlRunActive=false;S.statRunActive=false;pythonStatus('Execution timed out · runtime reset');$('#pyOutput').textContent+='\nCell exceeded the 60-second limit. Run again to restart the Python worker.'},60000);
 pyWorker.postMessage({type:'run',code,rows:S.rows});
}
$('#runPy').onclick=()=>{
 if(!S.rows.length)return toast('Load a dataset before running Python');
 const code=$('#py').value;
 if(!pyWorker){pyQueued=code;ensurePythonWorker();return}
 if(!pyReady){pyQueued=code;pythonStatus('Python is still loading…');return}
 executePython(code);
};
$('#clearPy').onclick=()=>{$('#pyOutput').textContent='Output cleared.'};async function loadNotebooks(){
 try{
  const url=S.active?'/api/notebooks?dataset_id='+S.active:'/api/notebooks';
  const r=await fetch(url);if(!r.ok){$('#savedNotebooks').innerHTML='<span class="muted" style="font-size:12px">Sign in to load saved notebooks.</span>';return}
  const j=await r.json(),items=j.notebooks||[];
  $('#savedNotebooks').innerHTML=items.length?items.map(n=>'<div style="display:flex;justify-content:space-between;gap:8px;padding:9px 0;border-bottom:1px solid var(--line)"><span><b>'+esc(n.name)+'</b><div class="muted" style="font-size:10px">Dataset #'+n.dataset_id+' · '+new Date(n.updated_at||n.created_at).toLocaleString()+'</div></span><button class="btn" data-notebook-id="'+n.id+'">Open</button></div>').join(''):'<span class="muted" style="font-size:12px">No saved notebooks for this dataset yet.</span>';
  $$('[data-notebook-id]').forEach(b=>b.onclick=async()=>{const n=items.find(x=>String(x.id)===b.dataset.notebookId);if(!n)return;if(Number(n.dataset_id)!==Number(S.active))await openDataset(n.dataset_id);S.notebookId=n.id;$('#py').value=n.code;localStorage.setItem('if_py',n.code);go('python');toast('Notebook loaded')});
 }catch(e){console.log('Notebook list unavailable',e.message)}
}
async function loadWorkspaces(){
 try{
  const r=await fetch('/api/workspaces');if(!r.ok)return;let j=await r.json();S.workspaces=j.workspaces||[];
  if(!S.workspaces.length){const cr=await fetch('/api/workspaces',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'My Workspace',description:'Default InsightForge workspace'})});if(cr.ok){const cj=await cr.json();S.workspaces=[cj.workspace]}}
  if(!S.activeWorkspace&&S.workspaces.length)S.activeWorkspace=S.workspaces[0].id;
  $('#workspaceSelect').innerHTML=S.workspaces.map(w=>'<option value="'+w.id+'">'+esc(w.name)+'</option>').join('')||'<option value="">Local workspace</option>';
  if(S.activeWorkspace)$('#workspaceSelect').value=String(S.activeWorkspace);
 }catch(e){console.log('Workspace list unavailable',e.message)}
}
$('#workspaceSelect').onchange=()=>{S.activeWorkspace=Number($('#workspaceSelect').value)||null;refresh();toast('Active workspace changed')};
$('#newWorkspace').onclick=async()=>{const name=prompt('Name your new workspace');if(!name?.trim())return;const r=await fetch('/api/workspaces',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:name.trim()})}),j=await r.json();if(!r.ok)return toast(j.error||'Workspace creation failed');S.activeWorkspace=j.workspace.id;await loadWorkspaces();toast('Workspace created')};
async function loadHistory(){try{const r=await fetch('/api/analysis-runs');if(r.ok){const j=await r.json();S.runs=(j.runs||[]).map(x=>({id:x.id,title:x.title,at:x.created_at,result:x.result_json}));history()}}catch(e){console.log('History unavailable',e.message)}}
let gridPage=0;const gridSize=50;
function gridRender(){
 if(!S.rows.length){$('#gridTable').innerHTML='<p class="muted">Load a dataset to edit rows.</p>';return}
 const term=($('#gridSearch')?.value||'').toLowerCase();
 const filtered=S.rows.map((r,i)=>({r,i})).filter(x=>!term||S.cols.some(c=>String(x.r[c]??'').toLowerCase().includes(term)));
 const pages=Math.max(1,Math.ceil(filtered.length/gridSize));gridPage=Math.min(gridPage,pages-1);
 const part=filtered.slice(gridPage*gridSize,(gridPage+1)*gridSize);
 $('#gridTable').innerHTML='<div class="table-wrap"><table><thead><tr>'+S.cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+part.map(x=>'<tr>'+S.cols.map(c=>'<td contenteditable="true" spellcheck="false" data-row="'+x.i+'" data-col="'+esc(c)+'">'+esc(x.r[c]??'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 $('#gridPage').textContent='Page '+(gridPage+1)+' of '+pages+' · '+filtered.length+' matching rows';
 $$('[data-row]').forEach(td=>{td.onfocus=()=>{pushUndo();td.dataset.old=td.textContent};td.onblur=()=>{const i=Number(td.dataset.row),c=td.dataset.col,value=cast(td.textContent.trim()),old=td.dataset.old;if(S.rows[i]&&String(S.rows[i][c]??'')!==String(value??'')){S.rows[i][c]=value;S.transformations.push({operation:'edit_cell',row:i,column:c,old_value:old,new_value:value,at:new Date().toISOString()});if(S.transformations.length>1000)S.transformations.shift()}}});
 $('#gridPrev').disabled=gridPage===0;$('#gridNext').disabled=gridPage>=pages-1;
}
$('#gridSearch').oninput=()=>{gridPage=0;gridRender()};
$('#gridPrev').onclick=()=>{gridPage=Math.max(0,gridPage-1);gridRender()};
$('#gridNext').onclick=()=>{gridPage++;gridRender()};
$('#gridSave').onclick=()=>{S.active=null;S.file=null;S.name=(S.name||'Dataset')+' - edited';go('datasets');toast('Save the edited copy from the dataset library')};
function history(){$('#history').innerHTML=S.runs.length?S.runs.map(r=>`<div style="padding:9px 0;border-bottom:1px solid var(--line)">${esc(r.title)} · <span class="muted">${new Date(r.at).toLocaleString()}</span></div>`).join(''):'No analysis runs yet.';const queries=S.runs.filter(r=>r.result&&r.result.query),target=$('#savedQueries');if(target){target.innerHTML=queries.length?queries.slice(0,20).map((r,i)=>'<div><span>'+esc(r.result.query.slice(0,90))+'</span> <button class="btn" data-sql-index='+i+'>Load</button></div>').join(''):'<span class="muted">No saved SQL queries yet.</span>';$$('[data-sql-index]').forEach(b=>b.onclick=()=>{const q=queries[Number(b.dataset.sqlIndex)];if(q){$('#query').value=q.result.query;go('sql')}})}}
$('#account').onclick=async()=>{if(!window.hatchable?.auth)return toast('Sign-in will be available after deployment');try{let s=await hatchable.auth.getSession();if(s?.user){await hatchable.auth.signOut();$('#account').textContent='Sign in';$('#user').textContent='Local workspace'}else location.href='/login?next=/'}catch(e){toast('Account action failed')}};(async()=>{if(window.hatchable?.auth){try{let s=await hatchable.auth.getSession();if(s?.user){$('#account').textContent='Sign out';$('#user').textContent=s.user.email||'Signed in'}}catch(e){}}await loadWorkspaces();await refresh();await loadHistory();await loadNotebooks();if(!S.datasets.length)loadSample()})();
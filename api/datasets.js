import { db, storage } from 'hatchable';
export const access='user';
export const methods=['GET','POST','DELETE'];
const MAX_ROWS=50000,MAX_COLUMNS=100,BATCH=500;
function buildProfile(rows,cols){
 let missing=0,total=rows.length*cols.length;
 const fields=cols.map(name=>{
  const values=rows.map(r=>r[name]),valid=values.filter(v=>v!==null&&v!==undefined&&v!=='');
  const nums=valid.filter(v=>typeof v==='number'&&Number.isFinite(v));
  const numeric=valid.length>0&&nums.length===valid.length;
  const sorted=numeric?[...nums].sort((a,b)=>a-b):[];
  const sum=numeric?nums.reduce((a,b)=>a+b,0):0;
  const quantile=q=>{if(!sorted.length)return null;const x=(sorted.length-1)*q,i=Math.floor(x),f=x-i;return sorted[i]+((sorted[Math.min(i+1,sorted.length-1)]-sorted[i])*f)};
  const q1=quantile(.25),q3=quantile(.75),iqr=q3===null?null:q3-q1;
  const outliers=iqr===null?0:nums.filter(v=>v<q1-1.5*iqr||v>q3+1.5*iqr).length;
  missing+=values.length-valid.length;
  return {name,type:numeric?'numeric':valid.length&&valid.every(v=>typeof v==='boolean')?'boolean':'text',count:valid.length,missing:values.length-valid.length,unique:new Set(valid.map(v=>String(v))).size,min:numeric?sorted[0]:null,max:numeric?sorted[sorted.length-1]:null,mean:numeric?sum/nums.length:null,median:numeric?quantile(.5):null,standard_deviation:numeric?Math.sqrt(nums.reduce((a,v)=>a+Math.pow(v-sum/nums.length,2),0)/nums.length):null,q1,q3,outliers};
 });
 const duplicates=rows.length-new Set(rows.map(r=>JSON.stringify(r))).size;
 return {fields,missing,completeness:total?Math.round((total-missing)/total*100):100,duplicates,row_count:rows.length,column_count:cols.length,profiled_at:new Date().toISOString()};
}
export default async function(req,res){
 const uid=String(req.user.id);
 if(req.method==='GET'){
  if(req.query?.id){const id=Number(req.query.id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:'Invalid dataset id'});const r=await db.query('SELECT id,workspace_id,name,source_name,file_type,row_count,column_count,columns_json,sample_json,profile_json,raw_storage_key,file_bytes,created_at,updated_at FROM datasets WHERE id=$1 AND user_id=$2',[id,uid]);if(!r.rows[0])return res.status(404).json({error:'Dataset not found'});if(r.rows[0].profile_json?.ingestion_status==='uploading')return res.status(409).json({error:'Dataset upload is not finalized yet'});return res.json({dataset:r.rows[0]});}
  const workspaceId=Number(req.query?.workspace_id);if(Number.isSafeInteger(workspaceId)&&workspaceId>0){const w=await db.query('SELECT id FROM workspaces WHERE id=$1 AND user_id=$2',[workspaceId,uid]);if(!w.rows[0])return res.status(404).json({error:'Workspace not found'});const r=await db.query("SELECT id,workspace_id,name,source_name,file_type,row_count,column_count,file_bytes,created_at,updated_at FROM datasets WHERE user_id=$1 AND workspace_id=$2 AND COALESCE(profile_json->>'ingestion_status','ready')<>'uploading' ORDER BY created_at DESC LIMIT 100",[uid,workspaceId]);return res.json({datasets:r.rows})}const r=await db.query("SELECT id,workspace_id,name,source_name,file_type,row_count,column_count,file_bytes,created_at,updated_at FROM datasets WHERE user_id=$1 AND COALESCE(profile_json->>'ingestion_status','ready')<>'uploading' ORDER BY created_at DESC LIMIT 100",[uid]);return res.json({datasets:r.rows});
 }
 if(req.method==='POST'){
  const b=req.body||{};
  if(b.defer_rows===true){
   if(!Array.isArray(b.columns)||!b.columns.length||b.columns.length>MAX_COLUMNS||!Number.isSafeInteger(Number(b.row_count))||Number(b.row_count)<1||Number(b.row_count)>MAX_ROWS)return res.status(400).json({error:'Provide 1–100 columns and a row_count from 1 to 50,000'});
   const cols=b.columns.map(x=>String(x).slice(0,200));if(new Set(cols).size!==cols.length||cols.some(x=>!x.trim()))return res.status(400).json({error:'Column names must be non-empty and unique'});
   const sample=Array.isArray(b.sample_rows)?b.sample_rows.slice(0,100):[];for(const row of sample){if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(k=>!cols.includes(k)))return res.status(400).json({error:'Invalid sample row'});}
   const workspaceId=b.workspace_id?Number(b.workspace_id):null;if(workspaceId!==null){if(!Number.isSafeInteger(workspaceId)||workspaceId<1)return res.status(400).json({error:'Invalid workspace id'});const w=await db.query('SELECT id FROM workspaces WHERE id=$1 AND user_id=$2',[workspaceId,uid]);if(!w.rows[0])return res.status(404).json({error:'Workspace not found'});}
   const name=String(b.name||'Untitled dataset').slice(0,120),source=String(b.source_name||name).slice(0,200),type=String(b.file_type||'csv').slice(0,12),expected=Number(b.row_count);
   const created=await db.query('INSERT INTO datasets (user_id,workspace_id,name,source_name,file_type,row_count,column_count,columns_json,sample_json,profile_json) VALUES ($1,$2,$3,$4,$5,0,$6,$7::jsonb,$8::jsonb,$9::jsonb) RETURNING id,workspace_id,name,source_name,file_type,row_count,column_count,created_at',[uid,workspaceId,name,source,type,cols.length,JSON.stringify(cols),JSON.stringify(sample),JSON.stringify({ingestion_status:'uploading',expected_rows:expected})]);
   return res.status(201).json({dataset:created.rows[0],expected_rows:expected,ingestion_status:'uploading'});
  }
  if(!Array.isArray(b.columns)||!Array.isArray(b.rows)||!b.columns.length||b.columns.length>MAX_COLUMNS||b.rows.length>MAX_ROWS)return res.status(400).json({error:'Provide a dataset with 1–100 columns and up to 50,000 rows'});
  const cols=b.columns.map(x=>String(x).slice(0,200));if(new Set(cols).size!==cols.length||cols.some(x=>!x.trim()))return res.status(400).json({error:'Column names must be non-empty and unique'});
  for(const row of b.rows){if(!row||typeof row!=='object'||Array.isArray(row))return res.status(400).json({error:'Each row must be an object'});for(const key of Object.keys(row)){if(!cols.includes(key))return res.status(400).json({error:'Row contains an unknown column'});if(typeof row[key]==='string'&&row[key].length>20000)return res.status(400).json({error:'Cell value exceeds 20,000 characters'});}}
  const name=String(b.name||'Untitled dataset').slice(0,120),source=String(b.source_name||name).slice(0,200),type=String(b.file_type||'csv').slice(0,12),rowCount=b.rows.length,workspaceId=b.workspace_id?Number(b.workspace_id):null;if(workspaceId!==null){if(!Number.isSafeInteger(workspaceId)||workspaceId<1)return res.status(400).json({error:'Invalid workspace id'});const w=await db.query('SELECT id FROM workspaces WHERE id=$1 AND user_id=$2',[workspaceId,uid]);if(!w.rows[0])return res.status(404).json({error:'Workspace not found'});}
  const created=await db.query('INSERT INTO datasets (user_id,workspace_id,name,source_name,file_type,row_count,column_count,columns_json,sample_json,profile_json) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb) RETURNING id,workspace_id,name,source_name,file_type,row_count,column_count,created_at',[uid,workspaceId,name,source,type,rowCount,cols.length,JSON.stringify(cols),JSON.stringify(b.rows.slice(0,100)),JSON.stringify(buildProfile(b.rows,cols))]);
  const d=created.rows[0];
  try{
   const ops=[];for(let start=0;start<b.rows.length;start+=BATCH){const part=b.rows.slice(start,start+BATCH).map((values,i)=>({row_index:start+i,values_json:values}));ops.push({sql:'INSERT INTO dataset_rows(dataset_id,row_index,values_json) SELECT $1,(e->>\'row_index\')::integer,e->\'values_json\' FROM jsonb_array_elements($2::jsonb) e',params:[d.id,JSON.stringify(part)]});}
   if(ops.length)await db.transaction(ops);
   const transformations=Array.isArray(b.transformations)?b.transformations.slice(-1000):[];if(transformations.length)await db.query('INSERT INTO analysis_runs(user_id,dataset_id,analysis_type,title,result_json) VALUES($1,$2,$3,$4,$5::jsonb)',[uid,d.id,'transformation_pipeline','Data preparation history',JSON.stringify({transformations})]);
   return res.status(201).json({dataset:d,stored_rows:rowCount,preview_rows:Math.min(100,rowCount)});
  }catch(e){await db.query('DELETE FROM datasets WHERE id=$1 AND user_id=$2',[d.id,uid]);console.log('dataset row persistence failed',e?.message);return res.status(500).json({error:'Dataset could not be persisted atomically. Please retry with a smaller file.'});}
 }
 if(req.method==='DELETE'){
  const id=Number(req.query?.id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:'Invalid dataset id'});const f=await db.query('SELECT storage_key FROM dataset_files WHERE dataset_id=$1 AND user_id=$2',[id,uid]);const r=await db.query('DELETE FROM datasets WHERE id=$1 AND user_id=$2 RETURNING id',[id,uid]);if(!r.rowCount)return res.status(404).json({error:'Dataset not found'});for(const x of f.rows){try{await storage.del(x.storage_key)}catch(e){console.log('orphan cleanup pending',e?.message)}}return res.json({ok:true});
 }
}
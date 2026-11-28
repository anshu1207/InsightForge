import { db } from 'hatchable';
export const access='user';
export const methods=['GET','POST'];
const MAX_CHUNK=500;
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
  const id=Number(req.query?.dataset_id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:'Valid dataset_id required'});
  const owned=await db.query('SELECT id,row_count,column_count,profile_json FROM datasets WHERE id=$1 AND user_id=$2',[id,uid]);if(!owned.rows[0])return res.status(404).json({error:'Dataset not found'});
  if(owned.rows[0].profile_json?.ingestion_status==='uploading')return res.status(409).json({error:'Dataset upload is not finalized yet'});
  const limit=Math.max(1,Math.min(1000,Number(req.query?.limit)||500));const cursor=Math.max(-1,Number(req.query?.after)||-1);
  const r=await db.query('SELECT row_index,values_json FROM dataset_rows WHERE dataset_id=$1 AND row_index>$2 ORDER BY row_index ASC LIMIT $3',[id,cursor,limit+1]);
  const hasMore=r.rows.length>limit,rows=r.rows.slice(0,limit);res.json({rows:rows.map(x=>x.values_json),next_cursor:hasMore?rows[rows.length-1].row_index:null,row_count:owned.rows[0].row_count,columns:owned.rows[0].column_count});
  return;
 }
 const b=req.body||{},id=Number(b.dataset_id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:'Valid dataset_id required'});
 const owned=await db.query('SELECT id,row_count,column_count,columns_json,profile_json FROM datasets WHERE id=$1 AND user_id=$2',[id,uid]);const d=owned.rows[0];if(!d)return res.status(404).json({error:'Dataset not found'});
 const profile=d.profile_json||{};
 if(b.action==='append'){
  if(profile.ingestion_status!=='uploading')return res.status(409).json({error:'Dataset is not accepting upload batches'});
  const start=Number(b.start_index),rows=b.rows,expected=Number(profile.expected_rows),cols=Array.isArray(d.columns_json)?d.columns_json:[];
  if(!Number.isSafeInteger(start)||start<0||!Array.isArray(rows)||rows.length<1||rows.length>MAX_CHUNK||start+rows.length>expected)return res.status(400).json({error:'Invalid row batch. Send 1–500 rows within the expected dataset size.'});
  for(const row of rows){if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(k=>!cols.includes(k)))return res.status(400).json({error:'Each row must be an object containing only declared columns'});for(const key of Object.keys(row)){if(typeof row[key]==='string'&&row[key].length>20000)return res.status(400).json({error:'Cell value exceeds 20,000 characters'});}}
  const saved=await db.query("INSERT INTO dataset_rows(dataset_id,row_index,values_json) SELECT $1,$2+ordinality::integer-1,value FROM jsonb_array_elements($3::jsonb) WITH ORDINALITY AS e(value,ordinality) ON CONFLICT(dataset_id,row_index) DO UPDATE SET values_json=EXCLUDED.values_json WHERE dataset_rows.user_id=$4",[id,start,JSON.stringify(rows),uid]);
  return res.json({ok:true,received:rows.length,start_index:start,end_index:start+rows.length-1,affected:saved.rowCount});
 }
 if(b.action==='finalize'){
  if(profile.ingestion_status!=='uploading')return res.status(409).json({error:'Dataset upload is not awaiting finalization'});
  const expected=Number(profile.expected_rows),all=await db.query('SELECT row_index,values_json FROM dataset_rows WHERE dataset_id=$1 AND user_id=$2 ORDER BY row_index ASC',[id,uid]);
  if(all.rows.length!==expected||all.rows.some((x,i)=>Number(x.row_index)!==i))return res.status(409).json({error:'Upload is incomplete or contains missing row indexes',expected_rows:expected,stored_rows:all.rows.length});
  const rows=all.rows.map(x=>x.values_json),cols=Array.isArray(d.columns_json)?d.columns_json:[];
  const finalProfile=buildProfile(rows,cols);
  await db.query('UPDATE datasets SET row_count=$1,sample_json=$2::jsonb,profile_json=$3::jsonb,updated_at=now() WHERE id=$4 AND user_id=$5',[expected,JSON.stringify(rows.slice(0,100)),JSON.stringify(finalProfile),id,uid]);
  const transformations=Array.isArray(b.transformations)?b.transformations.slice(-1000):[];
  if(transformations.length)await db.query('INSERT INTO analysis_runs(user_id,dataset_id,analysis_type,title,result_json) VALUES($1,$2,$3,$4,$5::jsonb)',[uid,id,'transformation_pipeline','Data preparation history',JSON.stringify({transformations})]);
  return res.json({ok:true,status:'ready',row_count:expected,profile:finalProfile});
 }
 return res.status(400).json({error:'Unknown dataset row action'});
}
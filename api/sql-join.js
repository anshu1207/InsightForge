import { db } from 'hatchable';
export const access = 'user';
export const methods = ['POST'];
const ident = s => '"' + String(s).replace(/"/g, '""') + '"';
const literal = s => "'" + String(s).replace(/'/g, "''") + "'";
const sourceExpr = (side,name) => (side==='left'?'a':'b')+'.values_json->>'+literal(name);
export default async function(req,res) {
  const body=req.body||{};
  const leftId=Number(body.dataset_id), rightId=Number(body.join_dataset_id);
  if(!Number.isSafeInteger(leftId)||leftId<1||!Number.isSafeInteger(rightId)||rightId<1||leftId===rightId) return res.status(400).json({error:'Choose two different valid dataset IDs'});
  const userId=String(req.user.id);
  const meta=await db.query("SELECT id,columns_json,profile_json FROM datasets WHERE id=ANY($1::bigint[]) AND user_id=$2 AND COALESCE(profile_json->>'ingestion_status','ready')<>'uploading'",[[leftId,rightId],userId]);
  const byId=new Map(meta.rows.map(x=>[Number(x.id),x]));
  const left=byId.get(leftId),right=byId.get(rightId);
  if(!left||!right) return res.status(404).json({error:'One or both datasets were not found in your workspace'});
  const leftCols=left.columns_json||[],rightCols=right.columns_json||[];
  const leftKey=String(body.left_key||''),rightKey=String(body.right_key||'');
  if(!leftCols.includes(leftKey)||!rightCols.includes(rightKey)) return res.status(400).json({error:'Join keys must exist in their respective datasets'});
  const joinType=String(body.join_type||'inner').toLowerCase();
  if(!['inner','left'].includes(joinType)) return res.status(400).json({error:'Only INNER and LEFT joins are supported'});
  const limit=Math.max(1,Math.min(1000,Math.floor(Number(body.limit)||500)));
  const params=[leftId,rightId,userId,limit];
  const join=" "+(joinType==='left'?'LEFT':'INNER')+" JOIN dataset_rows b ON b.dataset_id=$2 AND b.user_id=$3 AND a.values_json->>"+literal(leftKey)+" = b.values_json->>"+literal(rightKey);
  const groupBy=Array.isArray(body.group_by)?body.group_by:[];
  const aggregates=Array.isArray(body.aggregates)?body.aggregates:[];
  const grouped=groupBy.length>0||aggregates.length>0;
  let selected=[],outputColumns=[],groupExpressions=[];
  if(grouped) {
    if(groupBy.length>10||aggregates.length>10||(!groupBy.length&&!aggregates.length)) return res.status(400).json({error:'Choose up to 10 grouping columns and 1–10 aggregate measures'});
    for(const item of groupBy) {
      const side=item?.dataset==='left'?'left':item?.dataset==='right'?'right':null;
      const name=String(item?.column||''),cols=side==='left'?leftCols:rightCols;
      if(!side||!cols.includes(name)) return res.status(400).json({error:'A grouping column is invalid'});
      const alias='group_'+side+'_'+name,expr=sourceExpr(side,name);
      if(outputColumns.includes(alias)) return res.status(400).json({error:'Grouping columns must be unique'});
      outputColumns.push(alias);groupExpressions.push(expr);selected.push(expr+' AS '+ident(alias));
    }
    const allowed=['count','sum','avg','min','max'];
    for(const item of aggregates) {
      const side=item?.dataset==='left'?'left':item?.dataset==='right'?'right':null;
      const name=String(item?.column||''),fn=String(item?.fn||'').toLowerCase();
      const cols=side==='left'?leftCols:rightCols;
      if(!side||!cols.includes(name)||!allowed.includes(fn)) return res.status(400).json({error:'An aggregate measure is invalid'});
      const fields=(side==='left'?left.profile_json:right.profile_json)?.fields||[];
      const numeric=fields.some(f=>f.name===name&&f.type==='numeric');
      if(fn!=='count'&&!numeric) return res.status(400).json({error:fn.toUpperCase()+' requires a numeric column'});
      const alias='agg_'+fn+'_'+side+'_'+name;
      if(outputColumns.includes(alias)) return res.status(400).json({error:'Aggregate measures must be unique'});
      const expr=sourceExpr(side,name),value=fn==='count'?expr:"NULLIF("+expr+",'')::numeric";
      selected.push(fn.toUpperCase()+'('+value+') AS '+ident(alias));outputColumns.push(alias);
    }
  } else {
    const requested=Array.isArray(body.columns)?body.columns:[];
    if(!requested.length||requested.length>30) return res.status(400).json({error:'Select between 1 and 30 output columns'});
    for(const item of requested) {
      const side=item?.dataset==='right'?'right':item?.dataset==='left'?'left':null;
      const name=String(item?.column||''),cols=side==='left'?leftCols:rightCols;
      if(!side||!cols.includes(name)) return res.status(400).json({error:'An output column is invalid'});
      const fields=(side==='left'?left.profile_json:right.profile_json)?.fields||[];
      const numeric=fields.some(f=>f.name===name&&f.type==='numeric');
      const alias=(side==='left'?'left_':'right_')+name,source=sourceExpr(side,name);
      selected.push((numeric?"NULLIF("+source+",'')::numeric":source)+' AS '+ident(alias));
      if(outputColumns.includes(alias)) return res.status(400).json({error:'Select each output column only once'});
      outputColumns.push(alias);
    }
  }
  const sql="SELECT "+selected.join(', ')+" FROM dataset_rows a"+join+" WHERE a.dataset_id=$1 AND a.user_id=$3"+(grouped&&groupExpressions.length?' GROUP BY '+groupExpressions.join(', '):'')+(grouped?'':' ORDER BY a.row_index')+" LIMIT $4";
  try {
    const result=await db.query(sql,params);
    const payload={left_dataset_id:leftId,right_dataset_id:rightId,join_type:joinType,left_key:leftKey,right_key:rightKey,mode:grouped?'grouped':'rows',group_by:groupBy,aggregates,columns:outputColumns,rows:result.rows,row_count:result.rows.length,limit};
    await db.query('INSERT INTO analysis_runs(user_id,dataset_id,analysis_type,title,result_json) VALUES($1,$2,$3,$4,$5::jsonb)',[userId,leftId,grouped?'dataset_join_aggregate':'dataset_join',grouped?'Grouped multi-dataset analysis':'Multi-dataset join',JSON.stringify(payload)]);
    return res.json({columns:outputColumns,rows:result.rows,row_count:result.rows.length,limited:result.rows.length===limit,engine:'PostgreSQL',read_only:true,mode:grouped?'grouped':'rows',join:{type:joinType,datasets:[leftId,rightId],keys:[leftKey,rightKey]}});
  } catch(error) {
    console.log('Dataset join failed',error?.message);
    return res.status(400).json({error:'Join could not be completed. Check key formats and selected columns.',details:String(error?.message||'').slice(0,200)});
  }
}
import { db } from 'hatchable';
export const access='user';
export const methods=['GET','POST','DELETE'];
export default async function(req,res){
 const uid=String(req.user.id);
 if(req.method==='GET'){
  const datasetId=Number(req.query?.dataset_id);
  if(Number.isSafeInteger(datasetId)&&datasetId>0){const owned=await db.query('SELECT id FROM datasets WHERE id=$1 AND user_id=$2',[datasetId,uid]);if(!owned.rows[0])return res.status(404).json({error:'Dataset not found'});const r=await db.query('SELECT id,dataset_id,name,code,created_at,updated_at FROM notebooks WHERE user_id=$1 AND dataset_id=$2 ORDER BY updated_at DESC LIMIT 100',[uid,datasetId]);return res.json({notebooks:r.rows})}
  const r=await db.query('SELECT id,dataset_id,name,code,created_at,updated_at FROM notebooks WHERE user_id=$1 ORDER BY updated_at DESC LIMIT 100',[uid]);return res.json({notebooks:r.rows});
 }
 if(req.method==='POST'){
  const b=req.body||{},datasetId=Number(b.dataset_id),code=String(b.code||'');if(!Number.isSafeInteger(datasetId)||datasetId<1)return res.status(400).json({error:'Save the notebook against a valid dataset'});if(!code.trim()||code.length>100000)return res.status(400).json({error:'Notebook code is required (maximum 100,000 characters)'});const owned=await db.query('SELECT id FROM datasets WHERE id=$1 AND user_id=$2',[datasetId,uid]);if(!owned.rows[0])return res.status(404).json({error:'Dataset not found'});const name=String(b.name||'Python analysis').slice(0,120),notebookId=Number(b.id);
  if(Number.isSafeInteger(notebookId)&&notebookId>0){const r=await db.query('UPDATE notebooks SET name=$1,code=$2,updated_at=now() WHERE id=$3 AND user_id=$4 AND dataset_id=$5 RETURNING id,dataset_id,name,code,updated_at',[name,code,notebookId,uid,datasetId]);if(!r.rows[0])return res.status(404).json({error:'Notebook not found'});return res.json({notebook:r.rows[0]})}
  const r=await db.query('INSERT INTO notebooks(user_id,dataset_id,name,code) VALUES($1,$2,$3,$4) RETURNING id,dataset_id,name,code,created_at,updated_at',[uid,datasetId,name,code]);return res.status(201).json({notebook:r.rows[0]});
 }
 if(req.method==='DELETE'){
  const id=Number(req.query?.id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:'Invalid notebook id'});const r=await db.query('DELETE FROM notebooks WHERE id=$1 AND user_id=$2 RETURNING id',[id,uid]);return r.rowCount?res.json({ok:true}):res.status(404).json({error:'Notebook not found'});
 }
}
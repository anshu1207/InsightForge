import { db, storage } from 'hatchable';
import crypto from 'node:crypto';
export const access='user';
export const methods=['GET','POST','DELETE'];
const MAX=8*1024*1024;
function sniff(file,ext){const b=file.buffer;if(!b||!b.length)return false;if(ext==='xlsx')return b.length>4&&b[0]===0x50&&b[1]===0x4b;if(ext==='parquet')return false;if(ext==='json'){const s=new TextDecoder().decode(b.slice(0,80)).trimStart();return s.startsWith('{')||s.startsWith('[')}if(ext==='csv'||ext==='tsv')return !b.subarray(0,Math.min(b.length,4096)).includes(0);return false}
export default async function(req,res){
 const uid=String(req.user.id);
 if(req.method==='POST'){
  const id=Number(req.query?.dataset_id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:'Valid dataset_id required'});
  const d=await db.query('SELECT id FROM datasets WHERE id=$1 AND user_id=$2',[id,uid]);if(!d.rows[0])return res.status(404).json({error:'Dataset not found'});
  const f=(req.files||[]).find(x=>x.field==='file');if(!f)return res.status(400).json({error:'Select a source file'});if(f.buffer.length>MAX)return res.status(413).json({error:'Source file exceeds 8 MB'});
  const ext=String(f.filename||'').split('.').pop().toLowerCase();if(!['csv','tsv','json','xlsx'].includes(ext))return res.status(415).json({error:'Supported source formats: CSV, TSV, JSON and XLSX'});if(!sniff(f,ext))return res.status(415).json({error:'File content does not match its extension'});
  const mime=ext==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':ext==='parquet'?'application/vnd.apache.parquet':ext==='json'?'application/json':ext==='tsv'?'text/tab-separated-values':'text/csv';
  const key='datasets/'+uid+'/'+id+'/'+crypto.randomUUID()+'.'+ext;
  try{await storage.put(key,f.buffer,mime);await db.query('INSERT INTO dataset_files(dataset_id,user_id,storage_key,file_name,content_type,file_bytes) VALUES($1,$2,$3,$4,$5,$6)',[id,uid,key,String(f.filename).slice(0,240),mime,f.buffer.length]);await db.query('UPDATE datasets SET raw_storage_key=$1,file_bytes=$2,updated_at=now() WHERE id=$3 AND user_id=$4',[key,f.buffer.length,id,uid]);return res.status(201).json({ok:true,file_name:f.filename,file_bytes:f.buffer.length})}catch(e){try{await storage.del(key)}catch(_){}console.log('dataset source upload failed',e?.message);return res.status(500).json({error:'Could not store the original source file'})}
 }
 const id=Number(req.query?.dataset_id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:'Valid dataset_id required'});
 const f=await db.query('SELECT id,storage_key,file_name,content_type,file_bytes,created_at FROM dataset_files WHERE dataset_id=$1 AND user_id=$2 ORDER BY id DESC LIMIT 1',[id,uid]);if(!f.rows[0])return res.status(404).json({error:'Original source file not found'});
 if(req.method==='GET'){const url=await storage.url(f.rows[0].storage_key,{ttl:300});return res.json({file:{...f.rows[0],url}})}
 if(req.method==='DELETE'){await storage.del(f.rows[0].storage_key);await db.query('DELETE FROM dataset_files WHERE id=$1 AND user_id=$2',[f.rows[0].id,uid]);await db.query('UPDATE datasets SET raw_storage_key=NULL,file_bytes=0 WHERE id=$1 AND user_id=$2',[id,uid]);return res.json({ok:true})}
}
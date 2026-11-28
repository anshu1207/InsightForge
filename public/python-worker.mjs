import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.mjs";
let pyodidePromise=loadPyodide();
let pyodide=null;
let busy=false;
self.onmessage=async event=>{
 const m=event.data||{};
 if(m.type==='init'){
  try{
   pyodide=await pyodidePromise;
   await pyodide.loadPackage(['numpy','pandas']);
   pyodide.setStdout({batched:s=>self.postMessage({type:'stdout',text:s})});
   pyodide.setStderr({batched:s=>self.postMessage({type:'stderr',text:s})});
   await pyodide.runPythonAsync('import json\nimport numpy as np\nimport pandas as pd\n');
   self.postMessage({type:'ready',python:pyodide.runPython('import sys; sys.version.split()[0]'),packages:['numpy','pandas']});
  }catch(e){self.postMessage({type:'error',message:String(e?.message||e)})}
  return;
 }
 if(m.type==='run'){
  if(!pyodide)return self.postMessage({type:'error',message:'Python runtime is not ready'});
  if(busy)return self.postMessage({type:'error',message:'A Python cell is already running'});
  busy=true;
  try{
   const rows=Array.isArray(m.rows)?m.rows:[];
   pyodide.globals.set('dataset_json',JSON.stringify(rows));
   await pyodide.runPythonAsync('df = pd.DataFrame(json.loads(dataset_json))\n');
   const code=String(m.code||'');
   if(!code.trim())throw Error('Write Python code before running');
   const optional=[];if(/\bsklearn\b|scikit_learn/.test(code))optional.push('scikit-learn');if(/\bscipy\b/.test(code))optional.push('scipy');if(/\bmatplotlib\b/.test(code))optional.push('matplotlib');if(optional.length)await pyodide.loadPackage(optional);
   const result=await pyodide.runPythonAsync(code);
   let output='';
   if(result!==undefined&&result!==null){try{output=result.toString()}catch(_){output=String(result)}try{result.destroy?.()}catch(_){}}
   self.postMessage({type:'result',output,rows:rows.length});
  }catch(e){self.postMessage({type:'error',message:String(e?.message||e)})}
  finally{busy=false}
 }
};
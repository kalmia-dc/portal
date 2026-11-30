import {createHash} from 'node:crypto';

// Paper signatures are retained as files. They never create an electronic consent.
export async function receivePaper({port,actor,input,path,record,own,fail}) {
  if(own || actor.reviewer!==true) fail('permission-denied','紙書類の登録は労務担当が行ってください。');
  if(typeof input.operation!=='string' || !/^[-_A-Za-z0-9]{1,120}$/.test(input.operation) ||
     !Number.isInteger(input.revision) || input.revision<0) fail('invalid-argument','画面を更新してください。');
  const old=record||{state:'draft',revision:0};
  if(old.operation===input.operation && old.actor===actor.uid && old.action==='paper-import') {
    if(path.restricted) await port.audit(path,actor.uid,'paper-import-completed',old.revision,input.operation);
    return {revision:old.revision};
  }
  if(old.revision!==input.revision) fail('aborted','別の操作で更新されました。再読み込みしてください。');
  if(!(!record || old.source==='paper' && (old.state==='returned' || old.state==='submitted' && old.paperComplete===false))) {
    fail('failed-precondition','保存済みの書類は上書きできません。提出状況を確認してください。');
  }
  if(input.confirm!==true) fail('invalid-argument','紙書類の対象者と内容を確認してください。');
  const complete=input.paperComplete!==false;
  if(input.paperComplete!==undefined && typeof input.paperComplete!=='boolean') fail('invalid-argument','書類の不足状況を確認してください。');
  const reason=typeof input.reason==='string'?input.reason.trim():'';
  if(!complete && (!reason || reason.length>240)) fail('invalid-argument','不足している内容を入力してください。');
  const note=typeof input.note==='string'?input.note.trim():'';
  if(note.length>240) fail('invalid-argument','登録メモは240文字以内にしてください。');
  if(!Array.isArray(input.files) || input.files.length<1 || input.files.length>(path.restricted?2:1) ||
     path.restricted && complete && input.files.length!==2) fail('invalid-argument','必要な書類を添付してください。番号画像は表面・裏面の２枚が必要です。');
  const files=input.files.map(file=>{
    const {type,data}=file||{};
    if(!['image/jpeg','image/png',...(!path.restricted?['application/pdf']:[])].includes(type) ||
       typeof data!=='string' || data.length>4194304 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) fail('invalid-argument','添付は1枚3MB以下のJPEG・PNG画像、または通常書類のPDFにしてください。');
    const bytes=Buffer.from(data,'base64');
    const signature=type==='application/pdf'?bytes.subarray(0,5).toString()==='%PDF-':type==='image/png'?
      bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
    if(bytes.length<12 || bytes.length>3*1024*1024 || !signature || bytes.toString('base64')!==data) fail('invalid-argument','添付ファイルの形式・大きさを確認してください。');
    return {type,data};
  });
  let sides;
  if(path.restricted) {
    sides=input.sides;
    if(!Array.isArray(sides) || sides.length!==files.length || new Set(sides).size!==sides.length ||
       sides.some(side=>!['front','back'].includes(side)) || complete && !['front','back'].every(side=>sides.includes(side))) {
      fail('invalid-argument','番号画像の表面・裏面を確認してください。');
    }
  }
  const now=port.now();
  const next={state:'submitted',source:'paper',paperComplete:complete,revision:old.revision+1,
    updatedAt:now,actor:actor.uid,operation:input.operation,action:'paper-import',
    hasFiles:true,required:!!old.required,reason:complete?'':reason};
  const body={fields:{},files,paper:{registeredAt:now,registeredBy:actor.uid,note,...(sides?{sides}:{}),
    hashes:files.map(file=>createHash('sha256').update(Buffer.from(file.data,'base64')).digest('hex'))}};
  if(path.restricted) await port.audit(path,actor.uid,'paper-import-requested',next.revision,input.operation);
  await port.write(path,record,next,body);
  if(path.restricted) await port.audit(path,actor.uid,'paper-import-completed',next.revision,input.operation);
  return {revision:next.revision};
}

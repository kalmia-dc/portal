import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture,people,png} from './onboarding-fixture.mjs';
import {onboardingChecklist,changesOnboardingStatus} from '../onboarding-functions/onboarding-access.mjs';
import {onboardingStatusLabel} from '../onboarding-status-label.mjs';

const paper=(item,extra={})=>({action:'paper-import',mode:'review',staff:'doctor',period:'p1',item,
  revision:0,operation:'receipt-'+item,files:[png],confirm:true,paperComplete:true,...extra});
const review=(action,item,revision,extra={})=>({action,mode:'review',staff:'doctor',period:'p1',item,revision,operation:action+'-'+item,...extra});

test('紙の受領は確認待ちで保存し、電子同意を作らず、労務担当が別途確認する',async()=>{
  const {service,records}=fixture();
  await service(people.hr,paper('pledge',{note:'署名済み用紙'}));
  const entry=records.get('doctor/p1/pledge');
  assert.equal(entry.metadata.state,'submitted');
  assert.equal(entry.metadata.source,'paper');
  assert.equal(entry.body.consent,undefined);
  assert.equal(entry.body.paper.registeredBy,'hr');
  assert.equal(entry.body.paper.hashes[0].length,64);
  const detail=await service(people.doctor,{action:'detail',mode:'self',item:'pledge'});
  assert.equal(detail.files.length,1);assert.equal(detail.consent,null);
  assert.equal(onboardingStatusLabel(detail),'紙で受領済み・労務担当の確認待ち');
  await service(people.hr,review('accept','pledge',1));
  assert.equal(records.get('doctor/p1/pledge').metadata.source,'paper');
  assert.equal(records.get('doctor/p1/pledge').metadata.state,'accepted');
});

test('新入社員は紙の受領登録や、別職員の登録を実行できない',async()=>{
  const {service,records}=fixture();
  await assert.rejects(service(people.doctor,paper('identity')),{code:'permission-denied'});
  await assert.rejects(service(people.doctor,{...paper('identity'),mode:'self'}),{code:'permission-denied'});
  await assert.rejects(service(people.hr,paper('identity',{period:'old-period'})),{code:'failed-precondition'});
  assert.equal(records.size,0);
});

test('紙の契約書は準備中と混同せず、電子契約の同意を代行せずに確認できる',async()=>{
  const {service,records}=fixture();
  await service(people.hr,paper('contract'));
  const status=await service(people.doctor,{action:'status',mode:'self'});
  assert.equal(status.items.contract.available,true);assert.equal(status.items.contract.stage,'paper');
  const detail=await service(people.doctor,{action:'detail',mode:'self',item:'contract'});
  assert.equal(detail.source,'paper');assert.equal(detail.consent,null);
  await assert.rejects(service(people.doctor,{action:'contract-agree',mode:'self',item:'contract'}),{code:'permission-denied'});
  await service(people.hr,review('accept','contract',1));
  assert.equal(records.get('doctor/p1/contract').metadata.state,'accepted');
  await service(people.hr,review('return','contract',2,{reason:'署名を確認してください'}));
  await service(people.hr,paper('contract',{revision:3,operation:'corrected-paper'}));
  assert.equal(records.get('doctor/p1/contract').metadata.revision,4);
});

test('同じ登録の再試行は増殖せず、確認済みや保存済みの書類を上書きしない',async()=>{
  const {service,records}=fixture();const request=paper('identity');
  await service(people.hr,request);await service(people.hr,request);
  assert.equal(records.get('doctor/p1/identity').metadata.revision,1);
  await assert.rejects(service(people.hr,paper('identity',{operation:'new-operation'})),{code:'aborted'});
  await assert.rejects(service(people.hr,paper('identity',{revision:1,operation:'overwrite'})),{code:'failed-precondition'});
  await service(people.hr,review('accept','identity',1));
  await assert.rejects(service(people.hr,paper('identity',{revision:2,operation:'overwrite-accepted'})),{code:'failed-precondition'});
  await service(people.doctor,{action:'save',mode:'self',item:'bank',revision:0,operation:'bank-draft',fields:{}});
  await assert.rejects(service(people.hr,paper('bank',{revision:1})),{code:'failed-precondition'});
});

test('番号の紙画像も保存先のrestrictedフラグを使い、指定２名以外は登録・閲覧不可',async()=>{
  const {service,records,logs,paths}=fixture();
  const request=paper('myNumber',{files:[png,png],sides:['front','back']});
  await assert.rejects(service(people.hr,request),{code:'permission-denied'});
  await service(people.director,request);await service(people.director,request);
  assert.equal(paths[0].restricted,true);assert.equal(paths[0].key,'myNumber');
  for(const actor of [people.hr,people.doctor]) {
    const input=actor===people.doctor?{action:'detail',mode:'self',item:'myNumber'}:review('detail','myNumber');
    await assert.rejects(service(actor,input),{code:'permission-denied'});
  }
  for(const actor of [people.director,people.payroll]) assert.equal((await service(actor,review('detail','myNumber'))).files.length,2);
  assert.ok(logs.some(v=>v.event==='paper-import-completed'));
  await service(people.payroll,review('accept','myNumber',1));
  await service(people.payroll,review('purge','myNumber',2,{confirm:true}));
  assert.deepEqual(records.get('doctor/p1/myNumber').body,{});
});

test('番号画像が裏面のみの場合、受領を記録できるが確認済みにはできない',async()=>{
  const {service,records}=fixture();
  await service(people.director,paper('myNumber',{paperComplete:false,reason:'表面画像を確認できません',sides:['back']}));
  const detail=await service(people.payroll,review('detail','myNumber'));
  assert.deepEqual(detail.paper.sides,['back']);assert.equal(detail.paperComplete,false);
  assert.equal(onboardingStatusLabel(detail),'紙で一部受領・追加確認が必要');
  await assert.rejects(service(people.payroll,review('accept','myNumber',1)),{code:'failed-precondition'});
  await service(people.payroll,paper('myNumber',{revision:1,operation:'add-readable-front',files:[png,png],sides:['front','back']}));
  await service(people.payroll,review('accept','myNumber',2));
  assert.equal(records.get('doctor/p1/myNumber').metadata.paperComplete,true);
});

test('紙の登録も通常機能の完了判定に含め、未確認・不足は解除しない',async()=>{
  const {service,records}=fixture();
  assert.equal(changesOnboardingStatus('paper-import'),true);
  await service(people.hr,paper('pledge'));
  const checklist=await onboardingChecklist({staff:'doctor',period:'p1',role:'DR',metadata:async p=>records.get('doctor/p1/'+p.key)?.metadata});
  assert.equal(checklist.complete,false);
  assert.equal(checklist.items.find(i=>i.key==='pledge').source,'paper');
});

test('紙の登録は対象者確認、ファイル形式、ページ不足の理由、画像両面を検証する',async()=>{
  const {service}=fixture();
  for(const extra of [{confirm:false},{files:[]},{files:[{type:'application/pdf',data:png.data}]},{paperComplete:false},{note:'x'.repeat(241)}]) {
    await assert.rejects(service(people.hr,paper('identity',extra)),{code:'invalid-argument'});
  }
  await assert.rejects(service(people.director,paper('myNumber',{sides:['front']})),{code:'invalid-argument'});
  await assert.rejects(service(people.director,paper('myNumber',{files:[png,png],sides:['back','back']})),{code:'invalid-argument'});
});

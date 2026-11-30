import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from '../onboarding-functions/node_modules/firebase-admin/lib/app/index.js';
import {getDatabase} from '../onboarding-functions/node_modules/firebase-admin/lib/database/index.js';
import {transactOnboardingAccess} from '../onboarding-functions/access-transaction.mjs';
import {onboardingDatabaseAuth} from '../onboarding-functions/database-identity.mjs';

assert.match(process.env.FIREBASE_DATABASE_EMULATOR_HOST||'',/^127\.0\.0\.1:\d+$/,'This test must only run against the local emulator');
const options={projectId:'demo-onboarding-paper',databaseURL:'https://demo-onboarding-paper.firebaseio.com'};
const apps=[];
const app=overrides=>{const a=initializeApp({...options,...overrides},'lock-test-'+apps.length);apps.push(a);return a;};
const seed=getDatabase(app());
const runtime=()=>getDatabase(app({databaseAuthVariableOverride:onboardingDatabaseAuth}));
after(async()=>{await Promise.all(apps.map(deleteApp));});

test('cold Admin SDK get/transaction reproduces false busy, live listener claims and releases with deployed rules',async()=>{
  const initial={staff:'doctor',period:'p1',pending:true};
  await seed.ref('onboardingAccess/fixture').set(initial);
  const reference=runtime().ref('onboardingAccess/fixture');
  assert.deepEqual((await reference.get()).val(),initial);
  const callbackValues=[];
  const old=await reference.transaction(value=>{callbackValues.push(value);if(!value)return;return {...value,operation:'old'};});
  assert.equal(old.committed,false);assert.equal(callbackValues[0],null);
  const result=await transactOnboardingAccess(reference,value=>{
    if(value?.staff!=='doctor'||value.period!=='p1'||value.lockUntil>Date.now())return;
    return {...value,operation:'ours',lockUntil:Date.now()+120000};
  });
  assert.equal(result.committed,true);assert.equal(result.snapshot.val().operation,'ours');
  await transactOnboardingAccess(reference,value=>value?.operation==='ours'?initial:undefined);
  assert.deepEqual((await seed.ref('onboardingAccess/fixture').get()).val(),initial);
});

test('an actual competing lock, different employment, and missing access are not overwritten or created',async()=>{
  const existing={staff:'doctor',period:'p1',pending:true,operation:'other',lockUntil:Date.now()+120000};
  await seed.ref('onboardingAccess/busy').set(existing);
  const claim=value=>{
    if(value?.staff!=='doctor'||value.period!=='p1'||value.lockUntil>Date.now())return;
    return {...value,operation:'ours'};
  };
  assert.equal((await transactOnboardingAccess(runtime().ref('onboardingAccess/busy'),claim)).committed,false);
  assert.deepEqual((await seed.ref('onboardingAccess/busy').get()).val(),existing);
  await seed.ref('onboardingAccess/wrong').set({staff:'doctor',period:'p2',pending:true});
  assert.equal((await transactOnboardingAccess(runtime().ref('onboardingAccess/wrong'),claim)).committed,false);
  assert.equal((await transactOnboardingAccess(runtime().ref('onboardingAccess/missing'),claim)).committed,false);
  assert.equal((await seed.ref('onboardingAccess/missing').get()).exists(),false);
  assert.equal((await transactOnboardingAccess(runtime().ref('onboardingAccess/busy'),value=>value?.operation==='ours'?{staff:'doctor',period:'p1',pending:false}:undefined)).committed,false);
});

// Real Express routing/session, isolated model doubles. This suite never connects to a deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import session from 'express-session';
import bcrypt from 'bcryptjs';
import {once} from 'node:events';
import {api} from './routes.js';
import {Activity,Visit} from './activity.js';
import {User,OrgUnit,Customer,Contract,Project,Lead,Reservation,Appointment,Party,Ledger,Check,Meta} from './models.js';

test('HTTP session checks refresh unit rights, denies, roles and deactivation on each request',async t=>{
  const account={_id:'user0001',name:'آزمایش',username:'sample',role:'staff',perms:[],blocked:['cont_edit'],unitIds:['dept'],active:true,passwordHash:await bcrypt.hash('test-only',4)};
  const units=[{_id:'dept',perms:['cont','write'],dashKind:'contracts'}];
  const query=value=>({select(){return this},sort(){return this},lean:async()=>structuredClone(value)});
  const stub=(model,key,fn)=>t.mock.method(model,key,fn);
  for(const [model,rows] of [[Contract,[{_id:'con1000',no:'12',inst:[],note:'شرح'}]],[Customer,[{_id:'person1',name:'مشتری',notes:['خصوصی']}]],[Reservation,[{_id:'res1000',pays:[]}]],...[Project,Party,Ledger,Check,Lead,Appointment].map(m=>[m,[]])])stub(model,'find',()=>query(rows));
  stub(Meta,'findById',()=>query({version:10}));
  stub(User,'findById',async()=>structuredClone(account));
  stub(User,'findOne',async()=>structuredClone(account));
  stub(User,'find',()=>query([account]));
  stub(OrgUnit,'find',filter=>query(filter.headId?[]:units));
  for(const [model,key] of [[User,'updateOne'],[Activity,'create'],[Visit,'create']])stub(model,key,async()=>({}));
  const app=express();app.use(express.json(),session({secret:'isolated-test-session-secret',resave:false,saveUninitialized:false}),api);
  app.use((err,req,res,next)=>res.status(err.status||500).json({message:err.message,version:err.version}));
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>server.close());
  let cookie='';
  const get=async(path,status,body,method=body?'POST':'GET')=>{
    const response=await fetch('http://127.0.0.1:'+server.address().port+path,{method,headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)});
    const data=await response.json();assert.equal(response.status,status,path+' '+JSON.stringify(data).slice(0,100));
    if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
    return data;
  };
  await get('/state',401);
  const auth=await get('/auth/login',200,{username:'sample',password:'test-only'});
  assert.equal(auth.user.dash,'contracts');assert.ok(auth.user.perms.includes('cont'));
  await get('/users',403);await get('/admin/export',403);
  const {data}=await get('/state',200);
  assert.equal(data.contracts[0].note,'شرح');assert.equal(data.customers[0].notes,undefined);assert.deepEqual(data.reservations,[]);
  await get('/state',409,{version:9,patch:{}},'PUT');
  await get('/state',403,{version:10,patch:{contracts:{put:[],remove:['con1000']}}},'PUT');
  account.blocked=['cont'];
  assert.deepEqual((await get('/state',200)).data.contracts,[]);
  await get('/files/contract/con1000',403);await get('/contract-history/con1000',403);
  account.blocked=[];units[0].perms=['cust'];
  const updated=await get('/state',200);assert.deepEqual(updated.data.contracts,[]);assert.ok(updated.data.customers[0].notes);
  await get('/state',403,{version:10,patch:{}},'PUT');
  account.active=false;await get('/auth/me',401);
});

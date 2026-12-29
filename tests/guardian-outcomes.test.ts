import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../supabase/functions/guardian-messages/index.ts",import.meta.url),"utf8");
const compiled = ts.transpileModule(source.replace(/^import .*createClient.*;\r?\n/m,""),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None},
}).outputText;

function fixture(failure: "error"|"no-row"|"unknown"|"none") {
  const school="00000000-0000-4000-8000-000000000001";
  const campaign="00000000-0000-4000-8000-000000000002";
  const recipient={id:"first",status:"QUEUED",phone_e164:"+233000000000",student_ids:["student"]};
  const records:Record<string,unknown>={
    school_users:{active:true,role:"ADMIN",school_id:school},
    schools:{id:school,active:true,name:"Fixture"},
    guardian_sms_release_settings:{enabled:true},
    sms_central_settings:{sending_enabled:true},
    guardian_sms_campaigns:{id:campaign,school_id:school,recipient_count:1,sender_id:"EDUREPORT",message_body:"Demo"},
    guardian_sms_contacts:[{student_id:"student",contact_verified_at:"today"}],
    guardian_sms_recipients:[recipient],
  };
  let calls=0,claims=0;
  const db={
    auth:{getUser:async()=>({data:{user:{id:"tester"}}})},
    rpc(name:string){
      if(name==="guardian_sms_authorize_campaign")return {data:{status:"QUEUED"}};
      assert.equal(name,"guardian_sms_claim_batch");
      claims++;
      if(recipient.status!=="QUEUED")return {data:[]};
      recipient.status="PROCESSING";
      return {data:[recipient]};
    },
    from(name:string){
      let update:{status:string}|undefined, pending=false;
      function response(){
        if(pending)return {data:["PROCESSING","UNKNOWN"].includes(recipient.status)?[recipient]:[]};
        if(name==="guardian_sms_recipients"&&update){
          if(failure==="error")return {error:{message:"Offline"}};
          if(failure==="no-row")return {data:null};
          recipient.status=update.status;
          return {data:recipient};
        }
        return {data:records[name]??null};
      }
      return {
        select(){return this},eq(){return this},order(){return this},limit(){return this},
        in(){pending=true;return this},
        update(values:{status:string}){update=values;return this},
        maybeSingle:response,then(resolve:(result:unknown)=>void){resolve(response())},
      };
    },
  };
  let handler!:(request:Request)=>Promise<Response>;
  new Function("Deno","createClient","fetch",compiled)(
    {env:{get:()=>"fixture"},serve:(fn:typeof handler)=>{handler=fn}},
    ()=>db,async()=>{
      calls++;
      return Response.json({status:"success",data:failure==="unknown"?[]:[{id:"provider-1"}]});
    });
  return {
    request:(action="send")=>handler(new Request("http://localhost/fixture",{
      method:"POST",headers:{Authorization:"Bearer fixture"},
      body:JSON.stringify({action,school_id:school,campaign_id:campaign}),
    })),
    totals:()=>[calls,claims],recipient,
  };
}

for(const failure of ["error","no-row"] as const){
  test("provider accepted but receipt update returned "+failure+" — stop and review",async()=>{
    const f=fixture(failure);
    assert.match((await (await f.request()).json()).error,/could not be saved/);
    assert.equal(f.recipient.status,"PROCESSING");
    const history=await (await f.request("reconcile")).json();
    assert.equal(history.recipients[0].status,"PROCESSING");
    assert.equal(history.recipients[0].phone_e164,undefined);
    assert.match((await (await f.request()).json()).error,/Review outstanding/);
    assert.deepEqual(f.totals(),[1,1]);
  });
}
test("ambiguous provider result is flagged for review without another claim",async()=>{
  const f=fixture("unknown");
  const result=await (await f.request()).json();
  assert.equal(result.review,true);
  assert.equal(result.remaining,0);
  assert.deepEqual(f.totals(),[1,1]);
});
test("confirmed provider result is persisted and counted once",async()=>{
  const f=fixture("none");
  const result=await (await f.request()).json();
  assert.equal(result.submitted,1);
  assert.equal(result.review,false);
  assert.equal(f.recipient.status,"SUBMITTED");
});

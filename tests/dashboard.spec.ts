import { expect, test, type Page } from "@playwright/test";
import { build } from "esbuild";

// Render real dashboard components in Chrome with an in-memory workspace.
// Requests cannot reach Supabase, the SMS provider, or a payment service.
async function mount(page: Page, component: "shell" | "scores" | "finance" | "profile") {
  const entry = component === "shell"
    ? "import {DashboardShell as App} from './src/components/layout/DashboardShell'"
    : "import App from './src/app/dashboard/"+component+"/page'";
  const adapters: Record<string,string> = {
    "next/link": "export default 'a'",
    "next/image": "export default 'img'",
    "next/navigation": "export const usePathname=()=>'/dashboard'",
    "@/lib/api": "export const staffAction=async body=>window.writes.push(body)",
    "@/lib/finance-reports": "export const downloadFinanceReport=()=>{},exportFinanceCsv=()=>{},reportRows=()=>[]",
    "@/lib/finance-sale-receipt": "export const calculateSaleSettlement=()=>null,downloadSaleDocument=()=>{}",
    "@/lib/finance-receipt": "export const ghs=String, dueFor=()=>({charged:200,paid:0,outstanding:200}), downloadFinanceReceipt=()=>{}",
    "@/lib/supabase/client": `export const browserClient=()=>({
      from(){return this},select(){return this},eq(){return this},order(){return this},
      range:async()=>({data:[]}),limit:async()=>({data:[]}),
      rpc:async(name,args)=>{window.writes.push({name,args});return {data:'mock'}}
    })`,
    "@/components/workspace": `import {useState} from "react";
      window.writes=[];
      const initial={school:{id:'s',name:'Demo',current_term:1,academic_year:'2026/2027',sba_weight:50,exam_weight:50},
        students:['A','B'].map(id=>({id,school_id:'s',class_id:'c',first_name:id,last_name:'Fixture',admission_number:'ID'+id,status:'ACTIVE'})),
        profile:{id:'t',role:'ADMIN',full_name:'Test User'},classes:[{id:'c',school_id:'s',name:'Grade 9'}],
        subjects:['English','Maths'].map(name=>({name,id:name,active:true,school_id:'s'})),
        assignments:['English','Maths'].map(subject_id=>({subject_id,class_id:'c',school_id:'s'})),
        attendance:[],affective:[],remarks:[],scores:[],terms:[1,2].map(term=>({term,id:String(term),academic_year:'2026/2027',status:'OPEN',archive_revision:0}))};
      export function useWorkspace(){
        const [data,setData]=useState(initial);
        window.changeScope=kind=>setData(old=>kind==="assignment"?{...old,assignments:old.assignments.slice(1)}:
          {...old,school:{...old.school,current_term:2}});
        return {data,busy:false,run:async task=>{
          await task();
          const last=window.writes.at(-1);
          if (last?.name==="sms_save_my_preferences" || last?.action==="update_profile") {
            setData(old=>{
              const raw=last.args?.p_phone ?? last.phone;
              const phone=raw===undefined?old.profile.phone:raw.replace(/^0/,"+233");
              const sms_opt_in=last.args?.p_opt_in ?? (phone===old.profile.phone && old.profile.sms_opt_in);
              return {...old,profile:{...old.profile,phone,sms_opt_in,full_name:last.full_name??old.profile.full_name}};
            });
          }
          return true;
        }};
      }`,
  };
  const app = await build({
    stdin:{contents:entry+";import {createRoot} from 'react-dom/client';createRoot(document.body).render(<App/>);",resolveDir:process.cwd(),loader:"tsx"},
    define:{"process.env.NODE_ENV":'"production"'},jsx:"automatic",bundle:true,write:false,
    plugins:[{name:"mock-adapters",setup(b){
      b.onResolve({filter:/^(next\/|@\/)/},args=>Object.hasOwn(adapters,args.path)?{path:args.path,namespace:"mock"}:undefined);
      b.onLoad({filter:/.*/,namespace:"mock"},args=>({contents:adapters[args.path],resolveDir:process.cwd()}));
    }}],
  });
  await page.route("**/*",route=>route.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"}));
  await page.goto("/");
  await page.addScriptTag({content:"window.process={env:{NODE_ENV:'production'}};"+app.outputFiles[0].text});
}

test("SMS consent survives a name edit and clears on a new destination", async ({page}) => {
  await mount(page, "profile");
  const phone = page.getByLabel("Phone", {exact:true});
  const destination = page.getByLabel("Your Ghana mobile number");
  const consent = page.getByRole("checkbox");
  const save = page.getByRole("button", {name:"Save profile"});
  await destination.fill("0241234567");
  await consent.check();
  await page.getByRole("button", {name:"Save SMS preferences"}).click();
  await expect(phone).toHaveValue("+233241234567");
  await expect(destination).toHaveValue("+233241234567");
  await page.getByLabel("Full name").fill("Updated Name");
  await save.click();
  await expect(consent).toBeChecked();
  expect(await page.evaluate(()=>Reflect.get(window,"writes").at(-1)))
    .toEqual({action:"update_profile",full_name:"Updated Name"});
  await phone.fill("0241234567");
  await save.click();
  await expect(consent).toBeChecked();
  await phone.fill("0551234567");
  await expect(consent).not.toBeChecked();
  await save.click();
  await expect(destination).toHaveValue("+233551234567");
  await expect(consent).not.toBeChecked();
});

test("sidebar retains focus across typing and edits",async({page,isMobile})=>{
  await mount(page,"shell");
  await page.getByLabel(isMobile?"Open navigation":"Expand sidebar").click();
  const input=page.getByLabel("Search dashboard navigation").last();
  await input.click();
  await page.keyboard.type("report");
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("report");
  await page.keyboard.press("Backspace");
  await expect(input).toHaveValue("repor");
  await input.fill("score");
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("score");
});

test("a changed subject or term cannot receive a stale draft",async({page})=>{
  await mount(page,"scores");
  for(const kind of ["assignment","term"]){
    const input=page.getByLabel("Exam for A Fixture");
    await input.fill("75");
    await page.evaluate(k=>Reflect.get(window,"changeScope")(k),kind);
    await expect(input).toBeDisabled();
    await expect(input).toHaveValue("");
    await page.locator("form").evaluate(form=>form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
    expect(await page.evaluate(()=>Reflect.get(window,"writes"))).toEqual([]);
    await page.getByText("Discard draft").click();
  }
  await page.getByLabel("Exam for A Fixture").fill("88");
  await page.locator("form").evaluate(form=>form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
  expect(await page.evaluate(()=>Reflect.get(window,"writes")[0].args.drafts[0])).toMatchObject({subject_id:"Maths",term:2,exam_raw:88});
});

test("changing learners requires consent and clears payment details",async({page})=>{
  await mount(page,"finance");
  await page.getByRole("button",{name:"Payments & receipts"}).click();
  const select=page.getByLabel("Selected learner");
  await select.selectOption("A");
  const amount=page.getByLabel("Amount received (GHS)");
  const reference=page.getByLabel("Reference / transaction ID");
  await amount.fill("50");
  await reference.fill("A-ONLY");
  await page.getByPlaceholder("Search active learners…").fill("B Fixture");
  await expect(select).toHaveValue("A");
  page.once("dialog",dialog=>dialog.dismiss());
  await select.selectOption("B");
  await expect(select).toHaveValue("A");
  await expect(amount).toHaveValue("50");
  page.once("dialog",dialog=>dialog.accept());
  await select.selectOption("B");
  await expect(select).toHaveValue("B");
  await expect(amount).toHaveValue("");
  await expect(reference).toHaveValue("");
  await amount.fill("30");
  await page.getByPlaceholder("Search active learners…").clear();
  await page.getByRole("button",{name:"Student accounts"}).click();
  page.once("dialog",dialog=>dialog.accept());
  await page.getByRole("button",{name:/A Fixture/}).first().click();
  await expect(select).toHaveValue("A");
  await page.getByRole("button",{name:"Payments & receipts"}).click();
  await expect(amount).toHaveValue("");
  expect(await page.evaluate(()=>Reflect.get(window,"writes"))).toEqual([]);
});

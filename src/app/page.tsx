"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, Check, CheckCircle2, ClipboardCheck, FileText, GraduationCap, LockKeyhole, Menu, MessageSquare, Plus, Receipt, School, ShieldCheck, Users, X } from "lucide-react";
import { browserClient } from "@/lib/supabase/client";
import s from "./homepage.module.css";

const features = [
  { icon: BookOpen, label:"01 / Academics", title:"Every learner. Every milestone.", description:"From learner profiles and attendance to assessments and term history, keep the whole learning journey connected.", rows:[["English Language","82 / 100"],["Mathematics","86 / 100"],["Attendance","58 of 60 days"]] },
  { icon: Receipt, label:"02 / Finance", title:"Clarity in every payment.", description:"Manage school fees, record payments, view outstanding balances and issue professional school-branded receipts.", rows:[["Term fees","GH₵ 850.00"],["Payment recorded","GH₵ 650.00"],["Outstanding balance","GH₵ 200.00"]] },
  { icon: FileText, label:"03 / Reporting", title:"Reports worth presenting.", description:"Create school-branded, print-ready terminal reports, individual or combined by class, with the right assessment format for each learner.", rows:[["School branding","Included"],["Teacher remarks","Included"],["Report PDF","Ready"]] },
  { icon: MessageSquare, label:"04 / Communication", title:"Keep your school informed.", description:"Send supported SMS payment notifications and keep authorised school staff informed about recorded transactions.", rows:[["Payment recorded","Example"],["Receipt generated","Example"],["SMS notification","Example"]] },
];
const demos = [
  { icon: FileText, label:"Terminal report", description:"School-branded academic reports", title:"Terminal report card", subtitle:"Primary school • Illustrative learner", metrics:[["Average","82%"],["Grade","A"],["Attendance","58/60"]], rows:[["English Language","82 / 100"],["Mathematics","86 / 100"],["Science","78 / 100"]], footer:"Learner photo, school branding, attendance and remarks." },
  { icon: GraduationCap, label:"Grade 9 / JHS 3", description:"Exam-only BECE-style school aggregate", title:"Grade 9 examination report", subtitle:"Internal mock • Illustrative learner", metrics:[["Aggregate","11"],["Exam weight","100%"],["Core subjects","4"]], rows:[["English Language","B · 2"],["Mathematics","A · 1"],["Science","C · 3"],["Social Studies","B · 2"],["Best two others","1 + 2"]], footer:"Four core subjects plus best two others. Not an official WAEC result." },
  { icon: ClipboardCheck, label:"Crèche & Nursery", description:"Descriptive child development records", title:"Child assessment record", subtitle:"Nursery • Illustrative learner", metrics:[], rows:[["Care of Environment","VERY GOOD"],["Exhibiting Creativity","EXCELLENT"],["Eye–Hand Coordination","GOOD"],["Number Counting","EXCELLENT"],["Singing of Rhymes","GOOD"]], footer:"Descriptive assessments only; no SBA, examination marks or ranking." },
  { icon: Receipt, label:"School finance", description:"Payments and downloadable receipts", title:"School payment receipt", subtitle:"Example school • Illustrative transaction", metrics:[["Amount paid","GH₵ 650"],["Method","Cash"],["Status","Paid"]], rows:[["Term fees","GH₵ 850.00"],["Payment received","GH₵ 650.00"],["Balance","GH₵ 200.00"]], footer:"Record payments and generate school-branded receipts." },
];
const questions = [
  ["Who is EduReport for?","EduReport is built for Ghanaian basic schools, with workspaces for administrators, headteachers, teachers and accountants."],
  ["How does my school get access?","Use Request school access to submit your school details. Access is reviewed before the school workspace is created."],
  ["Does EduReport support different grading systems?","Yes. Crèche and Nursery use descriptive assessments, Grade 9 uses exam-only BECE-style school aggregates, and other classes retain their configured assessment rules."],
  ["Can we print reports and receipts?","Yes. Schools can download school-branded PDF reports, combined class report packs and payment receipts."],
  ["Can different staff have different access?","Yes. Staff roles determine which school records and operations are available to each authorised user."],
];
function Brand(){return <Link href="/" className={s.brand}><span className={s.brandMark}><GraduationCap size={24}/></span><span>EduReport<span style={{color:"#80b693"}}>.</span></span></Link>;}
function HomeHeroPhoto(){
  const [fallback,setFallback]=useState(false);
  return <Image src={fallback?"/hero-students.jpg":"/edureport-home-hero.webp"} alt="Illustrative Ghanaian classroom scene" fill priority unoptimized={!fallback} onError={()=>setFallback(true)} sizes="(max-width: 760px) 100vw, 50vw"/>;
}
function HomeFeaturePhoto({src,alt}:{src:string;alt:string}){
  const [unavailable,setUnavailable]=useState(false);
  if(unavailable)return null;
  return <figure className={s.featurePhoto}><Image src={src} alt={alt} width={1672} height={941} unoptimized onError={()=>setUnavailable(true)}/><figcaption>Illustrative imagery</figcaption></figure>;
}
function Metrics({items}:{items:string[][]}){return <div className={s.miniStats}>{items.map(([label,value])=><div key={label}><span className={s.micro}>{label}</span><strong>{value}</strong></div>)}</div>;}
function VisualRows({rows}:{rows:string[][]}){return <>{rows.map(([label,value])=><div className={s.visualRow} key={label}><span>{label}</span><strong>{value}</strong></div>)}</>;}
export default function HomePage(){
  const [stats,setStats]=useState<{learners:number;classes:number;schools:number}|null>(null);
  const [counts,setCounts]=useState({learners:0,classes:0,schools:0});
  const [mobile,setMobile]=useState(false);
  const [active,setActive]=useState(0);
  useEffect(()=>{
    let alive=true;
    const refresh=async()=>{try{const {data,error}=await browserClient().from("public_statistics").select("learners,classes,schools").eq("id",true).single();if(alive&&!error&&data)setStats(data);}catch{/* Public homepage remains usable if statistics are unavailable. */}};
    void refresh();window.addEventListener("focus",refresh);const timer=setInterval(refresh,30000);
    return()=>{alive=false;window.removeEventListener("focus",refresh);clearInterval(timer);};
  },[]);
  useEffect(()=>{
    if(!stats)return;
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){setCounts(stats);return;}
    let frame=0;const start=performance.now();
    const tick=(now:number)=>{const p=Math.min(1,(now-start)/900);const q=1-Math.pow(1-p,3);setCounts({learners:Math.round(stats.learners*q),classes:Math.round(stats.classes*q),schools:Math.round(stats.schools*q)});if(p<1)frame=requestAnimationFrame(tick);};
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[stats]);
  const demo=demos[active];
  const navigation=[["#platform","Platform"],["#reports","Reports"],["#how-it-works","How it works"],["#faq","FAQ"]];
  return <main className={s.home}>
    <header className={s.nav}><div className={s.shell}><div className={s.navInner}>
      <Brand/>
      <nav aria-label="Main navigation" className={s.links}>{navigation.map(([href,label])=><a key={href} href={href}>{label}</a>)}</nav>
      <div className={s.actions}><Link href="/login">Sign in</Link><Link href="/request-access" className={s.pill}>Get started <ArrowUpRight size={16}/></Link></div>
      <button type="button" aria-label={mobile?"Close menu":"Open menu"} aria-expanded={mobile} aria-controls="home-mobile-menu" className={s.mobileToggle} onClick={()=>setMobile(v=>!v)}>{mobile?<X/>:<Menu/>}</button>
    </div>{mobile&&<nav id="home-mobile-menu" className={s.mobileLinks} aria-label="Mobile navigation">{navigation.map(([href,label])=><a key={href} href={href} onClick={()=>setMobile(false)}>{label}</a>)}<Link href="/login">Sign in</Link><Link href="/request-access" className={s.pill}>Request school access <ArrowRight size={16}/></Link></nav>}</div></header>

    <section className={s.hero}><div className={s.shell}>
      <div className={s.heroGrid}>
        <div className={s.reveal}>
          <span className={s.kicker}><span className={s.dot}/> Built for Ghanaian basic schools</span>
          <h1>Better schools.<br/><span>Brighter futures.</span></h1>
          <p className={s.lede}>One connected workspace for learner records, academic reports, school finances and everyday administration. More time for what matters: education.</p>
          <div className={s.ctas}><Link className={s.pill} href="/request-access">Get started <ArrowUpRight size={18}/></Link><a className={s.pill+" "+s.pillLight} href="#platform">Explore EduReport <ArrowRight size={16}/></a></div>
          <div className={s.trust}><span><ShieldCheck size={16}/> Role-based access</span><span><FileText size={16}/> Print-ready reports</span><span><School size={16}/> Made for schools</span></div>
        </div>
        <div className={s.heroArt+" "+s.reveal}>
          <div className={s.heroPhoto}><HomeHeroPhoto/></div>
          <div className={s.photoLabel}><span className={s.dot}/> Education, connected.</div>
          <div className={s.reportFloat}>
            <div className={s.reportHeading}><span className={s.miniMark}><FileText size={19}/></span><div><strong>Terminal report</strong><small>Illustrative school report</small></div></div>
            <Metrics items={[["Average","82%"],["Grade","A"],["Attendance","58/60"]]}/>
            <VisualRows rows={[["English Language","82 / 100"],["Mathematics","86 / 100"]]}/>
            <p className={s.sample}>Demonstration values • not live learner data</p>
          </div>
          <div className={s.successFloat}><CheckCircle2 size={18}/> Report ready</div>
        </div>
      </div>
      <div className={s.stats} aria-label="Platform statistics">{([[counts.learners,"Learners managed"],[counts.classes,"Classes configured"],[counts.schools,"Schools on platform"]] as [number,string][]).map(([value,label])=><div key={label} className={s.stat}><strong>{stats?value.toLocaleString("en-GH"):"—"}</strong><span>{label}</span></div>)}</div>
    </div></section>

    <section id="platform" className={s.section}><div className={s.shell}>
      <div className={s.heading}><span className={s.kicker}>The EduReport platform</span><h2>One system.<br/>A better school day.</h2><p>Bring the academic, administrative and financial sides of your school together, with tools built for the way your staff actually work.</p></div>
      <div className={s.featureGrid}>{features.map(f=><article key={f.label} className={s.feature}><div><span className={s.kicker}>{f.label}</span><h3>{f.title}</h3><p>{f.description}</p></div>{f.label.startsWith("01")&&<HomeFeaturePhoto src="/edureport-home-administration.webp" alt="Illustrative school administrator working on a laptop"/>}{f.label.startsWith("02")&&<HomeFeaturePhoto src="/edureport-home-finance.webp" alt="Illustrative parent receiving a school payment receipt"/>}<div className={s.featureVisual}><div className={s.reportHeading}><span className={s.miniMark}><f.icon size={19}/></span><span className={s.tag}>Illustrative preview</span></div><VisualRows rows={f.rows}/></div></article>)}</div>
    </div></section>

    <section id="reports" className={s.section+" "+s.dark}><div className={s.shell+" "+s.productGrid}>
      <div><div className={s.heading}><span className={s.kicker}>Explore the experience</span><h2>Built for every stage of learning.</h2><p>From the earliest years through JHS 3, see how EduReport presents results and school records.</p></div>
        <div className={s.tablist} aria-label="Choose demonstration">{demos.map((d,i)=><button key={d.label} type="button" aria-pressed={active===i} onClick={()=>setActive(i)} className={s.tab+(active===i?" "+s.tabActive:"")}><d.icon size={22}/><span style={{flex:1}}><b>{d.label}</b><small>{d.description}</small></span><ArrowRight size={16}/></button>)}</div>
      </div>
      <div key={active} className={s.mock+" "+s.reveal} aria-live="polite">
        <div className={s.mockHead}><div><p className={s.kicker}>EduReport / Demo</p><h3>{demo.title}</h3><p className={s.sample}>{demo.subtitle}</p></div><span className={s.miniMark}><demo.icon size={20}/></span></div>
        {demo.metrics.length>0&&<Metrics items={demo.metrics}/>}
        <div className={s.mockTable}><VisualRows rows={demo.rows}/></div>
        <div className={s.mockFoot}><CheckCircle2 size={18} style={{flexShrink:0}}/>{demo.footer}</div><p className={s.sample} style={{marginTop:10}}>Interactive illustration, not an actual report PDF or learner record.</p>
      </div>
    </div></section>

    <section id="how-it-works" className={s.section}><div className={s.shell}><div className={s.heading}><span className={s.kicker}>Getting started</span><h2>Ready in three clear steps.</h2><p>Move from requesting access to a connected school workspace.</p></div><div className={s.steps}>{[["01","Request school access","Submit your school details for review."],["02","Set up your workspace","Configure staff, classes, subjects, branding and term settings."],["03","Manage your school","Record assessments, attendance and payments, then generate reports."]].map(([n,t,d])=><article className={s.step} key={n}><span className={s.stepNum}>{n}</span><h3>{t}</h3><p>{d}</p></article>)}</div><div className={s.ctas}><Link href="/request-access" className={s.pill}>Request school access <ArrowUpRight size={17}/></Link></div></div></section>

    <section className={s.shell} aria-label="Security and access"><div className={s.security}><div className={s.heading}><span className={s.kicker}><LockKeyhole size={15}/> School data protection</span><h2>Confidence comes standard.</h2><p>Your school workspace is designed around controlled access, school-specific records and a consistent reporting process.</p></div><div className={s.securityList}>{[[ShieldCheck,"School-specific records","Access to school data is controlled by school membership."],[Users,"Staff roles and permissions","Administrators, headteachers, teachers and accountants have defined responsibilities."],[BookOpen,"Academic history","Closed-term reports remain available for authorised review."]].map(([Icon,title,desc])=>{const C=Icon as typeof ShieldCheck;return <div key={String(title)} className={s.securityItem}><span className={s.miniMark}><C size={20}/></span><div><h3>{String(title)}</h3><p>{String(desc)}</p></div></div>;})}</div></div></section>

    <section id="faq" className={s.section}><div className={s.shell+" "+s.faq}><div className={s.heading}><span className={s.kicker}>Good to know</span><h2>Have questions?</h2><p>Everything you need to know before getting your school started.</p><div className={s.ctas}><Link className={s.pill+" "+s.pillLight} href="/contact">Contact us <ArrowUpRight size={16}/></Link></div></div><div>{questions.map(([q,a])=><details key={q} className={s.question}><summary>{q}<Plus size={19} style={{flexShrink:0}}/></summary><p>{a}</p></details>)}</div></div></section>
    <div className={s.shell}><section className={s.finalCta}><div><span className={s.kicker}><Check size={15}/> Your next school term starts here</span><h2>Make room for a better school experience.</h2></div><Link className={s.pill} href="/request-access">Get started <ArrowUpRight size={18}/></Link></section></div>
    <footer className={s.footer}><div className={s.shell}><div className={s.footerGrid}><div><Brand/><p style={{marginTop:16,maxWidth:290}}>Connecting Ghanaian schools with better tools for learning, management and reporting.</p></div><nav aria-label="Platform"><h3>Platform</h3><a href="#platform">Academics & finance</a><a href="#reports">Report showcase</a><a href="#how-it-works">Getting started</a></nav><nav aria-label="Company"><h3>Company</h3><Link href="/about">About</Link><Link href="/contact">Contact</Link><a href="#faq">FAQs</a></nav><nav aria-label="Your school"><h3>Your school</h3><Link href="/login">Sign in</Link><Link href="/request-access">Request access</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav></div><div className={s.footerBottom}><span>© {new Date().getFullYear()} EduReport</span><span>Built for Ghanaian basic schools.</span></div></div></footer>
  </main>;
}

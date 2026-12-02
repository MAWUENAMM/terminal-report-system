"use client";

import { useState, type CSSProperties } from "react";
import { Pause, Play, Snowflake } from "lucide-react";
import s from "./christmas-home.module.css";

export function Snowfall() {
  const [paused, setPaused] = useState(false);
  return <>
    <div className={s.snowfall} data-paused={paused} aria-hidden="true">
      {Array.from({length: 48}, (_, i) => <span key={i} style={{
        "--x": ((i * 37 + 13) % 100) + "%",
        "--size": (2 + i % 5) + "px",
        "--duration": (12 + (i * 7) % 17) + "s",
        "--delay": (-((i * 11) % 29)) + "s",
        "--drift": ((i % 2 ? -1 : 1) * (18 + (i * 13) % 48)) + "px",
        "--alpha": 0.35 + (i % 5) * 0.1,
      } as CSSProperties}/>)}
    </div>
    <button className={s.snowControl} type="button" onClick={() => setPaused(v => !v)}
      aria-label={paused ? "Resume snowfall" : "Pause snowfall"} aria-pressed={paused}>
      <Snowflake size={16}/>{paused ? <Play size={13}/> : <Pause size={13}/>}
      <span>{paused ? "Snow off" : "Snow on"}</span>
    </button>
  </>;
}
export function FestiveLights() {
  return <div className={s.lights} aria-hidden="true">
    {Array.from({length: 26}, (_, i) => <i key={i} style={{"--i": i, "--bulb": ["#ffd17b", "#f38b7e", "#8ce0b0", "#fff4d1"][i % 4]} as CSSProperties}/>)}
  </div>;
}
export function ChristmasScene() {
  return <svg className={s.scene} viewBox="0 0 620 550" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="christmasHalo"><stop stopColor="#a2debd" stopOpacity=".25"/><stop offset="1" stopColor="#a2debd" stopOpacity="0"/></radialGradient>
      <linearGradient id="christmasPine" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#478b68"/><stop offset=".52" stopColor="#1a654b"/><stop offset="1" stopColor="#0a3c31"/></linearGradient>
      <linearGradient id="christmasGold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff2bd"/><stop offset=".48" stopColor="#e8bc66"/><stop offset="1" stopColor="#a86b2d"/></linearGradient>
      <linearGradient id="christmasRed" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e17b70"/><stop offset="1" stopColor="#93283c"/></linearGradient>
      <linearGradient id="christmasSnow" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fffaf0"/><stop offset="1" stopColor="#bcd8ce"/></linearGradient>
      <filter id="christmasGlow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="7"/></filter>
    </defs>
    <circle cx="320" cy="254" r="267" fill="url(#christmasHalo)"/>
    <circle cx="320" cy="255" r="204" stroke="#eac77b" strokeOpacity=".16"/>
    <circle cx="320" cy="255" r="230" stroke="#eac77b" strokeOpacity=".08"/>
    {Array.from({length: 32}, (_,i) => <circle key={i} cx={22+(i*137)%570} cy={25+(i*83)%430} r={i%5===0?2.5:1.1} fill={i%3===0?"#edc777":"#fff8e5"} opacity={.25+(i%4)*.16}/>)}
    <path d="M34 425 Q120 367 210 423 T390 422 T596 414 V515 H34Z" fill="#9bb8b0" opacity=".15"/>
    <g opacity=".58" fill="#34725d">
      <path d="M113 204 70 292H89L46 352H75L29 416H195L149 352H177L135 292H155Z"/>
      <path d="M504 165 456 267H479L431 333H460L414 408H594L548 333H577L528 267H551Z"/>
    </g>
    <path d="M19 463 Q109 424 207 458 Q311 485 413 450 Q528 425 601 465 L601 510 Q302 557 19 510Z" fill="url(#christmasSnow)"/>
    <ellipse cx="313" cy="491" rx="199" ry="20" fill="#305e50" opacity=".18"/>
    <rect x="298" y="391" width="43" height="88" rx="5" fill="#77513c"/>
    <g fill="url(#christmasPine)" stroke="#75ab8a" strokeOpacity=".35">
      <path d="M319 239Q276 339 157 453Q244 460 319 422Q397 460 482 453Q370 343 319 239Z"/>
      <path d="M319 169Q279 262 186 365Q260 380 319 342Q377 379 451 365Q362 261 319 169Z"/>
      <path d="M319 107Q282 194 218 270Q270 285 319 253Q368 285 420 270Q353 192 319 107Z"/>
      <path d="M319 49Q286 133 250 185Q286 198 319 175Q350 198 387 185Q350 130 319 49Z"/>
    </g>
    <g stroke="#e9f5e7" strokeWidth="5" strokeLinecap="round" opacity=".76">
      <path d="M249 185Q283 197 319 175Q351 198 387 185"/>
      <path d="M219 270Q269 284 319 253Q370 284 419 270"/>
      <path d="M187 365Q261 379 319 342Q378 379 451 365"/>
      <path d="M158 453Q243 461 319 422Q399 462 481 453"/>
    </g>
    <g stroke="url(#christmasGold)" strokeWidth="3.5" strokeLinecap="round">
      <path d="M269 151Q327 199 379 180"/>
      <path d="M245 238Q313 277 396 249"/>
      <path d="M214 326Q314 369 427 337"/>
      <path d="M183 411Q312 466 456 417"/>
    </g>
    {[[282,177,9],[345,202,11],[287,256,12],[361,291,11],[248,323,10],[321,353,13],[408,367,10],[232,415,12],[365,431,12]].map(([x,y,r],i)=><g key={i}>
      <circle cx={x} cy={y} r={r+4} fill={i%2?"#edc777":"#f26c71"} opacity=".15" filter="url(#christmasGlow)"/>
      <circle cx={x} cy={y} r={r} fill={i%2?"url(#christmasGold)":"url(#christmasRed)"}/>
      <circle cx={x-r*.3} cy={y-r*.32} r={r*.2} fill="#fff" opacity=".63"/>
    </g>)}
    {Array.from({length: 36}, (_,i)=>{const y=134+(i*47)%291, spread=(y-63)*.39, x=319+(((i*29)%101)/50-1)*spread;return <circle className={s.twinkle} style={{animationDelay:-(i%9)*.37+"s"}} key={i} cx={x} cy={y} r={2+i%2} fill="#ffe7a5"/>;})}
    <circle cx="319" cy="51" r="31" fill="#ffe6a7" opacity=".5" filter="url(#christmasGlow)"/>
    <path d="m319 13 11 25 27 3-20 18 6 27-24-14-24 14 6-27-20-18 27-3z" fill="url(#christmasGold)" stroke="#fff1c9" strokeWidth="1.4"/>
    <g transform="translate(138 439)">
      <rect y="10" width="87" height="48" rx="5" fill="url(#christmasRed)"/><rect x="-4" width="95" height="15" rx="4" fill="#bd4850"/>
      <path d="M35 0H49V58H35Z" fill="url(#christmasGold)"/><path d="M42 0C3-24 16-34 42 0C66-34 81-24 42 0Z" stroke="#edc777" strokeWidth="4" strokeLinejoin="round"/>
    </g>
    <g transform="translate(402 450)">
      <rect y="10" width="73" height="41" rx="4" fill="#b28b48"/><rect x="-3" width="79" height="14" rx="4" fill="url(#christmasGold)"/>
      <path d="M29 0H43V51H29Z" fill="#a33c45"/><path d="M36 0C9-27 0-12 36 0C63-27 73-12 36 0Z" stroke="#a33c45" strokeWidth="4"/>
    </g>
    <g transform="translate(246 465)"><rect width="66" height="38" rx="4" fill="#e7e8dc"/><path d="M28 0H39V38H28Z" fill="#ac4653"/><path d="M0 11H66V20H0Z" fill="#ac4653"/></g>
    <g transform="translate(333 470)"><rect width="53" height="32" rx="4" fill="#3b8564"/><path d="M21 0H31V32H21Z" fill="#e6c379"/></g>
  </svg>;
}

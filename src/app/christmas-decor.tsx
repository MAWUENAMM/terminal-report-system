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
    {!paused && <SantaRide />}
    <button className={s.snowControl} type="button" onClick={() => setPaused(v => !v)}
      aria-label={paused ? "Resume Christmas animations" : "Pause Christmas animations"} aria-pressed={paused}>
      <Snowflake size={16}/>{paused ? <Play size={13}/> : <Pause size={13}/>}
      <span>{paused ? "Effects off" : "Effects on"}</span>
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


/** Self-contained, scalable carriage animation: no external images or scripts. */
function SantaRide() {
  return <div className={s.santaOverlay} aria-hidden="true">
    <div className={s.santaRoute}>
      <div className={s.santaDirection}>
        <svg className={s.santaArtwork} viewBox="0 0 480 198" fill="none" focusable="false">
          <defs>
            <linearGradient id="santaGold" x1="0" y1="0" x2="0.85" y2="1"><stop stopColor="#fff3bb"/><stop offset=".48" stopColor="#e9b957"/><stop offset="1" stopColor="#a66c26"/></linearGradient>
            <linearGradient id="santaGreen" x1="0" y1="0" x2="0.7" y2="1"><stop stopColor="#408564"/><stop offset="1" stopColor="#103e2f"/></linearGradient>
            <linearGradient id="santaCoat" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e85d59"/><stop offset="1" stopColor="#8f1c33"/></linearGradient>
            <linearGradient id="santaHorse" x1="0" y1="0" x2="0.5" y2="1"><stop stopColor="#fff9ed"/><stop offset=".6" stopColor="#f2dfbd"/><stop offset="1" stopColor="#bda47d"/></linearGradient>
          </defs>
          <g className={s.santaSparkles} fill="#f5cb79">
            <path d="M13 65l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/><path d="M33 27l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M243 26l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/>
            <circle cx="17" cy="111" r="2"/><circle cx="51" cy="13" r="2.5"/><circle cx="264" cy="45" r="2"/><circle cx="8" cy="42" r="1.5"/>
          </g>
          <g className={s.santaBounce}>
            {/* The far legs move independently of the near legs. */}
            <g fill="#c5aa82" stroke="#a18a6a" strokeWidth="1.4">
              <g className={s.horseFarHind}><path d="M310 112Q299 132 303 147L322 170 315 183H333L337 173 319 145 331 114Z"/><path d="M315 180H333L330 187H314Z" fill="#56392c"/></g>
              <g className={s.horseFarFore}><path d="M394 111L403 144 425 160 423 178H440L440 158 416 136 414 110Z"/><path d="M423 175H440L441 184H422Z" fill="#56392c"/></g>
            </g>
            <path d="M314 95Q285 93 277 113Q267 137 249 140Q265 148 288 133Q303 123 321 115Z" fill="#dfc69e" stroke="#f5e4c5" strokeWidth="2"/>
            <path d="M319 95Q283 82 283 106Q276 123 254 126" stroke="#fff0d3" strokeWidth="6" strokeLinecap="round"/>
            {/* Horse silhouette, chest and head */}
            <path d="M304 87Q322 76 343 85Q363 94 384 84L401 51Q412 30 432 35L443 51 464 63Q477 71 467 84L449 88 434 78 424 113Q417 135 390 135L337 132Q309 139 299 118Q290 101 304 87Z" fill="url(#santaHorse)" stroke="#bca17b" strokeWidth="1.5"/>
            <path d="M415 40L410 14Q424 17 429 38M436 39L444 17Q450 31 444 46" fill="#f9e9cd" stroke="#ad916b" strokeWidth="1.5"/>
            <path d="M415 43Q397 25 388 51Q378 71 388 93L374 105Q397 104 406 87L424 51Z" fill="#dfc69c"/>
            <path d="M415 39Q402 23 394 42Q385 56 389 75M406 48Q393 65 397 82" stroke="#fff0d4" strokeWidth="4" strokeLinecap="round"/>
            <path d="M438 58Q445 54 451 59" stroke="#886446" strokeWidth="1.4" strokeLinecap="round"/><ellipse cx="445" cy="61" rx="2.5" ry="3" fill="#33251f"/>
            <path d="M465 76L469 75" stroke="#806348" strokeWidth="2" strokeLinecap="round"/>
            <path d="M445 46L435 75 465 76M433 73L450 85" stroke="#a32b3a" strokeWidth="4" strokeLinecap="round"/><circle cx="435" cy="75" r="4" stroke="#f4cb77" strokeWidth="2"/>
            <path d="M411 72Q404 100 417 117" stroke="#963044" strokeWidth="7"/><path d="M411 72Q404 100 417 117" stroke="#e9bb64" strokeWidth="1.5"/>
            <g fill="url(#santaGold)"><circle cx="410" cy="87" r="4"/><circle cx="410" cy="99" r="4"/><circle cx="414" cy="110" r="4"/></g>
            <path d="M321 86Q351 83 382 90L383 121Q348 131 321 118Z" fill="url(#santaGreen)" stroke="#e8bc62" strokeWidth="3"/>
            <path d="M350 94l3 7 8 2-6 5 2 8-7-5-7 5 2-8-6-5 8-2z" fill="#efcc81"/>
            <g fill="url(#santaHorse)" stroke="#aa906b" strokeWidth="1.2">
              <g className={s.horseNearHind}><path d="M312 114Q302 132 292 145L277 164 279 181H296L297 168 316 151 333 121Z"/><path d="M279 178H296L297 187H278Z" fill="#583a2a"/></g>
              <g className={s.horseNearFore}><path d="M398 119L394 148 407 162 399 179H415L423 160 408 141 416 116Z"/><path d="M399 176H416L416 186H398Z" fill="#583a2a"/></g>
            </g>
            {/* Gift sack and Santa's velvet seat */}
            <path d="M45 99Q24 80 39 57Q58 39 75 61L85 89Z" fill="url(#santaGreen)" stroke="#d8ae5a" strokeWidth="1.7"/>
            <path d="M33 67Q56 76 77 65" stroke="#efcd86" strokeWidth="3"/>
            <g transform="rotate(-12 54 56)"><rect x="38" y="36" width="31" height="29" rx="3" fill="#b12e42"/><path d="M50 36H57V65H50ZM38 45H69V51H38Z" fill="#edc77c"/><path d="M54 36Q29 15 54 30Q75 12 54 36Z" stroke="#ebc576" strokeWidth="2.5"/></g>
            <g transform="rotate(11 77 55)"><rect x="66" y="37" width="25" height="27" rx="2" fill="#f0dba3"/><path d="M76 37H82V64H76Z" fill="#a82d3d"/></g>
            <path d="M88 103V52Q99 34 119 50L151 104Z" fill="#972b41" stroke="#e2b361" strokeWidth="3"/>
            {/* Santa's body, boots, face and hat */}
            <path d="M117 87Q145 79 160 98L179 119H135L119 110Z" fill="url(#santaCoat)"/><path d="M164 111L184 113 185 124H166Z" fill="#2c2926"/>
            <path d="M100 58Q122 45 140 58Q156 74 151 99Q121 114 88 99L92 73Z" fill="url(#santaCoat)" stroke="#8d2836" strokeWidth="1.2"/>
            <path d="M94 94Q120 104 151 92L152 101Q119 116 92 103Z" fill="#f8efd7"/><path d="M94 86Q122 95 150 84L150 91Q121 101 94 93Z" fill="#372d29"/><rect x="121" y="88" width="12" height="9" rx="1" stroke="#efc671" strokeWidth="2"/>
            <ellipse cx="123" cy="45" rx="20" ry="21" fill="#f1bb94"/>
            <path d="M106 43Q104 64 123 73Q144 67 145 46Q135 53 123 50Q111 52 106 43Z" fill="#fff6e2" stroke="#e4d1ae" strokeWidth="1.3"/>
            <path d="M114 51Q122 45 131 51Q139 46 143 50Q139 58 130 56Q121 57 114 51Z" fill="#fff9eb"/>
            <ellipse cx="132" cy="45" rx="4" ry="3" fill="#e9997b"/><path d="M133 39q4-3 7 0" stroke="#775447" strokeWidth="1.5" strokeLinecap="round"/><path d="M129 58q5 3 9-2" stroke="#a75d4b" strokeWidth="1.3" strokeLinecap="round"/>
            <path d="M102 35Q99 10 116 9Q139 5 145 33L112 35Q101 32 94 22L89 25Z" fill="url(#santaCoat)"/><circle cx="91" cy="24" r="7" fill="#fff3d9"/><path d="M102 35Q124 27 143 34" stroke="#fff1d7" strokeWidth="9" strokeLinecap="round"/>
            <path d="M138 69Q151 65 160 77L175 72" stroke="#b92f43" strokeWidth="15" strokeLinecap="round"/><path d="M168 75L174 73" stroke="#fff3dc" strokeWidth="12" strokeLinecap="round"/><ellipse cx="178" cy="72" rx="7" ry="6" fill="#285942"/>
            {/* Harness shafts and reins */}
            <path d="M176 74Q299 112 435 75" stroke="#795031" strokeWidth="2.4"/><path d="M176 69Q307 90 435 75" stroke="#d6a765" strokeWidth="1.7"/><path d="M169 132L410 119" stroke="#9b642b" strokeWidth="7" strokeLinecap="round"/><path d="M169 130L410 117" stroke="#ebc476" strokeWidth="2.5" strokeLinecap="round"/>
            {/* Chariot body */}
            <path d="M31 99Q46 106 65 105L162 105Q182 104 194 91Q204 82 213 92Q217 101 207 102Q197 102 197 112L184 148Q175 159 154 161H66Q35 159 30 133L20 109Q12 95 21 90Q35 85 35 98Q32 105 24 102" fill="url(#santaGreen)" stroke="url(#santaGold)" strokeWidth="4" strokeLinejoin="round"/>
            <path d="M43 113Q73 121 106 112Q150 121 186 109M44 134Q65 123 85 138Q105 151 123 136Q147 124 170 137" stroke="#dcb063" strokeWidth="2.4" strokeLinecap="round"/>
            <path d="M106 119l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="#efcc81"/>
            <path d="M104 108Q84 87 82 99Q80 111 104 112Q128 111 127 100Q126 87 104 108Z" fill="#bd3449" stroke="#f47877" strokeWidth="1.4"/><path d="M103 110L90 127 102 124 107 113 115 125 126 129 110 110" fill="#a92d42"/><circle cx="105" cy="109" r="5" fill="#e76164"/>
            <path d="M57 145H177" stroke="#b07c36" strokeWidth="4"/>
            {[{x:65,y:157,r:27},{x:165,y:160,r:21}].map(w=><g key={w.x} transform={"translate("+w.x+" "+w.y+")"}>
              <g className={s.carriageWheel}>
                <circle r={w.r} fill="#533c29" stroke="#efcb7d" strokeWidth="4"/>
                <circle r={w.r-5} fill="#443825" stroke="#b7833d" strokeWidth="1.6"/>
                {Array.from({length:10},(_,i)=><path key={i} d={"M0 0V-"+(w.r-5)} transform={"rotate("+(i*36)+")"} stroke="#e9bd67" strokeWidth="2.8" strokeLinecap="round"/>)}
                <circle r="5.5" fill="url(#santaGold)" stroke="#9b692b" strokeWidth="1"/>
              </g>
            </g>)}
          </g>
        </svg>
      </div>
    </div>
  </div>;
}

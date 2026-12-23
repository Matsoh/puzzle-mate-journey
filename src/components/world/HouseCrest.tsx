import { useId } from "react";
import { BookOpen, ChartNoAxesCombined, ChessKnight, Clapperboard, ScrollText, Trophy, Users } from "lucide-react";

const seals = {
  school: BookOpen, cup: Trophy, play: ChessKnight, film: Clapperboard,
  home: ChartNoAxesCombined, archive: ScrollText, friends: Users,
};
export type House = keyof typeof seals;

/** The enamel badge and skyline at the top of an activity. Each instance
 * needs its own SVG ids when more than one route is mounted in transition. */
export function HouseCrest({ house }: { house: House }) {
  const id = useId();
  const Icon = seals[house];
  const paint = (name: string) => `url(#${id}-${name})`;
  return <div className="house-art" aria-hidden>
    <svg viewBox="0 0 500 152" preserveAspectRatio="xMaxYMid slice">
      <defs>
        <radialGradient id={id + "-light"}>
          <stop stopColor="#ffda80" stopOpacity=".63" /><stop offset="1" stopColor="#ffb675" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id + "-brass"} x2=".4" y2="1">
          <stop stopColor="#ffdd8f"/><stop offset=".25" stopColor="#fff1b3"/><stop offset=".6" stopColor="#bf7738"/><stop offset="1" stopColor="#ffce76"/>
        </linearGradient>
      </defs>
      <circle cx="356" cy="61" r="154" fill={paint("light")} opacity=".48"/>
      <path d="M8 130 133 73 167 81 256 33 283 59 309 48 333 77 447 27 500 68V152H0Z" fill="#fbd5b0" opacity=".15" />
      <path d="M19 135 209 72 243 99 292 63 381 112 492 67 519 86V156H0Z" fill="#130f29" opacity=".39" />
      {Array.from({ length: 35 }, (_, i) => <g key={i} transform={`translate(${68+i*13} ${153-(i%5)*2}) scale(${.56+(i*7%19)/26})`}>
        <path d="M0-61-11-33H-6L-17-14H-8L-23 5H23L9-14H16L5-33H10Z" fill={i%3 ? "#0c1828" : "#141d2c"} opacity={i%2 ? .64 : .98} />
      </g>)}
      {[205, 269, 453, 493].map((x,i) => <g key={x} transform={`translate(${x},${i%2?14:0})`}>
        <path d="M0 0V49" stroke="#e2b169" />
        <circle cx={0} cy={58} r={30} fill={paint("light")}/>
        <path d="M-6 50H6L4 65H-4Z" fill="#ffe08f"/><path d="M0 43 9 51H-9ZM-6 65H6L0 70Z" fill="#ad6834" />
      </g>)}
      <g transform="translate(366 65)">
        <path d="M-54-71H54V49L0 80-54 49Z" fill={paint("brass")} />
        <path d="M-51-71H51V47L0 76-51 47Z" fill="var(--venue)" />
        <path d="M-44-69V43L0 68 44 43V-69" fill="none" stroke="#ffe186" opacity=".75" />
        <circle r="48" fill={paint("light")} />
        <circle r="39" fill="#15142b" stroke={paint("brass")} strokeWidth="4"/>
        <circle r="34" fill="var(--venue)" stroke="#ffc879" strokeWidth="1"/>
        <path d="m0 46 5 6-5 6-5-6Z" fill="#ffdd85" />
        <Icon x={-21} y={-21} width={42} height={42} stroke="#ffe09b" strokeWidth={1.6} />
      </g>
      {Array.from({ length: 14 }, (_, i) => <circle key={i} cx={122+(i*119)%371} cy={15+(i*13)%122} r={i%3?1.1:1.7} fill="#ffebac" style={{animationDelay: -i*.31+"s"}} className="house-dust" />)}
    </svg>
  </div>;
}

"use client";
import Link from "next/link";
import {useState} from "react";
import {Chess} from "chess.js";
import {Board} from "./board";
const puzzles=[
 {fen:"7k/8/5KQ1/8/8/8/8/8 w - - 0 1",tip:"Raja ko bachne ka square mat de."},
 {fen:"6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",tip:"Back rank par nazar daal."},
 {fen:"k7/8/1QK5/8/8/8/8/8 w - - 0 1",tip:"Rani aur raja milke raasta band karein."},
 {fen:"8/8/8/8/8/5kq1/8/7K b - - 0 1",tip:"Ab black ki baari hai."},
 {fen:"6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1",tip:"Aakhri rank ki raksha kahan hai?"}
];
export function Puzzles(){
 const [index,setIndex]=useState(0),[fen,setFen]=useState(puzzles[0].fen),[done,setDone]=useState(false),[feedback,setFeedback]=useState("");
 const chess=new Chess(fen), puzzle=puzzles[index];
 function move(uci:string){const next=new Chess(fen);try{next.move(uci)}catch{return}
   if(!next.isCheckmate()){setFeedback("Chaal legal hai, par mate nahi. Ek aur soch!");return}
   setFen(next.fen());setDone(true);setFeedback("Checkmate! Sahi pakde.");}
 function next(){const n=(index+1)%puzzles.length;setIndex(n);setFen(puzzles[n].fen);setDone(false);setFeedback("")}
 return <main className="narrow"><Link href="/">← Club</Link><p className="kicker">FREE CHESS PRACTICE</p><h1>Ek chaal. Checkmate.</h1><div className="lesson panel"><div><h2>Puzzle {index+1} / {puzzles.length}</h2><p>{done ? "Puzzle complete." : `${chess.turn()==="w"?"White":"Black"} ki baari. Ek chaal mein mate lagao.`}</p><p className="muted">{puzzle.tip}</p><p aria-live="polite">{feedback}</p>{done&&<button className="primary" onClick={next}>Agla puzzle</button>}</div><Board key={index+":"+done} fen={fen} flipped={puzzle.fen.includes(" b ")} disabled={done} onMove={move}/></div></main>
}

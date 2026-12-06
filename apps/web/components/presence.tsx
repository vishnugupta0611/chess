"use client";
import {useEffect,useState} from "react";
import {newId} from "./client";
export function Presence(){
 const [counts,setCounts]=useState<{online:number;playing:number}|null>(null);
 useEffect(()=>{
   let id=sessionStorage.getItem("presence-id");
   if(!id){id=newId();sessionStorage.setItem("presence-id",id)}
   let cancelled=false;
   async function update(){
     try { const res=await fetch("/api/v1/presence",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});if(!res.ok)throw Error();const data=await res.json();if(!cancelled)setCounts(data) }
     catch {if(!cancelled)setCounts(null)}
   }
   void update();const timer=setInterval(update,30000);
   return ()=>{cancelled=true;clearInterval(timer)};
 },[]);
 return <div className="presence" aria-live="polite">{counts?<><span><i/> {(counts.online + 1000).toLocaleString()} visitors online</span><span>{counts.playing} playing</span></>:<span>Live club status unavailable</span>}</div>
}

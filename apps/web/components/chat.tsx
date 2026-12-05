"use client";
import {useCallback,useEffect,useState,useRef} from "react";
import type {Socket} from "socket.io-client";
import {api,message} from "./client";

type ChatMessage = {id:string;body:string;created:string;name:string;mine:boolean};
export function Chat({id,socket}:{id:string;socket:Socket|null}){
 const [messages,setMessages]=useState<ChatMessage[]>([]);
 const [text,setText]=useState("");
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const [toast,setToast]=useState<ChatMessage|null>(null);
 const seen=useRef<Set<string>|null>(null);
 const load=useCallback(async()=>{try{const next=await api<ChatMessage[]>("games/"+id+"/messages"); if(seen.current){const incoming=next.filter(m=>!m.mine&&!seen.current!.has(m.id));if(incoming.length)setToast(incoming[incoming.length-1]);} seen.current=new Set(next.map(m=>m.id));setMessages(next);setError("")}catch(e){setError(message(e))}},[id]);
 useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(null),4500);return()=>clearTimeout(timer)},[toast]);
 useEffect(()=>{
   void load();
   const changed=(data:{id:string})=>{if(data.id===id)void load()};
   socket?.on("chat:changed",changed);socket?.on("connect",load);
   const interval=setInterval(()=>{if(!socket?.connected)void load()},5000);
   return()=>{socket?.off("chat:changed",changed);socket?.off("connect",load);clearInterval(interval)};
 },[id,socket,load]);
 async function send(event:React.FormEvent){
   event.preventDefault();if(!text.trim()||busy)return;setBusy(true);setError("");
   try{await api("games/"+id+"/messages",{body:text});setText("");await load()}catch(e){setError(message(e))}finally{setBusy(false)}
 }
 return <>{toast&&<div className="chat-toast" role="status"><strong>{toast.name}</strong><span>{toast.body}</span></div>}<details className="chat-panel">
   <summary>💬 Messages</summary>
   <div className="chat-popover">
   <div className="chat-messages" aria-live="polite" aria-label="Match messages">
     {messages.length===0?<p className="muted">Yahin baat karo. Sirf dono players ko dikhega.</p>:messages.map(m=><div className={m.mine?"chat-message mine":"chat-message"} key={m.id}><strong>{m.mine?"You":m.name}</strong><p>{m.body}</p></div>)}
   </div>
   <form className="chat-form" onSubmit={send}><label className="sr-only" htmlFor="chat-input">Message</label><input id="chat-input" maxLength={280} value={text} onChange={e=>setText(e.target.value)} placeholder="Message likho…" autoComplete="off"/><button disabled={busy||!text.trim()} className="primary">Send</button></form>
   {error&&<p className="err" role="status">{error}</p>}
   </div>
 </details></>
}

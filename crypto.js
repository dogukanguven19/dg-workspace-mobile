"use strict";
/* The host receives only generic static code requests. Encryption/decryption are local. */
const DGPack=(()=>{
 const MAX_FILE=52*1024*1024,MAX_PLAIN=36*1024*1024,ITER=600000;
 const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
 const aad=enc.encode('DG Workspace transfer v1');
 function b64(u){let x='';for(let i=0;i<u.length;i+=32768)x+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(x)}
 function bytes(s){if(typeof s!=='string')throw Error('Invalid transfer encoding.');const x=atob(s),u=new Uint8Array(x.length);for(let i=0;i<x.length;i++)u[i]=x.charCodeAt(i);return u}
 function ready(){if(!globalThis.crypto?.subtle)throw Error('This feature requires a trusted HTTPS page or localhost.')}
 function checkPass(p){if(typeof p!=='string'||p.length<12||p.length>256)throw Error('Use a transfer passphrase of at least 12 characters.')}
 async function key(p,salt){ready();checkPass(p);const k=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITER,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
 async function seal(value,pass){ready();const plain=enc.encode(JSON.stringify(value));if(plain.byteLength>MAX_PLAIN)throw Error('Transfer is too large. Select fewer captures.');const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},await key(pass,salt),plain);
  return new Blob([JSON.stringify({format:'dgpack',version:1,salt:b64(salt),iv:b64(iv),ciphertext:b64(new Uint8Array(cipher))})],{type:'application/octet-stream'})}
 async function open(file,pass){ready();if(!file||file.size>MAX_FILE)throw Error('Select a valid transfer file (up to 52 MB).');try{const o=JSON.parse(await file.text());if(o.format!=='dgpack'||o.version!==1)throw Error();const salt=bytes(o.salt),iv=bytes(o.iv),cipher=bytes(o.ciphertext);if(salt.length!==16||iv.length!==12||cipher.length>MAX_PLAIN+16)throw Error();const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},await key(pass,salt),cipher);const data=JSON.parse(dec.decode(raw));if(!data||data.version!==1)throw Error();return data}catch(_){throw Error('Could not open this transfer. Check the passphrase and file.')}} 
 function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
 function id(){ready();return Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')}
 async function media(blob){return {mime:blob.type.split(';')[0],data:b64(new Uint8Array(await blob.arrayBuffer()))}}
 return {seal,open,download,id,media,MAX_FILE};
})();

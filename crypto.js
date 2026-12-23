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

 // A paired transfer encrypts a fresh AES key to the verified desktop public key.
 // The desktop's non-extractable private CryptoKey stays in that browser's IndexedDB.
 const trustAlg={name:'RSA-OAEP',hash:'SHA-256'},trustDb='dg-trusted-transfer-v1';
 async function publicKey(descriptor){
  ready();if(!descriptor||descriptor.version!==1||typeof descriptor.public_key!=='string'||descriptor.public_key.length>1024||!(/^[0-9a-f]{64}$/).test(descriptor.key_id||''))throw Error('Invalid trusted device.');
  const raw=bytes(descriptor.public_key),hash=await crypto.subtle.digest('SHA-256',raw),key_id=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  if(key_id!==descriptor.key_id)throw Error('Trusted device fingerprint does not match.');
  const pub=await crypto.subtle.importKey('spki',raw,trustAlg,true,['encrypt']);
  if(pub.algorithm.modulusLength!==2048)throw Error('Unsupported trusted device key.');
  return pub
 }
 async function newDesktopKey(){
  ready();const pair=await crypto.subtle.generateKey({...trustAlg,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},false,['encrypt','decrypt']);
  const raw=new Uint8Array(await crypto.subtle.exportKey('spki',pair.publicKey)),hash=await crypto.subtle.digest('SHA-256',raw);
  return {descriptor:{version:1,public_key:b64(raw),key_id:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')},privateKey:pair.privateKey}
 }
 function trustStore(key,value){
  return new Promise((resolve,reject)=>{
   if(!globalThis.indexedDB){reject(Error('Trusted device storage unavailable. Use a passphrase.'));return}
   const req=indexedDB.open(trustDb,1);
   req.onupgradeneeded=()=>req.result.createObjectStore('keys');
   req.onerror=()=>reject(req.error||Error('Trusted device storage unavailable.'));
   req.onsuccess=()=>{
    const db=req.result;let tx,result;
    try{tx=db.transaction('keys',value===undefined?'readonly':'readwrite');const store=tx.objectStore('keys'),r=value===undefined?store.get(key):store.put(value,key);r.onsuccess=()=>{result=r.result};tx.oncomplete=()=>{db.close();resolve(result)};tx.onabort=tx.onerror=()=>{db.close();reject(tx.error||Error('Trusted device storage failed.'))}}catch(e){db.close();reject(e)}
   }
  })
 }
 async function desktopKey(enable=false){
  let record=await trustStore('desktop');if(record&&record.privateKey&&record.descriptor){await publicKey(record.descriptor);return record}
  if(!enable)return null;
  const candidate=await newDesktopKey();
  // Do not silently replace an existing private key if the user opens two tabs.
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(trustDb,1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  record=await new Promise((resolve,reject)=>{const tx=db.transaction('keys','readwrite'),store=tx.objectStore('keys'),req=store.get('desktop');let chosen;
   req.onsuccess=()=>{chosen=req.result||candidate;if(!req.result)store.put(candidate,'desktop')};tx.oncomplete=()=>{db.close();resolve(chosen)};tx.onabort=tx.onerror=()=>{db.close();reject(tx.error||Error('Unable to save trusted device.'))}});
  if(!record?.privateKey||!record?.descriptor)throw Error('Stored trusted device is invalid. Use passphrase transfer.');
  await publicKey(record.descriptor);return record
 }
 function trustAAD(keyId){return enc.encode('DG Workspace paired transfer v2:'+keyId)}
 async function sealTrusted(value,descriptor){
  const pub=await publicKey(descriptor),plain=enc.encode(JSON.stringify(value));if(plain.byteLength>MAX_PLAIN)throw Error('Transfer is too large. Select fewer captures.');
  const raw=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12));
  try{const k=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt']),wrapped=await crypto.subtle.encrypt({name:'RSA-OAEP'},pub,raw),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:trustAAD(descriptor.key_id)},k,plain);
   return new Blob([JSON.stringify({format:'dgpack',version:2,key_id:descriptor.key_id,iv:b64(iv),wrapped_key:b64(new Uint8Array(wrapped)),ciphertext:b64(new Uint8Array(cipher))})],{type:'application/octet-stream'})
  }finally{raw.fill(0)}
 }
 async function envelope(file){if(!file||file.size>MAX_FILE)throw Error('Select a valid transfer file (up to 52 MB).');const o=JSON.parse(await file.text());if(!o||o.format!=='dgpack'||![1,2].includes(o.version))throw Error('Invalid transfer file.');return o}
 async function openTrusted(file,record){
  ready();try{const o=await envelope(file);if(o.version!==2||!record||o.key_id!==record.descriptor?.key_id)throw Error();
   const iv=bytes(o.iv),wrapped=bytes(o.wrapped_key),cipher=bytes(o.ciphertext);if(iv.length!==12||wrapped.length!==256||cipher.length>MAX_PLAIN+16)throw Error();
   const raw=new Uint8Array(await crypto.subtle.decrypt({name:'RSA-OAEP'},record.privateKey,wrapped));
   try{if(raw.length!==32)throw Error();const k=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']),plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:trustAAD(o.key_id)},k,cipher),data=JSON.parse(dec.decode(plain));if(!data||data.version!==1)throw Error();return data}finally{raw.fill(0)}
  }catch(_){throw Error('Could not open this trusted transfer on this browser. Re-export the original captures using a passphrase if needed.')}
 }
 async function transferVersion(file){return (await envelope(file)).version}
 const shortCode=d=>d.key_id.slice(0,16).toUpperCase().match(/.{4}/g).join('-');
 return {seal,open,download,id,media,MAX_FILE,publicKey,newDesktopKey,desktopKey,trustStore,sealTrusted,openTrusted,transferVersion,shortCode};

})();

// CulinaFlow • public client configuration. Never place provider secrets here.
import {initializeApp,getApps,getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import * as A from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import * as D from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';
export const CONFIG={app:{name:'CulinaFlow',version:'1.0.0',locale:'id-ID',currency:'IDR',timezone:'Asia/Jakarta'},firebase:{apiKey:'AIzaSyAS4Z-6cl9SbBwU4D7cdoif2y0PrIft0Mw',authDomain:'culinaflow-web.firebaseapp.com',databaseURL:'https://culinaflow-web-default-rtdb.asia-southeast1.firebasedatabase.app/',projectId:'Yculinaflow-web',storageBucket:'culinaflow-web.firebasestorage.app',messagingSenderId:'56876601909',appId:'1:56876601909:web:f1321a0b7cdec68c85d77c'},backend:{url:'https://script.google.com/macros/s/AKfycbzD02a8to_eNqbfbmo1Cx3QZL1G8XPQTPm6u19c2iWY-tAQ7bXcbRBYmL_hi3sJADPNGw/exec',timeout:25000,maxRetries:1},debug:false};
export const configured=Object.values(CONFIG.firebase).every(v=>v&&!v.startsWith('YOUR_'));
export const backendConfigured=/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(CONFIG.backend.url);
export const app=configured?(getApps().length?getApp():initializeApp(CONFIG.firebase)):null;
export const auth=app?A.getAuth(app):null, db=app?D.getDatabase(app):null;
export {A,D};
export const page=name=>new URL(name,location.href).href;
export const emailSettings=()=>({url:page('verify.html'),handleCodeInApp:false});
export const requireConfig=()=>{if(!auth)throw Error('Firebase belum dikonfigurasi. Lengkapi config.js terlebih dahulu.');};
export function mapError(e){const messages={'auth/invalid-credential':'Email atau password tidak sesuai.','auth/email-already-in-use':'Email telah terdaftar.','auth/weak-password':'Password terlalu lemah.','auth/too-many-requests':'Terlalu banyak percobaan. Coba kembali nanti.','auth/popup-closed-by-user':'Jendela Google Sign-In ditutup.','auth/network-request-failed':'Koneksi ke Firebase gagal.','auth/requires-recent-login':'Login ulang diperlukan untuk tindakan ini.','auth/unauthorized-domain':'Domain belum diizinkan pada Firebase Authentication.','PERMISSION_DENIED':'Akses database ditolak. Periksa Security Rules dan verifikasi email.'};return messages[e?.code]||e?.message||'Terjadi kesalahan.';}
export const uid=()=>{requireConfig();if(!auth.currentUser?.emailVerified)throw Error('Sesi terverifikasi diperlukan.');return auth.currentUser.uid;};
export const userRef=(path='')=>D.ref(db,'users/'+uid()+(path?'/'+path:''));
export const listen=(path,fn,err)=>D.onValue(userRef(path),s=>fn(s.val()),err);
export const read=async path=>(await D.get(userRef(path))).val();
export const write=(path,val)=>D.set(userRef(path),val);
export const patch=(path,val)=>D.update(userRef(path),val);
export const remove=path=>D.remove(userRef(path));
export const newId=()=>D.push(userRef()).key;
export const time=()=>D.serverTimestamp();
export function safeUrl(value){try{const u=new URL(value);return u.protocol==='https:'?u.href:'';}catch{return '';}}
export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function csv(rows){return rows.map(r=>r.map(v=>'"'+String(v??'').replace(/^[\s\x00-\x1f]*[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"').join(',')).join('\r\n');}
export function download(name,text,type='application/json'){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
const inflight=new Map(), cache=new Map();
export async function api(action,payload={},opts={}){requireConfig();if(!backendConfigured)throw Error('URL Apps Script /exec belum dikonfigurasi.');const user=auth.currentUser;if(!user?.emailVerified)throw Error('Login terverifikasi diperlukan.');const key=user.uid+':'+action+':'+JSON.stringify(payload);const old=cache.get(key);if(!opts.fresh&&old&&Date.now()-old.at<120000)return old.value;if(inflight.has(key)&&!opts.signal)return inflight.get(key);const work=(async()=>{let last;for(let attempt=0;attempt<=CONFIG.backend.maxRetries;attempt++){const ctl=new AbortController();const abort=()=>ctl.abort();if(opts.signal?.aborted)throw new DOMException('Cancelled','AbortError');opts.signal?.addEventListener('abort',abort,{once:true});const t=setTimeout(abort,CONFIG.backend.timeout);try{const token=await user.getIdToken();const response=await fetch(CONFIG.backend.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,payload,token}),redirect:'follow',signal:ctl.signal,credentials:'omit'});const body=await response.text();let result;try{result=JSON.parse(body);}catch{throw Error('Respons bukan JSON. Pastikan deployment /exec, akses Anyone, dan versi deployment benar.');}if(!result.ok){const err=Error(result.error?.message||'API gagal');err.code=result.error?.code;err.retryable=result.meta?.retryable;err.retryAfterMs=result.meta?.retryAfterMs;throw err;}if(!['health','diagnostics'].includes(action)){cache.set(key,{at:Date.now(),value:result});if(cache.size>80)cache.delete(cache.keys().next().value);}return result;}catch(e){last=e;if(opts.signal?.aborted)throw e;if(e.name==='AbortError')last=Error('Waktu tunggu Apps Script habis.');if(attempt>=CONFIG.backend.maxRetries||e.retryable!==true||e.retryAfterMs>2000)break;await new Promise(r=>setTimeout(r,500*2**attempt));}finally{clearTimeout(t);opts.signal?.removeEventListener('abort',abort);}}if(old&&!opts.fresh&&Date.now()-old.at<3600000)return {...old.value,meta:{...old.value.meta,stale:true,cached:true}};throw last;})();if(!opts.signal)inflight.set(key,work);try{return await work;}finally{inflight.delete(key);}}
export function clearCache(){cache.clear();}
export function debug(scope,error){if(CONFIG.debug)console.warn('[CulinaFlow:'+scope+']',error?.code||error?.name||'error');}

/*
FIREBASE REALTIME DATABASE SECURITY RULES
Copy only the JSON block below into Firebase Console > Realtime Database > Rules.
The user UID and verified-email gates apply to reads, writes, and deletes.
Record-level rules validate required fields; additional application fields remain private.
Review and tighten field-level constraints for your deployment.

{
  "rules": {
    ".read": false,
    ".write": false,
    "users": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid && auth.token.email_verified === true",
        ".write": "auth != null && auth.uid === $uid && auth.token.email_verified === true",
        "recipes": {
          "$id": {
            ".validate": "newData.hasChildren(['name','category','servings']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('category').isString() && newData.child('category').val().length <= 250 && newData.child('servings').isNumber() && newData.child('servings').val() > 0"
          }
        },
        "favoriteRecipes": {
          "$id": {
            ".validate": "newData.hasChildren(['name','source','providerId']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('source').isString() && newData.child('source').val().length <= 250 && newData.child('providerId').isString() && newData.child('providerId').val().length <= 250"
          }
        },
        "experiments": {
          "$id": {
            ".validate": "newData.hasChildren(['name','status']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('status').isString() && newData.child('status').val().length <= 250"
          }
        },
        "formulations": {
          "$id": {
            ".validate": "newData.hasChildren(['name','experimentId','batch']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('experimentId').isString() && newData.child('experimentId').val().length <= 250 && newData.child('batch').isNumber() && newData.child('batch').val() > 0"
          }
        },
        "experimentResults": {
          "$id": {
            ".validate": "newData.hasChildren(['name','experimentId']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('experimentId').isString() && newData.child('experimentId').val().length <= 250"
          }
        },
        "sensoryEvaluations": {
          "$id": {
            ".validate": "newData.hasChildren(['name','evaluator','scale','criteria']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('evaluator').isString() && newData.child('evaluator').val().length <= 250 && newData.child('scale').isNumber() && newData.child('criteria').hasChildren() && (newData.child('scale').val() == 5 || newData.child('scale').val() == 7 || newData.child('scale').val() == 9 || newData.child('scale').val() == 10)"
          }
        },
        "comparisons": {
          "$id": {
            ".validate": "newData.hasChildren(['name','summary']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('summary').isString() && newData.child('summary').val().length <= 250"
          }
        },
        "pantry": {
          "$id": {
            ".validate": "newData.hasChildren(['name','stock','unit']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('stock').isNumber() && newData.child('unit').isString() && newData.child('unit').val().length <= 250 && newData.child('stock').val() >= 0"
          }
        },
        "ingredientUsage": {
          "$id": {
            ".validate": "newData.hasChildren(['name','delta','unit']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('delta').isNumber() && newData.child('unit').isString() && newData.child('unit').val().length <= 250"
          }
        },
        "mealPlans": {
          "$id": {
            ".validate": "newData.hasChildren(['name','date','meal','servings']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('date').isString() && newData.child('date').val().length <= 250 && newData.child('meal').isString() && newData.child('meal').val().length <= 250 && newData.child('servings').isNumber() && newData.child('servings').val() > 0"
          }
        },
        "shoppingLists": {
          "$id": {
            ".validate": "newData.hasChildren(['name','qty','unit']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('qty').isNumber() && newData.child('unit').isString() && newData.child('unit').val().length <= 250 && newData.child('qty').val() > 0"
          }
        },
        "cookingSessions": {
          "$id": {
            ".validate": "newData.hasChildren(['name','recipeId']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('recipeId').isString() && newData.child('recipeId').val().length <= 250"
          }
        },
        "nutritionRecords": {
          "$id": {
            ".validate": "newData.hasChildren(['name','servings']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('servings').isNumber() && newData.child('servings').val() > 0"
          }
        },
        "costCalculations": {
          "$id": {
            ".validate": "newData.hasChildren(['name','servings','result']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('servings').isNumber() && newData.child('result').hasChildren() && newData.child('servings').val() > 0"
          }
        },
        "activityLogs": {
          "$id": {
            ".validate": "newData.hasChildren(['name','at']) && newData.child('name').isString() && newData.child('name').val().length <= 250 && newData.child('at').isNumber()"
          }
        },
        "diagnostics": {
          "$id": {
            ".validate": "newData.hasChildren(['at']) && newData.child('at').isNumber()"
          }
        },
        "recipeVersions": {
          "$recipeId": {
            "$versionId": {
              ".validate": "newData.hasChildren(['name','category','servings']) && newData.child('name').isString() && newData.child('servings').isNumber() && newData.child('servings').val() > 0"
            }
          }
        },
        "settings": {
          ".validate": "newData.hasChildren(['currency','language']) && newData.child('currency').isString() && newData.child('language').isString()"
        },
        "profile": {
          ".validate": "newData.hasChildren(['displayName','email']) && newData.child('displayName').isString() && newData.child('email').val() == auth.token.email"
        },
        "$other": {
          ".validate": false
        }
      }
    }
  }
}
*/

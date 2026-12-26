const $=id=>document.getElementById(id);
let mode='login';
const csrf=()=>document.cookie.split(';').map(s=>s.trim()).find(s=>s.startsWith('csrf='))?.split('=')[1]??'';
async function api(path,method='GET',body){
  const r=await fetch('/api/'+path,{method,...(body?{headers:{'Content-Type':'application/json','X-CSRF-Token':csrf()},body:JSON.stringify(body)}:{})});
  const data=await r.json();if(!r.ok)throw Error(data.error);return data;
}
function report(text){$('message').textContent=text;}
function show(user){$('guest').hidden=!!user;$('account').hidden=!user;if(user){$('email').textContent=user.email;$('role').textContent=user.role;}$('admin-result').textContent='';}
function tab(value){mode=value;const login=value==='login';$('login-tab').setAttribute('aria-pressed',String(login));$('register-tab').setAttribute('aria-pressed',String(!login));$('form-title').textContent=login?'Sign in':'Create account';$('submit').textContent=$('form-title').textContent;const p=$('form').elements.password;p.autocomplete=login?'current-password':'new-password';p.minLength=login?1:12;report('');}
$('login-tab').addEventListener('click',()=>tab('login'));$('register-tab').addEventListener('click',()=>tab('register'));
$('form').addEventListener('submit',async e=>{e.preventDefault();$('submit').disabled=true;try{const data=Object.fromEntries(new FormData(e.target));const result=await api(mode,'POST',data);e.target.elements.password.value='';if(mode==='register'){tab('login');report('Account created. Sign in to continue.');}else{show(result.user);report('Signed in successfully.');}}catch(e){report(e.message);}finally{$('submit').disabled=false;}});
$('logout').addEventListener('click',async()=>{try{await api('logout','POST',{});show(null);$('form').reset();report('Signed out.');}catch(e){report(e.message);}});
$('admin').addEventListener('click',async()=>{try{$('admin-result').textContent=JSON.stringify(await api('admin/users'),null,2);}catch(e){$('admin-result').textContent=e.message;}});
api('me').then(data=>show(data.user)).catch(e=>report(e.message));

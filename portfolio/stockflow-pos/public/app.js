const el=id=>document.getElementById(id);
const money=c=>new Intl.NumberFormat('en-AE',{style:'currency',currency:'AED'}).format(c/100);
const cart=new Map(); let products=[];
async function api(path,body){
  const r=await fetch('/api/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await r.json(); if(!r.ok) throw new Error(data.error||'Request failed'); return data;
}
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function report(text){el('message').textContent=text;}
function button(text,action,cls){const b=node('button',text,cls);b.type='button';b.addEventListener('click',action);return b;}
function renderProducts(){
  const tbody=el('products');tbody.replaceChildren();
  const q=el('search').value.toLowerCase();
  for(const p of products.filter(p=>(p.name+' '+p.sku).toLowerCase().includes(q))){
    const row=node('tr'), title=node('td',p.name), price=node('td',money(p.price_cents)), stock=node('td'), actions=node('td');
    title.append(node('span',p.sku,'sku')); stock.append(node('span',String(p.stock),p.stock<=p.reorder_level?'low':''));
    const add=button('Add',()=>{cart.set(p.id,(cart.get(p.id)||0)+1);renderProducts();renderCart();}); add.disabled=(cart.get(p.id)||0)>=p.stock;
    actions.append(add,button('+ Stock',async()=>{const v=prompt('Units to receive','1');if(v===null)return;try{await api('products/'+p.id+'/restock',{quantity:Number(v)});await refresh();report('Stock received.');}catch(e){report(e.message);}},'secondary'));
    row.append(title,price,stock,actions);tbody.append(row);
  }
}
function renderCart(){el('cart').replaceChildren();let total=0;for(const [id,qty] of cart){
  const p=products.find(x=>x.id===id);if(!p){cart.delete(id);continue;}
  const line=node('div',undefined,'line'), input=node('input');input.type='number';input.min='1';input.max=String(p.stock);input.value=qty;input.setAttribute('aria-label','Quantity for '+p.name);
  input.addEventListener('change',()=>{const n=Number(input.value);if(Number.isInteger(n)&&n>0&&n<=p.stock)cart.set(id,n);renderProducts();renderCart();});
  line.append(node('span',p.name),input,button('Remove',()=>{cart.delete(id);renderProducts();renderCart();},'secondary'));el('cart').append(line);total+=p.price_cents*qty;
}if(!cart.size)el('cart').append(node('p','Add a product to start a sale.'));el('total').textContent=money(total);el('checkout').disabled=!cart.size;}
async function refresh(){const [items,summary,sales]=await Promise.all([api('products'),api('summary'),api('sales')]);products=items;el('stats').replaceChildren();for(const [label,value] of [['Products',summary.products],['Low stock',summary.low_stock],['Sales',summary.sales],['Revenue',money(summary.revenue_cents)]]){const div=node('div',undefined,'stat');div.append(node('span',label),node('strong',String(value)));el('stats').append(div);}el('sales').replaceChildren();for(const sale of sales){const tr=node('tr');for(const v of ['#'+sale.id,sale.created_at,money(sale.total_cents)])tr.append(node('td',v));el('sales').append(tr);}renderProducts();renderCart();}
el('search').addEventListener('input',renderProducts);el('refresh').addEventListener('click',()=>refresh().catch(e=>report(e.message)));
el('product-form').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target);try{await api('products',{sku:f.get('sku'),name:f.get('name'),price_cents:Math.round(Number(f.get('price'))*100),stock:Number(f.get('stock')),reorder_level:Number(f.get('reorder'))});e.target.reset();await refresh();report('Product added.');}catch(e){report(e.message);}});
el('checkout').addEventListener('click',async()=>{el('checkout').disabled=true;try{const sale=await api('sales',{items:[...cart].map(([product_id,quantity])=>({product_id,quantity}))});cart.clear();await refresh();report('Sale #'+sale.id+' completed.');}catch(e){report(e.message);renderCart();}});
refresh().catch(e=>report(e.message));

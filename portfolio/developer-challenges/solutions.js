// Interview practice: implementations favor explicit invariants and predictable complexity.
export function twoSum(nums,target) {
  const seen=new Map();
  for(let i=0;i<nums.length;i++){
    const needed=target-nums[i];if(seen.has(needed))return [seen.get(needed),i];
    seen.set(nums[i],i);
  }
  return null;
}
export function balancedBrackets(str){
  const stack=[],pairs={')':'(',']':'[','}':'{'};
  for(const c of str){
    if('([{'.includes(c))stack.push(c);
    else if(Object.hasOwn(pairs,c)&&stack.pop()!==pairs[c])return false;
  }
  return stack.length===0;
}
export function longestUniqueWindow(str){
  const chars=Array.from(str), last=new Map();let left=0,best=0;
  for(let right=0;right<chars.length;right++){left=Math.max(left,(last.get(chars[right])??-1)+1);last.set(chars[right],right);best=Math.max(best,right-left+1);}
  return best;
}
export function mergeIntervals(intervals){
  const sorted=intervals.map(([start,end])=>{if(!Number.isFinite(start)||!Number.isFinite(end)||start>end)throw new RangeError('Invalid interval');return [start,end];}).sort((a,b)=>a[0]-b[0]);
  const merged=[];
  for(const [start,end] of sorted){const prev=merged.at(-1);if(prev&&start<=prev[1])prev[1]=Math.max(prev[1],end);else merged.push([start,end]);}
  return merged;
}
export function shortestPath(graph,start,goal){
  if(!graph.has(start)||!graph.has(goal))return null;
  const queue=[start],parent=new Map([[start,null]]);
  for(let i=0;i<queue.length;i++){
    const current=queue[i];
    if(current===goal){const path=[];let v=goal;while(v!==null){path.push(v);v=parent.get(v);}return path.reverse();}
    for(const n of graph.get(current)??[]){if(graph.has(n)&&!parent.has(n)){parent.set(n,current);queue.push(n);}}
  }
  return null;
}
export class LRUCache{
  #cache=new Map();
  constructor(capacity){if(!Number.isInteger(capacity)||capacity<1)throw new RangeError('Positive integer capacity required');this.capacity=capacity;}
  get(key){if(!this.#cache.has(key))return undefined;const value=this.#cache.get(key);this.#cache.delete(key);this.#cache.set(key,value);return value;}
  set(key,value){this.#cache.delete(key);this.#cache.set(key,value);if(this.#cache.size>this.capacity)this.#cache.delete(this.#cache.keys().next().value);return this;}
}
export function groupTransactions(records){
  const result=new Map();
  for(const {category,amount_cents} of records){
    if(typeof category!=='string'||!Number.isSafeInteger(amount_cents))throw new TypeError('Invalid transaction');
    const sum=(result.get(category)??0)+amount_cents;
    if(!Number.isSafeInteger(sum))throw new RangeError('Total exceeds safe integer range');
    result.set(category,sum);
  }
  return result;
}
export async function mapWithConcurrency(items,limit,worker){
  if(!Number.isInteger(limit)||limit<1)throw new RangeError('Positive integer limit required');
  const results=new Array(items.length);let next=0,failed=false,firstError;
  async function run(){
    while(!failed&&next<items.length){
      const i=next++;
      try{results[i]=await worker(items[i],i);}catch(e){if(!failed){failed=true;firstError=e;}}
    }
  }
  await Promise.all(Array.from({length:Math.min(limit,items.length)},run));
  if(failed)throw firstError;
  return results;
}
export function paginate(items,page,limit){
  if(!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(limit)||limit<1||limit>100)throw new RangeError('Invalid pagination');
  return {items:items.slice((page-1)*limit,page*limit),total:items.length,page,limit,pages:Math.ceil(items.length/limit)};
}
export function topologicalSort(graph){
  const indegree=new Map([...graph.keys()].map(key=>[key,0]));
  for(const nodes of graph.values())for(const n of nodes){if(!indegree.has(n))throw new Error('Unknown dependency');indegree.set(n,indegree.get(n)+1);}
  const queue=[...indegree].filter(([,n])=>n===0).map(([k])=>k);
  for(let i=0;i<queue.length;i++)for(const n of graph.get(queue[i])){indegree.set(n,indegree.get(n)-1);if(indegree.get(n)===0)queue.push(n);}
  if(queue.length!==graph.size)throw new Error('Cycle detected');
  return queue;
}

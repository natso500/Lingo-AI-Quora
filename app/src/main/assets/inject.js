(() => {
  if (window.__lingoQuora) return;
  const queue = [], records = new Map(), attached = new WeakMap(); let seq = 0;
  const style = document.createElement('style');
  style.textContent = `
.lingo-tools{display:flex;gap:8px;align-items:center;margin:10px 0 14px;flex-wrap:wrap;font:500 14px system-ui}
.lingo-btn{background:linear-gradient(135deg,#b9adff,#a1eee2);color:#211b39;border:1px solid #a99aff;border-radius:22px;padding:8px 16px;box-shadow:0 3px 12px #6850d91a;font:650 14px system-ui;cursor:pointer;min-height:44px}
.lingo-btn:disabled{opacity:.65}.lingo-note{font:13px/1.6 system-ui;color:#7660a9;flex:1;overflow-wrap:anywhere}
.lingo-inline{display:block;box-sizing:border-box;margin:14px 0 22px;padding:0;border:0;background:transparent;box-shadow:none;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.75;text-align:start;unicode-bidi:isolate;color:inherit;font-family:inherit;font-size:inherit}
.lingo-inline[dir="rtl"]{text-align:right}.lingo-inline[dir="ltr"]{text-align:left}.lingo-inline[hidden],.lingo-source-hidden{display:none!important}
@media(prefers-color-scheme:dark){.lingo-note{color:#c7baff}}`;
  (document.head || document.documentElement).append(style);
  const own = '.lingo-tools,.lingo-inline';
  const block = 'h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,[role="heading"],div';
  const content = '[class*="puppeteer_test_answer_content"],[class*="puppeteer_test_question_content"],[data-testid="answer-content"],[data-testid="post-content"]';
  const title = '[class*="puppeteer_test_question_title"],[data-testid="question-title"],h1,h2,[role="heading"]';
  const clean = e => !e.closest(own) && !e.closest('button,nav,footer,[role="button"],[aria-hidden="true"]') && e.getClientRects().length>0;
  function parts(root) {
    let candidates = [...root.querySelectorAll(block)].filter(e=>clean(e) && (e.innerText||'').trim() && !e.querySelector('img,video,iframe,table,svg') && ![...e.querySelectorAll(block)].some(x=>clean(x)&&(x.innerText||'').trim()));
    // A single plain-text container (no block descendants) is also a valid block.
    if(!candidates.length && clean(root) && !root.querySelector('img,video,iframe,table,svg,button,nav,footer')) candidates=[root];
    return candidates.map(el=>({el,text:(el.innerText||'').trim()})).filter(x=>x.text.length>0);
  }
  function add(root) {
    if(!root.isConnected||attached.has(root)||root.closest(own)||!(root.innerText||'').trim())return;
    const bar=document.createElement('div');bar.className='lingo-tools';
    const b=document.createElement('button');b.type='button';b.className='lingo-btn';b.textContent='✦ ترجمة AI';
    const note=document.createElement('span');note.className='lingo-note';note.dir='auto';note.setAttribute('aria-live','polite');bar.append(b,note);root.insertAdjacentElement('afterend',bar);
    const r={root,bar,b,note,parts:[],rendered:[],done:false,visible:true};attached.set(root,r);
    b.addEventListener('click',e=>{
      e.preventDefault();e.stopPropagation();if(!e.isTrusted)return;
      if(r.done){r.visible=!r.visible;for(const x of r.rendered){x.out.hidden=!r.visible;x.el.classList.toggle('lingo-source-hidden',r.visible&&r.mode==='only');}b.textContent=r.visible?'إخفاء الترجمة':'✦ إظهار الترجمة';return;}
      const ps=parts(root);const total=ps.reduce((sum,x)=>sum+x.text.length,0);
      if(!ps.length||total>20000||ps.length>150||ps.some(x=>x.text.length>12000)){note.textContent='افتح المنشور أو حدد جزءًا أقصر للترجمة.';return;}
      r.parts=ps;const id=String(++seq);records.set(id,r);queue.push({id,blocks:ps.map((x,i)=>({id:i,text:x.text}))});b.disabled=true;b.textContent='جارٍ الترجمة…';note.textContent='';
    });
  }
  function scan(){
    const specific=[...document.querySelectorAll(content)].filter(e=>!e.parentElement?.closest(content));
    const roots=specific.length?specific:[...document.querySelectorAll('article,[role="article"]')].filter(e=>!e.parentElement?.closest('article,[role="article"]'));
    const titles=[...document.querySelectorAll(title)].filter(e=>!roots.some(r=>r.contains(e))&&clean(e)&&!!e.closest('article,[role="article"],main,[class*="q-box"]'));
    [...new Set([...roots,...titles.filter(e=>e.matches('[class*="puppeteer_test_question_title"],[data-testid="question-title"]'))])].slice(0,150).forEach(add);
    for(const [id,r] of records)if(!r.root.isConnected)records.delete(id);
  }
  let timer;new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(scan,250);}).observe(document.body||document.documentElement,{childList:true,subtree:true});scan();
  window.__lingoQuora={
    take(){return queue.shift()||null;},
    finish(id,payload,error,mode){
      const r=records.get(id);if(!r)return;records.delete(id);r.b.disabled=false;
      const fail=msg=>{r.note.textContent=msg;r.b.textContent='إعادة المحاولة';};
      if(error){fail(payload);return;}
      let rows;try{rows=JSON.parse(payload);}catch(e){fail('صيغة الترجمة غير صالحة');return;}
      if(!Array.isArray(rows)||rows.length!==r.parts.length||new Set(rows.map(x=>x.id)).size!==rows.length||rows.some(x=>!Number.isInteger(x.id)||x.id<0||x.id>=r.parts.length||typeof x.text!=='string'||!x.text.trim())){fail('لم تكتمل ترجمة الفقرات');return;}
      if(r.parts.some(x=>!x.el.isConnected||(x.el.innerText||'').trim()!==x.text)){fail('تغير المنشور. أعد المحاولة.');return;}
      for(const row of rows){const el=r.parts[row.id].el;const out=document.createElement(el.matches('li')?'li':'div');out.className='lingo-inline';out.dir='auto';out.textContent=row.text;const emphasis=el.querySelector("strong,b,em,i");const css=getComputedStyle(emphasis&&(emphasis.innerText||"").trim()===r.parts[row.id].text?emphasis:el);out.style.fontSize=css.fontSize;out.style.fontWeight=css.fontWeight;out.style.fontStyle=css.fontStyle;out.style.fontFamily=css.fontFamily;out.style.color=css.color;if(el.matches('li')){out.style.listStyleType='none';out.style.counterIncrement='list-item 0';}if(el===r.root)r.bar.insertAdjacentElement('beforebegin',out);else el.insertAdjacentElement('afterend',out);r.rendered.push({el,out});el.classList.toggle('lingo-source-hidden',mode==='only');}
      r.done=true;r.mode=mode;r.visible=true;r.b.textContent='إخفاء الترجمة';r.note.textContent='';
    }
  };
})();

(() => {
  if (window.__lingoQuora) return;
  const queue = [], records = new Map(); let seq = 0;
  const style = document.createElement('style');
  style.textContent = `.lingo-tools{display:flex;gap:8px;align-items:center;margin:12px 0;flex-wrap:wrap;font:500 14px system-ui}.lingo-btn{background:linear-gradient(135deg,#a99aff,#8ce5dc);color:#18152e;border:1px solid #a99aff;border-radius:16px;padding:10px 16px;box-shadow:0 4px 14px #6850d922;font-weight:650;cursor:pointer;min-height:44px}.lingo-btn:disabled{opacity:.65}.lingo-result{margin:12px 0;padding:16px;border:1px solid #b9b0ef;border-radius:20px;background:linear-gradient(135deg,#f8f6ff,#eefaf8);color:#211b35;box-shadow:0 6px 24px #29234a12;white-space:pre-wrap;overflow-wrap:anywhere;font:16px/1.85 system-ui}.lingo-result[hidden]{display:none!important}@media(prefers-color-scheme:dark){.lingo-result{background:linear-gradient(135deg,#30334b,#1e343a);color:#f0ebff;border-color:#565775}}`;
  (document.head || document.documentElement).append(style);
  function add(el) {
    if (!el.isConnected || el.closest('.lingo-tools,.lingo-result') || el.dataset.lingoAttached || el.querySelector('[data-lingo-attached]')) return;
    if ((el.innerText || '').trim().length < 45) return;
    el.dataset.lingoAttached = '1';
    const bar = document.createElement('div'); bar.className = 'lingo-tools';
    const b = document.createElement('button'); b.className = 'lingo-btn'; b.type='button'; b.textContent='✦ ترجمة AI';
    const result = document.createElement('div'); result.className='lingo-result'; result.hidden=true; result.dir='auto'; result.setAttribute('aria-live','polite');
    bar.append(b); el.insertAdjacentElement('afterend',bar); bar.insertAdjacentElement('afterend',result);
    b.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      if (!e.isTrusted) return;
      if (result.dataset.done) { const hide = !result.hidden; result.hidden=hide; el.hidden=!hide && result.dataset.mode==='only'; b.textContent=hide?'✦ إظهار الترجمة':'إظهار الأصل'; return; }
      const text=(el.innerText||'').trim();
      if(text.length>20000){result.hidden=false;result.textContent='النص طويل؛ حدد جزءًا منه للترجمة.';return;}
      const id=String(++seq); records.set(id,{el,b,result}); queue.push({id,text}); b.disabled=true; b.textContent='جارٍ الترجمة…';
    });
  }
  function scan(){
    // Prefer known content containers, otherwise semantic articles. Selectors are best-effort.
    const specific=[...document.querySelectorAll('[class*="puppeteer_test_answer_content"], [class*="puppeteer_test_question_content"], [data-testid="answer-content"], [data-testid="post-content"]')];
    (specific.length?specific:[...document.querySelectorAll('article,[role="article"]')]).slice(0,150).forEach(add);
    for(const [id,r] of records) if(!r.el.isConnected) records.delete(id);
  }
  let timer; const observer=new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(scan,250);});
  observer.observe(document.body||document.documentElement,{childList:true,subtree:true}); scan();
  window.__lingoQuora={
    take(){return queue.shift()||null;},
    finish(id,text,error,mode){const r=records.get(id); if(!r)return; records.delete(id);r.b.disabled=false;r.result.hidden=false;r.result.textContent=text;r.b.textContent=error?'إعادة المحاولة':'إظهار الأصل';if(!error){r.result.dataset.done='1';r.result.dataset.mode=mode;r.el.hidden=mode==='only';}}
  };
})();

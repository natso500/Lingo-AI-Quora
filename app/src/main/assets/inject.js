(() => {
  if (window.__lingoQuora) return;
  const queue=[], records=new Map(), cards=new Set(); let seq=0;
  const content='[class*="puppeteer_test_answer_content"],[class*="puppeteer_test_question_content"],[data-testid="answer-content"],[data-testid="post-content"]';
  const title='[class*="puppeteer_test_question_title"],[data-testid="question-title"],h1,h2,[role="heading"]';
  const strongTitle='[class*="puppeteer_test_question_title"],[data-testid="question-title"]';
  const article='article,[role="article"],[data-testid="feed-item"],[data-testid="answer-card"],[class*="puppeteer_test_answer_card"]';
  const own='.lingo-tools,.lingo-inline,.lingo-more';
  const block='h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,[role="heading"],div';
  const ignore='button,nav,footer,[role="button"],[aria-hidden="true"],script,style';
  const style=document.createElement('style');style.textContent=`
.lingo-tools{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:2px 0 6px;font:500 12px system-ui}
.lingo-btn{border:0;background:transparent;color:inherit;padding:0 4px;min-height:44px;cursor:pointer;font:600 12px system-ui;display:inline-flex;align-items:center;justify-content:center}
.lingo-btn span{border:1px solid #a99aff80;background:#b9adff20;border-radius:16px;padding:4px 9px;color:inherit;white-space:nowrap}
.lingo-btn:disabled{opacity:.55}.lingo-note{font:12px/1.5 system-ui;flex:1;overflow-wrap:anywhere;color:inherit}
.lingo-inline{display:block;box-sizing:border-box;margin:10px 0 18px;padding:0;border:0;background:transparent;box-shadow:none;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.75;text-align:start;unicode-bidi:isolate;color:inherit;font-family:inherit;font-size:inherit}
.lingo-inline[dir="rtl"]{text-align:right}.lingo-inline[dir="ltr"]{text-align:left}.lingo-inline[hidden],.lingo-source-hidden{display:none!important}
.lingo-folded{max-height:var(--lingo-height)!important;overflow:hidden!important;position:relative!important}
.lingo-more{appearance:none;background:none;border:0;color:#3867b5;font:600 14px system-ui;padding:8px 0;cursor:pointer;min-height:44px;display:block}
@media(prefers-color-scheme:dark){.lingo-more{color:#a9bfff}}
`; (document.head||document.documentElement).append(style);
  const norm=s=>String(s||'').replace(/\s+/g,' ').trim();
  const visible=e=>!!e&&e.isConnected&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
  const clean=e=>visible(e)&&!e.closest(own)&&!e.closest(ignore);
  const moreLabel=s=>/^(?:\(?\s*(?:more|read more|see more|show more|view more|continue reading|read full answer|show full answer|expand|عرض المزيد|قراءة المزيد|اقرأ المزيد|إظهار المزيد|المزيد|متابعة القراءة)\s*\)?)[.…»›\s]*$/i.test(norm(s));
  function isMore(e){return moreLabel(e.getAttribute('aria-label')||e.innerText||e.textContent)||e.matches('[data-testid="read-more"],[data-testid="show-more"],[class*="puppeteer_test_read_more"]');}
  function localControl(e){const a=e.closest('a[href]');if(!a)return true;const href=a.getAttribute('href')||'';return href==='#'||href.startsWith('#');}
  function controls(r){return [...r.card.querySelectorAll('button,[role="button"],a,span[tabindex],span[onclick],span[class*="cursor"],[data-testid="read-more"],[data-testid="show-more"],[class*="puppeteer_test_read_more"]')].filter(e=>visible(e)&&!e.closest(own)&&isMore(e)&&!e.closest(strongTitle)&&!e.closest('nav,footer')&&(r.body.contains(e)||e.parentElement===r.body.parentElement||e.parentElement?.parentElement===r.body.parentElement));}
  function sourceText(el){const copy=el.cloneNode(true);copy.querySelectorAll(own+','+ignore+',a,[data-testid="read-more"],[data-testid="show-more"],[class*="puppeteer_test_read_more"]').forEach(e=>{if(e.matches(own+','+ignore)||isMore(e))e.remove();});return (copy.textContent||'').trim();}
  function parts(root){
    const semantic='h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,[role="heading"]';
    const candidates=[...root.querySelectorAll(block)].filter(e=>clean(e)&&!isMore(e)&&sourceText(e)&&!e.querySelector('img,video,iframe,table,svg')&&!Array.from(e.querySelectorAll(block)).some(x=>clean(x)&&!isMore(x)&&sourceText(x)));
    const ps=candidates.filter(e=>!e.closest(semantic)||e===e.closest(semantic)||!candidates.includes(e.closest(semantic)));
    if(!ps.length&&clean(root)&&sourceText(root)&&!root.querySelector('img,video,iframe,table,svg'))ps.push(root);
    return ps.map(el=>({el,text:sourceText(el)})).filter(x=>x.text&&!moreLabel(x.text));
  }
  const rootsIn=e=>[...e.querySelectorAll(content)].filter(x=>!x.parentElement?.closest(content));
  function findTitle(card,body){return [...card.querySelectorAll(strongTitle),...card.querySelectorAll(title)].find(e=>!body.contains(e)&&!e.closest(own)&&visible(e)&&sourceText(e))||null;}
  function identify(body){
    let card=body.closest(article), t=card&&findTitle(card,body);
    if(card&&rootsIn(card).length>1)card=null;
    if(!card||!t){let p=body.parentElement;for(let i=0;p&&i<9;i++,p=p.parentElement){if(p.matches('main,body,html,[role="main"]'))break;const rs=rootsIn(p);if(rs.length>1)break;const match=findTitle(p,body);if(match){card=p;t=match;break;}}}
    if(!card){card=body.parentElement||body; if(rootsIn(card).length>1)card=body;}
    return {card,body,title:t||findTitle(card,body)};
  }
  function currentBody(r){if(r.body.isConnected&&r.card.contains(r.body))return r.body;const rs=rootsIn(r.card);return rs.length===1?rs[0]:null;}
  function setButton(r,s){r.label.textContent=s;r.b.setAttribute('aria-label',s);}
  function fullParts(r){const body=currentBody(r);if(!body)return [];r.body=body;if(r.bar&&!r.bar.isConnected)body.insertAdjacentElement('beforebegin',r.bar);const t=findTitle(r.card,body)||r.title;const all=parts(body);if(t&&t.isConnected&&!body.contains(t)&&sourceText(t))all.unshift({el:t,text:sourceText(t),title:true});return all;}
  function fitFold(r){if(!r.fold||r.expanded||!r.body.isConnected)return;const previews=r.rendered.filter(x=>!x.title&&x.preview);if(!previews.length)return;const last=previews[previews.length-1];const base=r.body.getBoundingClientRect();const bottom=Math.max(last.el.getBoundingClientRect().bottom,last.out.hidden?0:last.out.getBoundingClientRect().bottom);if(bottom>base.top)r.body.style.setProperty('--lingo-height',Math.ceil(bottom-base.top+5)+'px');}
  function fold(r){if(!r.fold||!r.body.isConnected)return;if(r.body===r.card||r.parts.some(x=>!x.title&&x.el===r.body))return; if(!r.more){r.more=document.createElement('button');r.more.type='button';r.more.className='lingo-more';r.more.textContent='عرض المزيد';r.more.setAttribute('aria-expanded','false');r.body.insertAdjacentElement('afterend',r.more);r.more.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();r.expanded=!r.expanded;r.body.classList.toggle('lingo-folded',!r.expanded);r.more.textContent=r.expanded?'عرض أقل':'عرض المزيد';r.more.setAttribute('aria-expanded',String(r.expanded));if(!r.expanded)fitFold(r);});}r.expanded=false;r.body.classList.add('lingo-folded');fitFold(r);}
  function toggle(r){r.visible=!r.visible;for(const x of r.rendered){x.out.hidden=!r.visible;x.el.classList.toggle('lingo-source-hidden',r.visible&&r.mode==='only');}setButton(r,r.visible?'إخفاء':'ترجمة');fitFold(r);}
  function splitPreview(r,before){
    const after=fullParts(r).filter(x=>!x.title), i=before.length-1, p=after[i];if(!p)return;
    const prefix=before[i].text.replace(/(?:\s*(?:…|\.{3}))\s*$/,'').trimEnd();
    if(!prefix||!p.text.startsWith(prefix)||p.text.length<=prefix.length+1)return;
    if(before.slice(0,i).some((x,j)=>norm(x.text)!==norm(after[j]?.text)))return;
    const el=p.el;if(el.querySelector('a,button,[role="button"],img,video,iframe,table,svg,ul,ol,li,div,p')||el.matches('li,pre'))return;
    const raw=el.textContent||'', offset=raw.indexOf(prefix);if(offset<0)return;
    let cut=offset+prefix.length;if(/\w/.test(raw[cut-1]||'')&&/\w/.test(raw[cut]||''))return;
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;while((n=walker.nextNode())){if(cut<=n.length)break;cut-=n.length;}if(!n)return;
    const tail=document.createRange();tail.setStart(n,cut);tail.setEnd(el,el.childNodes.length);
    const rest=tail.extractContents();if(!norm(rest.textContent))return;
    if(el===r.body){const first=document.createElement('div'), next=document.createElement('div');while(el.firstChild)first.append(el.firstChild);next.append(rest);el.append(first,next);}
    else{const next=el.cloneNode(false);next.removeAttribute('id');next.append(rest);el.insertAdjacentElement('afterend',next);}
  }
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function start(r){
    r.b.disabled=true;setButton(r,'جارٍ التحضير…');r.note.textContent='';
    let before=fullParts(r).filter(x=>!x.title);let previewCount=before.length;
    let more=controls(r);let expanded=false;
    if(more.length){
      // Only click a genuine, local expansion control; never follow a link to another post or bypass gated content.
      let rounds=0;
      while(more.length&&rounds++<4){const c=more.find(localControl);if(!c)throw Error('افتح المنشور الكامل لترجمته؛ الرابط ينقلك إلى صفحة أخرى.');const old=fullParts(r).filter(x=>!x.title).map(x=>norm(x.text)).join(' ');c.click();let changed=false, stable=0, last='';
        for(let i=0;i<25;i++){await sleep(200);if(!r.card.isConnected)throw Error('تغير المنشور، حاول مرة أخرى.');const now=fullParts(r).filter(x=>!x.title).map(x=>norm(x.text)).join(' ');const remaining=controls(r);if(now.length>old.length||now!==old&&now.length>=old.length){changed=true;stable=now===last?stable+1:0;if(stable>=2)break;}last=now;}
        if(!changed)throw Error('لم يفتح Quora بقية المنشور. افتحه يدويًا ثم أعد المحاولة.');expanded=true;more=controls(r);
      }
      if(more.length)throw Error('بقي جزء غير متاح من المنشور. افتحه بالكامل ثم أعد المحاولة.');
    }
    if(expanded&&before.length)splitPreview(r,before);
    const ps=fullParts(r);const total=ps.reduce((sum,x)=>sum+x.text.length,0);
    if(!ps.length||total>20000||ps.length>150||ps.some(x=>x.text.length>12000))throw Error('المنشور طويل جدًا أو لم يمكن قراءته بالكامل.');
    r.parts=ps;let index=0;const bodyCount=ps.filter(x=>!x.title).length;r.fold=expanded&&previewCount>0&&bodyCount>previewCount;r.expanded=!r.fold;
    for(const p of ps)p.preview=!p.title&&index++<previewCount;
    // Fold the original body immediately while the translation runs; expand if its markup cannot safely be folded.
    if(r.fold){r.rendered=ps.filter(p=>!p.title&&p.preview).map(p=>({el:p.el,out:{hidden:true},preview:true}));fold(r);r.rendered=[];}
    const id=String(++seq);records.set(id,r);queue.push({id,blocks:ps.map((x,i)=>({id:i,text:x.text}))});setButton(r,'جارٍ الترجمة…');
  }
  function add(r){
    if(!r.body.isConnected||!sourceText(r.body)||[...cards].some(x=>x.card===r.card||x.body===r.body))return;
    const bar=document.createElement('div');bar.className='lingo-tools';const b=document.createElement('button');b.type='button';b.className='lingo-btn';const label=document.createElement('span');b.append(label);const note=document.createElement('span');note.className='lingo-note';note.dir='auto';note.setAttribute('aria-live','polite');bar.append(b,note);r.body.insertAdjacentElement('beforebegin',bar);
    Object.assign(r,{bar,b,label,note,parts:[],rendered:[],done:false,visible:true,expanded:true});setButton(r,'✦ ترجمة');cards.add(r);
    b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(!e.isTrusted||b.disabled)return;if(r.done){toggle(r);return;}start(r).catch(err=>{r.b.disabled=false;setButton(r,'إعادة المحاولة');r.note.textContent=err.message;});});
  }
  function scan(){for(const r of cards){if(!r.card.isConnected||(!r.body.isConnected&&!currentBody(r))){r.bar.remove();r.more?.remove();cards.delete(r);}}for(const [id,r] of records)if(!cards.has(r))records.delete(id);
    const roots=[...document.querySelectorAll(content)].filter(e=>!e.parentElement?.closest(content));const list=roots.length?roots:[...document.querySelectorAll(article)].filter(e=>!e.parentElement?.closest(article));list.slice(0,150).forEach(body=>add(identify(body)));}
  let timer;new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(scan,200);}).observe(document.body||document.documentElement,{childList:true,subtree:true});window.addEventListener('resize',()=>cards.forEach(fitFold));scan();
  window.__lingoQuora={take(){return queue.shift()||null;},finish(id,payload,error,mode){const r=records.get(id);if(!r)return;records.delete(id);r.b.disabled=false;const fail=msg=>{r.note.textContent=msg;setButton(r,'إعادة المحاولة');r.body.classList.remove('lingo-folded');r.more?.remove();r.more=null;r.fold=false;};if(error){fail(payload);return;}let rows;try{rows=JSON.parse(payload);}catch(e){fail('صيغة الترجمة غير صالحة');return;}
    if(!Array.isArray(rows)||rows.length!==r.parts.length||new Set(rows.map(x=>x.id)).size!==rows.length||rows.some(x=>!Number.isInteger(x.id)||x.id<0||x.id>=r.parts.length||typeof x.text!=='string'||!x.text.trim())){fail('لم تكتمل ترجمة الفقرات');return;}
    if(r.parts.some(x=>!x.el.isConnected||sourceText(x.el)!==x.text)){fail('تغير المنشور. أعد المحاولة.');return;}
    for(const row of rows){const p=r.parts[row.id],el=p.el;const out=document.createElement(el.matches('li')?'li':'div');out.className='lingo-inline';out.dir='auto';out.textContent=row.text;const emphasis=el.querySelector('strong,b,em,i');const css=getComputedStyle(emphasis&&sourceText(emphasis)===p.text?emphasis:el);for(const k of ['fontSize','fontWeight','fontStyle','fontFamily','color'])out.style[k]=css[k];if(el.matches('li')){out.style.listStyleType='none';out.style.counterIncrement='list-item 0';}el.insertAdjacentElement('afterend',out);r.rendered.push({el,out,title:p.title,preview:p.preview});el.classList.toggle('lingo-source-hidden',mode==='only');}
    r.done=true;r.mode=mode;r.visible=true;setButton(r,'إخفاء');r.note.textContent='';fitFold(r);
  }};
})();

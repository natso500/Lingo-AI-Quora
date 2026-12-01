(() => {
  if (window.__lingoQuora) return;
  const queue=[], records=new Map(), cards=new Set(), comments=new Map(); let seq=0;
  const content='[class*="puppeteer_test_answer_content"],[class*="puppeteer_test_question_content"],[data-testid="answer-content"],[data-testid="post-content"]';
  const title='[class*="puppeteer_test_question_title"],[data-testid="question-title"],h1,h2,[role="heading"]';
  const strongTitle='[class*="puppeteer_test_question_title"],[data-testid="question-title"]';
  const article='article,[role="article"],[data-testid="feed-item"],[data-testid="answer-card"],[class*="puppeteer_test_answer_card"]';
  // Match comment text, never the entire thread or author/action container.
  const commentContent='[class*="puppeteer_test_comment_content"],[class*="puppeteer_test_comment_text"],[data-testid="comment-content"],[data-testid="comment-text"],[data-testid="comment-body"],.q-comment-content,.q-comment-text';
  const commentItem='[data-testid="comment"],[data-testid="comment-item"],[data-testid="reply"],[data-testid="reply-item"],[data-comment-id],[class*="puppeteer_test_comment_item"],[class*="puppeteer_test_comment_row"],[class*="CommentItem"],[class*="CommentRow"],.q-comment';
  const commentRegion='[data-testid="comments"],[data-testid="comment-list"],[data-testid="comment-thread"],[class*="puppeteer_test_comment_list"],[class*="puppeteer_test_comment_thread"],[aria-label="Comments" i],[aria-label="التعليقات"],[aria-label="تعليقات"]';
  const commentScope=commentContent+','+commentItem+','+commentRegion+', [data-lingo-comment-source]';
  const own='.lingo-tools,.lingo-inline,.lingo-more';
  const media='img,picture,video,audio,iframe,table,svg,canvas,object,embed,figure,[role="img"],[style*="background-image"]';
  const hasMedia=e=>e.matches(media)||!!e.querySelector(media);
  const block='h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,[role="heading"],div';
  const ignore='button,nav,footer,[role="button"],[aria-hidden="true"],script,style';
  const style=document.createElement('style');style.textContent=`
.lingo-tools{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:2px 0 6px;font:500 12px system-ui}
.lingo-btn{border:0;background:transparent;color:inherit;padding:0 4px;min-height:44px;cursor:pointer;font:600 12px system-ui;display:inline-flex;align-items:center;justify-content:center}
.lingo-btn span{border:1px solid #a99aff80;background:#b9adff20;border-radius:16px;padding:4px 9px;color:inherit;white-space:nowrap}
.lingo-btn:disabled{opacity:1;cursor:progress}.lingo-btn span{display:inline-flex;align-items:center;gap:6px}
.lingo-tools[aria-busy="true"] .lingo-btn span::before{content:"";display:inline-block;box-sizing:border-box;width:13px;height:13px;flex:none;border:2px solid #a99aff55;border-top-color:#8872e6;border-radius:50%;animation:lingo-spin .85s linear infinite}
.lingo-tools[aria-busy="true"] .lingo-btn span{background:#a99aff24;border-color:#a99aff99}
@keyframes lingo-spin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.lingo-tools[aria-busy="true"] .lingo-btn span::before{animation:none;border-color:#8872e6}}
.lingo-comment-tools{display:inline-flex;vertical-align:middle;margin:0 0 3px;gap:4px;max-width:100%}
.lingo-comment-tools .lingo-btn{font-size:11px;padding:0 2px;min-height:44px}
.lingo-comment-tools .lingo-btn span{padding:3px 7px;border-radius:12px}
.lingo-comment-tools .lingo-note{font-size:11px}
.lingo-comment-inline{margin:4px 0 6px;line-height:1.7}
.lingo-note{font:12px/1.5 system-ui;flex:1;overflow-wrap:anywhere;color:inherit}
.lingo-inline{display:block;box-sizing:border-box;margin:10px 0 18px;padding:0;border:0;background:transparent;box-shadow:none;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.75;text-align:start;unicode-bidi:isolate;color:inherit;font-family:inherit;font-size:inherit}
.lingo-inline[dir="rtl"]{text-align:right}.lingo-inline[dir="ltr"]{text-align:left}.lingo-inline[hidden],.lingo-source-hidden{display:none!important}
/* Reveal only translated text, never the source or media. */
.lingo-inline.lingo-reveal{animation:lingo-reveal .95s cubic-bezier(.22,.65,.35,1) var(--lingo-delay,0ms) both}
@keyframes lingo-reveal{from{opacity:0;clip-path:inset(0 0 100% 0)}to{opacity:1;clip-path:inset(0 0 0 0)}}
@media(prefers-reduced-motion:reduce){.lingo-inline.lingo-reveal{animation:none}}
.lingo-folded{max-height:var(--lingo-height)!important;overflow:hidden!important;position:relative!important}
.lingo-more{appearance:none;background:none;border:0;color:#3867b5;font:600 14px system-ui;padding:8px 0;cursor:pointer;min-height:44px;display:block}
@media(prefers-color-scheme:dark){.lingo-more{color:#a9bfff}}
`; (document.head||document.documentElement).append(style);
  const norm=s=>String(s||'').replace(/\s+/g,' ').trim();
  const visible=e=>!!e&&e.isConnected&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
  const clean=e=>(visible(e)||e.classList.contains('lingo-source-hidden'))&&!e.closest(own)&&!e.closest(ignore);
  const moreLabel=s=>/^(?:[.…·\s]*[（(]?\s*(?:more|read more|see more|show more|view more|continue reading|read full (?:answer|post)|show full (?:answer|post)|expand|عرض المزيد|قراءة المزيد|اقرأ المزيد|إظهار المزيد|المزيد|متابعة القراءة)\s*[）)]?)[.…»›\s]*$/i.test(norm(s));
  const moreSelector='[data-testid="read-more"],[data-testid="show-more"],[class*="puppeteer_test_read_more"],[class*="puppeteer_test_more_link"]';
  function isMore(e){if(!e||e.nodeType!==1)return false;if(e.matches(moreSelector)||moreLabel(e.getAttribute('aria-label')))return true;const t=e.textContent||'';return t.length<=100&&moreLabel(t);}
  function localControl(e){const a=e.closest('a[href]');if(!a)return true;const href=a.getAttribute('href')||'';return href==='#'||href.startsWith('#');}
  function controlScope(r,e){return r.card.contains(e)&&!e.closest(own)&&!e.closest(commentScope)&&!e.closest('nav,footer')&&!e.closest(strongTitle)&&(r.body.contains(e)||(!e.contains(r.body)&&!!(r.body.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING)));}
  function controls(r){const candidates=[...r.card.querySelectorAll('button,[role="button"],a,span,div,'+moreSelector)].filter(e=>isMore(e)&&controlScope(r,e)&&visible(e));const parents=new Set();for(const e of candidates)for(let p=e.parentElement;p&&p!==r.card;p=p.parentElement)parents.add(p);return [...new Set(candidates.filter(e=>!parents.has(e)).map(e=>{const clickable=e.closest('button,[role="button"],a,[tabindex],'+moreSelector);return clickable&&controlScope(r,clickable)&&isMore(clickable)?clickable:e;}))];}
  function sourceText(el){const copy=el.cloneNode(true);copy.querySelectorAll(commentScope).forEach(e=>e.remove());copy.querySelectorAll(own+','+ignore+',a,span,div,'+moreSelector).forEach(e=>{if(e.matches(own+','+ignore)||isMore(e))e.remove();});return (copy.textContent||'').trim();}
  function parts(root){
    // Process the tree bottom-up. Avoid repeatedly cloning parent subtrees or
    // measuring every nested element: Quora feeds can contain thousands of nodes.
    const nodes=[...root.querySelectorAll(block)], covered=new Set(), result=[];
    for(let i=nodes.length-1;i>=0;i--){const el=nodes[i];
      if(covered.has(el)||el.closest(commentScope)||el.closest(own)||el.closest(ignore)||isMore(el)||hasMedia(el)||!clean(el))continue;
      const text=sourceText(el);if(!text||moreLabel(text))continue;
      result.push({el,text});for(let p=el.parentElement;p&&p!==root;p=p.parentElement)covered.add(p);
    }
    if(!result.length&&clean(root)&&!hasMedia(root)){const text=sourceText(root);if(text&&!moreLabel(text))result.push({el:root,text});}
    return result.reverse();
  }
  const rootsIn=e=>[...e.querySelectorAll(content)].filter(x=>!x.parentElement?.closest(content));
  function findTitle(card,body){return [...card.querySelectorAll(strongTitle),...card.querySelectorAll(title)].find(e=>!body.contains(e)&&!e.closest(own)&&!e.closest(commentScope)&&visible(e)&&sourceText(e))||null;}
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
  function fitFold(r){if(!r.fold||r.expanded||!r.body.isConnected)return;const previews=r.rendered.filter(x=>!x.title&&x.preview);if(!previews.length)return;const last=previews[previews.length-1];const base=r.body.getBoundingClientRect();const bottom=Math.max(last.el.getBoundingClientRect().bottom,last.out.hidden?0:last.out.getBoundingClientRect().bottom,...(r.previewMedia||[]).filter(e=>e.isConnected&&r.body.contains(e)).map(e=>e.getBoundingClientRect().bottom));if(bottom>base.top)r.body.style.setProperty('--lingo-height',Math.ceil(bottom-base.top+5)+'px');}
  function fold(r){if(!r.fold||!r.body.isConnected)return;if(r.body===r.card||r.parts.some(x=>!x.title&&x.el===r.body))return; if(!r.more){r.more=document.createElement('button');r.more.type='button';r.more.className='lingo-more';r.more.textContent='عرض المزيد';r.more.setAttribute('aria-expanded','false');r.body.insertAdjacentElement('afterend',r.more);r.more.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();r.expanded=!r.expanded;r.body.classList.toggle('lingo-folded',!r.expanded);r.more.textContent=r.expanded?'عرض أقل':'عرض المزيد';r.more.setAttribute('aria-expanded',String(r.expanded));if(!r.expanded)fitFold(r);else revealNew(r);});}r.expanded=false;r.body.classList.add('lingo-folded');fitFold(r);}
  function toggle(r){r.visible=!r.visible;for(const x of r.rendered){x.out.hidden=!r.visible;x.el.classList.toggle('lingo-source-hidden',r.visible&&r.mode==='only'&&!hasMedia(x.el));}setButton(r,r.visible?'إخفاء':'ترجمة');fitFold(r);if(r.visible)revealNew(r);}
  function splitPreview(r,before){
    const after=fullParts(r).filter(x=>!x.title), i=before.length-1, p=after[i];if(!p)return;
    const prefix=before[i].text.replace(/(?:\s*(?:…|\.{3}))\s*$/,'').trimEnd();
    if(!prefix||!p.text.startsWith(prefix)||p.text.length<=prefix.length+1)return;
    if(before.slice(0,i).some((x,j)=>norm(x.text)!==norm(after[j]?.text)))return;
    const el=p.el;if(hasMedia(el)||el.querySelector('a,button,[role="button"],img,video,iframe,table,svg,ul,ol,li,div,p')||el.matches('li,pre'))return;
    const raw=el.textContent||'', offset=raw.indexOf(prefix);if(offset<0)return;
    let cut=offset+prefix.length;if(/\w/.test(raw[cut-1]||'')&&/\w/.test(raw[cut]||''))return;
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;while((n=walker.nextNode())){if(cut<=n.length)break;cut-=n.length;}if(!n)return;
    const tail=document.createRange();tail.setStart(n,cut);tail.setEnd(el,el.childNodes.length);
    const rest=tail.extractContents();if(!norm(rest.textContent))return;
    if(el===r.body){const first=document.createElement('div'), next=document.createElement('div');while(el.firstChild)first.append(el.firstChild);next.append(rest);el.append(first,next);}
    else{const next=el.cloneNode(false);next.removeAttribute('id');next.append(rest);el.insertAdjacentElement('afterend',next);}
  }
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const signature=ps=>ps.map(p=>norm(p.text)).join(' ');
  // Guard prevents observer re-entry during a request, not visual masking.
  // Never hide source text while preparing, waiting or retrying.
  function mask(r,on){r.guard=on;}
  function busy(r,on){r.b.disabled=on;r.bar.setAttribute('aria-busy',String(on));if(on)for(const x of r.rendered)x.el.classList.remove('lingo-source-hidden');}
  function stage(r,label,note){busy(r,true);setButton(r,label);r.note.textContent=note;}
  function enqueue(r,ps){const missing=ps.filter(p=>!r.cache.has(p.text)),total=missing.reduce((sum,x)=>sum+x.text.length,0);if(!ps.length||total>20000||missing.length>150||missing.some(x=>x.text.length>12000))throw Error('المنشور طويل جدًا أو لم يمكن قراءته بالكامل.');r.parts=ps;r.pending=missing;if(!missing.length){render(r);return;}const id=String(++seq);records.set(id,r);queue.push({id,blocks:missing.map((x,i)=>({id:i,text:x.text}))});stage(r,'جارٍ الترجمة…','يُعالج ChatGPT النص • يمكنك متابعة القراءة');}
  async function waitExpansion(r,old){let changed=false,last='',stable=0;for(let i=0;i<50;i++){await sleep(200);if(!r.card.isConnected)throw Error('تغير المنشور، حاول مرة أخرى.');const ps=fullParts(r).filter(x=>!x.title);const now=signature(ps);if(now.length>old.length||now!==old&&now.length>=old.length)changed=true;stable=now===last?stable+1:0;last=now;if(changed&&stable>=7&&!controls(r).length)return true;if(changed&&stable>=12)return true;}return changed;}
  async function start(r){
    stage(r,'جارٍ التحضير…','تجهيز العنوان وكامل المنشور');
    let before=fullParts(r).filter(x=>!x.title),previewCount=before.length;
    r.previewTexts=new Set(before.map(p=>p.text));r.previewMedia=[...r.body.querySelectorAll(media)].filter(visible);
    let more=controls(r), expanded=false;
    if(more.length){mask(r,true);let rounds=0;
      while(more.length&&rounds++<5){const c=more.find(localControl);if(!c)throw Error('افتح المنشور الكامل لترجمته؛ الرابط ينقلك إلى صفحة أخرى.');const old=signature(fullParts(r).filter(x=>!x.title));c.click();if(!await waitExpansion(r,old))throw Error('تعذر تحميل بقية المنشور. افتحه ثم أعد المحاولة.');expanded=true;more=controls(r);}
      if(more.length)throw Error('بقي جزء غير متاح من المنشور. افتحه بالكامل ثم أعد المحاولة.');
    }
    if(expanded&&before.length)splitPreview(r,before);
    const ps=fullParts(r);r.parts=ps;let index=0;const bodyCount=ps.filter(x=>!x.title).length;r.fold=expanded&&previewCount>0&&bodyCount>previewCount&&r.previewMedia.every(e=>e.isConnected&&r.body.contains(e));r.expanded=!r.fold;
    for(const p of ps)p.preview=!p.title&&index++<previewCount;
    // Defer clipping the expanded answer until the translation is ready.
    enqueue(r,ps);
  }
  function clearRendered(r){for(const x of r.rendered){x.out.remove();x.el.classList.remove('lingo-source-hidden');}r.rendered=[];}
  function failure(r,msg){busy(r,false);mask(r,false);r.retry=true;r.note.textContent=msg;setButton(r,'إعادة المحاولة');if(!r.done){mask(r,false);r.body.classList.remove('lingo-folded');r.more?.remove();r.more=null;r.fold=false;}else{r.note.textContent=msg+' — اضغط لإعادة المحاولة';}}
  async function completeAfterMore(r,old){r.recovering=true;mask(r,true);stage(r,'جارٍ تجهيز الباقي…','تجهيز الفقرات الجديدة • النص الأصلي متاح');try{if(!await waitExpansion(r,old))throw Error('تعذر تحميل بقية المنشور');r.fold=false;r.expanded=true;r.body.classList.remove('lingo-folded');r.more?.remove();r.more=null;enqueue(r,fullParts(r));}catch(e){failure(r,e.message);}finally{r.recovering=false;}}
  // Native Quora can replace a preview with new nodes. Catch a user expansion
  // even when the initial detector could not discover the control.
  document.addEventListener('click',e=>{if(!e.isTrusted||e.target.closest?.(own)||e.target.closest?.(commentScope))return;for(const r of cards){if(!r.done||!r.visible||r.b.disabled||!r.card.contains(e.target))continue;let c=e.target;while(c&&c!==r.card&&!isMore(c))c=c.parentElement;if(c&&c!==r.card&&controlScope(r,c)&&localControl(c)){const old=signature(r.parts.filter(x=>!x.title));completeAfterMore(r,old);break;}}},true);
  function add(r){
    if(!r.body.isConnected||r.body.closest(commentScope)||[...cards].some(x=>x.card===r.card||x.body===r.body)||!norm(r.body.textContent))return;
    const bar=document.createElement('div');bar.className='lingo-tools';const b=document.createElement('button');b.type='button';b.className='lingo-btn';const label=document.createElement('span');b.append(label);const note=document.createElement('span');note.className='lingo-note';note.dir='auto';note.setAttribute('aria-live','polite');bar.append(b,note);r.body.insertAdjacentElement('beforebegin',bar);
    Object.assign(r,{bar,b,label,note,parts:[],rendered:[],done:false,visible:true,expanded:true,cache:new Map(),guard:false,recovering:false});setButton(r,'✦ ترجمة');cards.add(r);
    b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(!e.isTrusted||b.disabled)return;if(r.done&&!r.guard&&!r.retry){toggle(r);return;}if(r.done&&(r.guard||r.retry)){r.retry=false;mask(r,true);stage(r,'جارٍ التحضير…','إعادة تجهيز الترجمة');try{enqueue(r,fullParts(r));}catch(err){failure(r,err.message);}return;}start(r).catch(err=>failure(r,err.message));});
  }
  function commentText(el){return sourceText(el);}
  function resetComment(r){r.out?.remove();r.out=null;r.text=null;r.requestText=null;r.note.textContent='';busy(r,false);setButton(r,'✦ ترجمة');}
  // Quora's mobile Reply action may be a plain div, with invisible RTL marks.
  const replyAction='button,[role="button"],a,span,div,[aria-label],[title],[data-testid]';
  const labelText=t=>norm(String(t||'').replace(/[\u061c\u0640\u064b-\u065f\u0670\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,''));
  const replyLabel=t=>/^(?:reply|reply to comment|رد|الرد|رد على التعليق|répondre|responder|antworten|yanıtla)$/i.test(labelText(t));
  const commentTextCandidate='[class*="comment_body" i],[class*="comment_text" i],[class*="commentContent" i],[class*="commentText" i],[data-testid*="comment-body" i],[data-testid*="comment-text" i],.q-text,[dir="auto"],p,blockquote,span,div';
  const badCommentText=t=>!t||t.length>12000||/^(?:reply|رد|الرد|like|upvote|downvote|share|report|follow|more|see more|read more|view replies|write a comment|add a comment|comments?|إعجاب|مشاركة|المزيد|عرض المزيد|عرض الردود|اكتب تعليقًا|إضافة تعليق[.…]*|التعليقات|تعليقات|موصى به|أؤيد|[\d٠-٩۰-۹]+[\s.,KkMm]*|(?:منذ\s*)?(?:[\d٠-٩۰-۹]+\s*)?(?:ثانية|ثوان|دقيقة|دقائق|ساعة|ساعات|يوم|أيام|أسبوع|أسابيع|شهر|أشهر|سنة|سنتان|سنوات|عام|عامان|أعوام)|\d+\s*(?:[smhdwy]|minutes?|hours?|days?|weeks?|months?|years?)\s*(?:ago)?)$/i.test(labelText(t));
  const isReply=e=>{if(!e||e.nodeType!==1||e.closest(own))return false;const label=e.getAttribute('aria-label'),tip=e.getAttribute('title');if(replyLabel(label)||replyLabel(tip))return visible(e);if(e.childElementCount>3)return false;let t='';for(const n of e.childNodes){if(n.nodeType===3)t+=n.nodeValue;else if(n.nodeType===1&&n.childElementCount===0)t+=n.textContent;else return false;if(t.length>60)return false;}return replyLabel(t)&&visible(e);};
  function replyAnchors(root){const out=new Set();if(isReply(root)&&![...root.children].some(isReply))out.add(root);for(const e of root.querySelectorAll(replyAction)){if(isReply(e)&&![...e.children].some(isReply))out.add(e);}return [...out];}
  function eligibleCommentText(e,scope,anchor){
    if(!e||!visible(e)||e.closest(own)||e.closest(ignore)||e.closest('a,form,input,textarea,[contenteditable="true"],header,nav,footer')||e.matches(content+','+article+','+strongTitle+','+commentRegion+','+commentItem)||e.querySelector(content+','+article+','+strongTitle+','+commentRegion+','+commentItem)||hasMedia(e)||e.querySelector('button,[role="button"],input,textarea,[contenteditable="true"],a[href*="/profile/"]')||e.closest('a[href*="/profile/"]'))return false;
    if(anchor&&(e.contains(anchor)||!(e.compareDocumentPosition(anchor)&Node.DOCUMENT_POSITION_FOLLOWING)))return false;
    if(!scope&&e.closest(content+','+strongTitle))return false;
    if(scope&&e.closest(commentItem)&&e.closest(commentItem)!==scope&&scope.matches(commentItem))return false;
    const t=norm(commentText(e));return !badCommentText(t)&&!replyLabel(t)&&!isMore(e);
  }
  function pickComment(scope,anchor){
    const options=[...scope.querySelectorAll(commentTextCandidate)].filter(e=>eligibleCommentText(e,scope.matches(commentItem+','+commentRegion)||scope.closest(commentRegion)?scope:null,anchor));
    // Prefer explicit body markers, then rich text / paragraphs over generic wrappers.
    const semantic=options.filter(e=>e.matches('[class*="comment_body" i],[class*="comment_text" i],[class*="commentContent" i],[class*="commentText" i],[data-testid*="comment-body" i],[data-testid*="comment-text" i]'));
    const rich=options.filter(e=>e.matches('.q-text,[dir="auto"],p,blockquote'));
    const pool=semantic.length?semantic:rich.length?rich:options;
    if(!pool.length)return null;
    // Choose the final independent text block before Reply, not the author's header.
    const leaves=pool.filter(e=>!pool.some(x=>x!==e&&e.contains(x)&&norm(commentText(e))===norm(commentText(x))));
    return leaves[leaves.length-1]||null;
  }
  function commentCandidates(){
    const found=new Set([...document.querySelectorAll(commentContent)].filter(e=>visible(e)&&!e.parentElement?.closest(commentContent)));
    const add=e=>{if(e&&![...found].some(x=>x.contains(e)||e.contains(x)))found.add(e);};
    for(const row of document.querySelectorAll(commentItem)){
      if(!visible(row)||[...found].some(e=>row.contains(e)&&e.closest(commentItem)===row))continue;
      const anchor=replyAnchors(row).find(e=>e.closest(commentItem)===row);
      if(anchor)add(pickComment(row,anchor));else add(pickComment(row,null));
    }
    // Some Quora layouts have only generic q-box/q-text and a Reply action.
    // Bound the search to nearby ancestors and never climb into an entire feed.
    for(const anchor of replyAnchors(document)){
      const row=anchor.closest(commentItem);if(row&&[...found].some(e=>row.contains(e)&&e.closest(commentItem)===row))continue;
      const region=anchor.closest(commentRegion);
      let child=anchor;
      for(let parent=anchor.parentElement,i=0;parent&&i<9;child=parent,parent=parent.parentElement,i++){
        if(parent.matches(article+',main,body,html,[role="main"],'+content)||parent.querySelector(content+','+strongTitle))break;
        if(replyAnchors(parent).length>1)break;
        // Require a separate preceding branch, not the action row itself.
        const prev=[...parent.children].filter(e=>e!==child&&(e.compareDocumentPosition(child)&Node.DOCUMENT_POSITION_FOLLOWING));
        const pool=prev.flatMap(e=>[e,...e.querySelectorAll(commentTextCandidate)]).filter(e=>eligibleCommentText(e,region||parent,anchor));
        const rich=pool.filter(e=>e.matches('.q-text,[dir="auto"],p,blockquote'));
        const choices=rich.length?rich:pool;
        const leaves=choices.filter(e=>!choices.some(x=>x!==e&&e.contains(x)&&norm(commentText(e))===norm(commentText(x))));let selected=leaves[leaves.length-1];
        // Keep complete multi-paragraph comment text, not just the final span.
        if(selected){const branch=prev.find(e=>e===selected||e.contains(selected));for(let p=selected.parentElement;p&&branch?.contains(p);p=p.parentElement){if(!eligibleCommentText(p,region||parent,anchor))break;if(norm(commentText(p)).length>=norm(commentText(selected)).length)selected=p;if(p===branch)break;}}
        if(selected){add(selected);break;}
        if(parent===region)break;
      }
    }
    return found;
  }
  function scanComments(){
    for(const [el,r] of comments){
      if(!el.isConnected||!r.bar.isConnected){el.removeAttribute("data-lingo-comment-source");r.bar.remove();r.out?.remove();comments.delete(el);continue;}
      if(!r.b.disabled&&r.text!==null&&commentText(el)!==r.text)resetComment(r);
    }
    for(const el of commentCandidates()){
      if(comments.has(el)||el.closest(own)||el.parentElement?.closest(commentContent)||!visible(el)||!commentText(el))continue;
      const bar=document.createElement('span');bar.className='lingo-tools lingo-comment-tools';
      const b=document.createElement('button');b.type='button';b.className='lingo-btn';const label=document.createElement('span');b.append(label);
      const note=document.createElement('span');note.className='lingo-note';note.setAttribute('aria-live','polite');note.dir='auto';bar.append(b,note);
      el.setAttribute('data-lingo-comment-source','');el.insertAdjacentElement('afterend',bar);
      const r={comment:true,el,bar,b,label,note,text:null,requestText:null,out:null,rendered:[]};comments.set(el,r);setButton(r,'✦ ترجمة');
      b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(!e.isTrusted||b.disabled)return;
        const text=commentText(el);if(!text)return;
        if(r.out?.isConnected&&r.text===text){r.out.hidden=!r.out.hidden;setButton(r,r.out.hidden?'✦ ترجمة':'إخفاء');return;}
        resetComment(r);if(text.length>12000){note.textContent='التعليق طويل جدًا';return;}
        r.requestText=text;const id=String(++seq);records.set(id,r);queue.push({id,blocks:[{id:0,text}]});stage(r,'جارٍ الترجمة…','');
      });
    }
  }
  function finishComment(r,payload,error){
    if(!r.el.isConnected||comments.get(r.el)!==r)return;
    busy(r,false);
    if(error){setButton(r,'إعادة المحاولة');r.note.textContent=payload;return;}
    if(commentText(r.el)!==r.requestText){resetComment(r);r.note.textContent='تغير التعليق، أعد الترجمة';return;}
    let rows;try{rows=JSON.parse(payload);}catch(e){rows=null;}
    if(!Array.isArray(rows)||rows.length!==1||rows[0]?.id!==0||typeof rows[0].text!=='string'||!rows[0].text.trim()){setButton(r,'إعادة المحاولة');r.note.textContent='لم تكتمل ترجمة التعليق';return;}
    const out=document.createElement('div');out.className='lingo-inline lingo-comment-inline';out.dir='auto';out.textContent=rows[0].text;
    const css=getComputedStyle(r.el);for(const k of ['fontSize','fontFamily','color'])out.style[k]=css[k];
    r.bar.insertAdjacentElement('beforebegin',out);r.out=out;r.text=r.requestText;r.note.textContent='';setButton(r,'إخفاء');
    revealNew({visible:true,rendered:[{out,fresh:true}]});
  }
  function scan(){for(const r of cards){if(!r.card.isConnected||(!r.body.isConnected&&!currentBody(r))){r.bar.remove();r.more?.remove();cards.delete(r);}}for(const [id,r] of records)if(r.comment?!comments.has(r.el):!cards.has(r))records.delete(id);
    scanComments();const roots=[...document.querySelectorAll(content)].filter(e=>!e.parentElement?.closest(content));const list=roots.length?roots:[...document.querySelectorAll(article)].filter(e=>!e.parentElement?.closest(article));const known=new Set([...cards].map(r=>r.body));list.slice(0,150).forEach(body=>{if(!known.has(body))add(identify(body));});}
  function samePost(old,now){const a=old.find(x=>x.title),b=now.find(x=>x.title);if(a&&b&&norm(a.text)!==norm(b.text))return false;const prev=signature(old.filter(x=>!x.title)).replace(/[.…]+$/,'');const next=signature(now.filter(x=>!x.title));return !!prev&&next.startsWith(prev)&&next.length>=prev.length;}
  function reconcile(r){if(!r.done||!r.visible||r.b.disabled||r.guard||r.recovering||r.retry)return;const b=currentBody(r);if(!b)return;const ps=fullParts(r);if(!ps.length||!samePost(r.parts,ps))return;const changed=ps.length!==r.parts.length||ps.some((p,i)=>p.text!==r.parts[i]?.text||p.el!==r.parts[i]?.el)||r.rendered.some(x=>!x.out.isConnected);if(!changed)return;mask(r,true);stage(r,'جارٍ تجهيز الباقي…','تحديث ترجمة الفقرات الجديدة');if(ps.some(p=>!r.cache.has(p.text))){r.fold=false;r.expanded=true;r.body.classList.remove('lingo-folded');r.more?.remove();r.more=null;}try{enqueue(r,fullParts(r));}catch(e){failure(r,e.message);}}
  // Ignore our own translation/button mutations and batch native mutations.
  // Reconcile only cards affected by the website, not the whole feed every time.
  const dirty=new Set();let timer=null, needsScan=false;
  const isOwn=n=>{const e=n.nodeType===1?n:n.parentElement;return !!e?.closest(own);};
  const siteMutation=m=>!isOwn(m.target)&&(m.type!=='childList'||[...m.addedNodes,...m.removedNodes].some(n=>!isOwn(n)));
  function flush(){timer=null;const batch=[...dirty];dirty.clear();if(needsScan){needsScan=false;scan();}for(const r of batch){if(!cards.has(r))continue;if(!r.guard&&!r.b.disabled)reconcile(r);}}
  new MutationObserver(ms=>{for(const m of ms){if(!siteMutation(m))continue;const target=m.target.nodeType===1?m.target:m.target.parentElement;if(target?.closest(commentScope)||target&&isReply(target)){needsScan=true;continue;}for(const r of cards){if(target&&r.card.contains(target))dirty.add(r);}if(m.type==='childList'&&[...m.addedNodes,...m.removedNodes].some(n=>(n.nodeType===3&&replyLabel(n.nodeValue))||n.nodeType===1&&(n.matches(content+','+article+','+commentScope)||n.querySelector(content+','+article+','+commentScope)||isReply(n)||[...n.querySelectorAll(replyAction)].some(isReply))))needsScan=true;}
    if(timer===null&&(needsScan||dirty.size))timer=setTimeout(flush,120);
  }).observe(document.body||document.documentElement,{childList:true,characterData:true,subtree:true});
  // Mobile comment drawers can open from an icon without accessible text, or
  // become visible without child mutations. Recheck on native interactions.
  let commentRefresh=[];let commentScroll=null;
  function refreshCommentsSoon(){commentRefresh.forEach(clearTimeout);commentRefresh=[180,650,1500].map(ms=>setTimeout(scanComments,ms));}
  document.addEventListener('click',e=>{if(e.isTrusted&&!e.target.closest?.(own))refreshCommentsSoon();},true);
  document.addEventListener('scroll',()=>{clearTimeout(commentScroll);commentScroll=setTimeout(scanComments,350);},{passive:true,capture:true});
  window.addEventListener('resize',()=>cards.forEach(fitFold));document.addEventListener('load',e=>{if(e.target.matches?.('img,video'))for(const r of cards)if(r.fold&&!r.expanded&&r.body.contains(e.target))fitFold(r);},true);scan();
  function revealNew(r){
    if(!r.visible)return;
    let index=0;
    for(const x of r.rendered){
      if(!x.fresh||x.out.hidden||!x.out.isConnected||r.fold&&!r.expanded&&!x.title&&!x.preview)continue;
      x.fresh=false;x.out.style.setProperty('--lingo-delay',Math.min(index++*150,900)+'ms');
      x.out.classList.add('lingo-reveal');
      x.out.addEventListener('animationend',()=>{x.out.classList.remove('lingo-reveal');x.out.style.removeProperty('--lingo-delay');},{once:true});
    }
  }
  function render(r){const previous=new Map();for(const x of r.rendered){const key=JSON.stringify([!!x.title,x.text]);if(!previous.has(key))previous.set(key,[]);previous.get(key).push(x.fresh);}clearRendered(r);for(const p of r.parts){const el=p.el;const out=document.createElement(el.matches('li')?'li':'div');out.className='lingo-inline';out.dir='auto';out.textContent=r.cache.get(p.text);const emphasis=el.querySelector('strong,b,em,i');const css=getComputedStyle(emphasis&&sourceText(emphasis)===p.text?emphasis:el);for(const k of ['fontSize','fontWeight','fontStyle','fontFamily','color'])out.style[k]=css[k];if(el.matches('li')){out.style.listStyleType='none';out.style.counterIncrement='list-item 0';}el.insertAdjacentElement('afterend',out);const prior=previous.get(JSON.stringify([!!p.title,p.text]));r.rendered.push({el,out,text:p.text,title:p.title,preview:p.preview,fresh:prior?.length?prior.shift():true});el.classList.toggle('lingo-source-hidden',r.mode==='only'&&!hasMedia(el));}r.done=true;r.retry=false;r.visible=true;busy(r,false);setButton(r,'إخفاء');r.note.textContent='';mask(r,false);if(r.fold&&!r.more)fold(r);else fitFold(r);revealNew(r);}
  window.__lingoQuora={commentDiagnostics(){scanComments();return {replyActions:replyAnchors(document).length,candidates:commentCandidates().size,buttons:comments.size,visibleButtons:[...comments.values()].filter(r=>visible(r.b)).length};},take(){return queue.shift()||null;},finish(id,payload,error,mode){const r=records.get(id);if(!r)return;records.delete(id);if(r.comment){finishComment(r,payload,error);return;}if(error){failure(r,payload);return;}let rows;try{rows=JSON.parse(payload);}catch(e){failure(r,'صيغة الترجمة غير صالحة');return;}
    if(!Array.isArray(rows)||rows.length!==r.pending.length||new Set(rows.map(x=>x.id)).size!==rows.length||rows.some(x=>!Number.isInteger(x.id)||x.id<0||x.id>=r.pending.length||typeof x.text!=='string'||!x.text.trim())){failure(r,'لم تكتمل ترجمة الفقرات');return;}
    for(const row of rows)r.cache.set(r.pending[row.id].text,row.text);r.mode=mode;
    const now=fullParts(r);if(r.parts.some(x=>!x.el.isConnected||sourceText(x.el)!==x.text)||signature(now)!==signature(r.parts)){if(!samePost(r.parts,now)){failure(r,'تغير المنشور. أعد المحاولة.');return;}mask(r,true);r.fold=false;r.expanded=true;r.body.classList.remove('lingo-folded');r.more?.remove();r.more=null;try{enqueue(r,now);}catch(e){failure(r,e.message);}return;}
    render(r);
  }};
})();

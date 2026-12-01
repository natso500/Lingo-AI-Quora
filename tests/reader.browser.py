"""Optional browser fixture tests: python + playwright + Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
SCRIPT=Path(__file__).resolve().parents[1]/'app/src/main/assets/inject.js'

def fixture(page, html):
    page.goto('about:blank')
    page.set_content(html)
    page.add_script_tag(path=str(SCRIPT))

def job(page):
    return page.wait_for_function('window.__testJob || (window.__testJob=window.__lingoQuora.take())', timeout=10000).json_value()

def finish(page,j):
    page.evaluate('j=>window.__lingoQuora.finish(j.id,JSON.stringify(j.blocks.map(x=>({id:x.id,text:"ترجمة "+x.text}))),false,"both")',j)

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':400,'height':850})
    fixture(page,'''<main><article><h2 data-testid="question-title">Question one?</h2><div data-testid="answer-content"><p>First paragraph.</p><button onclick="this.outerHTML='<p>Second paragraph.</p><p>Third paragraph.</p>'">Read more</button></div></article><article><h2 data-testid="question-title">Question two?</h2><div data-testid="answer-content"><p>Other answer.</p></div></article></main>''')
    assert page.locator('.lingo-btn').count()==2
    page.locator('.lingo-btn').first.click();j=job(page)
    assert [b['text'] for b in j['blocks']]==['Question one?','First paragraph.','Second paragraph.','Third paragraph.'],j
    assert page.locator('.lingo-tools[aria-busy=true]').count()==1
    assert page.locator('.lingo-btn').first.is_disabled()
    assert page.locator('.lingo-btn span').first.evaluate("e=>getComputedStyle(e,'::before').animationName")=='lingo-spin'
    assert page.get_by_text('First paragraph.',exact=True).is_visible()
    assert page.get_by_text('Third paragraph.',exact=True).is_visible()
    assert page.locator('.lingo-source-hidden,.lingo-awaiting,.lingo-folded').count()==0
    finish(page,j)
    assert page.locator('.lingo-tools[aria-busy=true]').count()==0
    assert page.locator('.lingo-inline').count()==4
    assert page.locator('.lingo-inline.lingo-reveal').count()==2
    assert page.locator('.lingo-inline').nth(1).evaluate("e=>getComputedStyle(e).animationDelay")=='0.15s'
    assert page.locator('.lingo-inline').first.evaluate("e=>getComputedStyle(e).animationName")=='lingo-reveal'
    assert page.get_by_text('First paragraph.',exact=True).evaluate("e=>getComputedStyle(e).opacity")=='1'
    assert page.locator('.lingo-folded').count()==1
    page.locator('.lingo-more').click()
    assert page.locator('.lingo-folded').count()==0
    assert page.locator('.lingo-inline').nth(2).evaluate("e=>getComputedStyle(e).animationName")=='lingo-reveal'
    assert page.evaluate('window.__lingoQuora.take()') is None
    page.locator('.lingo-more').click()
    assert page.locator('.lingo-folded').count()==1
    page.locator('.lingo-btn').first.click();assert page.locator('.lingo-inline[hidden]').count()==4
    page.locator('.lingo-btn').first.click();assert page.locator('.lingo-inline[hidden]').count()==0
    fixture(page,'''<article><h2 data-testid="question-title">Question?</h2><div data-testid="answer-content"><p id="p">A sentence… <button onclick="document.querySelector('#p').textContent='A sentence with additional text.'">More</button></p></div></article>''')
    page.locator('.lingo-btn').click();j=job(page)
    assert [b['text'] for b in j['blocks']]==['Question?','A sentence','with additional text.'],j
    finish(page,j);assert page.locator('.lingo-folded').count()==1
    page.locator('.lingo-more').click();assert page.evaluate('window.__lingoQuora.take()') is None
    fixture(page,'''<article><h2 data-testid="question-title">Question?</h2><div data-testid="answer-content"><p>First paragraph.</p><a href="/different-post">Read more</a></div></article>''')
    page.locator('.lingo-btn').click();page.wait_for_function("document.querySelector('.lingo-note').textContent.includes('صفحة أخرى')");assert page.evaluate('window.__lingoQuora.take()') is None
    # Quora-style unmarked inline span, deeply nested outside the body;
    # replacement appears in two asynchronous stages.
    fixture(page,'''<article><h2 data-testid="question-title">Delayed question?</h2><div class="outer"><div data-testid="answer-content"><p>Preview.</p></div><div><div><div><span id="more" onclick="this.remove();setTimeout(()=>document.querySelector('[data-testid=answer-content]').innerHTML='<p>Preview.</p><p>Second.</p>',300);setTimeout(()=>document.querySelector('[data-testid=answer-content]').innerHTML='<p>Preview.</p><p>Second.</p><p>Last.</p>',1250)">… (more)</span></div></div></div></div></article>''')
    page.locator('.lingo-btn').click();j=job(page)
    assert [b['text'] for b in j['blocks']]==['Delayed question?','Preview.','Second.','Last.'],j
    finish(page,j);page.locator('.lingo-more').click()
    assert page.locator('.lingo-inline').count()==4
    assert page.evaluate('window.__lingoQuora.take()') is None
    # Site can append a new paragraph after an apparently complete answer.
    fixture(page,'''<article><h2 data-testid="question-title">Late question?</h2><div data-testid="answer-content"><p>Preview.</p></div></article>''')
    page.locator('.lingo-btn').click();j=job(page);finish(page,j)
    page.evaluate("window.__testJob=null;document.querySelector('[data-testid=answer-content]').insertAdjacentHTML('beforeend','<p>Late paragraph.</p>')")
    j=job(page);assert [b['text'] for b in j['blocks']]==['Late paragraph.'],j
    assert page.locator('.lingo-awaiting').count()==0
    assert page.locator('.lingo-tools[aria-busy=true]').count()==1
    assert page.locator('.lingo-inline').count()==2
    assert page.locator('[data-testid=answer-content]').evaluate("e=>getComputedStyle(e).opacity")=='1'
    assert page.get_by_text('Late paragraph.',exact=True).is_visible()
    finish(page,j);assert page.locator('.lingo-inline').count()==3
    assert page.locator('.lingo-inline.lingo-reveal').count()==1
    assert page.locator('.lingo-awaiting').count()==0
    # Replacement of body after translation: restore cached translations,
    # request only genuinely new paragraphs.
    page.evaluate("window.__testJob=null;document.querySelector('[data-testid=answer-content]').outerHTML='<div data-testid=answer-content><p>Preview.</p><p>Late paragraph.</p><p>New ending.</p></div>'")
    j=job(page);assert [b['text'] for b in j['blocks']]==['New ending.'],j
    finish(page,j);assert page.locator('.lingo-inline').count()==4
    assert page.locator('.lingo-awaiting').count()==0
    # A native expansion control appears after the initial translation.
    fixture(page,'''<article><h2 data-testid="question-title">New control?</h2><div data-testid="answer-content"><p>Preview.</p></div></article>''')
    page.locator('.lingo-btn').click();j=job(page);finish(page,j)
    page.evaluate('''()=>{window.__testJob=null;const b=document.createElement('span');b.id='nativeMore';b.textContent='(more)';b.onclick=()=>{b.remove();setTimeout(()=>document.querySelector('[data-testid=answer-content]').insertAdjacentHTML('beforeend','<p>Hidden ending.</p>'),350)};document.querySelector('article').append(b)}''')
    page.locator('#nativeMore').click();assert page.locator('[data-testid=answer-content]').evaluate("e=>getComputedStyle(e).opacity")=='1'
    j=job(page);assert [b['text'] for b in j['blocks']]==['Hidden ending.'],j
    page.evaluate('j=>window.__lingoQuora.finish(j.id,"network failure",true,"both")',j)
    assert page.locator('.lingo-awaiting,.lingo-tools[aria-busy=true]').count()==0
    assert page.get_by_text('Hidden ending.',exact=True).is_visible()
    assert page.locator('.lingo-btn').is_enabled()
    page.evaluate('window.__testJob=null');page.locator('.lingo-btn').click();j=job(page)
    finish(page,j);assert page.locator('.lingo-awaiting').count()==0
    assert page.locator('.lingo-inline').count()==3
    # Images visible in the preview must survive expansion, translation and folding.
    fixture(page,'''<article><h2 data-testid="question-title">Media question?</h2><div data-testid="answer-content"><p>Preview.</p><img id="previewImage" width="100" height="80" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='80'%3E%3Crect width='100' height='80' fill='red'/%3E%3C/svg%3E"><button onclick="this.outerHTML='<p>Ending.</p>'">Read more</button></div></article>''')
    page.locator('.lingo-btn').click();j=job(page)
    assert page.locator('#previewImage').evaluate("e=>e.isConnected && getComputedStyle(e).opacity==='1' && !e.closest('.lingo-awaiting,.lingo-source-hidden')")
    finish(page,j)
    assert page.locator('#previewImage').evaluate("e=>e.getBoundingClientRect().bottom<=e.closest('[data-testid=answer-content]').getBoundingClientRect().bottom+1")
    page.locator('.lingo-more').click()
    assert page.locator('#previewImage').is_visible()
    assert page.evaluate('window.__lingoQuora.take()') is None
    # Late new text and embedded media: never hide the body or any media container.
    page.evaluate("window.__testJob=null;document.querySelector('[data-testid=answer-content]').insertAdjacentHTML('beforeend','<figure><img id=lateImage width=50 height=50></figure><p>Late text.</p>')")
    j=job(page);assert [b['text'] for b in j['blocks']]==['Late text.'],j
    assert page.locator('#lateImage').evaluate("e=>!e.closest('.lingo-awaiting,.lingo-source-hidden')")
    finish(page,j)
    # Native mutations outside translated card must not repeatedly extract its text.
    page.evaluate('''()=>{window.__clones=0;const old=Element.prototype.cloneNode;Element.prototype.cloneNode=function(...args){if(this.closest('article'))window.__clones++;return old.apply(this,args)};const extra=document.createElement('div');document.body.append(extra);for(let i=0;i<300;i++){const n=document.createElement('span');n.textContent='Feed update '+i;extra.append(n);}}''')
    page.wait_for_timeout(500)
    assert page.evaluate('window.__clones')==0
    assert page.evaluate('window.__lingoQuora.take()') is None
    # Initial failure, reduced-motion support and translation-only mode.
    fixture(page,"""<article><h2 data-testid='question-title'>Failure question?</h2><div data-testid='answer-content'><p>Keep reading.</p></div></article>""")
    page.emulate_media(reduced_motion='reduce')
    page.locator('.lingo-btn').click();j=job(page)
    assert page.locator('.lingo-btn span').evaluate("e=>getComputedStyle(e,'::before').animationName")=='none'
    assert page.get_by_text('Keep reading.',exact=True).is_visible()
    page.evaluate('j=>window.__lingoQuora.finish(j.id,"network failure",true,"only")',j)
    assert page.locator('.lingo-tools[aria-busy=true],.lingo-source-hidden').count()==0
    assert page.get_by_text('Keep reading.',exact=True).is_visible()
    page.evaluate('window.__testJob=null');page.locator('.lingo-btn').click();j=job(page)
    assert page.get_by_text('Keep reading.',exact=True).is_visible()
    page.evaluate('j=>window.__lingoQuora.finish(j.id,JSON.stringify(j.blocks.map(x=>({id:x.id,text:"ترجمة "+x.text}))),false,"only")',j)
    assert page.locator('.lingo-source-hidden').count()==2
    assert page.locator('.lingo-inline').first.evaluate("e=>getComputedStyle(e).animationName")=='none'
    assert page.locator('.lingo-tools[aria-busy=true]').count()==0
    page.locator('.lingo-btn').click();assert page.locator('.lingo-source-hidden').count()==0
    # Independent comment jobs, delayed insertions and slow reveal.
    page.emulate_media(reduced_motion='no-preference')
    fixture(page,'''<article><h2 data-testid="question-title">Question?</h2><div data-testid="answer-content"><p>Answer only.</p><div data-testid="comment"><span data-testid="comment-text">First comment.</span></div></div><div data-testid="comment"><div class="puppeteer_test_comment_content">Second comment.</div></div></article>''')
    assert page.locator('.lingo-comment-tools').count()==2
    assert page.locator('.lingo-tools:not(.lingo-comment-tools)').count()==1
    page.locator('.lingo-tools:not(.lingo-comment-tools) .lingo-btn').click();j=job(page)
    assert [b['text'] for b in j['blocks']]==['Question?','Answer only.'],j
    finish(page,j)
    assert page.locator('.lingo-inline').first.evaluate("e=>getComputedStyle(e).animationDuration")=='0.95s'
    page.evaluate('window.__testJob=null')
    page.locator('.lingo-comment-tools .lingo-btn').first.click();j=job(page)
    assert [b['text'] for b in j['blocks']]==['First comment.'],j
    assert page.get_by_text('First comment.',exact=True).is_visible()
    finish(page,j);assert page.locator('.lingo-comment-inline').count()==1
    assert page.locator('.lingo-comment-inline').evaluate("e=>getComputedStyle(e).animationDuration")=='0.95s'
    page.locator('.lingo-comment-tools .lingo-btn').first.click();assert not page.locator('.lingo-comment-inline').is_visible()
    page.locator('.lingo-comment-tools .lingo-btn').first.click();assert page.locator('.lingo-comment-inline').is_visible()
    assert page.evaluate('window.__lingoQuora.take()') is None
    page.evaluate("document.querySelector('article').insertAdjacentHTML('beforeend','<div data-testid=comment><p data-testid=comment-body>New reply.</p></div>')")
    page.wait_for_function("document.querySelectorAll('.lingo-comment-tools').length===3")
    page.evaluate('window.__testJob=null');page.locator('.lingo-comment-tools .lingo-btn').last.click();j=job(page)
    assert [b['text'] for b in j['blocks']]==['New reply.'],j
    page.evaluate('j=>window.__lingoQuora.finish(j.id,"network failure",true,"both")',j)
    assert page.locator('.lingo-comment-tools .lingo-btn').last.is_enabled()
    assert page.get_by_text('New reply.',exact=True).is_visible()
    # Generic mobile Quora markup: no explicit comment-content marker.
    fixture(page,'''<article><h2 data-testid="question-title">Question?</h2><div data-testid="answer-content"><p>Answer stays separate.</p></div><div class="q-box"><div class="q-box"><a href="/profile/Alice">Alice</a><span class="q-text">2h</span></div><div class="q-text"><span dir="auto">Generic comment body.</span></div><div class="q-box"><span role="button">Reply</span></div></div><div class="q-box"><a href="/profile/Bob">Bob</a><div class="q-text">Another generic comment.</div><button aria-label="Reply"><svg></svg></button></div></article>''')
    assert page.locator('.lingo-comment-tools').count()==2
    assert page.locator('.lingo-tools:not(.lingo-comment-tools)').count()==1
    page.locator('.lingo-comment-tools .lingo-btn').first.click();j=job(page)
    assert [b['text'] for b in j['blocks']]==['Generic comment body.'],j
    finish(page,j)
    assert page.locator('.lingo-comment-inline').count()==1
    page.evaluate("window.__testJob=null;document.querySelector('article').insertAdjacentHTML('beforeend','<div class=q-box><a href=/profile/Charlie>Charlie</a><p>Delayed generic reply.</p><span role=button>Reply</span></div>')")
    page.wait_for_function("document.querySelectorAll('.lingo-comment-tools').length===3")
    page.locator('.lingo-comment-tools .lingo-btn').last.click();j=job(page)
    assert [b['text'] for b in j['blocks']]==['Delayed generic reply.'],j
    finish(page,j)
    # Hidden drawer revealed via style change rather than new nodes.
    fixture(page,'''<article><div data-testid="answer-content"><p>Answer.</p></div><button onclick="document.getElementById('drawer').style.display='block'">Comments</button><div id="drawer" style="display:none"><div data-comment-id="1"><a href="/profile/X">X</a><div class="q-text">Hidden comment.</div><button>Reply</button></div></div></article>''')
    assert page.locator('.lingo-comment-tools').count()==0
    page.get_by_role('button',name='Comments').click()
    page.wait_for_function("document.querySelectorAll('.lingo-comment-tools').length===1")
    page.locator('.lingo-comment-tools .lingo-btn').click();j=job(page)
    assert [b['text'] for b in j['blocks']]==['Hidden comment.'],j
    finish(page,j)
    # Arabic mobile layout: plain div action, RTL marks, vote counts, no comment markers.
    fixture(page,'''<html lang="ar" dir="rtl"><article><h2 data-testid="question-title">عنوان المنشور</h2><div data-testid="answer-content"><p>النص الأصلي.</p></div><div class="q-box"><div>تعليقات</div><div class="q-box"><div><img width="30" height="30"><a href="/profile/Alice">مستخدم</a><span>2 سنتان</span></div><div class="q-text"><div>رأيت هذه الأكواد في المسلسلات الطبية،</div><div>حركة ذكية صراحة.</div></div><div class="q-box"><div>2</div><div class="q-click">\u200fرَدّ\u200f</div><div>...</div></div></div><div class="q-box"><div><a href="/profile/Bob">محمود</a><span>2 سنتان</span></div><div class="q-text">تعليق آخر مستقل.</div><div class="q-box"><div>2</div><div>رد</div></div></div></div></article></html>''')
    assert page.locator('.lingo-comment-tools').count()==2
    page.locator('.lingo-comment-tools .lingo-btn').first.click();j=job(page)
    assert 'رأيت هذه الأكواد' in j['blocks'][0]['text'] and 'حركة ذكية' in j['blocks'][0]['text'],j
    assert 'مستخدم' not in j['blocks'][0]['text'] and 'سنتان' not in j['blocks'][0]['text'],j
    finish(page,j)
    page.evaluate('window.__testJob=null');page.locator('.lingo-comment-tools .lingo-btn').last.click();j=job(page)
    assert [b['text'] for b in j['blocks']]==['تعليق آخر مستقل.'],j
    finish(page,j)
    # Icon-only drawer opener without an aria-label.
    fixture(page,'''<article><div data-testid="answer-content"><p>Answer.</p></div><button id="icon" onclick="document.getElementById('drawer').style.display='block'">💬</button><div id="drawer" style="display:none"><div><div class="q-text">تعليق مخفي.</div><div><div>رد</div></div></div></div></article>''')
    assert page.locator('.lingo-comment-tools').count()==0
    page.locator('#icon').click()
    page.wait_for_function("document.querySelectorAll('.lingo-comment-tools').length===1")
    page.locator('.lingo-comment-tools .lingo-btn').click();j=job(page)
    assert [b['text'] for b in j['blocks']]==['تعليق مخفي.'],j
    finish(page,j)
    browser.close()
print('Reader browser fixtures passed (multi-card, full expansion, inline toggle, mid-paragraph, navigation guard, nested plain span, delayed content, late append, DOM replacement)')

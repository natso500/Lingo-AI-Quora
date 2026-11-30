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
    finish(page,j)
    assert page.locator('.lingo-inline').count()==4
    assert page.locator('.lingo-folded').count()==1
    page.locator('.lingo-more').click()
    assert page.locator('.lingo-folded').count()==0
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
    browser.close()
print('Reader browser fixtures passed (multi-card, full expansion, inline toggle, mid-paragraph, navigation guard)')

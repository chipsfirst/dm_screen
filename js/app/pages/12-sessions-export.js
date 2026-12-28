/* Экспорт сессии: Markdown, PDF и внешние ссылки. */
import { saveFile } from './12-sessions-core.js';
import { hydrateSessionHtml } from './12-sessions-html.js';
import { findSession } from './12-sessions-storage.js';
function htmlToMarkdown(html){
  const clean = (typeof sanitizeSessionHtml === 'function') ? sanitizeSessionHtml(html) : (html || '');
  const root=document.createElement('div'); root.innerHTML=clean;
  function walk(node){
    if(node.nodeType===3) return node.nodeValue;
    if(node.nodeType!==1) return '';
    const tag=node.nodeName.toLowerCase();
    const inner=Array.from(node.childNodes).map(walk).join('');
    switch(tag){
      case 'h1': return '\n# '+inner.trim()+'\n';
      case 'h2': return '\n## '+inner.trim()+'\n';
      case 'h3': return '\n### '+inner.trim()+'\n';
      case 'h4': return '\n#### '+inner.trim()+'\n';
      case 'strong': case 'b': return '**'+inner+'**';
      case 'em': case 'i': return '_'+inner+'_';
      case 's': case 'strike': case 'del': return '~~'+inner+'~~';
      case 'u': return inner;
      case 'code': return '`'+inner+'`';
      case 'pre': return '\n```\n'+node.textContent.replace(/\n+$/,'')+'\n```\n';
      case 'blockquote': return '\n> '+inner.trim().replace(/\n/g,'\n> ')+'\n';
      case 'a': {
        const cid=node.getAttribute('data-card-open');
        if(cid) return '[['+inner.trim()+']]';
        return '['+inner+']('+(node.getAttribute('href')||'')+')';
      }
      case 'img': return '!['+(node.getAttribute('alt')||'')+']('+(node.getAttribute('src')||'')+')';
      case 'ul': return '\n'+Array.from(node.children).map(li=>'- '+li.textContent.trim()).join('\n')+'\n';
      case 'ol': return '\n'+Array.from(node.children).map((li,i)=>(i+1)+'. '+li.textContent.trim()).join('\n')+'\n';
      case 'li': return inner;
      case 'br': return '\n';
      case 'hr': return '\n---\n';
      case 'p': case 'div': return '\n'+inner+'\n';
      case 'button': return '';
      default: return inner;
    }
  }
  let md=walk(root);
  md=md.replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
  return md;
}

function downloadFile(name, content, mime){
  saveFile(name, content, mime || 'text/plain;charset=utf-8');
}
function safeFileName(name){ return String(name||'session').replace(/[\/\\:*?"<>|]+/g,'_').slice(0,80); }

/* Внешние ссылки: в нативном приложении вебвью не открывает target="_blank" сам */
function openExternalLink(url){
  const T = window.__TAURI__;
  if(T && T.core && typeof T.core.invoke === 'function'){
    T.core.invoke('open_external', { url }).catch(err=>{
      toast('Не удалось открыть ссылку: ' + (err && err.message ? err.message : err));
    });
    return true;
  }
  return false;
}
document.addEventListener('click', e=>{
  const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
  if(!a) return;
  const href = a.getAttribute('href') || '';
  if(!/^https?:\/\//i.test(href)) return;
  if(openExternalLink(a.href)) e.preventDefault();
});
function withSessionMedia(fn){
  if(typeof loadAllMedia === 'function'){ loadAllMedia().then(fn).catch(fn); return; }
  fn();
}
function exportSessionMd(){
  withSessionMedia(()=>{
    const s=findSession(activeSessionId); if(!s){ uiAlert('Нет активной сессии'); return; }
    let md='# '+(s.title||'Сессия')+'\n\n'+htmlToMarkdown(hydrateSessionHtml(s.html||''));
    const linked=(s.links||[]).map(id=> (typeof findBlock==='function'? findBlock(id):null)).filter(Boolean);
    if(linked.length) md += '\n\n## Связанные карточки\n'+linked.map(b=>'- '+(b.title||'Карточка')).join('\n');
    downloadFile(safeFileName(s.title)+'.md', md, 'text/markdown;charset=utf-8');
  });
}
function exportSessionPdf(){
  withSessionMedia(()=>{
    const s=findSession(activeSessionId); if(!s){ uiAlert('Нет активной сессии'); return; }
    const rawBody=hydrateSessionHtml(s.html||'');
    const bodyHtml=(typeof sanitizeSessionHtml === 'function') ? sanitizeSessionHtml(rawBody) : rawBody;
    const linked=(s.links||[]).map(id=> (typeof findBlock==='function'? findBlock(id):null)).filter(Boolean);
    const linkedHtml = linked.length
      ? `<h2>Связанные карточки</h2><ul>${linked.map(b=>'<li>'+escapeHtml(b.title||'Карточка')+'</li>').join('')}</ul>`
      : '';
    const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>${escapeHtml(s.title||'Сессия')}</title>
    <style>
      body{font-family:-apple-system,"Segoe UI",Roboto,sans-serif;color:#111;max-width:800px;margin:24px auto;padding:0 20px;line-height:1.6;font-size:14px}
      h1{font-size:24px;margin:0 0 14px}h2{font-size:19px}h3{font-size:16px}
      blockquote{border-left:3px solid #999;margin:10px 0;padding:4px 12px;color:#555}
      pre{background:#f4f4f4;padding:10px;border-radius:6px;white-space:pre-wrap;font-size:12px}
      code{background:#f4f4f4;padding:1px 4px;border-radius:3px}
      a{color:#1155cc} img{max-width:100%}
    </style></head><body><h1>${escapeHtml(s.title||'Сессия')}</h1>${bodyHtml}${linkedHtml}</body></html>`;
    if(window.__TAURI__ && window.__TAURI__.dialog){
      saveFile(safeFileName(s.title||'Сессия')+'.html', html, 'text/html;charset=utf-8');
      toast('Файл сохранён — откройте его в браузере и напечатайте в PDF');
      return;
    }
    const frame=document.createElement('iframe');
    frame.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(frame);
    const doc=frame.contentWindow.document;
    doc.open(); doc.write(html); doc.close();
    setTimeout(()=>{
      try{ frame.contentWindow.focus(); frame.contentWindow.print(); }
      catch(e){ uiAlert('Не удалось открыть печать: '+e.message); }
      setTimeout(()=>frame.remove(), 1500);
    }, 400);
  });
}


export { htmlToMarkdown, downloadFile, safeFileName, openExternalLink, exportSessionMd, exportSessionPdf };

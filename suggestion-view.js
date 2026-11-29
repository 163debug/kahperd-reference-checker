'use strict';
const SuggestionView = (() => {
  function model(r, styles = []) {
    const before = r.original.split('').map((ch,i) => ({ch,...styles?.[i]}));
    const target = before.map(c => ({...c}));
    const changes = [];
    for (const range of [...(r.formatChecks || []), ...(r.bookTitle ? [r.bookTitle] : [])]) {
      let changed = false, unknown = false;
      for (let i = range.start; i < range.end; i++) {
        if (target[i][range.key] !== true) {
          if (before[i][range.key] == null) unknown = true;
          else if (!/\s/.test(before[i].ch)) before[i].styleChange = true;
          target[i][range.key] = true;
          target[i].styleChange = true;
          changed = true;
        }
      }
      if (changed) changes.push(range.field+' '+range.label+(unknown?' 제안 (원본 서식 일부 또는 전체 확인 불가)':' 적용'));
    }
    for (const issue of r.issues.filter(i => i.id === 'issue-emphasis')) {
      for (let i=issue.start; i<issue.end; i++) {
        if (target[i].bold || target[i].italic) {
          before[i].styleChange = target[i].styleChange = true;
          target[i].bold = target[i].italic = false;
        }
      }
      changes.push('호 번호 강조 해제');
    }
    const after = [];
    let cursor = 0;
    const visible = s => s.replace(/ /g,'␠');
    for (const e of r.edits) {
      if (e.start < cursor) continue;
      const old = r.original.slice(e.start,e.end), next = e.replacement;
      let left=0, right=0;
      while (left<old.length && left<next.length && old[left]===next[left]) left++;
      while (right<old.length-left && right<next.length-left && old[old.length-1-right]===next[next.length-1-right]) right++;
      for (let i=cursor;i<e.start+left;i++) after.push(target[i]);
      const added=next.slice(left,next.length-right);
      function align(oldStart, oldEnd, value) {
        // Preserve unchanged runs inside a replacement, e.g. 2024 → (2024).
        const original=r.original.slice(oldStart,oldEnd);
        let length=0, source=0, dest=0;
        if(original.length*value.length<=65536){
          const row=new Uint32Array(value.length+1);
          for(let a=0;a<original.length;a++){
            for(let b=value.length-1;b>=0;b--){
              row[b+1]=original[a]===value[b]?row[b]+1:0;
              if(row[b+1]>length){length=row[b+1];source=a+1-length;dest=b+1-length;}
            }
          }
        }
        if(length){
          align(oldStart,oldStart+source,value.slice(0,dest));
          for(let i=oldStart+source;i<oldStart+source+length;i++) after.push(target[i]);
          align(oldStart+source+length,oldEnd,value.slice(dest+length));
          return;
        }
        for(let i=oldStart;i<oldEnd;i++) before[i].diff=true;
        for(const ch of value) after.push({ch,diff:true});
        if(original || value) changes.push(original && value ? '“'+visible(original)+'” → “'+visible(value)+'”' : value ? '“'+visible(value)+'” 추가' : '“'+visible(original)+'” 삭제');
      }
      align(e.start+left,e.end-right,added);
      for (let i=e.end-right;i<e.end;i++) after.push(target[i]);
      cursor=e.end;
    }
    for (let i=cursor;i<target.length;i++) after.push(target[i]);
    return {before,after,changes,text:r.suggested};
  }
  function render(chars, side) {
    const root=document.createDocumentFragment();
    for(let i=0;i<chars.length;) {
      const c=chars[i];
      const key=x=>[!!x.bold,!!x.italic,!!side && !!x.diff,!!side && !!x.styleChange].join(',');
      let j=i+1;
      while(j<chars.length && key(chars[j])===key(c)) j++;
      let node=document.createTextNode(chars.slice(i,j).map(x=>x.ch).join(''));
      const wrap=tag=>{const n=document.createElement(tag);n.append(node);node=n;};
      if(c.bold) wrap('strong');
      if(c.italic) wrap('em');
      if(side && (c.diff || c.styleChange)) {
        wrap(c.diff ? (side==='before'?'del':'ins') : 'mark');
        node.className='proposal-change';
      }
      root.append(node);
      i=j;
    }
    return root;
  }
  async function write(m,clipboard,Item) {
    try {
      const box=document.createElement('div');
      box.append(render(m.after));
      await clipboard.write([new Item({'text/plain':new Blob([m.text],{type:'text/plain'}),'text/html':new Blob([box.innerHTML],{type:'text/html'})})]);
      return 'rich';
    } catch {
      try {await clipboard.writeText(m.text);return 'plain';} catch {return 'manual';}
    }
  }
  return {model,render,write};
})();

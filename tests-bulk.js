'use strict';
function bulkFixtures(rule){
  const [ko,en]=rule.examples.journal;
  const book=rule.examples.book[0];
  const raw=[en.slice(0,-1),ko,ko,book,'분류 불명 자료 <문자>',ko.replace(').',')..').replace(/학회지|연구, \d+.*$/,'불명 자료')];
  const entries=raw.map(text=>({text,styles:text.split('').map(()=>({bold:false,italic:false}))}));
  // Supply correctly formatted source ranges for the two duplicate entries.
  for(const i of [1,2]){
    const r=rule.reference(raw[i]);
    for(const f of r.formatChecks||[])for(let p=f.start;p<f.end;p++)entries[i].styles[p][f.key]=true;
  }
  const records=entries.map(e=>rule.reference(e.text,'auto',e.styles));
  return {raw,entries,records,sorting:rule.sortReferences(records)};
}
{
  function check(name,run){
    ValidationSuite.cases.push({name:'전체 수정안 · '+name,input:'가상 목록 및 기존 형식 예시',expected:'조건 충족',run(){
      const pass=!!run();return {pass,actual:pass?'조건 충족':'조건 불충족'};
    }});
  }
  for(const rule of [Kahperd,Kssm]){
    const f=bulkFixtures(rule),build=sorted=>SuggestionView.list(f.records,f.entries,rule,f.sorting,sorted);
    const m=build(false),sorted=build(true);
    const container=proposal=>{const div=document.createElement('div');div.append(SuggestionView.content(proposal));return div;};
    check(rule.name+' 전체 건수 및 입력 순서',()=>m.rows.length===f.records.length && m.rows.every((r,i)=>r.index===i));
    check(rule.name+' 중복 문헌 유지',()=>m.rows[1].text===m.rows[2].text && m.rows.filter(r=>r.text===f.raw[1]).length===2);
    check(rule.name+' 실패 문헌 원문 보존',()=>m.rows[4].text===f.raw[4] && m.rows[4].pending && !m.rows[4].changed);
    check(rule.name+' 미확정 문헌의 일부 수정도 보류',()=>{
      const r={...f.records[4],suggested:'변경된 정보',edits:[{start:0,end:f.raw[4].length,replacement:'변경된 정보'}]};
      return SuggestionView.list([r],[f.entries[4]],rule).text===f.raw[4];
    });
    check(rule.name+' 정상 문헌 서식 유지',()=>!m.rows[1].changed && m.rows[1].text===f.raw[1] && m.rows[1].after.some(c=>c.bold));
    check(rule.name+' 마침표 수정과 스타일',()=>m.rows[0].changed && m.rows[0].text===rule.examples.journal[1] && m.rows[0].after.some(c=>c.italic));
    check(rule.name+' 정렬 기준 일치',()=>JSON.stringify(sorted.rows.map(r=>r.index))===JSON.stringify(f.sorting.order));
    check(rule.name+' 미리보기와 HTML 문단 일치',()=>[...container(sorted).children].every((p,i)=>p.tagName==='P'&&p.textContent===sorted.rows[i].text)&&container(sorted).children.length===f.raw.length&&sorted.text===sorted.rows.map(r=>r.text).join('\n'));
    check(rule.name+' 깨끗한 서식과 안전한 HTML',()=>{const div=container(m);return !!div.querySelector('strong')&&!!div.querySelector('em')&&!div.querySelector('mark,ins,del,문자')&&div.children[4].textContent===f.raw[4]&&div.children[4].innerHTML.includes('&lt;문자&gt;');});
    check(rule.name+' 호 번호 일반체',()=>{const s=m.rows[0].text;
      const match=/\d+\((\d+)\),/.exec(s);return !!match && m.rows[0].after.slice(match.index+match[0].indexOf('('),match.index+match[0].indexOf(')')+1).every(c=>!c.bold&&!c.italic);});
    check(rule.name+' 두 집계는 겹칠 수 있음',()=>{const r={...f.records[0],issues:f.records[0].issues.concat({id:'test-review',level:rule.review,start:0,end:0})};const x=SuggestionView.list([r],[f.entries[0]],rule);return x.changed===1&&x.pending===1;});
    for(const size of [50,101])check(rule.name+' '+size+'개 목록',()=>{
      const list=Array.from({length:size},(_,i)=>rule.examples.journal[0].replace(/\d{4}/,String(1900+i))).join('\n');
      const entries=ReferenceInput.entries(list,'ref',null,rule.starts),records=entries.map(e=>rule.reference(e.text));
      const proposal=SuggestionView.list(records,entries,rule,rule.sortReferences(records),true);
      return entries.length===size && container(proposal).children.length===size && proposal.text.split('\n').length===size;
    });
  }
  check('학회별 동일 저자 연도 정렬 차이',()=>{
    const s=[Kssm.examples.journal[0].replace('2024','2025'),Kssm.examples.journal[0].replace('2024','2020')];
    return [Kahperd,Kssm].map(rule=>rule.sortReferences(s.map(t=>rule.reference(t))).order.join(',')).join('/')==='0,1/1,0';
  });
}
// Live form verification in a dedicated browser session.
function verifyBulkForm(){
  const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
  const sw=id=>{$('society').value=id;$('society').onchange()};
  $('refMode').click();
  for(const id of ['kahperd','kssm']){
    sw(id);const r=rule;const f=bulkFixtures(r);
    setInput(f.raw.join('\n\n'));invalidate();inspect();
    const panel=$('bulkPreview'),check=$('sortedCopy');
    assert(panel.children.length===f.raw.length&&!panel.parentNode.open&&!check.checked,'initial');
    const plain=()=>[...$('bulkPreview').children].map(p=>p.textContent).join('\n');
    const inputOrder=SuggestionView.list(records,entries,r,sorting,false).text;
    assert(plain()===inputOrder,'original order');
    check.click();assert(plain()===SuggestionView.list(records,entries,r,sorting,true).text,'sorted order');
    assert($('bulkPreview').querySelector('strong')&&$('bulkPreview').querySelector('em'),'styles');
    const old=$('bulkCopy');setInput(r.examples.journal[0]);invalidate();
    assert($('results').hidden,'invalidate');old.click();
    inspect();assert(!$('sortedCopy').checked&&!$('bulkPreview').parentNode.open&&$('bulkPreview').children.length===1,'new results');
    sw(id==='kahperd'?'kssm':'kahperd');assert(!$('bulkCopy')&&$('results').hidden,'society reset');
  }
  return true;
}

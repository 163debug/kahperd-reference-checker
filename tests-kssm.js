'use strict';
(()=>{
  const k=Kssm;
  const [ko,en]=k.examples.journal;
  const issue=(record,id)=>record.issues.some(i=>i.id===id);
  const test=(name,input,expected,actual)=>ValidationSuite.cases.push({
    name:'한국스포츠산업경영학회 · '+name,input,expected:JSON.stringify(expected),
    run(){const value=actual();return {pass:JSON.stringify(value)===JSON.stringify(expected),actual:JSON.stringify(value)};}
  });
  for(const [type,items] of Object.entries(k.examples)){
    if(type==='citation')continue;
    for(const s of items)test(k.types[type]+' 예시',s,[s,false],()=>{
      const r=k.reference(s,type);return [r.suggested,r.status===k.error];
    });
  }
  test('같은 저자·연도 공백의 학회별 차이',ko,[ko,ko.replace(' (','(')],()=>[k.reference(ko).suggested,Kahperd.reference(ko).suggested]);
  test('국문 &',ko.replace(', ',' & '),ko,()=>k.reference(ko.replace(', ',' & ')).suggested);
  test('영문 마지막 &',en.replace(', & ',', '),en,()=>k.reference(en.replace(', & ',', ')).suggested);
  test('미출간 문헌의 권·페이지','Lake, P. (in press). Fictional study. Fictional Review.',false,()=>issue(k.reference('Lake, P. (in press). Fictional study. Fictional Review.'),'volume-pages'));
  test('웹 자료 누락',k.examples.web[1],['웹 주소 누락','검색일 또는 인출일 누락'],()=>k.reference('Lake, P. (n. d.). Fictional games. Sample Press.','web').issues.filter(i=>i.manual).map(i=>i.message));
  test('학위논문 지역의 본문·예시 차이',k.examples.thesis[0],'확인 필요',()=>k.reference(k.examples.thesis[0].replace(', 서울.','.'),'thesis').issues.find(i=>i.id==='location')?.level);
  test('출판사 Author',k.examples.book[0],true,()=>issue(k.reference('가상학회 (2024). 가상 책. 서울: 가상학회.','book'),'publisher-author'));
  test('서식 복사용 범위',en,['Fictional Sport Journal','2'],()=>{
    const m=SuggestionView.model(k.reference(en));const b=document.createElement('div');b.append(SuggestionView.render(m.after));return [...b.querySelectorAll('em')].map(n=>n.textContent);
  });
  test('서식 비교·호 강조 해제',ko,[true,false],()=>{
    const p=ko.indexOf('(1)')+1,styles=ko.split('').map((_,i)=>({bold:i===p,italic:false}));
    const m=SuggestionView.model(k.reference(ko,'journal',styles),styles);
    return [m.changes.includes('호 번호 강조 해제'),m.after[p].bold];
  });
  const people='홍가람, 김하늘, 박다온, 정가온, 윤가람, 최하늘';
  for(const [s,n,short] of [[people,6,false],[people+', 한새봄',7,true],[people+' 등',6,false]])
    test('목록 저자 수 '+s,s,short,()=>issue(k.reference(ko.replace('홍가람, 김하늘',s)),'many'));
  const cited=(s,count,occurrence)=>k.citation(s,{count,occurrence});
  for(const [s,n,occ,status] of [
    ['홍가람(2024)',1,'first','정상'],['홍가람과 김하늘(2024)',2,'first','정상'],['Hong과 Kim(2024)',2,'first','정상'],
    ['(홍가람, 김하늘, 2024)',2,'repeat','정상'],['(Lake & Reed, 2024)',2,'first','정상'],
    ['(홍가람, 김하늘, 박다온, 2024)',3,'first','정상'],['홍가람 등(2024)',3,'repeat','정상'],
    ['홍가람 등(2024)',3,'first','수정 필요'],['홍가람 등(2024)',6,'first','확인 필요'],
    ['('+people+', 2024)',6,'first','확인 필요'],['홍가람 등(2024)',7,'first','정상'],
    ['(홍가람, 김하늘, 박다온, 2024)',3,'','확인 필요'],['홍가람 등(2024)',6,'repeat','정상']
  ])test('인용 차례 '+n+' '+occ,s,status,()=>cited(s,n,occ).status);
  test('6명인 경우에도 구두점 검사','(홍가람 등 2024)','(홍가람 등, 2024)',()=>cited('(홍가람 등 2024)',6,'first').suggested);
  test('동시 인용 국문 먼저','(Lake, 2024; 김가람, 2023)',true,()=>issue(k.citation('(Lake, 2024; 김가람, 2023)'),'order'));
  test('복수 연도','(Lake, 2024, 2020)','(Lake, 2020, 2024)',()=>k.citation('(Lake, 2024, 2020)').suggested);
  test('동일 연도 접미사','(Lake, 2024a, 2024b)','정상',()=>k.citation('(Lake, 2024a, 2024b)').status);
  test('직접 인용 페이지','“가상 문구” (Lake, 2024, p. 9)',false,()=>{const e=k.extract('“가상 문구” (Lake, 2024, p. 9)')[0];return issue(k.citation(e.text,{entry:e}),'page');});
  test('간접 인용 페이지 미요구','(Lake, 2024)',false,()=>issue(k.citation('(Lake, 2024)'),'page'));
  const run=(body,list,scope='full')=>CrossCheck.analyze(body,list,scope,k.crossProfile).stats;
  const solo=ko.replace(', 김하늘','');
  for(const [body,list,scope,key,value] of [
    ['홍가람과 김하늘(2024)',ko,'full','matches',1],['(박새봄, 1991)',ko,'full','missing',1],
    ['(박새봄, 1991)',ko,'full','unused',1],['(박새봄, 1991)',ko,'partial','held',1],
    ['(홍가람, 2024)',solo+'\n'+solo,'full','duplicates',1],
    ['홍가람 등(2024)',ko.replace('김하늘','김하늘, 박다온'),'full','matches',1],
    ['홍가람 등(2024)',[ko.replace('김하늘','김하늘, 박다온'),ko.replace('김하늘','김하늘, 정다온')].join('\n'),'full','review',3],
    ['홍가람 등은 말했다.',solo,'full','unused',0],['(“가상”, 2024)',ko,'full','unused',0],
    ['(QSS, 2024)',ko,'full','citeFail',1],['(Lake, in press)',en,'full','citeFail',1],
    ['홍가람 등(2024)',ko.replace('홍가람, 김하늘',people+' 등'),'full','missing',0],
    ['(홍가람, 2024)',solo+'\n\n???','full','refFail',1],
    ['(홍가람, 2024b)',solo.replace('2024','2024a')+'\n'+solo.replace('2024','2024b'),'full','matches',1]
  ])test('대응 '+key+' '+scope,body+'\n'+list,value,()=>run(body,list,scope)[key]);
  test('무저자 신문 · 본문 제목 축약','(“가상”, 2020)',true,()=>k.extract('(“가상”, 2020)')[0]?.uncertain===true);
  test('서술형 영문 일부 본문과 원문 위치','앞 문장. Hong과 Kim(2024)은 밝혔다.',true,()=>{const s='앞 문장. Hong과 Kim(2024)은 밝혔다.';const e=k.extract(s)[0];return s.slice(e.start,e.end)===e.text && e.groups[0].names.join('/')==='Hong/Kim';});
  test('명확한 신문 날짜 누락',k.examples.news[0],true,()=>k.reference(k.examples.news[0].replace('2024. 3. 9','2024'),'news').issues.some(i=>i.manual && i.message.includes('월·일')));
  test('두 페이지 번호 보존',k.examples.news[0],true,()=>k.reference(k.examples.news[0],'news').suggested.endsWith('pp. A1, A4.'));
  test('영문 학위논문 소재지 누락',k.examples.thesis[1],true,()=>k.reference(k.examples.thesis[1].replace(', Seoul.','.'),'thesis').issues.some(i=>i.manual && i.message.includes('소재지')));
  test('전자정보 예시와 검색일·URL 상충','Lake, P. (2020). Fictional study. [Electronic version]. Sample Journal, 2(1), 1-5.','확인 필요',()=>k.reference('Lake, P. (2020). Fictional study. [Electronic version]. Sample Journal, 2(1), 1-5.','web').status);
  test('직접 인용 가능성과 페이지 확인','“가상 인용” (홍가람, 2024)',true,()=>{const e=k.extract('“가상 인용” (홍가람, 2024)')[0];return issue(k.citation(e.text,{entry:e}),'page');});
  const order=list=>k.sortReferences(list.map(s=>k.reference(s))).order;
  test('첫 저자·저자 수·연도 정렬',ko,[2,1,0],()=>order([ko,solo,solo.replace('2024','2020')]));
  test('제목 관사 제외',en,[1,0],()=>order([en.replace('A fictional survey','The zebra'),en.replace('A fictional survey','An apple')]));
  test('시리즈 번호',en,[1,0],()=>order([en.replace('A fictional survey','Sample part 12'),en.replace('A fictional survey','Sample part 2')]));
  test('서로 다른 제목의 같은 연도',ko,true,()=>{const rs=[k.reference(ko),k.reference(ko.replace('경험','동기'))];k.checkList(rs);return rs.every(r=>issue(r,'list-suffix') && r.suggested===r.original);});
})();

const reportedReferences=[
  "최준규. 김필수, 최준서(2022). 친환경 가치관이 프로스포츠 그린마케팅과 관람만족에 미치는 영향: MZ세대 소비자를 중심으로. 한국스포츠산업경영학회지, 27(6), 94–107.",
  "최효정, 윤순진(2025).. 국내 마라톤 대회 참가자들의 친환경 행동 의도 -계획된 행동 이론과 규범 활성화 모형의 적용. 한국환경사회학회 학술대회 자료집, 2025(11), 157-160.",
  "Cury, R., Kennelly, M., & Howes, M. (2023). Environmental sustainability in sport: A systematic literature review. European Sport Management Quarterly, 23(1)(1), 13–37."
];
{
  const [author,meeting,issue]=reportedReferences;
  for(const rule of [Kahperd,Kssm]){
    function check(name,input,expected,verify){
      ValidationSuite.cases.push({name:rule.name+' · '+name,input,expected,run(){
        const r=rule.reference(input);
        return {pass:r.suggested===expected && verify(r),actual:r.status+' · '+r.suggested};
      }});
    }
    const error=r=>r.status===rule.error;
    for(const sep of ['. ', ',, ', '; ', ',', ',  '])
      check('국문 저자 구분 '+JSON.stringify(sep),author.replace('. ',sep),author.replace('. ',', '),r=>error(r)&&!r.issues.some(i=>i.id==='year-unknown'));
    for(const sep of ['.. ', ', ', ' '])
      check('자료집 연도 구분 '+JSON.stringify(sep),meeting.replace('.. ',sep),meeting.replace('.. ','. '),r=>error(r)&&(rule===Kssm?r.type==='auto'&&r.issues.some(i=>i.level===rule.review):r.type==='conference'));
    const valid=issue.replace('(1)(1)','(1)');
    for(const bad of ['(1)(1)','((1))','(1)(2)']){
      const input=valid.replace('(1)',bad),different=bad==='(1)(2)';
      check('권·호 '+bad,input,different?input:valid,r=>error(r)&&r.issues.some(i=>i.id==='issue-shape')&&(!different||r.issues.some(i=>i.id==='issue-value'&&i.level===rule.review)));
    }
    check('페이지 끝 중복 마침표',valid+'.',valid,error);
    check('정상 이니셜과 권·호',valid,valid,r=>!error(r));
    const ellipsis=valid.replace('Environmental sustainability','Environmental ... sustainability');
    check('제목의 말줄임표',ellipsis,ellipsis,r=>!error(r));
    for(const suffix of [' doi: 10.1234/abc..',' doi: 10.1234/23(1)(2)',' https://example.org/path..']){
      const input=valid+suffix;check('식별자·주소 보존 '+suffix,input,input,r=>!r.issues.some(i=>i.id==='issue-shape'));
    }
    check('유형 미확정·저자 오류','최준규. 김필수(2022). 불명 자료.','최준규, 김필수(2022). 불명 자료.',r=>error(r)&&r.type==='auto');
    check('제목 안 학술대회 자료집',valid.replace('Environmental sustainability','학술대회 자료집 분석'),valid.replace('Environmental sustainability','학술대회 자료집 분석'),r=>r.type==='journal');
    check('중복 호 삭제 비교 및 복사',issue,valid,r=>{
      const model=SuggestionView.model(r),box=document.createElement('div');box.append(SuggestionView.render(model.after));
      return model.before.filter(c=>c.diff).map(c=>c.ch).join('')==='(1)' && box.textContent===valid && !!box.querySelector('em') && !box.querySelector('del,ins,mark');
    });
  }
}

// Run in a dedicated browser session; this scenario uses the live form and selection.
function verifyPunctuationForm(){return (()=>{
 const assert=(cond,msg)=>{if(!cond)throw Error(msg)};
 const sw=id=>{$('society').value=id;$('society').onchange()};
 $('refMode').click();setInput('');invalidate();sw('kssm');assert(!$('toast').textContent,'empty');
 editor.replaceChildren();const strong=document.createElement('strong');strong.textContent='최준규';editor.append(strong,reportedReferences[0].slice(3));invalidate();
 sw('kahperd');assert(!$('toast').textContent && editor.contains(strong),'input without results');sw('kssm');assert(!$('toast').textContent,'repeat');
 for(const id of ['kssm','kahperd']){
   if($('society').value!==id)sw(id);
   for(const [i,s] of reportedReferences.entries()){
     if(i!==0 || editor.textContent!==s){setInput(s);invalidate()}
     inspect();const c=$('results').querySelector('.resultcard');
     assert(records[0].status===rule.error && c.querySelector('.suggest') && c.querySelector('.suggest').textContent===[s.replace('최준규.','최준규,'),s.replace('(2025)..','(2025).'),s.replace('(1)(1)','(1)')][i],id+' case '+i);
     if(id==='kssm' && i===0){
       sw('kahperd');assert(editor.contains(strong) && $('results').hidden && !$('results').childElementCount && $('toast').textContent.includes('다시 검사'),'reset');
       sw('kssm');assert(!$('toast').textContent && editor.contains(strong),'stale notification');
     }
   }
 }
 return true
})();}

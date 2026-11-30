'use strict';
{
  const ref=(header,title='가상 관람 연구')=>header+'. '+title+'. 가상체육연구, 1(1), 1-9.';
  function check(name,fn){
    ValidationSuite.cases.push({name:'교차검사 후보 · '+name,input:'가상 인용과 참고문헌',expected:'조건 충족',run(){
      const pass=!!fn();return {pass,actual:pass?'조건 충족':'조건 불충족'};
    }});
  }
  for(const society of [Kahperd,Kssm]){
    const test=(label,fn)=>check(society.name+' · '+label,fn);
    function inspect(body,headers,scope='full'){
      return CrossCheck.analyze(body,headers.map(h=>ref(h)).join('\n'),scope,society.crossProfile);
    }
    const edges=r=>r.rows.flatMap(x=>x.differences||[]);
    const types=r=>edges(r).map(e=>e.fields.join('+')).join(',');
    const a='김민수, 박지훈',b='김민수, 박지환',three=a+', 이서연';
    test('다른 연도 · 양쪽 확인을 한 항목으로 표시',()=>{
      const r=inspect(a+'(2026)',[a+'(2025)']);
      return types(r)==='year' && r.stats.review===2 && r.stats.reviewIssues===1 && !r.stats.matches && !r.stats.missing && !r.stats.unused;
    });
    test('여러 연도 후보 · 먼 연도도 보존',()=>{
      const r=inspect(a+'(2026)',[a+'(2001)',a+'(2025)']);
      return types(r)==='year,year' && r.stats.reviewIssues===1 && edges(r)[0].unit.year==='2001';
    });
    test('반복과 여러 연도 · 정확 대응 우선',()=>{
      const r=inspect('('+a+', 2024, 2026). '+a+'(2026)',[a+'(2024)',a+'(2025)']);
      return r.stats.keys===2 && r.stats.occurrences===3 && r.stats.matches===1 && r.stats.reviewIssues===1 &&
        r.rows.find(row=>row.differences).locations.length===2 && edges(r).every(e=>e.unit.year==='2025');
    });
    test('국문 한 글자 차이',()=>types(inspect(a+'(2024)',[b+'(2024)']))==='name');
    test('영문 성 철자 · 이름 이니셜 분리',()=>types(inspect('(Huang & Chiu, 2024)',['Huang, Y., & Chu, W. (2024)']))==='name');
    test('단독 저자 유사 이름 제외',()=>!edges(inspect('박지훈(2024)',['박지환(2024)'])).length);
    test('첫 저자만 같고 두 번째 저자가 다른 경우 제외',()=>!edges(inspect(a+'(2024)',['김민수, 윤다온(2024)'])).length);
    test('두 저자가 일치하는 전원 표기에서 다른 공동저자',()=>types(inspect(three+'(2024)',[a+', 윤다온(2024)']))==='name');
    test('국문 제1저자 순서 · 이동한 위치',()=>{
      const r=inspect(three+'(2024)',['박지훈, 김민수, 이서연(2024)']);
      return types(r)==='order' && edges(r)[0].changed.join(',')==='0,1';
    });
    test('영문 공동저자 순서',()=>types(inspect('(Lake, Hill & Reed, 2024)',['Lake, P., Reed, J., & Hill, B. (2024)']))==='order');
    test('같은 성이 반복되면 순서를 추측하지 않음',()=>!edges(inspect('(Hill, Hill & Reed, 2024)',['Hill, P., Reed, J., & Hill, B. (2024)'])).length);
    for(const [left,right,explanation] of [['2024a','2024b','두 연도'],['2024','2024a','본문에'],['2024b','2024','참고문헌에']]){
      test('접미사 '+left+' / '+right,()=>{
        const r=inspect(a+'('+left+')',[a+'('+right+')']);
        return types(r)==='suffix' && edges(r)[0].basis.includes(explanation) && !r.stats.matches;
      });
    }
    test('접미사 누락에 복수 후보',()=>types(inspect('김민수(2024)',['김민수(2024b)','김민수(2024a)']))==='suffix,suffix');
    test('접미사 정확 대응이 먼저',()=>{
      const r=inspect(a+'(2024a)',[a+'(2024a)',a+'(2024b)',b+'(2024a)']);
      return r.stats.matches===1 && !edges(r).length;
    });
    test('연도 및 순서 복합 차이',()=>types(inspect(three+'(2024)',['박지훈, 김민수, 이서연(2025)']))==='order+year');
    test('연도 및 철자 차이 · 공통 저자 둘 필요',()=>types(inspect(three+'(2024)',[b+', 이서연(2025)']))==='name+year' &&
      !edges(inspect(a+'(2024)',[b+'(2025)'])).length);
    test('무관한 문헌 · 전체 및 부분',()=>{
      const full=inspect(a+'(2024)',['윤다온(2024)']),part=inspect(a+'(2024)',['윤다온(2024)'],'partial');
      return !edges(full).length && full.stats.missing===1 && full.stats.unused===1 && !part.stats.unused && part.stats.held===1;
    });
    test('후보·미인용 보류 분리',()=>{
      const r=inspect(a+'(2026)',[a+'(2025)','윤다온(2020)'],'partial');
      return r.stats.held===1 && r.stats.reviewIssues===1 && !r.stats.matches;
    });
    test('두 인용이 같은 후보를 공유 · 각각 유지',()=>{
      const r=inspect(a+'(2024, 2026)',[a+'(2025)']);
      return r.stats.reviewIssues===2 && edges(r).length===2 && r.units[0].relatedIdentities===2;
    });
    test('독립적인 두 불일치',()=>{
      const r=inspect('(김민수, 2024; 윤다온, 2026)',['김민수(2025)','윤다온(2001)']);
      return edges(r).length===2 && r.stats.reviewIssues===2 && r.units.every(u=>u.relatedIdentities===1);
    });
    test('중복 행 진단 유지',()=>{
      const r=inspect(a+'(2024)',[a+'(2025)',a+'(2025)']);
      return r.stats.duplicates===1 && r.stats.reviewIssues===1 && edges(r)[0].unit.rows.length===2;
    });
    test('국문·영문 축약의 정확 대응 및 연도 후보',()=>{
      for(const [cite,header] of [['김민수 등',three],['Lake et al.','Lake, P., Reed, J., & Hill, B. ']]){
        if(inspect(cite+'(2024)',[header+'(2024)']).stats.matches!==1 ||
          types(inspect(cite+'(2024)',[header+'(2025)']))!=='year')return false;
      }
      return !edges(inspect('김민수 등(2024)',[a+'(2025)'])).length;
    });
    test('아포스트로피·하이픈·이니셜',()=>{
      const r=inspect('(O’Neil & Reed-Hill, 2024)',["O'Neil, P., & Reed-Hill, B. (2024)"]);
      return r.stats.matches===1 && !edges(r).length && !edges(inspect('(Lake, P., 2024)',['Lake, B. (2025)'])).length;
    });
    test('단체·약어·미정 연도에 후보 생성 억제',()=>[
      ['가상학회(2024)','가상학회(2025)'],['(WHO, 2024)','WHO (2025)'],['김민수(2024)','김민수(n.d.)'],['김민수(2024)','김민수(in press)']
    ].every(([cite,header])=>!edges(inspect(cite,[header])).length));
    test('정확 후보가 여럿이면 다른 연도 억제',()=>{
      const r=CrossCheck.analyze(a+'(2024)',[ref(a+'(2024)'),ref(a+'(2024)','다른 가상 문헌'),ref(a+'(2025)')].join('\n'),'full',society.crossProfile);
      return !edges(r).length && r.rows[0].candidates.length===2;
    });
    test('파싱 실패 경고와 독립 확인 보존',()=>{
      const r=CrossCheck.analyze(a+'(2024). (???, ???)',ref(a+'(2025)')+'\n\n???','full',society.crossProfile);
      return !edges(r).length && r.stats.refFail===1 && r.stats.citeFail===1 && r.stats.reviewIssues>=3;
    });
    test('큰 목록·반복 인용·다수 후보의 집계',()=>{
      return [50,110].every(n=>{
        const body=Array(36).fill(a+'(2026)').join('. ');
        const r=inspect(body,Array.from({length:n},(_,i)=>a+'('+(1800+i)+')'));
        return r.stats.references===n && r.stats.occurrences===36 && r.stats.reviewIssues===1 && edges(r).length===n;
      });
    });
  }
  check('6인 축약 첫 인용 규정 상충 · 학회 독립',()=>{
    const body='김민수 등(2026)',list=ref('김민수, 박지훈, 이서연, 윤다온, 김가람, 홍가람(2025)');
    return CrossCheck.analyze(body,list,'full').rows[0].differences?.length===1 &&
      !CrossCheck.analyze(body,list,'full',Kssm.crossProfile).rows[0].differences;
  });
  check('KSSM 연도 없는 반복 인용 보존',()=>{
    const r=CrossCheck.analyze('김민수 등은 조사했다.',ref('김민수, 박지훈, 이서연(2025)'),'partial',Kssm.crossProfile);
    return r.stats.citeFail===1 && !r.rows.some(row=>row.differences);
  });
  function detail(body,headers){
    const r=CrossCheck.analyze(body,headers.map(h=>ref(h)).join('\n'),'full');
    const out=document.createElement('section');CrossCheckUI.render(out,r,body);
    const card=[...out.querySelectorAll('article')].find(c=>/불일치 의심|복수 후보 확인 필요/.test(c.innerText||c.textContent));
    const toggle=card.querySelector('button');
    if(toggle.getAttribute('aria-expanded')!=='false')throw Error('상세가 펼쳐져 있음');
    toggle.click();return {out,card,toggle,marks:[...card.querySelectorAll('mark')].map(m=>m.textContent)};
  }
  check('복수 연도 중 해당 연도만 강조',()=>{
    const d=detail('(김민수, 2024, 2026)',['김민수(2024)','김민수(2025)']);
    return d.marks.join('|')==='2026|2025' && d.card.textContent.includes('(김민수, 2024, 2026)');
  });
  check('영문 성 철자 · 후보 원문 접기 및 다시 열기',()=>{
    const d=detail('(Huang & Chiu, 2024)',['Huang, Y., & Chu, W. (2024)']);
    const toggle=[...d.card.querySelectorAll('button')].find(b=>b.textContent.includes('원문 보기'));
    toggle.click();const expanded=toggle.getAttribute('aria-expanded')==='true' && toggle.nextElementSibling.textContent.includes('목록 1번');
    d.toggle.click();d.toggle.click();
    return expanded && d.marks.join('|')==='Chiu|Chu' && d.card.querySelectorAll('mark').length===2;
  });
  check('국문 저자 순서 · 바뀐 두 위치만 강조',()=>detail('김민수, 박지훈, 이서연(2024)',['박지훈, 김민수, 이서연(2024)']).marks.join('|')==='김민수|박지훈|박지훈|김민수');
  check('세미콜론으로 구분한 인용 · 접미사만 강조',()=>detail('(박지훈, 2020; 김민수, 2024a)',['박지훈(2020)','김민수(2024b)']).marks.join('|')==='a|b');
  check('목록에서 성과 앞 저자의 이니셜 구분',()=>detail('(Lake & Bex, 2024)',['Lake, B., & Box, J. (2024)']).marks.join('|')==='Bex|Box');
  check('재검사 시 이전 후보와 상세 상태 초기화',()=>{
    const d=detail('김민수(2026)',['김민수(2025)']);
    CrossCheckUI.render(d.out,CrossCheck.analyze('윤다온(2020)',ref('윤다온(2020)')),'윤다온(2020)');
    return !d.out.querySelector('mark,[aria-expanded=true]') && !d.out.textContent.includes('김민수');
  });
}

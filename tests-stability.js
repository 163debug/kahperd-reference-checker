'use strict';
{
  for(const rule of [Kahperd,Kssm]){
    const profile=rule.crossProfile,extract=rule.extract||CitationInput.extract;
    const ref=header=>header+'. 가상 관람 연구. 가상체육논집, 18(3), 41-56.';
    const analyze=(body,list)=>CrossCheck.analyze(body,list,'full',profile);
    function check(id,label,input,test){
      ValidationSuite.cases.push({name:id+' · '+rule.name+' · '+label,input,expected:label,run(){
        const pass=!!test();return {pass,actual:pass?'기대 결과와 일치':'기대 결과와 불일치'};
      }});
    }
    const author='Alder, D., Birch, R., & Dune, M. (2023)';
    for(const [text,n] of [['Alder et al.',1],['Alder, Birch et al.',1],['Cove et al.',0],
      ['Alder, Cove et al.',0],['Birch, Alder et al.',0],['Alder, Dune et al.',0],
      ['Alder, Birch, Dune et al.',0]]){
      const body='('+text+', 2023)';
      check('QA-01','명시된 저자 순서와 생략 가능성 '+text,body,()=>analyze(body,ref(author)).stats.matches===n);
    }
    for(const [text,n] of [['Alder et al.',0],['Alder, Birch et al.',1]]){
      const body='('+text+', 2023)';
      check('QA-01','같은 연도 두 후보 · '+text,body,()=>{
        const r=analyze(body,[ref(author),ref(author.replace('Birch','Cove'))].join('\n'));
        return r.stats.matches===n && r.rows[0].candidates.length===(n?1:2);
      });
    }
    check('QA-01','6인 첫 인용의 학회별 형식 판정 보존','김민수 등(2023)',()=>{
      const r=rule.citation('김민수 등(2023)',{occurrence:'first',count:6});
      return rule===Kssm?r.issues.some(i=>i.id==='six' && i.level===rule.review):r.status===rule.ok;
    });

    for(const lang of ['ko','en']){
      const name=lang==='ko'?'가상체육논집':'Imaginary Sport Studies',key=lang==='ko'?'bold':'italic';
      const header=lang==='ko'?'서하린, 문도윤'+(profile?' ':'')+'(2023)':'Alder, D., & Birch, R. (2023)';
      const line=header+'. '+(lang==='ko'?'야간 구장의 접근 경험':'Walking after dusk')+'. '+name+', 18(3), ';
      function fixture(pages){
        const text=line+pages+'.',styles=Array.from(text,()=>({bold:false,italic:false}));
        for(const token of [name,'18'])for(let i=text.indexOf(token);i<text.indexOf(token)+token.length;i++)styles[i][key]=true;
        return {text,styles,r:rule.reference(text,'auto',styles)};
      }
      const correct=line+'41-56.',title=lang==='ko'?'야간 구장의 접근 경험':'Walking after dusk';
      for(const selected of ['auto','journal']){
        for(const [label,raw,spans] of [
          ['QA-04',correct.replace(title+'.',title+'..'),['..']],
          ['QA-05',correct.replace(name+',',name+',,'),[',, ']],
          ['QA-06',correct.replace('(3),','(3),,'),[',, ']],
          ['QA-06 복합',correct.replace('(2023).','(2023)..').replace('(3),','(3),,').slice(0,-1),['.. ', ',, ', '']]
        ]){
          check(label,lang+' '+selected+' · 위치, 서식 범위, 수정안과 재검사',raw,()=>{
            const r=rule.reference(raw,selected);
            const spansFound=r.edits.map(e=>raw.slice(e.start,e.end)).sort();
            return r.type==='journal' && r.status===rule.error && r.suggested===correct &&
              JSON.stringify(spansFound)===JSON.stringify([...spans].sort()) &&
              r.formatChecks.map(f=>raw.slice(f.start,f.end)).join('|')===name+'|18' &&
              r.formatChecks.every(f=>f.status===rule.review) && !rule.reference(r.suggested,selected).edits.length;
          });
        }
      }
      check('QA-05',lang+' · 실제 서식 오류와 구두점 오류 동시 진단',correct,()=>{
        const raw=correct.replace(name+',',name+',,');
        const r=rule.reference(raw,'auto',Array.from(raw,()=>({bold:false,italic:false})));
        return r.formatChecks.every(f=>f.status===rule.error) && r.formatChecks.length===2 &&
          r.suggested===correct && r.issues.some(i=>raw.slice(i.start,i.end)===',, ');
      });
      check('QA-02/06',lang+' · 중복 쉼표 뒤 불확실한 페이지 보존',correct,()=>{
        const raw=correct.replace('(3),','(3),,').replace('41-56','41 56');
        const r=rule.reference(raw);
        return r.suggested===correct.replace('41-56','41 56') &&
          r.issues.some(i=>i.id==='page-values' && raw.slice(i.start,i.end)==='41 56');
      });
      for(const t of ['Why walk? Walking after dusk','Walking... after dusk','Walking after dusk...','The U.S..','https://example.org/dusk..']){
        const raw=correct.replace(title+'.',t.endsWith('.')?t:t+'.');
        check('QA-04',lang+' · 제목 구두점 보존 '+t,raw,()=>rule.reference(raw).suggested===raw);
      }
      for(const suffix of [' doi: 10.1234/example.2023.18',' https://doi.org/10.1234/example.2023.18']){
        const raw=correct.replace(name+',',name+',,')+suffix;
        check('QA-05',lang+' · DOI 식별자 보존 '+suffix,raw,()=>{
          const clean=rule.reference(correct+suffix),damaged=rule.reference(raw);
          return damaged.suggested===clean.suggested && damaged.suggested.endsWith('10.1234/example.2023.18');
        });
      }
      if(lang==='en'){
        const raw=correct.replace('(2023)','2023');
        check('QA-07','권호·서식 위치와 영문 저자 원문 보존',raw,()=>{
          const r=rule.reference(raw);
          return r.suggested===correct && r.edits.length===1 && raw.slice(r.edits[0].start,r.edits[0].end)==='2023' &&
            r.formatChecks.map(f=>raw.slice(f.start,f.end)).join('|')===name+'|18';
        });
        for(const text of ['Group 2023. Walking after dusk.','Report No. 2023. Bristol: Publisher.',
          correct.replace(title,'The 2021 report, edition 2018')]){
          check('QA-07','단체명·판수·제목 속 숫자 보존',text,()=>!rule.reference(text).edits.some(e=>e.replacement==='(2023)'||e.replacement==='(2021)'||e.replacement==='(2018)'));
        }
      }
      for(const page of ['41 56','81\u00a0 94','41 56-58']){
        check('QA-02',lang+' · 페이지 위치와 값 보존 '+page,line+page+'.',()=>{
          const {r,text}=fixture(page),issue=r.issues.find(i=>i.id==='page-values');
          return r.status===rule.error && issue?.manual && text.slice(issue.start,issue.end)===page &&
            r.suggested===text && !r.edits.length && r.issues.length===1 &&
            r.formatChecks.map(f=>text.slice(f.start,f.end)).join('|')===name+'|18';
        });
      }
      check('QA-02',lang+' · 권호 공백과 복합 페이지 손상에도 뒤 숫자 재배정 금지',line+'41? 56 78.',()=>{
        const text=line.replace('18(3)','18 (3)')+'41? 56 78.';
        const r=rule.reference(text),i=r.issues.find(i=>i.id==='page-values');
        return r.suggested===text && i && text.slice(i.start,i.end)==='41? 56 78' &&
          r.formatChecks.map(f=>text.slice(f.start,f.end)).join('|')===name+'|18';
      });
      for(const page of ['41–56','41-56','41']){
        check('QA-02',lang+' · 정상 범위와 단일 페이지 기존 처리 '+page,line+page+'.',()=>{
          const {r,text}=fixture(page);
          return r.suggested===text && r.status===(page==='41'&&!profile?rule.review:rule.ok) &&
            !r.issues.some(i=>i.id==='page-values');
        });
      }
      check('QA-02',lang+' · 비교 및 일괄 미리보기의 문자·서식 범위',line+'41 56.',()=>{
        const {text,styles,r}=fixture('41 56');
        const individual=SuggestionView.model(r,styles);
        const list=SuggestionView.list([r],[{text,styles}],rule);
        const box=document.createElement('div');box.append(SuggestionView.content(list));
        const emphasis=[...box.querySelectorAll('strong,em')];
        return !individual.changes.length && individual.text===text && box.textContent===text &&
          list.pending===1 && list.changed===0 && list.text===text &&
          emphasis.every(e=>e.tagName===(lang==='ko'?'STRONG':'EM')) &&
          emphasis.map(e=>e.textContent).join('|')===name+'|18';
      });
    }

    for(const bodyForm of ['NFC','NFD'])for(const refForm of ['NFC','NFD']){
      const body='📝 이전 문장. 서하린(2023)은 관찰했다.\n(서하린, 2023; 문도윤, 2022)'.normalize(bodyForm);
      check('QA-03',bodyForm+' 본문 / '+refForm+' 목록 · 원문 위치와 인용 횟수',body,()=>{
        const list=[ref('서하린(2023)'),ref('문도윤(2022)')].join('\n').normalize(refForm);
        const r=analyze(body,list);
        return r.stats.matches===2 && r.stats.occurrences===3 && !r.stats.unused && !r.stats.review &&
          r.rows.every(row=>row.locations.every(l=>body.slice(l.start,l.end)===l.text &&
            l.text.slice(l.authorStart,l.authorEnd)===l.author && l.text.slice(l.yearStart,l.yearStart+4)===l.year));
      });
    }
    const who='서하린'.normalize('NFD'),mixed='앞 📝 ('+who+', 문도윤,2023)';
    check('QA-03','혼합형 구두점 오류의 원문 좌표와 국소 수정',mixed,()=>{
      const [entry]=extract(mixed),r=rule.citation(entry.text,{entry}),i=r.issues.find(i=>i.level===rule.error);
      return i && entry.text.slice(i.start,i.end)===',' && r.suggested==='('+who+', 문도윤, 2023)' &&
        mixed.slice(entry.start,entry.end)===entry.text;
    });
    check('QA-03','분해형 공동저자·접속사 및 반복 인용의 원문 보존','서하린, 문도윤, 정새롬(2023)',()=>{
      if(profile){
        const s='서하린과 문도윤(2023)'.normalize('NFD');
        return rule.citation(s).status===rule.ok && rule.citation(s).suggested===s;
      }
      const s='서하린, 문도윤, 정새롬(2023)'.normalize('NFD'),entry=extract(s)[0];
      return rule.citation(s,{entry,history:[{occurrence:'repeat',count:3}]}).suggested===who+' 등(2023)';
    });
    check('QA-03','정준 등가와 다른 이름을 구분',who+'(2023)',()=>!analyze(who+'(2023)',ref('서하림(2023)')).stats.matches);
    check('QA-03','불완전한 분해형 인용의 관련 문헌만 보류','('+who+', ?)',()=>{
      const r=analyze('('+who+', ?)',[ref('서하린(2023)'),ref('문도윤(2023)')].join('\n'));
      return r.stats.citeFail===1 && r.units[0].kind==='review' && r.units[1].kind==='unused' && r.failures[0].text==='('+who+', ?)';
    });
    check('QA-03','원문·서식 배열과 줄 경계 보존',who+'(2023)',()=>{
      const t=ref(who+'(2023)')+'\n'+ref('문도윤(2023)').normalize('NFD');
      const styles=t.split('').map((_,i)=>({bold:i%3===0,italic:i%5===0})),before=JSON.stringify(styles);
      const entries=ReferenceInput.entries(t,'ref',styles,rule.starts);
      return entries.length===2 && entries.map(x=>x.text).join('\n')===t &&
        entries[1].styles.every((s,i)=>s===styles[t.indexOf('\n')+1+i]) && before===JSON.stringify(styles);
    });
    check('QA-03','후보 비교에서 원문 분해 자모 범위 강조','(서하린, 문도윤, 2023)',()=>{
      const body='(서하린, 문도윤, 2023)'.normalize('NFD');
      const r=analyze(body,ref('서하린, 문도연(2023)').normalize('NFD'));
      const out=document.createElement('section');CrossCheckUI.render(out,r,body);
      out.querySelector('article button').click();
      return [...out.querySelectorAll('mark')].map(e=>e.textContent).join('|')==='문도윤|문도연'.normalize('NFD');
    });
  }
}

{
  for(const rule of [Kahperd,Kssm]){
    const extract=rule.extract||CitationInput.extract;
    const run=(body,refs,scope='full')=>CrossCheck.analyze(body,refs,scope,rule.crossProfile);
    const add=(label,raw,fn)=>ValidationSuite.cases.push({name:rule.name+' · '+label,input:raw,expected:label,run(){const pass=Boolean(fn());return {pass,actual:pass?'일치':'불일치'};}});
    for(const [body,n] of [
      ['May(2023)는 보고했다.',1],['(May, 2023)',1],['May & Park(2023)',1],['May et al.(2023)',1],
      ['in May (2023)',0],['(May 2023)',0],['on 5 May (2023)',0],['F(2023) = 1.23',0],['M(2023) = 4.3',0],
      ['SD(2023) < .5',0],['IOC(2023)는 보고했다.',1],['(n=2023; May, 2023; p=.01)',1],
      ['(May, 2023; n=2023; Park, 2024)',2],['조사기간(2023)을 검토했다.',0],
      ['라하늘, 좌하린(2023)은 보고했다. (라하늘, 2023)',2],
      ['라하늘(2023)은 관찰했다. 라하늘(2023)은 보고했다.'.normalize('NFD'),2]]){
      add('QA-09~11 '+body,body,()=>{const entries=extract(body);
        return entries.length===n && entries.every(e=>body.slice(e.start,e.end)===e.text) &&
          entries.every(e=>rule.citation(e.text,{entry:e}).suggested===e.text || !body.includes('n=2023'));
      });
    }
    const ref='서하린 '+(rule===Kssm?'(2023. 5. 18)':'(2023, 5월 18일)')+'. 야간 구장이 문을 열다. 가상일보, p. A4.';
    add('QA-08 발행일과 기자명 대응',ref,()=>run('서하린(2023)은 보도했다.',ref).stats.matches===1);
    for(const scope of ['partial','full'])add('QA-11 통계·인용 혼합 '+scope,ref,()=>{
      const r=run('F(2023) = 1.23. (n=2023; 서하린, 2023)',ref,scope);
      return r.stats.matches===1 && r.stats.missing===0;
    });
  }
}

{
  function test(label,raw,fn){
    ValidationSuite.cases.push({name:label,input:raw,expected:label,run(){const pass=Boolean(fn());return {pass,actual:pass?'일치':'불일치'};}});
  }
  for(const [title,head,imprint,key] of [['가상 구장 연구','서하린(2021). ','부산: 가상출판.','bold'],['Night walking','Alder, D. (2021). ','Bristol: Imaginary Press.','italic']]){
    const text=head+title+'. '+imprint;
    for(const mode of ['전달','일부 누락','미전달']){
      test('QA-12 · '+key+' '+mode,text,()=>{
        const styles=mode==='미전달'?null:Array.from(text,(_,i)=>({[key]:i>=head.length && i<head.length+title.length && (mode!=='일부 누락'||i!==head.length+1)}));
        const r=Kahperd.reference(text,'book',styles);
        return r.suggested===text && (mode==='전달'?r.status===Kahperd.ok:mode==='미전달'?r.status===Kahperd.review:
          r.issues.some(i=>i.id==='book-style' && i.start===head.length+1 && i.end===head.length+2));
      });
    }
  }
  for(const [first,err] of [['J.-H.',false],['J.‐H.',false],['J.-H',true],['J.--H.',true]]){
    const text='Alder, '+first+', & Birch, R. (2023). Why walk? Evening exercise. Imaginary Sport Studies, 18(3), 41-56.';
    for(const rich of [true,false]){
      test('QA-13/14 · '+first+' · '+rich,text,()=>{
        const pos=text.indexOf('Imaginary'),end=text.indexOf(', 18'),vol=text.indexOf('18(');
        const r=Kssm.reference(text,'journal',rich?Array.from(text,(_,i)=>({italic:i>=pos && i<end || i===vol || i===vol+1})):null);
        return r.issues.some(i=>i.id==='author-form')===err && r.suggested===text &&
          (rich?r.title==='Why walk? Evening exercise.' && !r.issues.some(i=>i.id==='boundary'||i.id==='title-case'):r.issues.some(i=>i.id==='boundary'));
      });
    }
  }
}

{
  for(const rule of [Kahperd,Kssm]){
    const extract=rule.extract||CitationInput.extract;
    function test(label,input,fn){ValidationSuite.cases.push({name:rule.name+' · '+label,input,expected:label,run(){const pass=Boolean(fn());return {pass,actual:pass?'일치':'불일치'};}});}
    const refs='남서율, 채소담(2020). 고요한 관중석. 수변경기연구, 17(3), 41-59.\n채소담(2020). 단독 기록. 수변경기연구, 17(3), 41-59.';
    for(const scope of ['full','partial']){
      const text='남서율과 채소담(2020)은 논의했다.';
      test('공저 인용의 대응 행 '+scope,text,()=>{
        const r=CrossCheck.analyze(text,refs,scope,rule.crossProfile);
        return r.rows[0].candidates[0].rows[0].index===1 && r.units[1].kind===(scope==='full'?'unused':'held') &&
          extract(text)[0].groups[0].names.join('/')==='남서율/채소담';
      });
    }
    for(const raw of ['(Linden, 2022, p. 43)','(남서율, 채소담, 2020, pp. 41–43)','Linden(2022, p. 43)']){
      test('직접 인용 위치와 쪽수 '+raw,raw,()=>{const a=extract('“같다”'+raw+'. (N=2000)');return a.length===1 && a[0].start===4 && a[0].text===raw && a[0].groups[0].years.length===1;});
    }
    const raw='류태호(2005). 학원스포츠의 과제와 전망. 한국스포\n츠교육학회지, 12(2), 91-108.';
    test('PDF 줄 경계의 원문과 복사 보존',raw,()=>{const e=ReferenceInput.entries(raw,'ref')[0];const r=referenceResult(e,'auto');
      const m=SuggestionView.list([r],[e],rule);return e.breaks.length===1 && r.status===rule.review && m.text===raw && m.pending===1 && SuggestionView.content(m).textContent===raw;});
  }
}

{
  const journal="최준규, 김필수, , 최준서(2022). 친환경 가치관이 프로스포츠 그린마케팅과 관람만족에 미치는 영향: MZ세대 소비자를 중심으로. 한국스포츠산업경영학회지, 27(6), 94–107.";
  const proceedings="최효정과 윤순진(2025). 국내 마라톤 대회 참가자들의 친환경 행동 의도 -계획된 행동 이론과 규범 활성화 모형의 적용. 한국환경사회학회 학술대회 자료집, 2025(11), 157-160.";
  for(const rule of [Kahperd,Kssm]){
    function test(label,raw,fn){ValidationSuite.cases.push({name:rule.name+' · '+label,input:raw,expected:label,run(){const pass=Boolean(fn());return {pass,actual:pass?'일치':'불일치'};}});}
    const normal='최준규, 김필수, 최준서',tail=journal.slice(journal.indexOf('(2022)'));
    for(const authors of ['최준규,, 김필수, 최준서','최준규, 김필수, , 최준서',', 최준규, 김필수, 최준서','최준규, 김필수, 최준서,','최준규와 김필수 및 최준서','최준규 & 김필수 등 최준서','최준규과 김필수, 최준서',normal]){
      const raw=authors+tail;
      test('개인 저자 구분 · '+authors,raw,()=>{
        const p=raw.indexOf('한국스포츠산업경영학회지'),end=raw.indexOf('(6)');
        const r=rule.reference(raw,'auto',Array.from(raw,(_,i)=>({bold:i>=p&&i<end})));
        return r.status===(authors===normal?rule.ok:rule.error) && r.suggested===normal+tail &&
          r.formatChecks.every(x=>x.status===rule.ok) &&
          r.edits.every(x=>x.end<=authors.length);
      });
    }
    for(const [raw,type] of [['Alder, J. S., & Birch, R. (2020). Test title. Example Journal, 2(1), 3-9.','journal'],
      ['문화체육관광부 및 국민체육진흥공단(2020). 자료.','auto'],
      ['한국체육학회와 국민체육진흥공단(2020). 자료.','auto']]){
      test('영문 이니셜 또는 단체명 보존',raw,()=>rule.reference(raw,type).suggested===raw);
    }
    for(const raw of [proceedings,proceedings.replace('(2025).','(2025)..'),proceedings.replace(/\(2025\).*/,'(2025). 유형 미정 자료.')]){
      test('유형 또는 뒷부분 형식과 독립적인 저자 검사',raw,()=>{
        const r=rule.reference(raw);
        const m=SuggestionView.list([r],[{text:raw}],rule);
        return r.status===rule.error && r.suggested.startsWith('최효정, 윤순진(2025).') &&
          m.text.startsWith('최효정, 윤순진(2025).') &&
          (r.type!=='auto' || m.text===raw.replace('최효정과 ','최효정, ') && m.pending===1) &&
          (!raw.includes('(2025)..') || r.issues.some(i=>i.id==='year-stop'));
      });
    }
  }
}

{
  for(const rule of [Kahperd,Kssm]){
    const profile=rule.crossProfile;
    const refs=['김하늘, 박서윤(2025). 가상 경기. 가상학술지, 2(1), 3-4.',
      '송하람(2021). 가상 관중석. 가상학술지, 2(1), 1-2.'].join('\n');
    function add(label,body,fn){ValidationSuite.cases.push({name:rule.name+' · '+label,input:body,expected:label,run(){const pass=Boolean(fn());return {pass,actual:pass?'일치':'불일치'};}});}
    for(const scope of ['full','partial']){
      const raw='기념품, 간식 등 여러 물품을 제공했다(김하늘, 박서윤, 2026). 표지판 개선 등 다양한 대안을 검토했다(김하늘, 박서윤, 2026).';
      add('나열·연도 차이·반복 위치 '+scope,raw,()=>{
        const r=CrossCheck.analyze(raw,refs,scope,profile),row=r.rows[0];
        return r.stats.reviewIssues===1 && r.stats.citeFail===0 && row.locations.length===2 &&
          row.locations.every(l=>raw.slice(l.start,l.end)==='(김하늘, 박서윤, 2026)') && row.differences[0].unit.rows[0].index===1 &&
          r.units[1].kind===(scope==='full'?'unused':'held');
      });
    }
    const short='김하늘 등(2025)은 보고했다.';
    add('연도 있는 축약 인용',short,()=>{const a=(rule.extract||CitationInput.extract)(short);return a.length===1 && a[0].groups[0].short && a[0].groups[0].years[0]==='2025';});
    if(profile){
      const raw='(김하늘, 박서윤, 2026). 김하늘 등은 보고했다.';
      add('실제 불완전 인용은 관련 문헌만 보호',raw,()=>{
        const r=CrossCheck.analyze(raw,refs,'partial',profile);
        return r.stats.citeFail===1 && r.failures[0].hints.includes('김하늘') && !r.units[0].groupedReview && r.units[1].kind==='held';
      });
    }
  }
}

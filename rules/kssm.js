'use strict';
// KSSM's printed provisions supply both the decisions and the field boundaries.
const Kssm=(()=>{
  const shared=typeof require==='function'?require('./kahperd.js'):Kahperd;
  const input=typeof require==='function'?require('../reference-input.js'):ReferenceInput;
  const citations=typeof require==='function'?require('../citation-input.js'):CitationInput;
  const {record,finish,ok,error,review}=shared;
  const name='한국스포츠산업경영학회';
  const types={auto:'자동 판별',journal:'학술지 논문',magazine:'잡지기사',news:'신문기사',book:'단행본',thesis:'학위논문',web:'인터넷 기사·자료'};
  const article=n=>name+' 논문투고 규정 제'+n+'항';
  const rules=Object.fromEntries(Object.keys(types).map((key,i)=>[key,article(20)+(i?' '+i+') '+types[key]:'')]));
  Object.assign(rules,{type:article(20),citation:article('21~29'),order:article(20)+' 참고문헌 배열'});
  const header=/^\s*(.*?)\s*\((\d{4}[a-z]?(?:(?:\s*,|\s*\.)\s*[^()]*)?|n\.\s*d\.|in press|인쇄중)\)([ \t]*[.,;:]*\s*)/i;
  const person=/[\p{Script=Latin}’'-]+(?: [\p{Script=Latin}’'-]+)*,\s*(?:\p{Lu}\.(?:[-‐]\p{Lu}\.)?\s*)+/gu;
  const journalTail=/((?:,\s*)+|;\s*|\s+)(\d+)((?:\(\d+\))+|\(\(\d+\)\))?((?:,\s*)+|;\s*|\s+)(\d+(?:\s*[-–]\s*\d+)?)(\.{0,2})$/d;
  const bookEnd=/[.!?]\s+([^.!?:/]*):\s*([^:/]*)$/;
  const degree=/미간행\s*(?:석사|박사)학위논문|(?:석사|박사)학위논문|(?:unpublished\s+)?(?:doctoral dissertation|master['’]s thesis)/i;
  const press=/^(?:in press|인쇄중)$/i;
  function issue(r,id,level,ref,start,end,message,advice='원자료와 대조해 직접 확인하세요.',replacement){
    r.issues.push({id,level,ref,start,end,message,advice});
    if(replacement!==undefined)r.edits.push({start,end,replacement});
  }
  function style(r,styles,field,start,end,key){
    const vals=[];for(let i=start;i<end;i++)if(!/\s/.test(r.original[i]))vals.push(styles?.[i]?.[key]);
    const status=vals.includes(false)?error:vals.some(v=>v==null)?review:ok;
    const label=key==='bold'?'굵게':'이탤릭';
    r.formatChecks.push({field,start,end,key,label,status,ref:rules[r.type]});
    if(status!==ok)issue(r,'style',status,rules[r.type],start,end,field+' · '+label,status===error?'수정안의 서식을 확인하세요.':'서식 정보가 전달되지 않은 부분은 원고에서 확인하세요.');
  }
  function classify(body,date){
    if(input.proceedings(body))return 'auto';
    if(degree.test(body))return 'thesis';
    if(/\bRetrieved\b|https?:\/\/|검색일?|인출일?|\[Electronic version\]/i.test(body))return 'web';
    if(/\bp{1,2}\.\s*[A-Z]?\d/i.test(body))return 'news';
    if(input.ambiguousPages(body)||journalTail.test(body)||press.test(date))return 'journal';
    if(bookEnd.test(body))return 'book';
    return 'auto';
  }
  function reference(original,selected='auto',styles){
    const r=record(original);
    let h=header.exec(original),bareYear=false;
    if(!h){
      const bare=/^\s*(.+?)\s+(\d{4}[a-z]?)(\.\s+)(?=\S)/.exec(original);
      if(bare && [...bare[1].matchAll(person)].length &&
         /^[,\s&]*$/.test(bare[1].replace(person,'')) && /\p{Lu}\.$/u.test(bare[1])){
        h=bare;bareYear=true;
      }
    }
    const at=h?.[0].length||0,body=original.slice(at).trimEnd();
    const core=body.replace(/\s+(?:doi\s*:|https?:\/\/(?:dx\.)?doi\.org\/).*$/i,'');
    r.author=h?.[1].trim()||'';r.date=h?.[2]||'';r.formatChecks=[];
    r.type=selected==='auto'?classify(core,r.date):selected;
    const ref=rules[r.type]||rules.type;
    const warn=(id,msg,a=at,b=original.length)=>issue(r,id,review,ref,a,b,msg);
    const missing=label=>{issue(r,'missing',error,ref,original.length,original.length,label+' 누락','원자료에서 확인해 직접 입력하세요.');r.issues.at(-1).manual=true;};
    if(!h){
      const bare=/^([가-힣]{2,4}(?:,\s*[가-힣]{2,4})*)\s+(\d{4}[a-z]?)(?=\.\s)/.exec(original);
      if(bare && input.personalList(bare[1]))issue(r,'date-brackets',error,ref,bare[0].length-bare[2].length,bare[0].length,'연도 괄호가 빠졌습니다.','입력한 연도에 괄호를 씌우세요.','('+bare[2]+')');
      else warn('header','저자와 괄호 안 날짜의 경계를 확인하세요.',0);
      return finish(r);
    }
    if(!r.author)missing('저자 또는 저자 자리에 오는 제목');
    const stampEnd=at-h[3].length;
    if(h[3].trim().includes('...'))warn('year-ellipsis','날짜 뒤 구두점과 제목의 말줄임표 경계를 확인하세요.',stampEnd,at);
    else if(h[3].trim()!=='.')issue(r,'year-stop',error,ref,stampEnd,at,'날짜 뒤 마침표를 한 번만 쓰세요.','날짜와 제목을 마침표로 구분합니다.',body?'. ':'.');
    if(bareYear)issue(r,'date-brackets',error,ref,stampEnd-r.date.length,stampEnd,'연도 괄호가 빠졌습니다.','입력한 연도에 괄호를 씌우세요.','('+r.date+')');
    const authorOffset=original.indexOf(r.author);
    const authorList=input.koreanAuthorList(r.author);
    for(const edit of authorList?.edits||[]){
      issue(r,'author-separator',error,rules.journal,authorOffset+edit.start,authorOffset+edit.end,
        '국문 저자 목록의 구분기호를 확인하세요.','저자 사이에는 쉼표와 공백을 쓰고 목록 양끝의 쉼표는 지우세요.',edit.replacement);
      r.edits.at(-1).safeAuthor=true;
    }
    if(r.type==='auto' && input.proceedings(core)){
      warn('proceedings','학술대회 자료집의 문헌 유형을 확인하세요. 제20항에는 자료집 독립 작성 기준이 없습니다.');return finish(r);
    }
    if(r.type==='auto'){warn('type','문헌 유형을 먼저 확인해 주세요.');return finish(r);}
    const korean=/^[가-힣]/.test(r.author);
    const short=/(?:\s등|et al\.)$/i.test(r.author);
    const authorCore=r.author.replace(/[, ]*(?:\s등|et al\.)$/i,'').trim();
    const koList=authorList?.names || (input.personalList(authorCore)?authorCore.split(/\s*(?:[,，]+|[.;·])\s*/):authorCore.split(/\s*(?:,|&)\s*/));
    const latin=[...authorCore.matchAll(person)];
    const residue=authorCore.replace(person,'').replace(/[,\s&]/g,'');
    r.names=koList.every(n=>/^[가-힣]{2,4}$/.test(n))?koList:latin.length&&!residue?latin.map(m=>m[0].trim()):null;
    if(r.type==='journal'){
      const offset=original.indexOf(r.author);
      if(korean && r.names && !authorList){
        for(const m of r.author.matchAll(input.personalList(r.author)?/\s*&\s*/g:/\s*&\s*|,\s*/g))if(m[0]!==', ')issue(r,'author-separator',error,ref,offset+m.index,offset+m.index+m[0].length,'국문 저자 구분기호','쉼표와 공백으로 구분하세요.',', ');
      }else if(latin.length>1 && r.names && !short){
        const last=latin.at(-1),prev=latin.at(-2),a=prev.index+prev[0].trimEnd().length;
        if(authorCore.slice(a,last.index)!==', & ')issue(r,'last-author',error,ref,offset+a,offset+last.index,'마지막 영문 저자 앞 쉼표와 &','쉼표와 &로 연결하세요.',', & ');
      }else if(!korean && !r.names && !short)warn('author-form','개인 저자라면 성과 이름의 이니셜 표기를 확인하세요.',0,at);
      if(short && r.names && r.names.length!==6)issue(r,'short-prefix',error,ref,0,at,'생략 표기 앞에 표시된 저자 수를 확인하세요.','원자료를 대조해 앞 6명의 저자를 기재하세요.');
      if(short)warn('short','앞 6명과 생략 표시를 원자료의 저자 목록과 대조하세요.',0,at);
      if(!short && r.names?.length>6)issue(r,'many',error,ref,0,at,'7인 이상 참고문헌의 저자 표기','앞 6명 뒤에 등 또는 et al.을 표시하세요.');
      const standard=journalTail.exec(core),ambiguous=input.ambiguousPages(core,standard);
      const tail=ambiguous||standard;
      const heading=core.slice(0,tail?.index??core.length).trimEnd();
      let split=/^(.+?[.!?])\s+(.+?)\.?$/.exec(heading);
      if(split && /[.!?]\s/.test(split[2]) && tail && styles){
        // A visible transition into a uniformly emphasized journal identifies
        // its start even when the article title has several sentences.
        for(const boundary of heading.matchAll(/[.!?]\s+/g)){
          const from=boundary.index+boundary[0].length, journal=heading.slice(from);
          const key=/[가-힣]/.test(journal)?'bold':'italic';
          if(styles[at+boundary.index]?.[key]!==true && !/[.!?]\s/.test(journal) &&
             Array.from({length:journal.length},(_,i)=>i).every(i=>/\s/.test(journal[i]) || styles[at+from+i]?.[key]===true)){
            split=[heading,heading.slice(0,boundary.index+1),journal];break;
          }
        }
      }
      if(!split)warn('boundary','논문 제목과 학술지명 경계를 확인하세요.');
      if(split){
        if(tail && !/[.!?]\s/.test(split[2]) && input.duplicateTitleStop(split[1])){
          const end=at+split[1].length;
          issue(r,'title-stop',error,ref,end-2,end,'논문 제목 끝의 마침표가 중복되었습니다.','제목 끝에 마침표 한 개만 씁니다.','.');
        }
        r.title=split[1];const pos=at+heading.lastIndexOf(split[2]),key=/[가-힣]/.test(split[2])?'bold':'italic';
        if(!/[가-힣]/.test(split[1]) && /^(?:[a-z])|:\s+[a-z]|(?<=[^.!?:\s])\s+[A-Z][\p{L}]+/u.test(split[1]))warn('title-case','제목 첫 단어·부제·고유명칭의 대소문자를 확인하세요.',at,at+split[1].length);
        if(!/[.!?]\s/.test(split[2]))style(r,styles,'학술지명',pos,pos+split[2].length,key);
        else warn('boundary','여러 문장 중 학술지명의 시작 위치를 확인하세요.');
        if(tail){
          style(r,styles,'권 번호',at+tail.indices[2][0],at+tail.indices[2][1],key);
          if(tail[3]){
            const [a]=tail.indices[3],digits=tail[3].match(/\d+/)[0],first=a+tail[3].indexOf(digits),b=first+digits.length;
            if(styles?.slice(at+first,at+b).some(s=>s?.bold||s?.italic))issue(r,'issue-emphasis',error,ref,at+first,at+b,'호 번호 강조 해제','수정안의 일반체 호 번호를 확인하세요.');
          }
        }
      }
      if(tail && !split && /^,\s*\d/.test(core))missing('논문 제목 및 학술지명');
      if(!tail && !press.test(r.date)){
        if(/,\s*\d+\s*\(\d+\)\s*[,.;]?$/.test(core))missing('페이지');
        else warn('volume-pages','권·페이지 표기를 확인하세요.');
      }
      if(tail){
        for(const n of [1,4])if(tail[n]!==', ')issue(r,'separator',error,ref,at+tail.indices[n][0],at+tail.indices[n][1],n===1?'학술지명 뒤 구분기호를 확인하세요.':'권·호 뒤 구분기호를 확인하세요.','쉼표와 공백으로 구분합니다.',', ');
        if(tail[3] && !ambiguous){
          const problem=input.issueField(tail[3]);
          if(problem){const [a,b]=tail.indices[3];
            if(!problem.replacement)warn('issue-value','서로 다른 호 번호 중 실제 값을 원자료에서 확인하세요.',at+a,at+b);
            issue(r,'issue-shape',error,ref,at+a,at+b,problem.message,problem.replacement?'호 번호는 괄호 한 쌍에 한 번 적습니다.':'실제 호 번호를 원자료에서 확인해 직접 입력하세요.',problem.replacement);}
        }
        if(ambiguous){
          const [a,b]=ambiguous.indices[5];
          issue(r,'page-values',/\d\s+\d/.test(ambiguous[5])?error:review,ref,at+a,at+b,'페이지 숫자 사이의 구분을 확인하세요.','원자료에서 페이지 표기를 확인해 직접 입력하세요.');
          r.issues.at(-1).manual=true;
        }
        if(tail[6]==='..')issue(r,'stop',error,ref,at+core.length-2,at+core.length,'페이지 뒤 마침표가 중복되었습니다.','마침표 한 개만 씁니다.','.');
        if(!tail[6])issue(r,'stop',error,ref,at+core.length,at+core.length,'페이지 뒤 마침표 누락','마침표를 추가하세요.','.');
      }
    }else if(r.type==='book'||r.type==='thesis'){
      const pair=bookEnd.exec(body),deg=degree.exec(body);
      const boundary=r.type==='book'?pair?.index:deg?body.slice(0,deg.index).search(/[.!?]\s*$/):-1;
      if(boundary>0){
        const title=body.slice(0,boundary).replace(/\s*\((?:\d+판|\d+(?:st|nd|rd|th) ed\.)\)$/i,'');
        r.title=title;
        if(!/[.!?]\s|\([^)]*$/.test(title))style(r,styles,r.type==='book'?'책 제목':'학위논문 제목',at,at+title.length,/[가-힣]/.test(title)?'bold':'italic');
      }
      if(r.type==='book'){
        if(pair){if(!pair[1].trim())missing('출판도시');if(!pair[2].replace(/[.\s]/g,''))missing('출판사');
          if(pair[2].trim().replace(/\.$/,'')===r.author.replace(/\.$/,''))issue(r,'publisher-author',error,ref,at+body.lastIndexOf(pair[2]),at+body.length,'저자와 출판사가 같습니다.','출판사 자리에 Author를 사용하세요.');
        }else if(/^[^:]+:\s*[^:]+$/.test(body) && /[.!?]$/.test(r.author)){
          const title=r.author.replace(/[.!?]$/,'').replace(/\s*\((?:\d+판|\d+(?:st|nd|rd|th) ed\.)\)$/i,'');
          warn('anonymous-book','무저자 책인지 확인하고 본문에서 서명으로 인용하세요.',0,at);
          if(title && r.author.includes(' ') && !r.names && !/[.!?]\s/.test(title)){
            r.title=title;const pos=original.indexOf(title);style(r,styles,'책 제목',pos,pos+title.length,/[가-힣]/.test(title)?'bold':'italic');
          }
        }else if(!body.includes(':') && !body.match(/[.!?]\s+\S/))missing('출판도시와 출판사');
        else warn('imprint','출판도시·출판사 또는 무저자 단행본의 제목 위치를 확인하세요.');
      }else if(!deg)warn('degree','학위 종류·학교·지역을 확인하세요.');
      else {const fields=body.slice(deg.index+deg[0].length).replace(/^[.,\s]+|[.\s]+$/g,'').split(',');
        if(!fields[0])missing('학교');if(fields.length<2){
          if(/[가-힣]/.test(body))warn('location','지역을 확인하세요. 제20항 5)의 국문 예시에는 지역이 생략되어 있습니다.');
          else if(fields[0] && /University|College|Institute/i.test(fields[0]))missing('학위수여기관 소재지');
          else warn('location','학위수여기관과 소재지의 범위를 확인하세요.');
        }}
    }else{
      const fullDate=/\d{4}.*(?:\d\s*월.*\d\s*일|\.\s*\d+\s*\.\s*\d+|[A-Za-z]+\s+\d+)/.test(r.date);
      if(!fullDate && !(r.type==='web' && /^n\./i.test(r.date))){
        if(/^\d{4}$/.test(r.date) && r.type==='news')missing('신문 발행 월·일');
        else warn('date','발행물에 표시된 날짜를 확인하세요.',0,at);
      }
      if(r.type==='news'||r.type==='magazine'){
        const anonymous=/[.!?]$/.test(r.author) && !latin.length;
        const parts=body.match(/^(.+?[.!?])\s+(.+)$/);
        if(!anonymous && !parts && body)warn('source','기사 제목과 간행물명 경계를 확인하세요.');
        if(parts && /^(?:[,;]\s*|pp?\.\s*\d)/i.test(parts[2]))missing('간행물명');
      }
      if(r.type==='news'&&!/\bp{1,2}\.\s*[A-Z]?\d/i.test(body))missing('지면 기사 쪽 번호(p. 또는 pp.)');
      if(r.type==='web'){
        const electronic=/\[Electronic version\]/i.test(body);
        if(!/https?:\/\//i.test(body))(electronic?warn('url','전자정보 예시에는 URL이 생략되어 있습니다.'):missing('웹 주소'));
        if(!/(?:retrieved\s+\S+|검색|인출)/i.test(body))(electronic?warn('date','전자정보 예시와 인출일 지침을 대조하세요.'):missing('검색일 또는 인출일'));
      }
      if(r.type==='web' && /Retrieved\s+from\b/i.test(body))warn('retrieval','검색일 또는 인출일을 확인하세요.');
      if(!body)missing('제목과 출처');
    }
    return finish(r);
  }

  function sortReferences(records){
    const unknown=[],known=[];
    records.forEach((r,i)=>{
      if(!/^[가-힣A-Za-z]/.test(r.author)||/(?: 등|et al\.)$/i.test(r.author)){unknown.push(i);return;}
      known.push(i);
    });
    known.sort((i,j)=>{
      const a=records[i],b=records[j],ko=/^[가-힣]/.test(a.author);
      if(ko!==/^[가-힣]/.test(b.author))return ko?-1:1;
      const cmp=(a,b)=>a.localeCompare(b,ko?'ko':'en',{sensitivity:'base'});
      const first=cmp(a.names?.[0]||a.author,b.names?.[0]||b.author);
      if(first)return first;
      if(a.names && b.names && a.names.length!==b.names.length)return a.names.length-b.names.length;
      // For otherwise unordered coauthor groups use their first input position.
      const groupRank=r=>records.findIndex(item=>item.author===r.author);
      if(a.author!==b.author)return groupRank(a)-groupRank(b);
      if(!/^\d{4}/.test(a.date)||!/^\d{4}/.test(b.date))return a.date.localeCompare(b.date);
      const year=Number(a.date.slice(0,4))-Number(b.date.slice(0,4));if(year)return year;
      const title=r=>(r.title||'').replace(/^(?:An|The)\s+/i,'');
      const part=t=>/\bPart\s+(\d+)\b/i.exec(t);
      const x=part(title(a)),y=part(title(b));
      if(x && y && title(a).slice(0,x.index)===title(b).slice(0,y.index))return Number(x[1])-Number(y[1]);
      return cmp(title(a),title(b));
    });
    let slot=0;const held=new Set(unknown),order=records.map((r,i)=>held.has(i)?i:known[slot++]);
    return {order,unknown,changed:order.some((v,i)=>v!==i),ref:rules.order};
  }
  function extract(text){return citations.extract(text,extractCanonical);}
  function extractCanonical(text){
    // One-to-one character substitutions keep all offsets in the user's original text.
    const layout=text.replace(/(?<=[A-Za-z])[과와](?=\s+(?:[가-힣]{2,4}|[A-Z][a-z]+)\s*\()/g,',');
    const entries=citations.extract(layout).map(e=>({...e,text:text.slice(e.start,e.end),groups:e.groups.map(g=>({...g,author:text.slice(e.start+g.start,e.start+g.authorEnd)}))}));
    for(const m of text.matchAll(/\(([^()\n]+?,\s*\d{4}[a-z]?),\s*pp?\.\s*[\d–,-]+(?:\s*[-–]\s*\d+)?\)/gi)){
      const e=citations.extract('('+m[1]+')')[0];
      if(e && !entries.some(x=>x.start===m.index && x.end===m.index+m[0].length))entries.push({...e,start:m.index,end:m.index+m[0].length,text:m[0]});
    }
    for(const e of entries)e.quoted=/[”"]\s*$/.test(text.slice(Math.max(0,e.start-5),e.start));
    // Keep exceptional spans visible, even when their identity cannot be recovered.
    const uncertain=[/(?<![\p{L}\p{N}])(?:([가-힣]{2,4})\s+등|([A-Z][a-z’'-]+)\s+et al\.)(?!(?:\s*)[(,，])(?=$|[\s.,;]|은|는|이|가|에\s*(?:따르면|의하면))/gu,
      /\([^()\n]*(?:in press|인쇄중|n\.\s*d\.|[“"][^()"”]+[”"]\s*,\s*\d{4})[^()\n]*\)/gi,
      /(?:\([A-Z]{2,}\)\s*)?\([A-Z]{2,},?\s*\d{4}\)|\([A-Z]{2,}\)\s*\(\d{4}\)/g];
    for(const pattern of uncertain)for(const m of text.matchAll(pattern)){
      if(entries.some(e=>e.start<m.index+m[0].length && e.end>m.index))continue;
      const end=m.index+m[0].length;
      let hints=[];
      if(pattern===uncertain[0]){
        const name=m[1]||m[2];
        if(m[1]){
          const after=text.slice(end);
          const preceding=entries.some(e=>e.end<=m.index && e.groups.some(g=>g.names[0]===name));
          const attribution=/^에\s*(?:따르면|의하면)/.test(after) || /^(?:은|는|이|가)\s*(?:[^.!?\n]{0,32}\s)?(?:말했|보고했|보였|분석했|조사했|제시했|밝혔|주장했|연구했|설명했)/.test(after);
          if(!preceding && !(citations.isKoreanPersonalName(name) && (attribution || text.trim()===m[0])))continue;
        }
        hints=[name.toLowerCase().replace(/[’‘]/g,"'")];
      }
      entries.push({start:m.index,end,text:m[0],groups:[],uncertain:true,hints});
    }
    return entries.sort((a,b)=>a.start-b.start);
  }
  function citation(original,ctx={}){
    const r=record(original),e=ctx.entry||extract(original).find(x=>x.text===original);
    if(!e?.groups?.length){
      issue(r,'identity',review,rules.citation,0,original.length,'저자·연도와 인용 유형을 확인하세요.');return finish(r);
    }
    let last=null;
    const seen=new Set();
    for(const [i,g] of e.groups.entries()){
      const local=ctx.history?.[i]||ctx;
      const count=Number(local.count)||(!g.short?g.names.length:0);
      const check=(id,level,clause,msg)=>issue(r,id,level,article(clause),g.start,g.authorEnd,msg);
      if(!e.narrative && original.slice(g.authorEnd,g.yearStart)!==', ')issue(r,'comma',error,article(24),g.authorEnd,g.yearStart,'저자와 연도 사이의 쉼표와 공백','쉼표와 공백을 사용하세요.',', ');
      if(i && !/^\s*;\s*$/.test(original.slice(last.yearEnd,g.start)))issue(r,'delimiter',error,article(26),last.yearEnd,g.start,'문헌 사이의 세미콜론','서로 다른 문헌은 세미콜론으로 구분하세요.','; ');
      if(!e.narrative && g.names.length>=2 && /^[A-Z]/.test(g.author) && !g.author.includes('&'))check('and',error,24,'영문 괄호 인용의 마지막 저자 연결 기호를 확인하세요.');
      if(e.narrative && g.names.length>=2 && !g.short && !/(?:과|와)\s+|\band\s+/i.test(g.author.normalize('NFC')))check('connect',review,24,'서술형 마지막 저자 앞 접속사를 확인하세요.');
      if(g.short && !count)check('count',review,25,'축약 인용의 원저자 수와 인용 차례를 확인하세요.');
      else if(count===6 && local.occurrence!=='repeat')check('six',review,'20·25','정확히 6명의 첫 인용은 제20항과 제25항의 지침이 다릅니다.');
      else if(count>=7 && !g.short || count<=2 && count>0 && g.short)check('count',error,25,'원저자 수에 따른 전원·축약 표기를 확인하세요.');
      else if(count>=3 && count<=6){
        if(!local.occurrence)check('history',review,25,'입력 범위 이전의 인용 차례를 확인하세요.');
        else if((local.occurrence==='first')===g.short)check('history',error,25,'첫 인용은 전원, 반복 인용은 축약 표기를 확인하세요.');
      }
      if(g.years.some((v,j)=>j && v<g.years[j-1]) && !/[;；]/.test(original.slice(g.yearStart,g.yearEnd)))issue(r,'years',error,article(27),g.yearStart,g.yearEnd,'동일 저자 문헌의 연대순 배열','입력한 연도만 정렬합니다.',g.years.slice().sort().join(', '));
      if(new Set(g.years).size<g.years.length)check('suffix',review,28,'동일 연도 문헌의 a, b, c 식별자를 참고문헌과 대조하세요.');
      const key=g.names.join('|');if(seen.has(key))check('repeat',error,27,'동일 저자는 한 번 쓰고 연도를 쉼표로 구분하세요.');seen.add(key);
      if(last){const ko=/^[가-힣]/.test(key),prev=/^[가-힣]/.test(last.names[0]);
        if(ko && !prev || ko===prev && last.names[0].localeCompare(g.names[0],ko?'ko':'en')>0)check('order',error,26,'국문 가나다순 다음 영문 알파벳순으로 배열하세요.');}
      last=g;
    }
    if(ctx.entry?.uncertain)return finish(r);
    if(e.quoted && !/\bpp?\.\s*\d/i.test(original))issue(r,'page',review,article('21·23'),0,original.length,'직접 인용이라면 원문 페이지를 확인하세요.');
    return finish(r);
  }
  const examples={
    journal:['홍가람, 김하늘 (2024). 가상 관람 경험. 가상스포츠연구, 2(1), 1-9.','Lake, P., & Reed, T. (2024). A fictional survey. Fictional Sport Journal, 2(1), 1-9.'],
    book:['홍가람 (2024). 가상 경기 운영 (2판). 서울: 가상출판사.','Lake, P. (2024). Fictional events. Seoul: Sample Press.'],
    thesis:['홍가람 (2024). 가상 대회의 운영. 미간행 석사학위논문, 가상대학교, 서울.','Lake, P. (2024). Fictional events. Unpublished doctoral dissertation, Sample University, Seoul.'],
    news:['홍가람 (2024. 3. 9). 가상 대회 개막. 가상일보, pp. A1, A4.','Lake, P. (2024, March 9). Fictional games open. Sample News, p. A1.'],
    magazine:['홍가람 (2024. 3. 9). 가상 대회. 가상월간, 3월, 1-3.','Lake, P. (2024, March 9). Fictional games. Sample Magazine, March, 1-3.'],
    web:['홍가람 (2024. 3. 9). 가상 대회. 가상일보, 2024. 4. 1 검색. https://example.org/sport','Lake, P. (n. d.). Fictional games. Retrieved March 9, 2024, from https://example.org/games'],
    citation:['홍가람과 김하늘(2024)','(Lake & Reed, 2024)']
  };
  const guide=[
    ['참고문헌 배열',rules.order,'국문 가나다순 다음 외국 문헌 알파벳순입니다. 같은 첫 저자는 저자 수가 적은 순, 같은 저자는 과거 연도순입니다. 같은 성의 영문 저자는 이름순입니다.','같은 저자·연도는 제목순으로 An과 The를 제외하며 번호가 있는 같은 시리즈는 시리즈 순을 따릅니다. 비교 기준이 같은 공동저자 집단은 처음 등장한 집단 순서를 유지합니다. a, b, c는 본문과 함께 대조하세요.'],
    ['저자·연도와 생략',rules.journal,'영문 저자는 성과 이니셜을 쓰고 마지막 저자 앞에 쉼표와 &를 씁니다. 국문에는 &를 쓰지 않습니다. 7인부터 앞 6명 뒤에 등 또는 et al.을 씁니다.','예시의 국문 저자와 연도 사이 공백은 권장 표기입니다. DOI 형식이나 실제 저자 수를 추정하지 않습니다. 게재 예정은 인쇄중 또는 in press로 표시합니다.'],
    ...Object.entries(examples).filter(([k])=>k!=='citation').map(([k,x])=>[types[k],rules[k],{journal:'학술지명과 권은 국문 굵게, 외국 문헌 이탤릭이며 호 번호는 강조하지 않습니다.',book:'국문 책 제목은 굵게, 외국 책은 이탤릭입니다. 제목 다음 판수, 출판도시와 출판사를 적습니다. 저자와 출판사가 같으면 Author, 편저는 편저 표시를 씁니다.',thesis:'학위논문 제목은 국문 굵게, 외국 문헌 이탤릭입니다. 학교와 지역을 기재한다는 설명과 국문 예시의 지역 생략이 다릅니다.',news:'날짜와 p. 또는 pp.를 기재하고 분산된 모든 쪽을 적습니다. 무저자 기사는 제목을 저자 자리에 씁니다.',magazine:'출판물에 표시된 날짜를 기재합니다.',web:'작성일, 제목, 발행처, 검색·인출일과 주소를 기재합니다. 날짜가 없으면 (n. d.), 전자정보 기사는 [Electronic version]으로 표시합니다.'}[k],'가상 예시 · '+x.join(' / '),'작성 예시']),
    ['본문 저자와 인용 차례',article('20·24·25'),'1~2인은 매번 전원 표기합니다. 3~5인은 처음 전원, 이후 축약합니다. 7인 이상은 처음부터 축약합니다. 예: 홍가람과 김하늘(2024), (Lake & Reed, 2024).','정확히 6명의 첫 인용은 제20항과 제25항이 상충합니다. 같은 문단의 반복 인용 연도 생략도 제20항과 제25항의 적용 범위를 확인하세요.'],
    ['동시 인용·특수 자료',article('20·26~29'),'문헌 사이는 세미콜론, 동일 저자 여러 연도는 연대순과 쉼표, 동일 연도는 a, b, c로 구분합니다. 단체는 첫 인용에 전체 명칭, 이후 약어를 쓸 수 있습니다. 인터넷 신문은 기자와 연도, 무저자 신문은 제목 첫 한두 단어를 따옴표로 인용합니다.','단체 약어, 무저자 자료, 생략된 저자나 연도의 대응은 원자료와 대조하세요.'],
    ['직접·간접 인용',article('21~23'),'직접 인용에는 인용부호와 페이지를 쓰고, 40단어 이상은 인용부호 없이 별도 문단으로 양쪽 5자씩 들여 씁니다. 간접 인용에는 저자와 연도를 표기합니다.','문단 여백·들여쓰기·글꼴은 안내만 제공합니다. 직접 인용 여부가 불확실하면 페이지를 생성하지 않습니다.'],
    ['검사 범위',article(20),'APA 7판 준용과 함께 학회가 세부 지침을 제시합니다.','학회 세부 지침을 우선합니다. 잡지와 신문 유형 구별, 전자정보 여부, 판수, 단체의 약어, 무저자 자료의 제목, 다중 문장 제목의 경계는 원자료로 확인하세요.']
  ];
  const starts=line=>{const h=header.exec(line);return !!h?.[1] && h[3].includes('.');};
  function checkList(records){
    const groups=new Map();
    for(const r of records){
      if(!r.names || !r.title || !/^\d{4}[a-z]?$/.test(r.date))continue;
      const k=JSON.stringify([r.names,r.date.slice(0,4)]);
      if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);
    }
    for(const group of groups.values()){
      if(new Set(group.map(r=>r.title)).size<2)continue;
      const {order}=sortReferences(group);
      order.forEach((index,rank)=>{
        const r=group[index],suffix=r.date.slice(4);
        if(rank<26 && suffix!==String.fromCharCode(97+rank)){
          const start=r.original.indexOf('('+r.date+')')+1;
          issue(r,'list-suffix',review,rules.order,start,start+r.date.length,'동일 저자·연도의 문헌 식별자를 확인하세요.','제목 또는 시리즈 순서를 확인하고 본문과 목록의 a, b, c를 함께 대조하세요.');
          finish(r);
        }
      });
    }
  }
  return {checkList,crossProfile:{extract,starts,dateYear:stamp=>/^(\d{4})\.\s*(?:[1-9]|1[0-2])\.\s*(?:[1-9]|[12]\d|3[01])\.?$/.exec(stamp)?.[1]},name,types,rules,examples,guide,reference,citation,extract,sortReferences,starts,ok,error,review};
})();
if(typeof module!=='undefined')module.exports=Kssm;

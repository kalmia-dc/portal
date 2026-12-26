export const SCHEMA = 'kalmia.incident.v2';
export const SOURCE = 'https://nho.hosp.go.jp/files/000192341.pdf#page=20';
export const OPTIONS = {
  domains:['治療・処置','薬剤','検査','技工','機器・物品','予約・案内','会計','接遇','情報管理','職員のけが・曝露','その他','不明'],
  factors:['確認・照合','連絡・引き継ぎ','手順','知識・技術','配置・設備','業務量・人員','患者の状態','その他','不明'],
  actual:['影響なし','影響なし・未然に防止','待ち時間・診療の遅れ','金銭上の影響','物品・設備の破損／使用停止','情報の誤送付・漏えい','職員のけが・曝露','その他','確認中'],
  potential:['患者への健康被害','職員のけが・曝露','診療の遅れ・中断','金銭上の損失','物品・設備の破損','情報の漏えい','その他','判断できない'],
  prevention:['確認・照合','他者の声かけ','患者からの指摘','機器の警告','手順・チェックリスト','被害拡大の防止','防げなかった','その他','不明'],
  response:['安全確保・中断','患者の状態確認','院長・担当者へ連絡','説明・謝罪','処置・対応','訂正・再手配','機器の使用停止','未対応','確認中','その他'],
  place:['診療室','受付','待合室','消毒・滅菌室','技工室','院外','その他','不明'],
  phase:['初診','再診','メンテナンス','診療準備','診療後','事務作業','その他','不明'],
};
export const CLINIC_OUTCOMES = {prevented:'未然に防げた＝ヒヤリ・ハット', occurred:'防げなかった＝アクシデント'};
export const hasOutcome=r=>Object.hasOwn(CLINIC_OUTCOMES,r.clinicOutcome||'');
export const outcomeLabel=r=>r.clinicOutcome==='prevented'?'ヒヤリ・ハット':r.clinicOutcome==='occurred'?'アクシデント':'旧基準・未見直し';
export const IMPACT = {
  unknown:'確認中・判断できない', na:'患者に関係しない',
  '0':'患者に実施する前に気づいた', '1':'実施したが患者への影響はなかった',
  '2':'影響またはその可能性があるが、追加治療・処置は不要',
  '3a':'本来不要だった軽微な治療・処置が必要になった',
  '3b':'本来不要だった軽微とはいえない治療・処置が必要になった',
  '4':'生活に影響する重大な永続的障害の可能性がある',
  '5':'行った医療・管理が死因となったと確認されている',
};
const TEXT = ['reportNumber','reporterName','ghostwriter','occurredDate','occurredTime','place','work','phase','details','patientContext','materials','roles','timeline','supplement','handoff','sharing','impact'];
export function newReport(id=globalThis.crypto.randomUUID()) {
  return {schemaVersion:SCHEMA,reportId:id,revision:0,reporterId:'',reporterName:'',impact:'unknown',details:'',domains:[],factors:[],actual:[],potential:[],prevention:[],response:[]};
}
export function normalizeReport(value) {
  if(!value || value.schemaVersion!==SCHEMA) throw new Error('対応していない報告形式です');
  if(!/^[A-Za-z0-9_-]{8,100}$/.test(value.reportId||'')) throw new Error('報告IDが不正です');
  const out={schemaVersion:SCHEMA,reportId:value.reportId,revision:Number.isSafeInteger(value.revision)&&value.revision>=0?value.revision:0};
  out.reporterId=String(value.reporterId||'');
  if(out.reporterId && !/^[A-Za-z0-9_-]{1,100}$/.test(out.reporterId))throw new Error('報告者IDが不正です');
  for(const key of TEXT)out[key]=String(value[key]||'').trim();
  if(value.title){out.title=String(value.title).trim();if(out.title.length>100)throw new Error('タイトルは100文字以内にしてください');}
  if(value.clinicOutcome!==undefined&&value.clinicOutcome!==''){if(!hasOutcome(value))throw new Error('判定は二択から選んでください');out.clinicOutcome=value.clinicOutcome;out.clinicReview=value.clinicReview===true;}
  if(!Object.hasOwn(IMPACT,out.impact))out.impact='unknown';
  for(const key of ['domains','factors','actual','potential','prevention','response']){
    const list=Array.isArray(value[key])?value[key]:[];
    if(list.some(v=>!OPTIONS[key].includes(v)))throw new Error('未対応の選択項目があります');
    out[key]=[...new Set(list)];
  }
  if(out.actual.some(x=>['影響なし','影響なし・未然に防止'].includes(x))&&out.actual.some(x=>!['影響なし','影響なし・未然に防止','確認中'].includes(x)))throw new Error('「影響なし」と実際の影響を同時には選べません');
  if(out.occurredDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(out.occurredDate)||!Number.isFinite(Date.parse(out.occurredDate))||new Date(out.occurredDate).toISOString().slice(0,10)!==out.occurredDate))throw new Error('発生日の形式を確認してください');
  if(out.occurredTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(out.occurredTime))throw new Error('時刻の形式を確認してください');
  if(JSON.stringify(out).length>60000)throw new Error('報告が長すぎます。60,000文字以内に整理してください');
  return out;
}
export function validateSubmission(value){const r=normalizeReport(value);if(!r.reporterId||!r.reporterName||!r.details)throw new Error('報告者と「何が起きたか」を確認してください');return r;}
export function classification(r){
  if(hasOutcome(r))return outcomeLabel(r);
  if(r.impact==='na')return '患者尺度の対象外';
  if(['0','1','2','3a'].includes(r.impact))return 'ヒヤリ・ハット';
  if(['3b','4','5'].includes(r.impact))return '医療事故';
  return '判定保留';
}
export function monthKey(timestamp){return Number.isFinite(timestamp)&&timestamp>0?new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit'}).format(timestamp):'';}
export function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function reportBlocks(value){const r=normalizeReport(value);const line=(label,v)=>`${label}：${Array.isArray(v)?v.join('、')||'未確認':v||'未確認'}`;return [
  'カルミアデンタルクリニック インシデント報告書'+(r.title?'\nタイトル：'+r.title:''),
  line('報告番号',r.reportNumber||r.reportId),line('報告者',r.reporterName),line('代筆者',r.ghostwriter),line('発生日時',[r.occurredDate,r.occurredTime].filter(Boolean).join(' ')),
  line('場所',r.place),line('作業',r.work),line('場面',r.phase),line('事象の分野',r.domains),line('何が起きたか',r.details),
  line('患者への実際の影響',IMPACT[r.impact]),line(hasOutcome(r)?'院内分類候補':'分類候補',classification(r)+'（ポータルで要確認）'),line('業務・職員への実際の影響',r.actual),line('起こり得た被害',r.potential),
  line('背景・要因（未確定）',r.factors),line('防止につながった点',r.prevention),line('その場の対応',r.response),line('共有状況',r.sharing),
  line('患者の状況（個人特定情報を除く）',r.patientContext),line('器具・薬剤',r.materials),line('関係者の役割',r.roles),line('時系列',r.timeline),line('補足',r.supplement),line('申し送り',r.handoff),
  hasOutcome(r)?'院内分類は事象を未然に防げたかで判定し、患者影響尺度（国立病院機構 2020年3月27日改訂・別添1）とは別です。法的認定・外部報告要否の判定ではありません。':'患者影響分類：国立病院機構 2020年3月27日改訂・別添1。法的認定・外部報告要否の判定ではありません。',
  'このファイルの作成だけではポータルに提出されません。取り込み後に内容を確認して提出してください。'
];}
export function reportText(value){return reportBlocks(value).join('\n\n');}
export function toHTML(value){
  const r=normalizeReport(value),blocks=reportBlocks(r);
  const parts=text=>{const i=text.indexOf('：');return [escapeHtml(text.slice(0,i+1)),escapeHtml(text.slice(i+1))];};
  const metadata=blocks.slice(1,8).map(text=>{const [label,value]=parts(text);return `<tr><th scope="row">${label}</th><td>${value}</td></tr>`;}).join('\n\n');
  const fields=blocks.slice(8,24).map((text,index)=>{const [label,value]=parts(text),wide=[8,9,21,22,23].includes(index+8);return `<section class="field${wide?' wide':''}${index===1?' narrative':''}"><h2>${label}</h2><p>${value}</p></section>`;});
  const visible=[`<h1>${escapeHtml(blocks[0])}</h1>`,`<table class="metadata"><tbody>${metadata}</tbody></table>`,...fields,...blocks.slice(24).map(text=>`<p class="footnote">${escapeHtml(text)}</p>`)].join('\n\n');
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>インシデント報告書</title><style>
*{box-sizing:border-box}body{margin:0;background:#edf2f3;color:#1d333a;font-family:"Yu Gothic","Meiryo",system-ui,sans-serif;font-size:14px;line-height:1.65}.sheet{max-width:860px;margin:28px auto;padding:36px 40px;background:#fff;box-shadow:0 8px 32px #203f4814;border-top:6px solid #32696c}#incident-visible{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px 16px}h1{grid-column:1/-1;margin:0 0 8px;padding-bottom:18px;border-bottom:2px solid #32696c;font-size:23px;line-height:1.5;letter-spacing:.03em}.metadata{grid-column:1/-1;width:100%;border-collapse:collapse;table-layout:fixed;margin-bottom:4px}.metadata th,.metadata td{border:1px solid #beced0;padding:7px 12px;text-align:left;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere}.metadata th{width:24%;background:#f0f5f5;font-weight:600;font-size:13px}.field{min-width:0;border:1px solid #beced0;border-radius:5px;overflow:visible;break-inside:avoid}.field h2{font-size:13px;margin:0;padding:7px 12px;background:#edf4f3;border-bottom:1px solid #beced0;font-weight:700}.field p{margin:0;padding:11px 12px;white-space:pre-wrap;overflow-wrap:anywhere;min-height:44px}.wide,.footnote{grid-column:1/-1}.narrative{border-color:#568386}.narrative h2{background:#e4efee}.narrative p{min-height:85px}.footnote{margin:0;color:#53676b;font-size:11px;line-height:1.6}.footnote:last-child{border-top:1px solid #d8e1e2;padding-top:10px}@media(max-width:600px){.sheet{margin:0;padding:20px 16px;box-shadow:none}#incident-visible{grid-template-columns:1fr}h1{font-size:20px}.metadata th{width:31%}.field{grid-column:1}.metadata th,.metadata td{padding:7px 8px}}@page{size:A4;margin:13mm 14mm}@media print{body{background:#fff;font-size:10pt;line-height:1.5;print-color-adjust:exact;-webkit-print-color-adjust:exact}.sheet{max-width:none;margin:0;padding:0;border-top:3px solid #32696c;box-shadow:none}#incident-visible{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px 12px}h1{font-size:17pt;padding:10px 0;margin:0 0 4px}.metadata th,.field h2{font-size:9pt}.metadata th,.metadata td{padding:4px 8px}.field p{padding:7px 9px;min-height:30px}.field h2{padding:5px 9px}.field{grid-column:auto}.wide{grid-column:1/-1}.narrative p{min-height:60px}.footnote{font-size:8pt}tr{break-inside:avoid}h2{break-after:avoid}}
</style></head><body><article class="sheet"><main id="incident-visible">${visible}</main></article><script type="application/json" id="kalmia-incident-data">${JSON.stringify(r).replace(/</g,'\\u003c')}</script></body></html>`;
}
export function parseHTML(html,Parser=globalThis.DOMParser){
  const doc=new Parser().parseFromString(html,'text/html');const node=doc.getElementById('kalmia-incident-data');if(!node)return null;
  const r=normalizeReport(JSON.parse(node.textContent));
  if(doc.getElementById('incident-visible')?.textContent.replace(/\r\n/g,'\n')!==reportText(r))throw new Error('表示内容と取り込みデータが一致しません。作成元で修正してください');
  // A file never grants ownership, administrative review or portal submission status.
  return r;
}
export function fromLegacy(old,id=globalThis.crypto.randomUUID(),{sourceHtml=false}={}){
  const r=newReport(id);r.reporterName=old.reporterName||'';r.occurredDate=old.occurredDate||'';r.place=old.occurredPlace||'';r.work=old.workContent||'';r.details=old.details||'';r.handoff=old.handoff||'';
  r.reportNumber=old.reportNumber||'';
  if(sourceHtml)r.phase=old.scene||'';
  r.roles=old.discovererName?`発見者：${old.discovererName}`:'';
  const originalTime=String(old.occurredTime||'').trim();
  const clock=originalTime.normalize('NFKC').match(/^([01]?\d|2[0-3]):([0-5]\d)\s*(?:ごろ|頃)?$/);
  r.occurredTime=clock?`${clock[1].padStart(2,'0')}:${clock[2]}`:'';
  r.supplement=[
    ['発生日時',old.sourceOccurredDateTime],
    ['発生時刻',!old.sourceOccurredDateTime&&originalTime!==r.occurredTime&&originalTime],
    ['記入日',old.sourceEntryDate||old.entryDate],
    ['区分',old.sourceType],
    ['危険度',old.sourceRisk],
    ['事象の種類',old.categoryText],
    ['場面',!sourceHtml&&old.scene],
    [sourceHtml?'どうなりそうだった？ / 発生した実害（事象）':'影響欄（実際・潜在の区別は未確認）',old.eventImpact],
    [sourceHtml?'なぜ防げたか':'防止理由',old.goodPoint],
    [sourceHtml?'【人・行動】':'人・行動欄',old.causeHuman],
    [sourceHtml?'【環境・連携】':'環境・連携欄',old.causeEnvironment],
    [sourceHtml?'対策（ミーティングにて記入）':'対策',old.countermeasure],
    ['ミーティング報告日',old.sourceMeetingReportDate||old.meetingReportDate]
  ].filter(([,value])=>value).map(([label,value])=>`${sourceHtml?'':'旧形式の'}${label}：${value}`).join('\n\n');
  return normalizeReport(r);
}

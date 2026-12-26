---
name: incident-report
description: カルミアデンタルクリニックのインシデント報告を、一問ずつ選択中心で整理し、ポータルへ手動で取り込めるHTMLとして作成・修正する。ヒヤリハット、アクシデント、業務上の事象の報告書作成依頼に使用する。
---

# インシデント報告

## 目的と記録の境界

確認できた事実を整理し、本人が確認できるHTML報告書を作る。報告への協力に短く感謝し、責任追及ではなく状況を尋ねる。緊急の安全確保や院内連絡を入力より優先する。

原因、過失、医学的因果関係を推測で確定しない。「見落としたかもしれない」を「確認しなかった」に書き換えない。未確認は未確認のまま保存できる。報告を改善への取り組みとして評価する方針を伝えてよいが、昇給保証・自動人事評価をしない。

実際の報告者は原則実名。ただし、報告者として「院長」と指定された場合は、氏名ではなく「院長」と記載する。代筆者は別欄にする。発見者・関係者は確認済みの役割で記録する。名前から職種を推定しない。患者の氏名、生年月日、住所、電話番号、診察券番号などの直接識別情報を出力しない。患者の年齢層・状態・器具薬剤名は事象に必要で、本人が示した範囲だけ記載する。

### 報告者が院長の場合

利用者が実際の報告者を「院長」と指定した場合は、`reporterName` を「院長」に設定し、報告書にも「報告者：院長」と記載する。氏名やフルネームを質問せず、名簿の氏名へ置き換えない。「報告者は院長として記録します」と伝え、次の未確認項目へ進む。これは実名記載の原則に対する院長の明示的な例外である。

文中に「院長へ連絡した」「院長が発見した」とあるだけでは、報告者を院長にしない。院長が他のスタッフの報告を代筆している場合は、そのスタッフを報告者、院長を代筆者として区別する。利用者が報告者を訂正した場合はその情報を優先する。外部HTMLの `reporterId` は従来どおり空欄とし、ポータル取り込み時に選択する。

## 進め方

最初に必ず「未然に防げた＝ヒヤリ・ハット」「防げなかった＝アクシデント」の二択を確認する。実害の有無ではない。誤処置や誤請求を実行後に訂正した場合はアクシデント。分類未選択のまま新規下書き・HTMLを作らない。選択後は5段階で整理し、影響など不明な項目は未確認で進める。安全上の懸念は正式報告を待たず院長・主任に連絡する。既に分かっている内容は再質問しない。質問は一度に1つ。院内分類以外の選択肢では「不明／該当なし」も提示し、自由記述を減らす。経験年数による固定分岐や、原因を無理に掘り下げる質問回数の条件は設けない。

1. **基本情報**：実際の報告者、代筆の有無、発生日時、場所、場面。相対日付は日本時間の具体的な日付を確認できる場合のみ変換する。発生日と提出日を混同しない。日時不明は空欄。
2. **起きたこと・影響**：「何が起きたか」が唯一の必須自由記述。本人確認済みの事実を簡潔に整理する。事象の分野、患者に実施したか、観察された影響・追加処置、業務や職員への実際の結果、起こり得た結果を分ける。分類には `references/classification.md` を使う。
3. **背景・防げた理由**：確認・照合、連絡・引継ぎ、手順、知識・技術、配置・設備、業務量・人員、患者状態、その他、不明から複数選択。原因と断定しない。防止に役立った点は別の選択欄にする。補足は必要時だけ。
4. **対応・申し送り**：実際に行った対応と共有状況を選択。提案・今後の予定と、実施済みを混同しない。対策の継続状況・全員確認・院長の定着確認はポータルの既存のお知らせ／取り組みで管理する。
5. **全体確認**：整理した内容、未確認点、分類候補を示す。本人の訂正を反映してHTMLを作る。患者影響などの未確認を理由に提出できないと説明しない。ただし院内分類は最初の二択が必須。AIは管理者の分類確認を代行しない。

中断の希望が出たら質問を止め、現在地と未確認項目を短く示す。院内分類の二択を確認済みの場合に限り、出力を希望されたら未完成でも下書きHTMLを作る。続行時は既知の回答を引き継ぐ。

## HTML出力

`scripts/incident-report-core.mjs` が選択肢・共通データ・表示文の正本。必要なときに読む。`references/format.md` の仕様に従ってJSONを作り、次を実行する。

```text
node <このスキルのフォルダー>/scripts/render.mjs <確認済みJSONの絶対パス> <出力HTMLの絶対パス>
```

新規報告はUUIDを一度発行し、修正時は同じ `reportId` を維持する。表示用の報告番号とIDは別。外部でstaffIdを推測せず `reporterId` は空欄でよい。`revision` は新規0、既存HTML修正時は保持する。ポータルの提出時刻・分類確認者・対応状況・権限を外部HTMLから付与しない。

出力は基本情報の表と、事象・影響・対応を分けた枠付きの報告書にする。同梱のtoHTMLによるレイアウトとA4印刷用CSSを使い、文章をpre要素に並べるだけの形式へ簡略化しない。出力後、HTMLを開き文字化け・欠落・横はみ出しを確認する。JSONと表示を別々に手書きして食い違わせない。写真を受け取った場合は本人確認済みの必要項目だけ出力し、元画像・生OCR全文・推測補完をHTMLに埋め込まない。

ファイルへのリンクとともに「このファイルだけではポータルに提出されません。ミーティング管理のインシデント報告から取り込み、報告者と内容を確認して提出してください」と伝える。下書き保存と提出を区別する。外部AIからポータルへ自動送信しない。

## 集計依頼

集計はポータルに初めて提出した月（日本時間）を基準とする。修正・再取り込み・復元で提出月は変わらない。外部で作っただけの報告、下書き、取り下げは含めない。新旧総数は合わせ、分類の内訳は旧基準／新基準・確認済み／未確認を分ける。日付不明は不明として別掲する。

この会話や手元のHTMLだけから院内全体の件数・傾向を推測しない。ポータルの集計画面を案内し、依頼された場合だけ、利用者が閲覧を許可された範囲の集計を確認する。

## 報告タイトル
- 確認済みの本文から「何が起きたか」が一読で分かる短いタイトルを作り、JSONのtitleに保存する。目安20〜40文字、上限100文字。本文冒頭の切り取りや省略記号で代用しない。
- 実害と未然防止を区別し、未確認の因果関係・法的判断・患者の個人特定情報を加えない。確認用の全体表示とHTMLにもタイトルを含める。


# Claudeプロジェクトでの実行

このファイルは必要な参照資料と共通コードを同梱した自己完結版です。上記のreferencesへの参照は以下の該当節を読みます。コード実行環境が利用できる場合は、以下のJavaScriptをincident-report-core.mjsとして保存し、確認済みJSONをnormalizeReportし、hasOutcome(report)がtrueであることを確認してからtoHTMLで出力してください。院内分類未選択ならHTMLを出力しません。外部ライブラリ・通信は不要です。ファイルを生成できない環境では、生成・保存できたと装わず、その制約を伝えて確認済みJSONを提示してください。

# 院内分類（患者影響とは別）

未然に防げた＝ヒヤリ・ハット（prevented）、防げなかった＝アクシデント（occurred）。実害の有無ではなく防止の成否で二択必須。診療・予約・会計・情報・職員等の全事象共通。誤処置や誤請求を実行後に訂正したらアクシデント、実行前に防げたならヒヤリ・ハット。安全上の懸念は正式報告を待たず院長・主任へ連絡。患者影響は別に記録する。以下は患者影響尺度の参考。

一次資料：国立病院機構「医療安全管理のための指針」2020年3月27日改訂、別添1「患者影響レベル」。
https://nho.hosp.go.jp/files/000192341.pdf#page=20

|値|確認する実際の結果|従来の患者影響による区分（参考）|
|---|---|---|
|0|誤った行為が患者に実施されなかった|ヒヤリ・ハット|
|1|行為は実施されたが影響がなかった|ヒヤリ・ハット|
|2|影響があった、または可能性があるが、追加の治療・処置を要しなかった|ヒヤリ・ハット|
|3a|本来不要な軽微な治療・処置を要した|ヒヤリ・ハット|
|3b|本来不要な軽微とはいえない治療・処置を要した|アクシデント／医療事故|
|4|生活に影響する重大な永続的障害を残す可能性がある|アクシデント／医療事故|
|5|行った医療・管理が死因となったと確認されている|アクシデント／医療事故|
|unknown|判断に必要な情報が不足、矛盾、または確認中|判定保留|
|na|患者に関係しない事象|患者尺度の対象外|

患者尺度を職員のけが・会計・予約・情報管理などへ流用しない。患者への影響と業務／職員への結果は併存できる。患者尺度の対象外も同じ入口で報告できる。

可能性だけの重大な結果を実際の影響レベルへ繰り上げない。潜在的結果は本人の説明と合理的に結びつくものだけ別欄に記載し、AIが最悪の結果を創作しない。死亡との因果関係や軽微性の判断をAIが診断しない。不明なら保留して院長・主任の確認へ回す。

この院内整理は法的責任、医療事故調査制度などの外部報告要否の判定ではない。旧A/B分類は新規報告に使わず、旧記録の分類・本文は改変しない。


# 共通HTML v2

`schemaVersion` は `kalmia.incident.v2`。`reportId` は8〜100文字の英数字・ハイフン・アンダースコア。新規UUID、改訂では不変。`revision` は0以上の整数。

文字列：reportNumber, reporterId, reporterName, ghostwriter, occurredDate（YYYY-MM-DDまたは空）, occurredTime（HH:mmまたは空）, place, work, phase, details, patientContext, materials, roles, timeline, supplement, handoff, sharing, impact。

新規報告の必須文字列 clinicOutcome は prevented または occurred。患者影響と別に記録する。旧HTMLでは項目なしを許容し、取り込み後に二択確認する。clinicReview はポータル側が過去分の見直しを識別するために設定する。

配列：domains, factors, actual, potential, prevention, response。選択肢の文字列は共通モジュールのOPTIONSと完全一致させる。未確認は空配列または用意された不明の選択肢。新規のactualには「影響なし」を使い、旧値「影響なし・未然に防止」は互換用として保持する。impactは `unknown, na, 0, 1, 2, 3a, 3b, 4, 5` の文字列。

`render.mjs` は許可されたフィールドのみ採用する。表示を `main#incident-visible`、データを `script#kalmia-incident-data[type="application/json"]` に入れる。基本情報は表、本文・影響・対応は見出しと枠のある欄で表示し、A4印刷用の余白・改ページ設定を持つ。文章全体をpre要素に並べるだけの出力に戻さない。必ず同梱の `toHTML` を使い、表示領域のtextContentとreportTextの完全一致を維持する。利用者の文字列はHTMLエスケープ、JSON中の `<` は `\u003c` とする。スクリプトを実行するHTMLにしない。旧pre形式の取り込み互換性は維持する。

ポータルは表示とデータが一致しなければ取り込みを拒否する。同じIDの既存報告は差分を見て更新し、履歴を残す。取り下げ済みの再取り込みは復元の手順を先に行う。旧形式は項目確認を経由し、新しい分類は未確認から始める。

- 任意のtitleは本文の要点を表す100文字以内の見出し。旧HTMLとの互換性のため、titleがないときの正規化本文は変更しない。タイトルがあるときは先頭見出し内に表示し、JSONとの一致を検証する。


## 共通生成モジュール（正本と同じコード）

```javascript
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

```

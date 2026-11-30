const states={draft:'未提出',submitted:'労務担当の確認待ち',returned:'差し戻し',accepted:'確認済み',exempt:'対象外',purged:'確認済み・画像削除済み'};
export function onboardingStatusLabel(item) {
  if(item?.source==='paper') {
    if(item.state==='submitted') return item.paperComplete===false?'紙で一部受領・追加確認が必要':'紙で受領済み・労務担当の確認待ち';
    return '紙書類・'+(states[item.state]||'未確認');
  }
  return states[item?.state]||'未確認';
}
